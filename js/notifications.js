document.addEventListener("DOMContentLoaded", function () {

    const conn = window.ElderCareConnections;
    const notifs = window.ElderCareNotifications;

    if (!conn || !notifs) {
        console.error("Load storage.js, connections.js and notifications-service.js first.");
        return;
    }

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);
    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar" ? "ar-EG" : "en-US";

    const user = conn.getCurrentUser();

    if (!user) {
        window.location.replace("login.html");
        return;
    }

    const accountType = String(conn.getCurrentAccountType() || "").toLowerCase();
    const fullName = String(user.fullName || "User");

    const ICONS = {
        sos: "!", medication: "✚", appointment: "▣",
        request: "☷", family: "♡", system: "✳"
    };

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function updateUserInfo() {
        $("topUserName").textContent = fullName;
        $("userAvatar").textContent = fullName.charAt(0).toUpperCase();

        const key = "role." + accountType;
        $("topUserType").textContent = t(key) === key ? accountType : t(key);
    }

    const list = $("notifList");
    const emptyState = $("emptyState");
    const filter = $("notifFilter");

    function render() {

        const all = notifs.getMine();

        const filtered = all.filter(item => {
            if (filter.value === "unread") return notifs.isUnread(item);
            if (filter.value === "sos") return item.type === "sos";
            return true;
        });

        $("notifTotal").textContent = filtered.length;

        list.replaceChildren();
        emptyState.hidden = filtered.length !== 0;
        list.hidden = filtered.length === 0;

        filtered.forEach(item => {
            const unread = notifs.isUnread(item);
            const description = notifs.describe(item);

            const card = el(
                "article",
                "appointment-card notif-card " + item.type + (unread ? " unread" : "")
            );

            card.appendChild(el("div", "notif-icon", ICONS[item.type] || "✳"));

            const info = el("div", "appointment-info");

            const title = el("h3", "", description.title);

            if (unread) {
                title.appendChild(el("span", "new-dot", t("notif.new")));
            }

            info.append(
                title,
                el("p", "", description.body),
                el("p", "", new Date(item.createdAt).toLocaleString(locale(), {
                    dateStyle: "medium",
                    timeStyle: "short"
                }))
            );

            const map = notifs.mapUrl(item);

            if (map) {
                const link = el("a", "back-link", t("sos.map"));
                link.href = map;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                info.appendChild(link);
            }

            card.appendChild(info);

            card.addEventListener("click", function () {
                if (unread) notifs.markRead(item.id);
            });

            list.appendChild(card);
        });
    }

    filter.addEventListener("change", render);
    $("markAllBtn").addEventListener("click", () => notifs.markAllRead());

    notifs.onChange(render);

    document.addEventListener("languagechange", function () {
        updateUserInfo();
        render();
    });

    updateUserInfo();
    render();
});