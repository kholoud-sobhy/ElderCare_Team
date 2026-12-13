// js/requests-service.js
  const SERVICE_KEYS = {
    "home-nursing": "svc.homeNursing", "med-delivery": "svc.medDelivery",
    "doctor-visit": "svc.doctorVisit", "physio": "svc.physio",
    "lab-tests": "svc.lab", "companion": "svc.companion"
  };
(function () {
  const S = window.ElderCareStorage;
  const C = window.ElderCareConnections;

  if (!S || !C) {
    console.error("Load storage.js and connections.js first.");
    return;
  }

  const KEY = "elderCareServiceRequests";

  const SERVICES = [
    "home-nursing", "med-delivery", "doctor-visit",
    "physio", "lab-tests", "companion"
  ];

  const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

  function createId() {
    return window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : "req_" + Date.now() + "_" + Math.random().toString(36).slice(2);
  }

  function today() {
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");
  }

  function getAll() {
    const list = S.read(KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function checkAccess(seniorEmail) {
    if (!C.canManageAppointments(seniorEmail)) {
      throw new Error("err.noAccess");
    }
  }

  // كل طلبات كبار السن المسموح للمستخدم الحالي يشوفهم
  function getMyRequests() {
    const emails = C.getConnectedSeniorEmails();
    return getAll().filter(r => emails.includes(r.seniorEmail));
  }

  function addRequest(data) {
    const seniorEmail = String(data.seniorEmail || "").toLowerCase().trim();

    if (!seniorEmail) throw new Error("err.noAccess");
    checkAccess(seniorEmail);

    if (!SERVICES.includes(data.service)) throw new Error("err.service");
    if (!data.date) throw new Error("err.date");
    if (data.date < today()) throw new Error("err.pastDate");
    if (!data.time) throw new Error("err.time");
    if (!data.address?.trim()) throw new Error("err.address");

    const request = {
      id: createId(),
      service: data.service,
      seniorEmail,
      date: data.date,
      time: data.time,
      address: data.address.trim(),
      notes: data.notes?.trim() || "",
      status: "pending",
      createdBy: C.getCurrentEmail(),
      createdByRole: C.getCurrentAccountType(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const list = getAll();
    list.push(request);

    if (!S.write(KEY, list)) throw new Error("err.save");

    return request;
  }

  function cancelRequest(id) {
    const list = getAll();
    const index = list.findIndex(r => r.id === id);

    if (index === -1) throw new Error("err.notFound");

    checkAccess(list[index].seniorEmail);

    list[index] = {
      ...list[index],
      status: "cancelled",
      updatedAt: new Date().toISOString()
    };

    if (!S.write(KEY, list)) throw new Error("err.save");

    return list[index];
  }

    function isAdmin() {
    return String(C.getCurrentAccountType() || "").toLowerCase() === "admin";
  }

  // كل الطلبات (للـ Admin بس)
  function getAllForAdmin() {
    if (!isAdmin()) throw new Error("err.noAccess");
    return getAll();
  }

  // تغيير حالة طلب (للـ Admin بس) وإبلاغ صاحب الطلب والعائلة
  function setStatus(id, status) {
    if (!isAdmin()) throw new Error("err.noAccess");
    if (!STATUSES.includes(status)) throw new Error("err.service");

    const list = getAll();
    const index = list.findIndex(r => r.id === id);

    if (index === -1) throw new Error("err.notFound");

    list[index] = {
      ...list[index],
      status,
      updatedAt: new Date().toISOString()
    };

    if (!S.write(KEY, list)) throw new Error("err.save");

    try {
      window.ElderCareNotifications?.addSystem({
        seniorEmail: list[index].seniorEmail,
        type: "request",
        titleKey: "notif.status.t",
        bodyKey: "notif.status.b",
        params: {
          serviceKey: SERVICE_KEYS[list[index].service] || "svc.title",
          statusKey: "req.status." + status
        }
      });
    } catch (error) {
      console.error(error);
    }

    return list[index];
  }
  window.ElderCareRequests = {
    SERVICES, STATUSES, getMyRequests, addRequest, cancelRequest
  };
})();