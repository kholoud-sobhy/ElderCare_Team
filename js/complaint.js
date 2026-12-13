document.addEventListener("DOMContentLoaded", function () {

    const svc = window.ElderCareComplaints;
    const conn = window.ElderCareConnections;

    if (!svc || !conn) {
        console.error("Load connections.js and complaints-service.js first.");
        return;
    }

    const t = key => window.ElderCareI18n ? window.ElderCareI18n.t(key) : key;
    const $ = id => document.getElementById(id);
    const locale = () =>
        window.ElderCareI18n && window.ElderCareI18n.lang === "ar" ? "ar-EG" : "en-US";
    const speak = text => { if (window.ElderCareAccess) window.ElderCareAccess.speak(text); };

    const user = conn.getCurrentUser();

    if (!user) {
        window.location.replace("login.html");
        return;
    }

    const accountType = String(conn.getCurrentAccountType() || "").toLowerCase();
    const fullName = String(user.fullName || "User");

    const ICONS = { health: "🩺", service: "🛎️", app: "📱", other: "💬" };
    const MAX_SECONDS = 60;

    // كبير السن يرجع لصفحته هو
    if (accountType === "senior") {
        $("backLink").href = "senior.html";
        $("homeLink").href = "senior.html";
    }

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function updateUserInfo() {
        $("topUserName").textContent = fullName;
        $("userAvatar").textContent = fullName.charAt(0).toUpperCase();

        const key = "role." + accountType;
        $("topUserType").textContent = t(key) === key ? accountType : t(key);
    }

    // =====================================
    // حالة التسجيل
    // =====================================
    let category = "other";
    let recorder = null;
    let stream = null;
    let chunks = [];
    let blob = null;
    let startedAt = 0;
    let tick = null;
    let previewUrl = null;
    let listUrls = [];

    const recorderBox = $("cpRecorder");
    const recordBlock = $("cpRecordBlock");
    const reviewBlock = $("cpReview");
    const doneBlock = $("cpDone");
    const stateText = $("cpState");

    function setState(key, isError) {
        stateText.textContent = t(key);
        stateText.dataset.key = key;
        stateText.classList.toggle("error", Boolean(isError));
        if (isError) speak(t(key));
    }

    function formatTimer(seconds) {
        return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    }

    function pickMime() {
        if (typeof MediaRecorder === "undefined") return null;

        const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
        const found = types.find(type => MediaRecorder.isTypeSupported(type));

        return found === undefined ? "" : found;
    }

    function stopTracks() {
        if (stream) stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    function stopRecording() {
        clearInterval(tick);
        tick = null;

        if (recorder && recorder.state === "recording") recorder.stop();
    }

    async function startRecording() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
            setState("complaint.err.unsupported", true);
            return;
        }

        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (error) {
            setState("complaint.err.denied", true);
            return;
        }

        const mime = pickMime();

        recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
        chunks = [];

        recorder.ondataavailable = event => { if (event.data && event.data.size) chunks.push(event.data); };
        recorder.onstop = onRecorded;

        recorder.start();
        startedAt = Date.now();

        recorderBox.classList.add("recording");
        $("cpMicIcon").textContent = "⏹️";
        $("cpMic").setAttribute("aria-label", t("complaint.stopLabel"));
        $("cpTimer").textContent = "0:00";
        setState("complaint.state.rec", false);
        speak(t("complaint.state.rec"));

        tick = setInterval(function () {
            const seconds = Math.floor((Date.now() - startedAt) / 1000);

            $("cpTimer").textContent = formatTimer(seconds);

            if (seconds >= MAX_SECONDS) stopRecording();
        }, 250);
    }

    function onRecorded() {
        recorderBox.classList.remove("recording");
        $("cpMicIcon").textContent = "🎤";
        $("cpMic").setAttribute("aria-label", t("complaint.micLabel"));

        stopTracks();

        blob = new Blob(chunks, { type: (recorder && recorder.mimeType) || "audio/webm" });

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(blob);

        $("cpAudio").src = previewUrl;
        $("cpError").textContent = "";

        recordBlock.hidden = true;
        reviewBlock.hidden = false;

        speak(t("complaint.review"));
    }

    function resetToIdle() {
        blob = null;
        chunks = [];
        reviewBlock.hidden = true;
        doneBlock.hidden = true;
        recordBlock.hidden = false;
        $("cpTimer").textContent = "0:00";
        setState("complaint.state.idle", false);
    }

    $("cpMic").addEventListener("click", function () {
        if (recorder && recorder.state === "recording") stopRecording();
        else startRecording();
    });

    $("cpRedo").addEventListener("click", resetToIdle);
    $("cpAgain").addEventListener("click", resetToIdle);

    $("cpSend").addEventListener("click", async function () {
        const button = $("cpSend");

        button.disabled = true;
        $("cpError").textContent = "";

        try {
            await svc.add({
                blob: blob,
                category: category,
                duration: Math.round((Date.now() - startedAt) / 1000)
            });

            reviewBlock.hidden = true;
            doneBlock.hidden = false;
            speak(t("complaint.sent"));

            renderList();

        } catch (error) {
            $("cpError").textContent = t(error.message);
        }

        button.disabled = false;
    });

    // اختيار الموضوع
    document.querySelectorAll(".cp-cat").forEach(function (button) {
        button.addEventListener("click", function () {
            category = button.dataset.cat;

            document.querySelectorAll(".cp-cat").forEach(item => {
                item.setAttribute("aria-pressed", String(item === button));
            });
        });
    });

    // =====================================
    // شكاواي
    // =====================================
    async function renderList() {
        const list = $("cpList");

        listUrls.forEach(url => URL.revokeObjectURL(url));
        listUrls = [];

        list.replaceChildren();

        let items = [];

        try {
            items = await svc.getMine();
        } catch (error) {
            console.error(error);
        }

        if (items.length === 0) {
            list.appendChild(el("p", "contacts-empty", t("complaint.empty")));
            return;
        }

        items.forEach(function (item) {
            const card = el("article", "appointment-card cp-item");

            const box = el("div", "date-box");
            box.appendChild(el("strong", "", ICONS[item.category] || "💬"));
            box.appendChild(el("span", "", t("complaint.c." + item.category)));

            const info = el("div", "appointment-info");
            info.appendChild(el("p", "", new Date(item.createdAt).toLocaleString(locale(), {
                dateStyle: "medium", timeStyle: "short"
            })));

            const audio = document.createElement("audio");
            audio.controls = true;

            const url = URL.createObjectURL(item.audio);
            listUrls.push(url);
            audio.src = url;

            info.appendChild(audio);

            const actions = el("div", "card-actions");
            actions.appendChild(el("span", "status " + item.status, t("complaint.status." + item.status)));

            card.append(box, info, actions);
            list.appendChild(card);
        });
    }

    document.addEventListener("languagechange", function () {
        updateUserInfo();
        renderList();

        if (stateText.dataset.key) stateText.textContent = t(stateText.dataset.key);
    });

    updateUserInfo();
    renderList();
});