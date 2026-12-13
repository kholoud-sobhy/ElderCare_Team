// js/notifications-service.js
(function () {
  const S = window.ElderCareStorage;
  const C = window.ElderCareConnections;

  if (!S || !C) {
    console.error("Load storage.js and connections.js first.");
    return;
  }

  const KEY = "elderCareNotifications";
  const TYPES = ["sos", "medication", "appointment", "request", "family", "system"];

  const t = key =>
    window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;

  function createId() {
    return window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : "notif_" + Date.now() + "_" + Math.random().toString(36).slice(2);
  }

  function getAll() {
    const list = S.read(KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function me() {
    return C.getCurrentEmail();
  }

  function broadcast() {
    document.dispatchEvent(new Event("eldercare:notifications"));
  }

  // إضافة إشعار (لازم المستخدم يكون مربوط بكبير السن أو هو نفسه)
  function add(data) {
    const seniorEmail = String(data.seniorEmail || "").toLowerCase().trim();

    if (!seniorEmail || !C.isConnectedToSenior(seniorEmail)) {
      throw new Error("err.noAccess");
    }

    let location = null;

    if (
      data.location &&
      Number.isFinite(Number(data.location.lat)) &&
      Number.isFinite(Number(data.location.lng))
    ) {
      location = {
        lat: Number(data.location.lat),
        lng: Number(data.location.lng)
      };
    }

    const item = {
      id: createId(),
      seniorEmail,
      type: TYPES.includes(data.type) ? data.type : "system",
      titleKey: String(data.titleKey || ""),
      bodyKey: String(data.bodyKey || ""),
      params: data.params && typeof data.params === "object" ? data.params : {},
      location,
      createdBy: me(),
      createdAt: new Date().toISOString(),
      readBy: [me()]          // اللي عمله يعتبر قرأه
    };

    const list = getAll();
    list.push(item);

    if (!S.write(KEY, list)) throw new Error("err.save");

    broadcast();
    return item;
  }
    // إشعار من النظام (Admin فقط)
  function addSystem(data) {
    const type = String(C.getCurrentAccountType() || "").toLowerCase();

    if (type !== "admin") throw new Error("err.noAccess");

    const seniorEmail = String(data.seniorEmail || "").toLowerCase().trim();
    if (!seniorEmail) throw new Error("err.noAccess");

    const item = {
      id: createId(),
      seniorEmail,
      type: TYPES.includes(data.type) ? data.type : "system",
      titleKey: String(data.titleKey || ""),
      bodyKey: String(data.bodyKey || ""),
      params: data.params && typeof data.params === "object" ? data.params : {},
      location: null,
      createdBy: me(),
      createdAt: new Date().toISOString(),
      readBy: []
    };

    const list = getAll();
    list.push(item);

    if (!S.write(KEY, list)) throw new Error("err.save");

    broadcast();
    return item;
  }

  // الإشعارات اللي المستخدم الحالي مسموح له يشوفها
  function getMine() {
    return getAll()
      .filter(item => C.isConnectedToSenior(item.seniorEmail))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  function isUnread(item) {
    return !(item.readBy || []).includes(me());
  }

  function unreadCount() {
    return getMine().filter(isUnread).length;
  }

  function markRead(id) {
    const list = getAll();
    const item = list.find(entry => entry.id === id);

    if (!item || !C.isConnectedToSenior(item.seniorEmail)) return;

    item.readBy = item.readBy || [];

    if (!item.readBy.includes(me())) {
      item.readBy.push(me());
      S.write(KEY, list);
      broadcast();
    }
  }

  function markAllRead() {
    const list = getAll();
    let changed = false;

    list.forEach(item => {
      if (!C.isConnectedToSenior(item.seniorEmail)) return;

      item.readBy = item.readBy || [];

      if (!item.readBy.includes(me())) {
        item.readBy.push(me());
        changed = true;
      }
    });

    if (changed) {
      S.write(KEY, list);
      broadcast();
    }
  }

  // تحويل مفاتيح الترجمة والمتغيرات لنص جاهز (يتحط بـ textContent فقط)
  function describe(item) {
    let body = t(item.bodyKey);

    Object.entries(item.params || {}).forEach(([key, value]) => {
      const isKey = key.endsWith("Key");
      const name = isKey ? key.slice(0, -3) : key;

      body = body
        .split("{" + name + "}")
        .join(isKey ? t(String(value)) : String(value));
    });

    return { title: t(item.titleKey), body };
  }

  function mapUrl(item) {
    if (!item.location) return null;

    return "https://www.google.com/maps?q=" +
      item.location.lat + "," + item.location.lng;
  }

  // يشتغل لما الإشعارات تتغير (نفس التاب أو تاب تاني)
  function onChange(callback) {
    document.addEventListener("eldercare:notifications", callback);

    window.addEventListener("storage", event => {
      if (event.key === KEY) callback();
    });
  }

  window.ElderCareNotifications = {
    add, getMine, isUnread, unreadCount,
    markRead, markAllRead, describe, mapUrl, onChange, me
  };
})();