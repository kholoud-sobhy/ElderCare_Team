
(function () {
  const APPOINTMENTS_KEY = "elderCareAppointments";
  const MIGRATION_KEY = "elderCareAppointmentsMigrationV1";
  const LEGACY_PREFIX = "elderCareAppointments_";

  function read(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Error writing ${key}:`, error);
      return false;
    }
  }

  function getAppointments() {
    return read(APPOINTMENTS_KEY, []);
  }

  function saveAppointments(appointments) {
    return write(APPOINTMENTS_KEY, appointments);
  }

  // ترحيل المواعيد القديمة إلى مفتاح موحد
  function migrateAppointments() {
    if (localStorage.getItem(MIGRATION_KEY) === "done") {
      return;
    }

    const appointments = getAppointments();
    const migrated = [...appointments];
    const existingIds = new Set(
      migrated.map(item => String(item.id))
    );

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);

      if (!key || !key.startsWith(LEGACY_PREFIX)) {
        continue;
      }

      const seniorEmail = key.substring(LEGACY_PREFIX.length);
      const oldAppointments = read(key, []);

      if (!Array.isArray(oldAppointments)) {
        continue;
      }

      oldAppointments.forEach(appointment => {
        const id = appointment.id || (
          "legacy_" + Date.now() + "_" + Math.random()
        );

        if (existingIds.has(String(id))) {
          return;
        }

        migrated.push({
          ...appointment,
          id,
          seniorEmail:
            appointment.seniorEmail || seniorEmail,
          attendance:
            appointment.attendance || "pending",
          createdBy:
            appointment.createdBy || null,
          createdByRole:
            appointment.createdByRole || null,
          updatedAt:
            appointment.updatedAt ||
            appointment.createdAt ||
            new Date().toISOString(),
          attendanceUpdatedBy:
            appointment.attendanceUpdatedBy || null,
          attendanceUpdatedAt:
            appointment.attendanceUpdatedAt || null
        });

        existingIds.add(String(id));
      });
    }

    if (saveAppointments(migrated)) {
      localStorage.setItem(MIGRATION_KEY, "done");
    }
  }

  // تشغيل الترحيل عند تحميل الملف
  migrateAppointments();

  window.ElderCareStorage = {
    read,
    write,
    getAppointments,
    saveAppointments,
    migrateAppointments
  };
})();
