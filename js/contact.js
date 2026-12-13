document.addEventListener("DOMContentLoaded", function () {

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);

    const KEY = "elderCareContactMessages";

    const form = $("contactForm");
    const statusEl = $("contactStatus");
    const toast = $("toast");

    // تعبئة البيانات تلقائياً لو المستخدم مسجل دخول
    try {
        const user = JSON.parse(localStorage.getItem("currentUser"));

        if (user) {
            $("cName").value = user.fullName || "";
            $("cEmail").value = user.email || "";
        }
    } catch (error) {
        console.error(error);
    }

    function showToast(key) {
        toast.textContent = t(key);
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 3500);
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const name = $("cName").value.trim();
        const email = $("cEmail").value.trim().toLowerCase();
        const subject = $("cSubject").value;
        const message = $("cMessage").value.trim();

        if (!name || !email || !message) {
            statusEl.textContent = t("med.msgRequired");
            return;
        }

        try {
            const list = JSON.parse(localStorage.getItem(KEY)) || [];

            list.push({
                id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
                name,
                email,
                subject,
                message,
                createdAt: new Date().toISOString()
            });

            localStorage.setItem(KEY, JSON.stringify(list));

            statusEl.textContent = "";
            $("cMessage").value = "";
            showToast("contact.sent");

        } catch (error) {
            statusEl.textContent = t("err.save");
            console.error(error);
        }
    });
});