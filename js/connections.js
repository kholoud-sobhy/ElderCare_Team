
(function () {
  const CONNECTIONS_KEY = "elderCareFamilyConnections";
  const USERS_KEY = "elderCareUsers";
  const CURRENT_USER_KEY = "currentUser";

  // قراءة البيانات من LocalStorage
  function readStorage(key, fallback = []) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return fallback;
    }
  }

  // المستخدم الحالي
  function getCurrentUser() {
    return readStorage(CURRENT_USER_KEY, null);
  }

  function getCurrentEmail() {
    const user = getCurrentUser();

    return user?.email
      ? user.email.toLowerCase().trim()
      : null;
  }

  function getCurrentAccountType() {
    const user = getCurrentUser();

    return user?.accountType || user?.type || null;
  }

  // جميع العلاقات
  function getAllConnections() {
    const connections = readStorage(CONNECTIONS_KEY, []);

    if (!Array.isArray(connections)) {
      return [];
    }

    return connections
      .map(connection => {
        const memberEmail =
          connection.memberEmail ||
          connection.familyEmail ||
          null;

        return {
          ...connection,

          seniorEmail: connection.seniorEmail
            ? connection.seniorEmail.toLowerCase().trim()
            : null,

          memberEmail: memberEmail
            ? memberEmail.toLowerCase().trim()
            : null,

          memberType:
            connection.memberType || "family"
        };
      })
      .filter(connection =>
        connection.seniorEmail &&
        connection.memberEmail
      );
  }

  // التحقق من ارتباط المستخدم بكبير السن
  function isConnectedToSenior(seniorEmail) {
    const currentEmail = getCurrentEmail();
    const accountType = getCurrentAccountType();

    if (!currentEmail || !seniorEmail) {
      return false;
    }

    const normalizedSeniorEmail =
      seniorEmail.toLowerCase().trim();

    // كبير السن يستطيع الوصول لجدوله الخاص فقط
    if (accountType === "senior") {
      return currentEmail === normalizedSeniorEmail;
    }

    return getAllConnections().some(connection =>
      connection.seniorEmail === normalizedSeniorEmail &&
      connection.memberEmail === currentEmail
    );
  }

  // إرجاع كبار السن المرتبطين بالمستخدم الحالي
  function getConnectedSeniorEmails() {
    const currentEmail = getCurrentEmail();
    const accountType = getCurrentAccountType();

    if (!currentEmail) {
      return [];
    }

    if (accountType === "senior") {
      return [currentEmail];
    }

    const connections = getAllConnections();

    return [
      ...new Set(
        connections
          .filter(connection =>
            connection.memberEmail === currentEmail
          )
          .map(connection => connection.seniorEmail)
      )
    ];
  }

  // إرجاع الأشخاص المرتبطين بكبير سن معين
  function getConnectedMembers(seniorEmail) {
    if (!isConnectedToSenior(seniorEmail)) {
      return [];
    }

    const normalizedEmail =
      seniorEmail.toLowerCase().trim();

    return getAllConnections()
      .filter(connection =>
        connection.seniorEmail === normalizedEmail
      )
      .map(connection => ({
        email: connection.memberEmail,
        type: connection.memberType
      }));
  }

  // بيانات كبار السن المرتبطين بالمستخدم
  function getConnectedSeniors() {
    const seniorEmails = getConnectedSeniorEmails();
    const users = readStorage(USERS_KEY, []);

    if (!Array.isArray(users)) {
      return [];
    }

    return users.filter(user =>
      seniorEmails.includes(
        (user.email || "").toLowerCase().trim()
      )
    );
  }

  // التحقق من صلاحية تنفيذ عملية على موعد
  function canManageAppointments(seniorEmail) {
    return isConnectedToSenior(seniorEmail);
  }

  // إتاحة الدوال لباقي ملفات المشروع
  window.ElderCareConnections = {
    getCurrentUser,
    getCurrentEmail,
    getCurrentAccountType,
    getAllConnections,
    getConnectedSeniorEmails,
    getConnectedSeniors,
    getConnectedMembers,
    isConnectedToSenior,
    canManageAppointments
  };
})();
