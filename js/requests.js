document.addEventListener("DOMContentLoaded", function () {

    const service = window.ElderCareRequests;
    const conn = window.ElderCareConnections;

    if (!service || !conn) {
        console.error("Load storage.js, connections.js and requests-service.js first.");
        return;
    }

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);

    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar" ? "ar-EG" : "en-US";

    const currentUser = conn.getCurrentUser();

    if (!currentUser) {
        window.location.replace("login.html");
        return;
    }

    const accountType = String(conn.getCurrentAccountType() || "").toLowerCase();

    // مفتاح اسم كل خدمة في الترجمة
    const SERVICE_KEYS = {
        "home-nursing": "svc.homeNursing",
        "med-delivery": "svc.medDelivery",
        "doctor-visit": "svc.doctorVisit",
        "physio": "svc.physio",
        "lab-tests": "svc.lab",
        "companion": "svc.companion"
    };

    // =====================================
    // USER INFO
    // =====================================

    const fullName = String(currentUser.fullName || "User");

    function updateUserInfo() {
        $("topUserName").textContent = fullName;
        $("userAvatar").textContent = fullName.charAt(0).toUpperCase();

        const roleKey = "role." + accountType;
        const label = t(roleKey);
        $("topUserType").textContent = label === roleKey ? accountType : label;
    }

    // =====================================
    // HELPERS
    // =====================================

    function formatDate(date) {
        const d = new Date(date + "T12:00:00");

        return {
            day: d.getDate(),
            month: d.toLocaleString(locale(), { month: "short" })
        };
    }

    function formatTime(time) {
        const [hours, minutes] = time.split(":");
        const date = new Date();

        date.setHours(Number(hours), Number(minutes));

        return date.toLocaleTimeString(locale(), {
            hour: "numeric",
            minute: "2-digit"
        });
    }

    function seniorName(email) {
        const senior = conn.getConnectedSeniors().find(item =>
            String(item.email).toLowerCase().trim() === email
        );

        return senior ? senior.fullName : email;
    }

    // =====================================
    // RENDER
    // =====================================

    const list = $("requestsList");
    const emptyState = $("emptyState");
    const statusFilter = $("statusFilter");
    const sortFilter = $("sortFilter");

    function render() {

        const all = service.getMyRequests();

        // الإحصائيات
        const count = status => all.filter(r => r.status === status).length;

        $("pendingCount").textContent = count("pending");
        $("confirmedCount").textContent = count("confirmed");
        $("completedCount").textContent = count("completed");
        $("totalCount").textContent = all.length;

        // الفلترة والترتيب
        const selected = statusFilter.value;

        const filtered = all
            .filter(r => selected === "all" || r.status === selected)
            .sort((a, b) => {
                const first = a.date + "T" + a.time;
                const second = b.date + "T" + b.time;

                return sortFilter.value === "newest"
                    ? second.localeCompare(first)
                    : first.localeCompare(second);
            });

        $("requestTotal").textContent = filtered.length;

        list.replaceChildren();
        emptyState.hidden = filtered.length !== 0;
        list.hidden = filtered.length === 0;

        filtered.forEach(item => {

            const date = formatDate(item.date);

            const card = document.createElement("article");
            card.className = "appointment-card";

            // Date box
            const dateBox = document.createElement("div");
            dateBox.className = "date-box";

            const day = document.createElement("strong");
            day.textContent = date.day;

            const month = document.createElement("span");
            month.textContent = date.month;

            dateBox.append(day, month);

            // Info
            const info = document.createElement("div");
            info.className = "appointment-info";

            const title = document.createElement("h3");
            title.textContent = t(SERVICE_KEYS[item.service] || item.service);

            const forLine = document.createElement("p");
            forLine.textContent = t("req.for") + " " + seniorName(item.seniorEmail);

            const address = document.createElement("p");
            address.textContent = "⌖ " + item.address;

            const meta = document.createElement("div");
            meta.className = "appointment-meta";

            const timeTag = document.createElement("span");
            timeTag.className = "meta-tag";
            timeTag.textContent = "◷ " + formatTime(item.time);

            meta.appendChild(timeTag);

            info.append(title, forLine, address, meta);

            if (item.notes) {
                const notes = document.createElement("p");
                notes.textContent = t("med.notesLbl") + " " + item.notes;
                info.appendChild(notes);
            }

            // Actions
            const actions = document.createElement("div");
            actions.className = "card-actions";

            const status = document.createElement("span");
            status.className = "status " + item.status;
            status.textContent = t("req.status." + item.status);

            actions.appendChild(status);

            if (item.status === "pending" || item.status === "confirmed") {
                const cancelButton = document.createElement("button");

                cancelButton.type = "button";
                cancelButton.className = "req-cancel-btn";
                cancelButton.textContent = t("req.cancel");

                cancelButton.addEventListener("click", function () {

                    if (!confirm(t("req.confirmCancel"))) return;

                    try {
                        service.cancelRequest(item.id);
                        render();
                    } catch (error) {
                        alert(t(error.message));
                    }
                });

                actions.appendChild(cancelButton);
            }

            card.append(dateBox, info, actions);
            list.appendChild(card);
        });
    }

    statusFilter.addEventListener("change", render);
    sortFilter.addEventListener("change", render);

    document.addEventListener("languagechange", function () {
        updateUserInfo();
        render();
    });

    updateUserInfo();
    render();
});