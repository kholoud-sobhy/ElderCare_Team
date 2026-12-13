const registerForm = document.getElementById("registerForm");
const registerMessage = document.getElementById("registerMessage");

const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;

async function hashPassword(password) {
    const data = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Show / Hide password
document.querySelectorAll("[data-target]").forEach(button => {
    button.addEventListener("click", function () {
        const input = document.getElementById(this.getAttribute("data-target"));
        const willShow = input.type === "password";

        input.type = willShow ? "text" : "password";

        const key = willShow ? "auth.hide" : "auth.show";
        this.dataset.i18n = key;
        this.textContent = t(key);
    });
});

registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("registerEmail").value.trim().toLowerCase();
    const phone = document.getElementById("phone").value.trim();
    const accountType = document.getElementById("accountType").value;
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const terms = document.getElementById("terms").checked;

    if (password.length < 8) {
        registerMessage.textContent = t("reg.errPass8");
        return;
    }

    if (password !== confirmPassword) {
        registerMessage.textContent = t("reg.errMatch");
        return;
    }

    if (!accountType) {
        registerMessage.textContent = t("reg.errType");
        return;
    }
        if (!["senior", "family", "caregiver"].includes(accountType)) {
        registerMessage.textContent = t("reg.errType");
        return;
    }

    if (!terms) {
        registerMessage.textContent = t("reg.errTerms");
        return;
    }

    try {
        const users = JSON.parse(localStorage.getItem("elderCareUsers")) || [];

        // Add IDs to old accounts that do not have one
        let usersUpdated = false;

        users.forEach(user => {
            if (!user.id) {
                user.id = crypto.randomUUID();
                usersUpdated = true;
            }
        });

        if (usersUpdated) {
            localStorage.setItem("elderCareUsers", JSON.stringify(users));
        }

        if (users.find(user => user.email === email)) {
            registerMessage.textContent = t("reg.errExists");
            return;
        }

        const passwordHash = await hashPassword(password);

        users.push({
            id: crypto.randomUUID(),
            fullName,
            email,
            phone,
            accountType,
            passwordHash
        });

        localStorage.setItem("elderCareUsers", JSON.stringify(users));

        registerMessage.textContent = t("reg.ok");
        registerForm.reset();

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

    } catch (error) {
        registerMessage.textContent = t("reg.error");
        console.error(error);
    }
});