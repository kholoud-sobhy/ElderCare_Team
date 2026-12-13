// js/complaints-service.js
(function () {
  const C = window.ElderCareConnections;

  if (!C) {
    console.error("Load connections.js first.");
    return;
  }

  const DB_NAME = "eldercare-db";
  const STORE = "complaints";
  const CATEGORIES = ["health", "service", "app", "other"];
  const STATUSES = ["new", "reviewing", "resolved"];
  const MAX_BYTES = 3 * 1024 * 1024;

  function openDb() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = function () {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function run(mode, action) {
    return openDb().then(db => new Promise(function (resolve, reject) {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));

      transaction.oncomplete = () => resolve(request ? request.result : undefined);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    }));
  }

  function createId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : "complaint_" + Date.now() + "_" + Math.random().toString(36).slice(2);
  }

  function isAdmin() {
    return String(C.getCurrentAccountType() || "").toLowerCase() === "admin";
  }

  async function add(data) {
    const email = C.getCurrentEmail();

    if (!email) throw new Error("err.noAccess");
    if (!data.blob || !data.blob.size) throw new Error("complaint.errEmpty");
    if (data.blob.size > MAX_BYTES) throw new Error("complaint.errBig");

    const user = C.getCurrentUser() || {};

    const item = {
      id: createId(),
      createdBy: email,
      createdByName: String(user.fullName || ""),
      role: String(C.getCurrentAccountType() || ""),
      category: CATEGORIES.includes(data.category) ? data.category : "other",
      duration: Math.max(0, Math.round(Number(data.duration) || 0)),
      mime: data.blob.type || "audio/webm",
      audio: data.blob,
      status: "new",
      createdAt: new Date().toISOString()
    };

    await run("readwrite", store => store.add(item));
    return item;
  }

  async function getMine() {
    const email = C.getCurrentEmail();
    if (!email) return [];

    const all = await run("readonly", store => store.getAll());

    return all
      .filter(item => item.createdBy === email)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function getAllForAdmin() {
    if (!isAdmin()) throw new Error("err.noAccess");

    const all = await run("readonly", store => store.getAll());
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function setStatus(id, status) {
    if (!isAdmin()) throw new Error("err.noAccess");
    if (!STATUSES.includes(status)) throw new Error("err.service");

    const item = await run("readonly", store => store.get(id));

    if (!item) throw new Error("err.notFound");

    item.status = status;
    item.updatedAt = new Date().toISOString();

    await run("readwrite", store => store.put(item));
    return item;
  }

  window.ElderCareComplaints = { CATEGORIES, STATUSES, add, getMine, getAllForAdmin, setStatus };
})();