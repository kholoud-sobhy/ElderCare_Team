document.addEventListener("DOMContentLoaded", function () {

  const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
  const conn = window.ElderCareConnections;
  const requests = window.ElderCareRequests;

  if (!conn || !requests) {
    console.error("Load storage.js, connections.js and requests-service.js first.");
    return;
  }

  const $ = id => document.getElementById(id);

  const modal = $("requestModal");
  const form = $("requestForm");
  const message = $("requestMessage");
  const forWrapper = $("reqForWrapper");
  const forSelect = $("reqFor");
  const serviceSelect = $("reqService");
  const toast = $("toast");

  function today() {
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");
  }

  function showToast(key) {
    toast.textContent = t(key);
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3500);
  }

  function fillSeniors() {
    forSelect.replaceChildren();

    conn.getConnectedSeniors().forEach(senior => {
      const option = document.createElement("option");
      option.value = String(senior.email).toLowerCase().trim();
      option.textContent = senior.fullName;
      forSelect.appendChild(option);
    });

    // الأسرة والمرافق يختاروا مين، كبير السن طلبه لنفسه
    const type = String(conn.getCurrentAccountType() || "").toLowerCase();
    forWrapper.hidden = type === "senior" || forSelect.options.length <= 1;
  }
//ده الجديد
 function openModal(service) {

    if (!conn.getCurrentUser()) {
      const msg = t("svc.loginRequired");
      if (toast) {
        toast.textContent = msg;
        toast.classList.add("show");
        setTimeout(() => {
          toast.classList.remove("show");
          window.location.href = "login.html";
        }, 2000);
      } else {
        alert(msg);
        window.location.href = "login.html";
      }
      return;
    }

    fillSeniors();

    if (forSelect.options.length === 0) {
      showToast("svc.connectFirst");
      return;
    }

    form.reset();
    message.textContent = "";

    if (service) serviceSelect.value = service;

    $("reqDate").min = today();
    $("reqDate").value = today();

    modal.classList.add("show");
  }

  function closeModal() {
    modal.classList.remove("show");
  }

  document.querySelectorAll(".request-btn").forEach(button => {
    button.addEventListener("click", () => openModal(button.dataset.service));
  });

  $("closeRequestModal").addEventListener("click", closeModal);
  $("cancelRequestBtn").addEventListener("click", closeModal);

  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    try {
      requests.addRequest({
        service: serviceSelect.value,
        seniorEmail: forSelect.value,
        date: $("reqDate").value,
        time: $("reqTime").value,
        address: $("reqAddress").value,
        notes: $("reqNotes").value
      });

      closeModal();
      showToast("svc.sent");

    } catch (error) {
      // رسائل الـ service عبارة عن مفاتيح ترجمة
      message.textContent = t(error.message);
    }
  });
});