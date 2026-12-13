document.addEventListener("DOMContentLoaded", function () {

    const conn = window.ElderCareConnections;
    const store = window.ElderCareStorage;
    const notifs = window.ElderCareNotifications;

    if (!conn || !store) {
        console.error("Load storage.js and connections.js first.");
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
    const fullName = String(user.fullName || "").trim();
    const firstName = fullName.split(/\s+/)[0] || "";

    const MED_KEY = "elderCareMedications_" + email;
    const LOG_KEY = "elderCareMedicationLog_" + email;

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function readJson(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value === null || value === undefined ? fallback : value;
        } catch (error) {
            return fallback;
        }
    }

    function speakButton(text) {
        const button = el("button", "speak-btn", "🔊");
        button.type = "button";
        button.dataset.speakText = text;
        button.setAttribute("aria-label", t("a11y.listen"));
        return button;
    }

    function todayKey() {
        const now = new Date();

        return [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");
    }

    function nowTime() {
        const now = new Date();
        return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    }

    function formatTime(time) {
        const [hours, minutes] = String(time).split(":");
        const date = new Date();

        date.setHours(Number(hours), Number(minutes));

        return date.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });
    }

    // ---------- الجديد----------
   // ---------- الترحيب ----------
    function renderHello() {
        const displayName = fullName || firstName;
        $("snName").textContent = firstName;

        const dateText = new Date().toLocaleDateString(locale(), {
            weekday: "long", day: "numeric", month: "long"
        });

        $("snDate").textContent = dateText;

        const helloBtn = $("helloSpeak");
        if (helloBtn) {
            helloBtn.setAttribute("data-welcome-speak", "true");
            helloBtn.dataset.speakText =
                (t("senior.hello") !== "senior.hello" ? t("senior.hello") : "أهلاً بك يا") +
                " " +
                displayName +
                ". " +
                dateText +
                ".";
        }
    }
    // ---------- الأدوية ----------
    function renderMeds() {
        const list = $("snMeds");
        const banner = $("snDue");

        list.replaceChildren();

        const meds = readJson(MED_KEY, []);
        const log = readJson(LOG_KEY, {});
        const today = todayKey();
        const now = nowTime();

        const takenToday = id => (log[today] || []).includes(id);

        const sorted = Array.isArray(meds)
            ? meds.slice().sort((a, b) => String(a.time).localeCompare(String(b.time)))
            : [];

        const due = sorted.filter(med => med.time <= now && !takenToday(med.id));

        banner.replaceChildren();
        banner.hidden = due.length === 0;

        if (due.length > 0) {
            const names = due.map(med => med.name).join("، ");

            banner.append(
                el("span", "bell", "🔔"),
                el("span", "txt", t("senior.meds.due") + ": " + names),
                speakButton(t("senior.meds.due") + ". " + names)
            );
        }

        if (sorted.length === 0) {
            const empty = el("div", "sn-empty");
            empty.append(el("span", "big", "💊"), el("p", "", t("senior.meds.empty")), speakButton(t("senior.meds.empty")));
            list.appendChild(empty);
            return;
        }

        sorted.forEach(function (med) {
            const isTaken = takenToday(med.id);
            const isDue = !isTaken && med.time <= now;

            const card = el("article", "med-card" + (isTaken ? " taken" : isDue ? " due" : ""));

            card.appendChild(el("span", "med-icon", "💊"));

            const info = el("div", "med-info");
            info.append(
                el("div", "med-name", med.name),
                el("div", "med-meta", t("med.dosage") + " " + med.dose),
                el("div", "med-time", "⏰ " + formatTime(med.time))
            );
            card.appendChild(info);

            const actions = el("div", "med-actions");

            actions.appendChild(speakButton(
                med.name + ". " + t("med.dosage") + " " + med.dose + ". " +
                t("senior.meds.at") + " " + formatTime(med.time) + "."
            ));

            const took = el("button", "took-btn", isTaken ? "✅ " + t("senior.meds.done") : "✅ " + t("senior.meds.took"));
            took.type = "button";
            took.disabled = isTaken;

            took.addEventListener("click", function () {
                const currentLog = readJson(LOG_KEY, {});

                if (!currentLog[today]) currentLog[today] = [];
                if (!currentLog[today].includes(med.id)) currentLog[today].push(med.id);

                localStorage.setItem(LOG_KEY, JSON.stringify(currentLog));

                try {
                    if (notifs) {
                        notifs.add({
                            seniorEmail: email,
                            type: "medication",
                            titleKey: "notif.med.t",
                            bodyKey: "notif.med.b",
                            params: { who: fullName, name: med.name }
                        });
                    }
                } catch (error) {
                    console.error(error);
                }

                if (window.ElderCareAccess) window.ElderCareAccess.speak(t("senior.meds.tookSpeak"));

                renderMeds();
            });

            actions.appendChild(took);
            card.appendChild(actions);
            list.appendChild(card);
        });
    }

    // ---------- الأهل ----------
    function renderFamily() {
        const list = $("snFamily");
        list.replaceChildren();

        const users = store.read("elderCareUsers", []);
        const allUsers = Array.isArray(users) ? users : [];

        const members = conn.getConnectedMembers(email)
            .map(member => ({
                person: allUsers.find(item => String(item.email || "").toLowerCase().trim() === member.email),
                type: member.type
            }))
            .filter(item => item.person);

        if (members.length === 0) {
            const empty = el("div", "sn-empty");
            const link = el("a", "", t("senior.family.link"));
            link.href = "dashboard.html#family";

            empty.append(el("span", "big", "👨‍👩‍👧"), el("p", "", t("senior.family.empty")), speakButton(t("senior.family.empty")), link);
            list.appendChild(empty);
            return;
        }

        members.forEach(function (item) {
            const card = el("article", "fam-card");

            card.appendChild(el("div", "fam-avatar", String(item.person.fullName || "?").charAt(0).toUpperCase()));

            const info = el("div", "fam-info");
            info.append(
                el("div", "fam-name", item.person.fullName),
                el("div", "fam-role", t(item.type === "caregiver" ? "fam.role.caregiver" : "fam.role.family"))
            );
            card.appendChild(info);

            card.appendChild(speakButton(t("senior.family.call") + " " + item.person.fullName));

            const phone = String(item.person.phone || "").replace(/[^\d+]/g, "");

            if (phone) {
                const call = el("a", "fam-call");
                call.href = "tel:" + phone;
                call.setAttribute("aria-label", t("senior.family.call") + " " + item.person.fullName);
                call.appendChild(el("span", "ph", "📞"));
                card.appendChild(call);
            } else {
                card.appendChild(el("span", "fam-role", t("sos.noPhone")));
            }

            list.appendChild(card);
        });
    }

    function renderAll() {
        renderHello();
        renderMeds();
        renderFamily();
    }

    $("logoutBtn").addEventListener("click", function () {
        localStorage.removeItem("currentUser");
        window.location.replace("login.html");
    });

    document.addEventListener("languagechange", renderAll);
    window.addEventListener("storage", renderAll);

    // نحدّث كل نص دقيقة عشان "حان موعد الدواء" يظهر في وقته
    setInterval(renderMeds, 30000);

    renderAll();
});