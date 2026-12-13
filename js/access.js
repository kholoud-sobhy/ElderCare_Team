// js/access.js جديد
(function () {
  const KEY = "elderCareAccess";
  const SIZES = ["normal", "large", "xlarge"];
  const root = document.documentElement;

  const t = key => (window.ElderCareI18n ? window.ElderCareI18n.t(key) : key);
  const lang = () => (window.ElderCareI18n ? window.ElderCareI18n.lang : "en");
  const locale = () => (lang() === "ar" ? "ar-EG" : "en-US");

  function getCurrentUserSafe() {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "null");
    } catch (e) {
      return null;
    }
  }

  function role() {
    const user = getCurrentUserSafe();
    return String(user?.accountType || "").toLowerCase();
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && SIZES.includes(saved.size)) return saved;
    } catch (e) {}
    const seniorPage = document.body && document.body.hasAttribute("data-senior-page");
    return { size: role() === "senior" && !seniorPage ? "large" : "normal", contrast: false };
  }

  let prefs = load();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  function apply() {
    root.setAttribute("data-text-size", prefs.size);
    root.setAttribute("data-contrast", prefs.contrast ? "high" : "normal");
  }

  apply();

  /* ---------- رسالة صغيرة ---------- */
  function notice(key) {
    let box = document.getElementById("a11yNotice");

    if (!box) {
      box = document.createElement("div");
      box.id = "a11yNotice";
      box.className = "a11y-notice";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }

    const translated = t(key);
    box.textContent = translated === key ? key : translated;
    box.classList.add("show");
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => box.classList.remove("show"), 6000);
  }

  /* ---------- تنظيف النص للنطق الطبيعي ---------- */
  function cleanSpeechText(raw) {
    return String(raw || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B50}\u{2B55}]/gu, " ")
      .replace(/[|•▪▸►←→↑↓⌖◷]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitIntoSentences(text) {
    const cleaned = cleanSpeechText(text);
    if (!cleaned) return [];
    const parts = cleaned.match(/[^.!?،؛\n]+[.!?،؛\n]?/g) || [cleaned];
    return parts.map(p => p.trim()).filter(Boolean);
  }

  /* ---------- الصوت ---------- */
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  let voices = [];

  function loadVoices() {
    if (synth) voices = synth.getVoices() || [];
  }

  if (synth) {
    loadVoices();
    if (synth.addEventListener) synth.addEventListener("voiceschanged", loadVoices);
  }

  function pickVoice(targetLang) {
    if (!voices.length && synth) loadVoices();
    const wanted = (targetLang || lang()) === "ar" ? "ar" : "en";
    const list = voices.filter(v => String(v.lang || "").toLowerCase().startsWith(wanted));
    if (wanted === "ar") {
      return (
        list.find(v => v.lang.toLowerCase() === "ar-eg") ||
        list.find(v => v.lang.toLowerCase().startsWith("ar")) ||
        null
      );
    }
    return (
      list.find(v => v.lang.toLowerCase() === "en-us") ||
      list.find(v => v.lang.toLowerCase().startsWith("en")) ||
      null
    );
  }

  function hasVoice() {
    return Boolean(synth && pickVoice());
  }

  function stop() {
    if (synth) synth.cancel();
    document.querySelectorAll(".speaking").forEach(node => node.classList.remove("speaking"));
  }

  function speak(text, button, options = {}) {
    return new Promise(resolve => {
      if (!synth || !text) return resolve(false);

      const sentences = splitIntoSentences(text);
      if (!sentences.length) return resolve(false);

      synth.cancel();
      document.querySelectorAll(".speaking").forEach(node => node.classList.remove("speaking"));
      if (button) button.classList.add("speaking");

      const voice = pickVoice(options.lang);
      const fallbackLang = (options.lang || lang()) === "ar" ? "ar-EG" : "en-US";
      let index = 0;

      const cleanup = ok => {
        if (button) button.classList.remove("speaking");
        resolve(ok);
      };

      const speakNext = () => {
        if (index >= sentences.length) {
          return cleanup(true);
        }

        const sentence = sentences[index++];
        const utterance = new SpeechSynthesisUtterance(sentence);
        if (voice) utterance.voice = voice;
        utterance.lang = voice ? voice.lang : fallbackLang;
        utterance.rate = typeof options.rate === "number" ? options.rate : 0.92;
        utterance.pitch = typeof options.pitch === "number" ? options.pitch : 1.0;

        utterance.onend = () => {
          setTimeout(speakNext, 80);
        };
        utterance.onerror = () => {
          cleanup(false);
        };

        try {
          synth.speak(utterance);
        } catch (err) {
          cleanup(false);
        }
      };

      speakNext();
    });
  }

  /* ---------- ترحيب صوتي بالاسم واليوم والتاريخ ---------- */
  function speakWelcome(button, customName) {
    if (!synth) {
      notice("a11y.noSpeech");
      return Promise.resolve(false);
    }
    if (!hasVoice()) {
      notice("a11y.noVoice");
    }

    const user = getCurrentUserSafe();
    const rawName =
      customName ||
      (user && (user.fullName || user.name)) ||
      "";
    const cleanName = cleanSpeechText(rawName);
    const isAr = lang() === "ar";

    const now = new Date();
    const dayName = now.toLocaleDateString(locale(), { weekday: "long" });
    const datePart = now.toLocaleDateString(locale(), {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    const greeting = isAr
      ? (cleanName ? `أهلاً بك يا ${cleanName}. ` : "أهلاً بك. ") +
        `اليوم هو ${dayName}، الموافق ${datePart}.`
      : (cleanName ? `Welcome ${cleanName}. ` : "Welcome. ") +
        `Today is ${dayName}, ${datePart}.`;

    return speak(greeting, button, { rate: 0.9 });
  }

  /* ---------- قراءة الصفحة كاملة بشكل طبيعي ---------- */
  function getFullReadableText() {
    const container =
      document.querySelector("main") ||
      document.querySelector(".dashboard-container") ||
      document.querySelector(".sn-main") ||
      document.body;

    if (!container) return "";

    const candidates = container.querySelectorAll(
      "h1, h2, h3, h4, p, li, label, .med-name, .med-meta, .med-time, .fam-name, .fam-role, .service-card, .appointment-info"
    );

    const seen = new Set();
    const lines = [];

    candidates.forEach(el => {
      if (
        el.closest(
          "[hidden], .modal-overlay:not(.show), .svc-modal:not(.show), .appointment-modal:not(.show), .a11y-panel:not(.open), .sc-fab, .a11y-fab"
        )
      ) {
        return;
      }

      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return;

      const text = cleanSpeechText(el.innerText || el.textContent);
      if (!text || text.length < 2) return;

      // تجنب تكرار نص حاوية لو قرأنا عناصرها الداخلية بالفعل
      const hasInnerReadable = el.querySelector("h1, h2, h3, h4, p, li");
      if (hasInnerReadable && (el.matches(".service-card, .appointment-info, article"))) {
        return;
      }

      if (seen.has(text)) return;
      seen.add(text);
      lines.push(text);
    });

    return lines.join(". ");
  }

  function readPage(button) {
    if (!synth) {
      notice("a11y.noSpeech");
      return;
    }
    if (!hasVoice()) {
      notice("a11y.noVoice");
    }

    const fullText = getFullReadableText() || cleanSpeechText(document.title);
    if (!fullText) return;

    speak(fullText, button, { rate: 0.92 });
  }

  // أي زرار عليه data-speak أو data-speak-text أو .speak-btn
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-speak], [data-speak-text], .speak-btn");
    if (!button) return;

    event.preventDefault();

    if (button.id === "helloSpeak" || button.hasAttribute("data-welcome-speak")) {
      speakWelcome(button);
      return;
    }

    if (!synth) return notice("a11y.noSpeech");
    if (!hasVoice()) notice("a11y.noVoice");

    const raw = button.dataset.speakText || (button.dataset.speak ? t(button.dataset.speak) : "");
    speak(raw, button);
  });

  /* ---------- القائمة ---------- */
  let fab = null;
  let panel = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function option(icon, label, pressed, onClick) {
    const button = make("button", "a11y-btn");
    button.type = "button";
    if (pressed !== null) button.setAttribute("aria-pressed", String(pressed));
    button.append(make("span", "big", icon), make("span", "", label));
    button.addEventListener("click", onClick);
    return button;
  }

  function renderPanel() {
    if (!panel) return;

    fab.setAttribute("aria-label", t("a11y.open"));
    panel.replaceChildren();

    panel.appendChild(make("div", "a11y-title", t("a11y.size")));

    const sizeRow = make("div", "a11y-row");

    SIZES.forEach(function (size, index) {
      const button = make("button", "a11y-btn");
      button.type = "button";
      button.setAttribute("aria-pressed", String(prefs.size === size));
      button.setAttribute("aria-label", t("a11y.size." + size));

      const glyph = make("span", "big", "A");
      glyph.style.fontSize = (16 + index * 8) + "px";
      button.appendChild(glyph);

      button.addEventListener("click", function () {
        prefs.size = size;
        persist();
        apply();
        renderPanel();
      });

      sizeRow.appendChild(button);
    });

    panel.appendChild(sizeRow);

    const row = make("div", "a11y-row");

    row.append(
      option("◐", t("a11y.contrast"), prefs.contrast, function () {
        prefs.contrast = !prefs.contrast;
        persist();
        apply();
        renderPanel();
      }),
      option("🔊", t("a11y.read"), null, function (ev) {
        if (synth && synth.speaking) stop(); else readPage(ev.currentTarget);
      })
    );

    panel.appendChild(row);
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove("open");
    fab.setAttribute("aria-expanded", "false");
  }

  function buildPanel() {
    if (fab) return;

    fab = make("button", "a11y-fab", "Aa");
    fab.type = "button";
    fab.setAttribute("aria-expanded", "false");

    panel = make("div", "a11y-panel");
    panel.setAttribute("role", "dialog");

    fab.addEventListener("click", function () {
      const open = panel.classList.toggle("open");
      fab.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", function (event) {
      if (panel.classList.contains("open") && !panel.contains(event.target) && event.target !== fab) {
        closePanel();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closePanel();
    });

    document.body.append(fab, panel);
    renderPanel();
  }

  window.ElderCareAccess = {
    speak,
    stop,
    hasVoice,
    notice,
    readPage,
    speakWelcome
  };

  function init() {
    buildPanel();
    document.addEventListener("languagechange", renderPanel);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();