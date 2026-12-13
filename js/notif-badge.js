// js/notif-badge.js
(function () {

  function init() {
    const N = window.ElderCareNotifications;
    if (!N) return;

    const t = key =>
      window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;

    const known = new Set(N.getMine().map(item => item.id));

    function notifyNew() {
      N.getMine().forEach(item => {
        if (known.has(item.id)) return;
        known.add(item.id);

        if (
          item.type === "sos" &&
          N.isUnread(item) &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          const description = N.describe(item);

          new Notification(description.title, {
            body: description.body,
            tag: "eldercare-" + item.id
          });
        }
      });
    }

    function update() {
      notifyNew();

      const count = N.unreadCount();

      document.querySelectorAll("[data-notif-badge]").forEach(badge => {
        badge.textContent = count > 99 ? "99+" : String(count);
        badge.hidden = count === 0;
      });

      const banner = document.getElementById("sosBanner");

      if (banner) {
        const unreadSos = N.getMine().filter(item =>
          item.type === "sos" && N.isUnread(item)
        ).length;

        banner.hidden = unreadSos === 0;

        const text = banner.querySelector("[data-sos-text]");

        if (text && unreadSos > 0) {
          text.textContent = t("sos.banner").replace("{n}", unreadSos);
        }
      }
    }

    N.onChange(update);
    document.addEventListener("languagechange", update);
    setInterval(update, 15000);

    update();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();