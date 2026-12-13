// js/guide.js
(function () {

  const GUIDES = {
    sos: [
      { e: "🚨", a: "bounce", k: "guide.sos.1" },
      { e: "👆", a: "tap",    k: "guide.sos.2" },
      { e: "⏱️", a: "bounce", k: "guide.sos.3" },
      { e: "📲", a: "shake",  k: "guide.sos.4" },
      { e: "🚑", a: "shake",  k: "guide.sos.5" }
    ],
    meds: [
      { e: "💊", a: "bounce", k: "guide.meds.1" },
      { e: "⏰", a: "shake",  k: "guide.meds.2" },
      { e: "✅", a: "tap",    k: "guide.meds.3" },
      { e: "👨‍👩‍👧", a: "wave", k: "guide.meds.4" }
    ],
    call: [
      { e: "👨‍👩‍👧", a: "wave", k: "guide.call.1" },
      { e: "📞", a: "tap",    k: "guide.call.2" },
      { e: "📱", a: "shake",  k: "guide.call.3" }
    ],
    complaint: [
      { e: "🎤", a: "tap",    k: "guide.complaint.1" },
      { e: "🗣️", a: "wave",   k: "guide.complaint.2" },
      { e: "⏹️", a: "tap",    k: "guide.complaint.3" },
      { e: "▶️", a: "bounce", k: "guide.complaint.4" },
      { e: "📨", a: "shake",  k: "guide.complaint.5" }
    ]
  };

  const t = key => (window.ElderCareI18n ? window.ElderCareI18n.t(key) : key);
  const access = () => window.ElderCareAccess || {};
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  let overlay = null;
  let state = null;
  let previousFocus = null;
  let refs = {};

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function close() {
    state = null;
    if (access().stop) access().stop();
    if (overlay) { overlay.remove(); overlay = null; }
    if (previousFocus && previousFocus.focus) previousFocus.focus();
  }

  async function show(index, auto) {
    if (!state) return;

    const steps = GUIDES[state.id];
    const step = steps[index];
    const token = ++state.token;

    state.index = index;

    // الأيقونة تتعاد من الصفر عشان الحركة تبدأ تاني
    const emoji = el("span", "gd-emoji anim-" + step.a, step.e);
    emoji.setAttribute("aria-hidden", "true");
    refs.stage.replaceChildren(emoji);

    refs.text.textContent = t(step.k);

    Array.from(refs.dots.children).forEach((dot, i) => {
      dot.classList.toggle("on", i === index);
    });

    refs.prev.disabled = index === 0;
    refs.next.disabled = index === steps.length - 1;

    const started = Date.now();

    if (access().speak) await access().speak(t(step.k));

    if (!state || token !== state.token || !auto) return;

    await wait(Math.max(1200, 3800 - (Date.now() - started)));

    if (!state || token !== state.token) return;

    if (index < steps.length - 1) show(index + 1, true);
  }

  function control(icon, labelKey, onClick, className) {
    const button = el("button", className || "", icon);
    button.type = "button";
    button.setAttribute("aria-label", t(labelKey));
    button.addEventListener("click", onClick);
    return button;
  }

  function open(id) {
    if (!GUIDES[id] || overlay) return;

    previousFocus = document.activeElement;
    state = { id: id, index: 0, token: 0 };

    overlay = el("div", "gd-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");

    const dialog = el("div", "gd-dialog");

    refs.stage = el("div", "gd-stage");
    refs.text = el("p", "gd-text");
    refs.text.setAttribute("aria-live", "polite");
    refs.dots = el("div", "gd-dots");

    GUIDES[id].forEach(() => refs.dots.appendChild(el("i")));

    const go = i => {
      const last = GUIDES[state.id].length - 1;
      show(Math.max(0, Math.min(last, i)), false);
    };

    refs.prev = control("⏮️", "guide.prev", () => go(state.index - 1), "mirror");
    const repeat = control("🔊", "guide.repeat", () => go(state.index));
    refs.next = control("⏭️", "guide.next", () => go(state.index + 1), "mirror");
    const closeButton = control("✕", "guide.close", close, "gd-close");

    const controls = el("div", "gd-controls");
    controls.append(refs.prev, repeat, refs.next, closeButton);

    dialog.append(refs.stage, refs.text, refs.dots, controls);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    closeButton.focus();
    show(0, true);
  }

  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-guide]");
    if (button) open(button.dataset.guide);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && overlay) close();
  });

  window.ElderCareGuide = { open: open, close: close };
})();