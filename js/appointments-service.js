
(function () {
  const storage = window.ElderCareStorage;
  const connections = window.ElderCareConnections;

  const LOGS_KEY = "elderCareAppointmentLogs";

  if (!storage || !connections) {
    console.error(
      "يجب تحميل storage.js و connections.js أولاً"
    );
    return;
  }

  // إنشاء ID فريد
  function createId() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }

    return "appointment_" +
      Date.now() + "_" +
      Math.random().toString(36).slice(2);
  }

  // سجل العمليات
  function getLogs() {
    try {
      return JSON.parse(
        localStorage.getItem(LOGS_KEY) || "[]"
      );
    } catch {
      return [];
    }
  }

  function saveLog(action, appointment, details = {}) {
    const logs = getLogs();

    logs.push({
      id: createId(),
      appointmentId: appointment.id,
      seniorEmail: appointment.seniorEmail,
      action,
      performedBy: connections.getCurrentEmail(),
      performedByRole: connections.getCurrentAccountType(),
      details,
      createdAt: new Date().toISOString()
    });

    localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  }

  // التحقق من الصلاحية
  function checkAccess(seniorEmail) {
    if (!connections.canManageAppointments(seniorEmail)) {
      throw new Error(
        "ليس لديك صلاحية التعامل مع مواعيد كبير السن."
      );
    }
  }

  // التحقق من صحة بيانات الموعد
  function validateAppointment(data) {
    if (!data.doctor?.trim()) {
      throw new Error("من فضلك أدخل اسم الطبيب.");
    }

    if (!data.date) {
      throw new Error("من فضلك اختر تاريخ الموعد.");
    }

    if (!data.time) {
      throw new Error("من فضلك اختر وقت الموعد.");
    }

    if (!["upcoming", "completed", "cancelled"].includes(
      data.status || "upcoming"
    )) {
      throw new Error("حالة الموعد غير صحيحة.");
    }
  }

  // جلب مواعيد كبير سن محدد
  function getSeniorAppointments(seniorEmail) {
    checkAccess(seniorEmail);

    return storage.getAppointments()
      .filter(appointment =>
        appointment.seniorEmail?.toLowerCase() ===
        seniorEmail.toLowerCase()
      );
  }

  // جلب كل المواعيد التي يستطيع المستخدم الوصول إليها
  function getMyAppointments() {
    const seniorEmails =
      connections.getConnectedSeniorEmails();

    return storage.getAppointments()
      .filter(appointment =>
        seniorEmails.includes(
          appointment.seniorEmail?.toLowerCase()
        )
      );
  }

  // إضافة موعد جديد
  function addAppointment(data) {
    const seniorEmail = data.seniorEmail?.toLowerCase().trim();

    if (!seniorEmail) {
      throw new Error("يجب تحديد كبير السن.");
    }

    checkAccess(seniorEmail);
    validateAppointment(data);

    const currentEmail = connections.getCurrentEmail();

    const appointment = {
      id: createId(),

      seniorEmail,

      doctor: data.doctor.trim(),
      specialty: data.specialty?.trim() || "",
      clinic: data.clinic?.trim() || "",

      date: data.date,
      time: data.time,

      type: data.type || "Check-up",
      location: data.location?.trim() || "",
      notes: data.notes?.trim() || "",

      status: data.status || "upcoming",
      attendance: "pending",

      createdBy: currentEmail,
      createdByRole: connections.getCurrentAccountType(),

      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),

      attendanceUpdatedBy: null,
      attendanceUpdatedAt: null
    };

    const appointments = storage.getAppointments();
    appointments.push(appointment);

    if (!storage.saveAppointments(appointments)) {
      throw new Error("تعذر حفظ الموعد.");
    }

    saveLog("appointment_created", appointment);

    return appointment;
  }

  // تعديل موعد
  function updateAppointment(appointmentId, changes) {
    const appointments = storage.getAppointments();

    const index = appointments.findIndex(
      appointment => appointment.id === appointmentId
    );

    if (index === -1) {
      throw new Error("الموعد غير موجود.");
    }

    const oldAppointment = appointments[index];

    checkAccess(oldAppointment.seniorEmail);

    // منع تغيير هوية صاحب الموعد وبيانات الإنشاء
    const allowedFields = [
      "doctor",
      "specialty",
      "clinic",
      "date",
      "time",
      "type",
      "location",
      "notes",
      "status"
    ];

    const safeChanges = {};

    allowedFields.forEach(field => {
      if (changes[field] !== undefined) {
        safeChanges[field] = changes[field];
      }
    });

    const updatedAppointment = {
      ...oldAppointment,
      ...safeChanges,
      updatedAt: new Date().toISOString()
    };

    validateAppointment(updatedAppointment);

    appointments[index] = updatedAppointment;

    if (!storage.saveAppointments(appointments)) {
      throw new Error("تعذر حفظ التعديلات.");
    }

    saveLog("appointment_updated", updatedAppointment, {
      changedFields: Object.keys(safeChanges)
    });

    return updatedAppointment;
  }

  // حذف موعد
  function deleteAppointment(appointmentId) {
    const appointments = storage.getAppointments();

    const appointment = appointments.find(
      item => item.id === appointmentId
    );

    if (!appointment) {
      throw new Error("الموعد غير موجود.");
    }

    checkAccess(appointment.seniorEmail);

    const updatedAppointments = appointments.filter(
      item => item.id !== appointmentId
    );

    if (!storage.saveAppointments(updatedAppointments)) {
      throw new Error("تعذر حذف الموعد.");
    }

    saveLog("appointment_deleted", appointment);

    return true;
  }

  // تسجيل حضور أو عدم حضور كبير السن
  function updateAttendance(appointmentId, attendance) {
    if (!["pending", "attended", "missed"].includes(attendance)) {
      throw new Error("قيمة الحضور غير صحيحة.");
    }

    const appointments = storage.getAppointments();

    const index = appointments.findIndex(
      item => item.id === appointmentId
    );

    if (index === -1) {
      throw new Error("الموعد غير موجود.");
    }

    const appointment = appointments[index];

    checkAccess(appointment.seniorEmail);

    if (appointment.status === "cancelled") {
      throw new Error(
        "لا يمكن تسجيل الحضور لموعد ملغي."
      );
    }

    const oldAttendance = appointment.attendance || "pending";

    appointments[index] = {
      ...appointment,
      attendance,
      attendanceUpdatedBy: connections.getCurrentEmail(),
      attendanceUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (!storage.saveAppointments(appointments)) {
      throw new Error("تعذر حفظ حالة الحضور.");
    }

    saveLog("attendance_updated", appointments[index], {
      previousAttendance: oldAttendance,
      newAttendance: attendance
    });

    return appointments[index];
  }

  // سجل التعديلات لموعد معين
  function getAppointmentLogs(appointmentId) {
    const appointment = storage.getAppointments().find(
      item => item.id === appointmentId
    );

    if (!appointment) {
      throw new Error("الموعد غير موجود.");
    }

    checkAccess(appointment.seniorEmail);

    return getLogs().filter(
      log => log.appointmentId === appointmentId
    );
  }

  // إتاحة الخدمات لباقي ملفات المشروع
  window.ElderCareAppointments = {
    getMyAppointments,
    getSeniorAppointments,
    addAppointment,
    updateAppointment,
    deleteAppointment,
    updateAttendance,
    getAppointmentLogs
  };
})();
