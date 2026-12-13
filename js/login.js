
const loginForm = document.getElementById("loginForm");
const formMessage = document.getElementById("formMessage");

// Hash password using the same method used in registration
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);

    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Show / Hide password
const togglePassword = document.getElementById("togglePassword");

if (togglePassword) {
    togglePassword.addEventListener("click", function () {
        const passwordInput = document.getElementById("password");

        passwordInput.type =
            passwordInput.type === "password" ? "text" : "password";
    });
}

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    try {
    const users = JSON.parse(localStorage.getItem("elderCareUsers")) || [];

// Make sure every old account has a unique ID
let usersUpdated = false;

users.forEach(account => {
    if (!account.id) {
        account.id = crypto.randomUUID();
        usersUpdated = true;
    }
});

if (usersUpdated) {
    localStorage.setItem("elderCareUsers", JSON.stringify(users));
}

const user = users.find(user => user.email === email);
        if (!user) {
            formMessage.textContent = "Account not found. Please register first.";
            return;
        }

        const passwordHash = await hashPassword(password);

        if (passwordHash !== user.passwordHash) {
            formMessage.textContent = "Incorrect password. Please try again.";
            return;
        }

        // Save the logged-in user's basic information
      const currentUser = {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    accountType: user.accountType
};

        localStorage.setItem("currentUser", JSON.stringify(currentUser));

        formMessage.textContent = "Login successful! Redirecting...";

             setTimeout(() => {
            const type = String(user.accountType || "").toLowerCase();

            window.location.href =
                type === "admin" ? "admin.html" :
                type === "senior" ? "senior.html" :
                "dashboard.html";
        }, 1000);

    } catch (error) {
        formMessage.textContent = "Something went wrong. Please try again.";
        console.error(error);
    }
});
