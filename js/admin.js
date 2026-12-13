document.addEventListener("DOMContentLoaded", function () {

    const service = window.ElderCareRequests;
    const conn = window.ElderCareConnections;
    const store = window.ElderCareStorage;

    if (!service || !conn || !store) {
        console.error("Load storage.js, connections.js and requests-service.js first.");
        return;
    }

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);
    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar" ? "ar-EG" : "en-US";

    const user = conn.getCurrentUser();

    if (!user || String(user.accountType).toLowerCase() !== "admin") {
        window.location.replace("login.html");
        return;
    }

    $("topUserName").textContent = user.fullName || "Admin";

    $("logoutBtn").addEventListener("click", function () {
        localStorage.removeItem("currentUser");
        window.location.replace("login.html");
    });

    const SERVICE_KEYS = {
        "home-nursing": "svc.homeNursing",
        "med-delivery": "svc.medDelivery",
        "doctor-visit": "svc.doctorVisit",
        "physio": "svc.physio",
        "lab-tests": "svc.lab",
        "companion": "svc.companion"
    };

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function personName(email) {
        const users = store.read("elderCareUsers", []);
        const match = (Array.isArray(users) ? users : []).find(item =>
            String(item.email || "").toLowerCase().trim() === email
        );

        return match ? match.fullName : email;
    }

    function formatDate(date) {
        const d = new Date(date + "T12:00:00");
        return { day: d.getDate(), month: d.toLocaleString(locale(), { month: "short" }) };
    }

    function formatTime(time) {
        const [h, m] = time.split(":");
        const date = new Date();
        date.setHours(Number(h), Number(m));
        return date.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });
    }

    const list = $("requestsList");
    const emptyState = $("emptyState");
    const statusFilter = $("statusFilter");
    const searchInput = $("searchInput");

    function render() {

        let all = [];

        try {
            all = service.getAllForAdmin();
        } catch (error) {
            window.location.replace("login.html");
            return;
        }

        const count = status => all.filter(r => r.status === status).length;

        $("pendingCount").textContent = count("pending");
        $("confirmedCount").textContent = count("confirmed");
        $("completedCount").textContent = count("completed");
        $("totalCount").textContent = all.length;

        const search = searchInput.value.toLowerCase().trim();
        const selected = statusFilter.value;

        const filtered = all
            .filter(r => selected === "all" || r.status === selected)
            .filter(r => {
                const haystack = [
                    t(SERVICE_KEYS[r.service] || r.service),
                    personName(r.seniorEmail),
                    r.address
                ].join(" ").toLowerCase();

                return haystack.includes(search);
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        $("requestTotal").textContent = filtered.length;

        list.replaceChildren();
        emptyState.hidden = filtered.length !== 0;
        list.hidden = filtered.length === 0;

        filtered.forEach(item => {

            const date = formatDate(item.date);

            const card = el("article", "appointment-card");

            const dateBox = el("div", "date-box");
            dateBox.append(el("strong", "", date.day), el("span", "", date.month));

            const info = el("div", "appointment-info");
            info.append(
                el("h3", "", t(SERVICE_KEYS[item.service] || item.service)),
                el("p", "", t("req.for") + " " + personName(item.seniorEmail)),
                el("p", "", "⌖ " + item.address)
            );

            const meta = el("div", "appointment-meta");
            meta.appendChild(el("span", "meta-tag", "◷ " + formatTime(item.time)));
            info.appendChild(meta);

            if (item.notes) {
                info.appendChild(el("p", "", t("med.notesLbl") + " " + item.notes));
            }

            const actions = el("div", "card-actions");
            actions.appendChild(el("span", "status " + item.status, t("req.status." + item.status)));

            const select = document.createElement("select");
            select.setAttribute("aria-label", t("f.status"));

            service.STATUSES.forEach(status => {
                const option = document.createElement("option");
                option.value = status;
                option.textContent = t("req.status." + status);
                select.appendChild(option);
            });

            select.value = item.status;

            select.addEventListener("change", function () {
                try {
                    service.setStatus(item.id, select.value);
                    render();
                } catch (error) {
                    alert(t(error.message));
                    select.value = item.status;
                }
            });

            actions.appendChild(select);

            card.append(dateBox, info, actions);
            list.appendChild(card);
        });
    }

    statusFilter.addEventListener("change", render);
    searchInput.addEventListener("input", render);

    window.addEventListener("storage", render);
    document.addEventListener("languagechange", render);

    render();
});