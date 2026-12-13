// js/auth-guard.js
(function () {
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    user = null;
  }

  if (!user || !user.email) {
    window.location.replace("login.html");
    return;
  }

  const type = String(user.accountType || "").toLowerCase().trim();
  const roles = (document.body.dataset.roles || "")
    .split(",")
    .map(role => role.trim().toLowerCase())
    .filter(Boolean);

  // لو الصفحة محددة أدوار ونوع الحساب مش منهم
  if (roles.length && !roles.includes(type)) {
    window.location.replace("dashboard.html");
  }
})();