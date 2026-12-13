// js/appointments.js
document.addEventListener("DOMContentLoaded", function () {

    const service = window.ElderCareAppointments;
    const connections = window.ElderCareConnections;

    if (!service || !connections) {
        console.error("Load storage.js, connections.js and appointments-service.js first.");
        return;
    }

    const t = key =>
        window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;

    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar"
            ? "ar-EG"
            : "en-US";

    // =====================================
    // 1. CURRENT USER
    // =====================================

    const currentUser = connections.getCurrentUser();
    const currentEmail = connections.getCurrentEmail();
    const accountType = String(
        connections.getCurrentAccountType() || ""
    ).toLowerCase().trim();

    if (!currentUser || !currentEmail) {
        window.location.replace("login.html");
        return;
    }

    // =====================================
    // 2. ELEMENTS
    // =====================================

    const $ = id => document.getElementById(id);

    const ownerWrapper = $("ownerWrapper");
    const ownerSelect = $("ownerSelect");
    const appointmentsList = $("appointmentsList");
    const emptyState = $("emptyState");
    const modal = $("appointmentModal");
    const form = $("appointmentForm");
    const searchInput = $("searchInput");
    const statusFilter = $("statusFilter");
    const sortFilter = $("sortFilter");
    const formMessage = $("formMessage");

    let selectedSeniorEmail = null;
    let appointments = [];
    let editingId = null;

    // =====================================
    // 3. USER INFO
    // =====================================

    const fullName = String(currentUser.fullName || "User");

    $("topUserName").textContent = fullName;
    $("topUserType").textContent = accountType;
    $("userAvatar").textContent = fullName.charAt(0).toUpperCase();

    // =====================================
    // 4. DATE HELPERS
    // =====================================

    function getToday() {
        const now = new Date();

        return [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");
    }

    function formatDate(date) {
        const d = new Date(date + "T12:00:00");

        return {
            day: d.getDate(),
            month: d.toLocaleString(locale(), { month: "short" })
        };
    }

    function formatTime(time) {
        const [hours, minutes] = time.split(":");
        const date = new Date();

        date.setHours(Number(hours), Number(minutes));

        return date.toLocaleTimeString(locale(), {
            hour: "numeric",
            minute: "2-digit"
        });
    }

    // =====================================
    // 5. SENIOR SELECTOR
    // =====================================

    function updateOwnerSelector() {

        const seniors = connections.getConnectedSeniors();

        ownerSelect.replaceChildren();

        seniors.forEach(senior => {
            const option = document.createElement("option");

            option.value = String(senior.email).toLowerCase().trim();
            option.textContent = senior.fullName;

            ownerSelect.appendChild(option);
        });

        if (seniors.length === 0) {
            selectedSeniorEmail = null;
            ownerWrapper.hidden = true;
            appointments = [];
            renderAppointments();
            return;
        }

        ownerWrapper.hidden = seniors.length <= 1;

        const stillValid = Array.from(ownerSelect.options)
            .some(option => option.value === selectedSeniorEmail);

        const email = stillValid
            ? selectedSeniorEmail
            : ownerSelect.options[0].value;

        ownerSelect.value = email;

        loadAppointments(email);
    }

    ownerSelect.addEventListener("change", function () {
        loadAppointments(ownerSelect.value);
    });

    // =====================================
    // 6. LOAD (من الـ service مع فحص الصلاحيات)
    // =====================================

    function loadAppointments(email) {

        selectedSeniorEmail = email;

        try {
            appointments = service.getSeniorAppointments(email);
        } catch (error) {
            console.error(error);
            appointments = [];
        }

        renderAppointments();
    }

    // =====================================
    // 7. STATISTICS
    // =====================================

    function updateStatistics() {

        const today = getToday();

        $("upcomingCount").textContent = appointments.filter(item =>
            item.status === "upcoming" && item.date >= today
        ).length;

        $("completedCount").textContent = appointments.filter(item =>
            item.status === "completed"
        ).length;

        $("cancelledCount").textContent = appointments.filter(item =>
            item.status === "cancelled"
        ).length;

        $("totalCount").textContent = appointments.length;
    }

    // =====================================
    // 8. RENDER
    // =====================================

    function renderAppointments() {

        appointmentsList.replaceChildren();

        updateStatistics();

        const search = searchInput.value.toLowerCase().trim();
        const selectedStatus = statusFilter.value;

        const filtered = appointments.filter(item => {

            const matchesSearch = [
                item.doctor,
                item.specialty,
                item.clinic,
                item.location,
                item.type
            ].some(value =>
                String(value || "").toLowerCase().includes(search)
            );

            const matchesStatus =
                selectedStatus === "all" ||
                item.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        filtered.sort((a, b) => {
            const first = a.date + "T" + a.time;
            const second = b.date + "T" + b.time;

            return sortFilter.value === "newest"
                ? second.localeCompare(first)
                : first.localeCompare(second);
        });

        $("appointmentTotal").textContent =
            filtered.length + " " +
            t(filtered.length === 1 ? "app.one" : "app.many");

        emptyState.hidden = filtered.length !== 0;
        appointmentsList.hidden = filtered.length === 0;

        filtered.forEach(item => {

            const date = formatDate(item.date);

            const card = document.createElement("article");
            card.className = "appointment-card";

            // Date box
            const dateBox = document.createElement("div");
            dateBox.className = "date-box";

            const day = document.createElement("strong");
            day.textContent = date.day;

            const month = document.createElement("span");
            month.textContent = date.month;

            dateBox.append(day, month);

            // Info
            const info = document.createElement("div");
            info.className = "appointment-info";

            const doctor = document.createElement("h3");
            doctor.textContent = item.doctor;

            const specialty = document.createElement("p");
            specialty.textContent = item.specialty;

            const clinic = document.createElement("p");
            clinic.textContent = "⌖ " + item.clinic;

            const meta = document.createElement("div");
            meta.className = "appointment-meta";

            const timeTag = document.createElement("span");
            timeTag.className = "meta-tag";
            timeTag.textContent = "◷ " + formatTime(item.time);

            const typeTag = document.createElement("span");
            typeTag.className = "meta-tag";
            typeTag.textContent = item.type;

            meta.append(timeTag, typeTag);
            info.append(doctor, specialty, clinic, meta);

            if (item.location) {
                const address = document.createElement("p");
                address.textContent = t("app.address") + " " + item.location;
                info.appendChild(address);
            }

            // Actions
            const actions = document.createElement("div");
            actions.className = "card-actions";

            const status = document.createElement("span");
            status.className = "status " + item.status;
            status.textContent = t("status." + item.status);

            const buttons = document.createElement("div");
            buttons.className = "action-buttons";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = t("app.edit");
            editButton.addEventListener("click", () => openModal(item.id));

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-btn";
            deleteButton.textContent = t("common.delete");

            deleteButton.addEventListener("click", () => {

                if (!confirm(t("app.confirmDelete"))) return;

                try {
                    service.deleteAppointment(item.id);
                    loadAppointments(selectedSeniorEmail);
                } catch (error) {
                    alert(error.message);
                }
            });

            buttons.append(editButton, deleteButton);
            actions.append(status, buttons);

            card.append(dateBox, info, actions);
            appointmentsList.appendChild(card);
        });
    }

    // =====================================
    // 9. MODAL
    // =====================================

    function openModal(id = null) {

        if (!selectedSeniorEmail) {
            alert(t("app.connectFirst"));
            return;
        }

        form.reset();
        editingId = id;
        formMessage.textContent = "";

        const modalTitle = $("modalTitle");
        const saveButton = $("saveAppointmentBtn");

        if (id) {
            const item = appointments.find(a => a.id === id);
            if (!item) return;

            modalTitle.textContent = t("app.editTitle");
            saveButton.textContent = t("app.update");

            $("doctorName").value = item.doctor || "";
            $("specialty").value = item.specialty || "";
            $("clinicName").value = item.clinic || "";
            $("appointmentDate").value = item.date || "";
            $("appointmentTime").value = item.time || "";
            $("appointmentType").value = item.type || "Check-up";
            $("appointmentStatus").value = item.status || "upcoming";
            $("appointmentLocation").value = item.location || "";
            $("appointmentNotes").value = item.notes || "";

        } else {
            modalTitle.textContent = t("app.new");
            saveButton.textContent = t("app.save");
            $("appointmentDate").value = getToday();
        }

        modal.classList.add("show");
    }

    function closeModal() {
        modal.classList.remove("show");
        editingId = null;
    }

    $("addAppointmentBtn").addEventListener("click", () => openModal());
    $("emptyAddBtn").addEventListener("click", () => openModal());
    $("closeModalBtn").addEventListener("click", closeModal);
    $("cancelModalBtn").addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    // =====================================
    // 10. SAVE (add / update عن طريق الـ service)
    // =====================================

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        if (!selectedSeniorEmail) return;

        const data = {
            doctor: $("doctorName").value.trim(),
            specialty: $("specialty").value.trim(),
            clinic: $("clinicName").value.trim(),
            date: $("appointmentDate").value,
            time: $("appointmentTime").value,
            type: $("appointmentType").value,
            status: $("appointmentStatus").value,
            location: $("appointmentLocation").value.trim(),
            notes: $("appointmentNotes").value.trim()
        };

        if (!data.doctor || !data.specialty || !data.clinic ||
            !data.date || !data.time) {
            formMessage.textContent = t("app.required");
            return;
        }

        if (data.date < getToday() && data.status === "upcoming") {
            formMessage.textContent = t("app.pastUpcoming");
            return;
        }

        try {
            if (editingId) {
                service.updateAppointment(editingId, data);
            } else {
                service.addAppointment({
                    ...data,
                    seniorEmail: selectedSeniorEmail
                });
            }

            loadAppointments(selectedSeniorEmail);
            closeModal();

        } catch (error) {
            formMessage.textContent = error.message;
        }
    });

    // =====================================
    // 11. FILTERS + LANGUAGE
    // =====================================

    searchInput.addEventListener("input", renderAppointments);
    statusFilter.addEventListener("change", renderAppointments);
    sortFilter.addEventListener("change", renderAppointments);

    document.addEventListener("languagechange", renderAppointments);

    // =====================================
    // 12. INIT
    // =====================================

    updateOwnerSelector();
});