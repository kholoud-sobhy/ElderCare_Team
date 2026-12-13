// js/sos-core.js
(function () {

  function init() {
    window.ElderCareSOS = { start: function () { return false; } };

    const conn = window.ElderCareConnections;
    const notifs = window.ElderCareNotifications;

    if (!conn || !notifs) return;

    const t = key => (window.ElderCareI18n ? window.ElderCareI18n.t(key) : key);
    const access = () => window.ElderCareAccess || {};

    const user = conn.getCurrentUser();
    const email = conn.getCurrentEmail();
    const isSenior = String(conn.getCurrentAccountType() || "").toLowerCase() === "senior";

    if (!user || !email || !isSenior) return;

    const fullName = String(user.fullName || "");

    let overlay = null;
    let timer = null;
    let token = 0;
    let previousFocus = null;

    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function shell() {
      if (!overlay) {
        overlay = el("div", "sc-overlay");
        overlay.setAttribute("role", "alertdialog");
        overlay.setAttribute("aria-modal", "true");
        document.body.appendChild(overlay);
      }

      overlay.replaceChildren();

      const dialog = el("div", "sc-dialog");
      overlay.appendChild(dialog);
      return dialog;
    }

    function close() {
      clearInterval(timer);
      timer = null;
      token += 1;

      if (access().stop) access().stop();
      if (overlay) { overlay.remove(); overlay = null; }
      if (previousFocus && previousFocus.focus) previousFocus.focus();
    }

    function getLocation() {
      return new Promise(function (resolve) {
        if (!navigator.geolocation) return resolve(null);

        navigator.geolocation.getCurrentPosition(
          position => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
          () => resolve(null),
          { timeout: 5000, maximumAge: 60000 }
        );
      });
    }
//--------------الجديد----------
function showResult(kind, titleKey, messageKey) {
      const dialog = shell();
      const isAr = (window.ElderCareI18n ? window.ElderCareI18n.lang : "en") === "ar";

      const fallbackTitle =
        kind === "ok"
          ? (isAr ? "تم إرسال تنبيه الطوارئ" : "Emergency Alert Sent")
          : (isAr ? "تنبيه الطوارئ" : "Emergency Alert");

      const fallbackMsg =
        kind === "ok"
          ? (isAr
              ? "تم إرسال التنبيه. يمكنك الاتصال بأرقام الطوارئ مباشرة الآن:"
              : "Alert sent. You can call emergency numbers directly now:")
          : (isAr
              ? "لم يتم العثور على جهات اتصال مرتبطة، يمكنك الاتصال بأرقام الطوارئ مباشرة:"
              : "No connected family contacts found. Call emergency numbers directly:");

      const titleText = t(titleKey) !== titleKey ? t(titleKey) : fallbackTitle;
      const msgText = t(messageKey) !== messageKey ? t(messageKey) : fallbackMsg;

      dialog.append(
        el("div", "sc-result-icon", kind === "ok" ? "✅" : "⚠️"),
        el("h2", "sc-title", titleText),
        el("p", "sc-sub", msgText)
      );

      const emergencyNumbers = [
        {
          icon: "🚑",
          number: "123",
          label: isAr ? "الإسعاف — 123" : "Ambulance — 123"
        },
        {
          icon: "🚓",
          number: "122",
          label: isAr ? "الشرطة — 122" : "Police — 122"
        },
        {
          icon: "🚒",
          number: "180",
          label: isAr ? "المطافئ — 180" : "Fire — 180"
        }
      ];

      const list = el("div", "sc-numbers");
      list.style.cssText = "display:flex;flex-direction:column;gap:10px;margin:16px 0;";

      emergencyNumbers.forEach(item => {
        const link = el("a", "sc-call");
        link.href = "tel:" + item.number;
        link.setAttribute("aria-label", item.label);
        link.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-radius:12px;text-decoration:none;font-weight:700;";
        link.append(
          el("span", "", item.icon + " " + item.label),
          el("span", "ring", "📞 " + item.number)
        );
        list.appendChild(link);
      });

      const ok = el("button", "sc-ok", t("common.ok") !== "common.ok" ? t("common.ok") : (isAr ? "إغلاق" : "Close"));
      ok.type = "button";
      ok.addEventListener("click", close);

      dialog.append(list, ok);
      ok.focus();

      if (access().speak) access().speak(titleText + ". " + msgText);
    }

    async function send(myToken) {
      const dialog = shell();
      dialog.append(el("div", "sc-result-icon", "📡"), el("h2", "sc-title", t("sos.sending")));

      const location = await getLocation();

      if (myToken !== token || !overlay) return;

      const hasFamily = conn.getConnectedMembers(email).length > 0;

      try {
        notifs.add({
          seniorEmail: email,
          type: "sos",
          titleKey: "sos.alertTitle",
          bodyKey: "sos.alertBody",
          params: { name: fullName },
          location: location
        });

        if (hasFamily) showResult("ok", "sos.resultTitle", "sos.sentText");
        else showResult("warn", "sos.resultWarnTitle", "sos.noFamily");

      } catch (error) {
        showResult("warn", "sos.resultWarnTitle", error.message);
      }
    }

    function start() {
      if (overlay) return false;

      previousFocus = document.activeElement;

      const myToken = ++token;
      let left = 5;

      const dialog = shell();
      dialog.appendChild(el("h2", "sc-title", t("sos.countdownTitle")));

      const ring = el("div", "sc-ring");
      ring.innerHTML =
        '<svg viewBox="0 0 160 160" aria-hidden="true">' +
        '<circle class="track" cx="80" cy="80" r="70"/>' +
        '<circle class="bar" cx="80" cy="80" r="70"/></svg>';

      const count = el("div", "sc-count", String(left));
      ring.appendChild(count);

      const cancel = el("button", "sc-cancel", "✋ " + t("sos.cancel"));
      cancel.type = "button";
      cancel.addEventListener("click", close);

      dialog.append(ring, el("p", "sc-sub", t("sos.countdownSub")), cancel);

      requestAnimationFrame(() => ring.classList.add("run"));
      cancel.focus();

      if (navigator.vibrate) navigator.vibrate(200);
      if (access().speak) access().speak(t("sos.countdownSpeak"));

      timer = setInterval(function () {
        left -= 1;

        if (left <= 0) {
          clearInterval(timer);
          timer = null;
          send(myToken);
        } else {
          count.textContent = String(left);
        }
      }, 1000);

      return true;
    }

    window.ElderCareSOS = { start: start };

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && overlay) close();
    });

    // زرار SOS العايم
    if (!document.body.hasAttribute("data-no-sos-fab")) {
      const fab = el("button", "sc-fab", "SOS");
      fab.type = "button";
      fab.setAttribute("aria-label", t("sos.fabLabel"));
      fab.addEventListener("click", start);
      document.body.appendChild(fab);

      document.addEventListener("languagechange", function () {
        fab.setAttribute("aria-label", t("sos.fabLabel"));
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();