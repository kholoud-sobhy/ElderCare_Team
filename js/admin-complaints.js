document.addEventListener("DOMContentLoaded", function () {

    const svc = window.ElderCareComplaints;

    if (!svc) {
        console.error("Load complaints-service.js first.");
        return;
    }

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);
    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar" ? "ar-EG" : "en-US";

    const ICONS = { health: "🩺", service: "🛎️", app: "📱", other: "💬" };
    let urls = [];

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    async function render() {
        const list = $("complaintList");

        urls.forEach(url => URL.revokeObjectURL(url));
        urls = [];
        list.replaceChildren();

        let items = [];

        try {
            items = await svc.getAllForAdmin();
        } catch (error) {
            return;
        }

        $("complaintTotal").textContent = items.length;
        $("complaintEmpty").hidden = items.length !== 0;
        list.hidden = items.length === 0;

        items.forEach(function (item) {
            const card = el("article", "appointment-card cp-item");

            const box = el("div", "date-box");
            box.append(el("strong", "", ICONS[item.category] || "💬"), el("span", "", t("complaint.c." + item.category)));

            const info = el("div", "appointment-info");
            info.append(
                el("h3", "", item.createdByName || item.createdBy),
                el("p", "", t("role." + item.role) + " · " + new Date(item.createdAt).toLocaleString(locale(), {
                    dateStyle: "medium", timeStyle: "short"
                }) + " · " + item.duration + "s")
            );

            const audio = document.createElement("audio");
            audio.controls = true;

            const url = URL.createObjectURL(item.audio);
            urls.push(url);
            audio.src = url;
            info.appendChild(audio);

            const actions = el("div", "card-actions");
            actions.appendChild(el("span", "status " + item.status, t("complaint.status." + item.status)));

            const select = document.createElement("select");

            svc.STATUSES.forEach(function (status) {
                const option = document.createElement("option");
                option.value = status;
                option.textContent = t("complaint.status." + status);
                select.appendChild(option);
            });

            select.value = item.status;

            select.addEventListener("change", async function () {
                try {
                    await svc.setStatus(item.id, select.value);
                    render();
                } catch (error) {
                    alert(t(error.message));
                }
            });

            actions.appendChild(select);
            card.append(box, info, actions);
            list.appendChild(card);
        });
    }

    document.addEventListener("languagechange", render);
    window.addEventListener("focus", render);

    render();
});