// js/theme.js
(function () {
  const KEY = "elderCareTheme";
  const root = document.documentElement;

  const saved = localStorage.getItem(KEY);
  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  root.setAttribute("data-theme", saved || (prefersDark ? "dark" : "light"));

  function updateIcons() {
    const isDark = root.getAttribute("data-theme") === "dark";

    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.textContent = isDark ? "☀" : "☾";
      button.setAttribute("aria-pressed", String(isDark));
    });
  }

  function toggle() {
    const next =
      root.getAttribute("data-theme") === "dark" ? "light" : "dark";

    root.setAttribute("data-theme", next);
    localStorage.setItem(KEY, next);
    updateIcons();
  }

  window.ElderCareTheme = {
    toggle,
    get: () => root.getAttribute("data-theme")
  };

  document.addEventListener("click", function (event) {
    if (event.target.closest("[data-theme-toggle]")) toggle();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateIcons);
  } else {
    updateIcons();
  }
})();