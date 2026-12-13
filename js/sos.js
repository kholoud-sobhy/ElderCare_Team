document.addEventListener("DOMContentLoaded", function () {

    const conn = window.ElderCareConnections;
    const notifs = window.ElderCareNotifications;
    const store = window.ElderCareStorage;

    if (!conn || !notifs || !store) {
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

    const email = conn.getCurrentEmail();
    const accountType = String(conn.getCurrentAccountType() || "").toLowerCase();
    const isSenior = accountType === "senior";
    const fullName = String(user.fullName || "User");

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

    // ---------- جهات الاتصال ----------
    function getContacts() {
        const users = store.read("elderCareUsers", []);
        const allUsers = Array.isArray(users) ? users : [];

        const findUser = mail => allUsers.find(item =>
            String(item.email || "").toLowerCase().trim() === mail
        );

        if (isSenior) {
            return conn.getConnectedMembers(email)
                .map(member => ({
                    user: findUser(member.email),
                    roleKey: member.type === "caregiver" ? "fam.role.caregiver" : "fam.role.family"
                }))
                .filter(item => item.user);
        }

        return conn.getConnectedSeniors().map(senior => ({
            user: senior,
            roleKey: "fam.role.senior"
        }));
    }

    function renderContacts() {
        const list = $("contactsList");
        list.replaceChildren();

        const contacts = getContacts();

        if (contacts.length === 0) {
            const empty = el("div", "contacts-empty");
            empty.append(el("p", "", t("sos.contactsEmpty")));

            const link = el("a", "back-link", t("sos.connectLink"));
            link.href = "dashboard.html#family";
            empty.appendChild(link);

            list.appendChild(empty);
            return;
        }

        contacts.forEach(item => {
            const row = el("div", "contact-row");

            const info = el("div", "contact-info");
            info.append(el("strong", "", item.user.fullName), el("span", "", t(item.roleKey)));
            row.appendChild(info);

            const phone = String(item.user.phone || "").replace(/[^\d+]/g, "");

            if (phone) {
                const call = el("a", "contact-call", "📞 " + t("sos.callNow"));
                call.href = "tel:" + phone;
                row.appendChild(call);
            } else {
                row.appendChild(el("span", "contact-nophone", t("sos.noPhone")));
            }

            list.appendChild(row);
        });
    }

    // ---------- السجل ----------
    function renderHistory() {
        const list = $("historyList");
        list.replaceChildren();

        $("historyTitle").textContent = t(isSenior ? "sos.historyTitle" : "sos.familyTitle");

        const alerts = notifs.getMine().filter(item => item.type === "sos").slice(0, 5);

        if (alerts.length === 0) {
            list.appendChild(el("p", "contacts-empty", t("sos.historyEmpty")));
            return;
        }

        alerts.forEach(item => {
            const description = notifs.describe(item);
            const card = el("article", "appointment-card notif-card sos");

            card.appendChild(el("div", "notif-icon", "!"));

            const info = el("div", "appointment-info");
            info.append(
                el("h3", "", description.title),
                el("p", "", description.body),
                el("p", "", new Date(item.createdAt).toLocaleString(locale(), {
                    dateStyle: "medium", timeStyle: "short"
                }))
            );

            const map = notifs.mapUrl(item);

            if (map) {
                const link = el("a", "back-link", t("sos.map"));
                link.href = map;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                info.appendChild(link);
            } else {
                info.appendChild(el("p", "", t("sos.noLocation")));
            }

            card.appendChild(info);
            list.appendChild(card);
        });
    }

    // ---------- زرار SOS ----------
    if (isSenior) {
        $("seniorSos").hidden = false;

        $("sosBtn").addEventListener("click", function () {
            if (window.ElderCareSOS) window.ElderCareSOS.start();
        });
    }

    function renderAll() {
        updateUserInfo();
        renderContacts();
        renderHistory();
    }

    notifs.onChange(renderHistory);
    document.addEventListener("languagechange", renderAll);

    renderAll();
});