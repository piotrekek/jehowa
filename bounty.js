(function () {
  const MISSION_TASKS = [
    "Podejdź na 5 metrów, spójrz wymownie na zegarek i nagraj głosówkę z krótkim raportem terenowym z miejsca.",
    "Nagraj 10-sekundową głosówkę w stylu komentatora sportowego, opisując aktualne ustawienie stojaka na rewirze.",
    "Zrób płynne ujęcie wideo z okolicy punktu (min. 5 sekund), pokazując orientacyjne miejsce i liczbę osób.",
    "Zapytaj uprzejmie o godzinę albo drogę na najbliższy przystanek i opowiedz o reakcji na krótkiej głosówce.",
    "Nagraj komentarz głosem lektora z programu przyrodniczego, opisując punkt z bezpiecznej odległości.",
    "Weź jedną ulotkę, podziękuj kulturalnie i wrzuć krótkie wideo lub zdjęcie z jej oceną.",
    "Przejdź obok punktu utrzymując pełną powagę, po czym nagraj głosówkę ze swoją oceną sytuacji.",
    "Nagraj 15-sekundowe wideo z odległości, zliczając ile osób przechodzi obok stojaka bez zatrzymania.",
    "Zapytaj o najciekawszy artykuł w aktualnym wydaniu i podsumuj odpowiedź w 10-sekundowej głosówce.",
    "Wykonaj estetyczne ujęcie punktu z dwóch różnych perspektyw na krótkim filmie."
  ];

  const WHEEL_PALETTE = [
    ["#1e3a8a", "#2563eb"],
    ["#4c1d95", "#7c3aed"],
    ["#065f46", "#10b981"],
    ["#78350f", "#d97706"],
    ["#881337", "#e11d48"],
    ["#0c4a6e", "#0284c7"],
    ["#3b0764", "#9333ea"],
    ["#14532d", "#16a34a"],
    ["#7c2d12", "#ea580c"],
    ["#500724", "#db2777"]
  ];

  const MAX_MEDIA_BYTES = 6 * 1024 * 1024;

  const bountyConfirmModal = document.getElementById("bounty-confirm-modal");
  const bountyConfirmSpotEl = document.getElementById("bounty-confirm-spot");
  const bountyDistBox = document.getElementById("bounty-dist-box");
  const bountySimBtn = document.getElementById("bounty-sim-btn");
  const bountyConfirmCancelBtn = document.getElementById("bounty-confirm-cancel");
  const bountyConfirmAcceptBtn = document.getElementById("bounty-confirm-accept");

  const bountyModal = document.getElementById("bounty-modal");
  const wheelCabinet = document.querySelector(".wheel-cabinet");
  const wheelWrapper = document.getElementById("wheel-click-area");
  const wheelCanvas = document.getElementById("wheel-canvas");
  const wheelCtx = wheelCanvas.getContext("2d");
  const wheelPointer = document.getElementById("wheel-pointer");
  const wheelLedRing = document.getElementById("wheel-led-ring");
  const wheelSpinBtn = document.getElementById("wheel-spin-btn");
  const wheelStatusText = document.getElementById("wheel-status-text");

  const activeBar = document.getElementById("active-mission-bar");
  const activeCountdown = document.getElementById("active-mission-countdown");
  const activeLabel = document.getElementById("active-mission-label");
  const openEvidenceBtn = document.getElementById("open-evidence-btn");

  const evidenceModal = document.getElementById("evidence-modal");
  const evidenceTimerEl = document.getElementById("evidence-timer");
  const evidenceEloInfo = document.getElementById("evidence-elo-info");
  const evVideoInput = document.getElementById("ev-video-input");
  const evAudioInput = document.getElementById("ev-audio-input");
  const evPhotoInput = document.getElementById("ev-photo-input");
  const evRecordBtn = document.getElementById("ev-record-audio-btn");
  const evSubmitBtn = document.getElementById("ev-submit-btn");

  const stageTimerIds = [
    "bounty-poster-timer",
    "bounty-wheel-timer",
    "bounty-dock-timer",
    "bounty-reveal-timer"
  ];

  let pendingConfirmSpot = null;
  let currentStageId = "bstage-poster";
  let wheelAngle = 0;
  let isWheelSpinning = false;
  let drawnTaskIndex = 0;
  let audioCtx = null;

  let evidenceDraft = { video: null, audio: null, photo: null };
  let mediaRecorder = null;
  let recChunks = [];
  let isRecording = false;
  let timerInterval = null;
  let penaltyInFlight = false;

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function buildLedRing() {
    if (!wheelLedRing || wheelLedRing.children.length > 0) return;
    const count = 24;
    const radiusPct = 48.2;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const xPct = 50 + Math.cos(angle) * radiusPct;
      const yPct = 50 + Math.sin(angle) * radiusPct;
      const dot = document.createElement("div");
      dot.className = "wheel-led";
      dot.style.left = `${xPct.toFixed(2)}%`;
      dot.style.top = `${yPct.toFixed(2)}%`;
      dot.style.animationDelay = `${(i * 0.08).toFixed(2)}s`;
      wheelLedRing.appendChild(dot);
    }
  }

  function playTickSound() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(920, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(240, audioCtx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.045);
    } catch {}
  }

  function showStageImmediate(stageId) {
    document.querySelectorAll(".bounty-stage").forEach((el) => {
      el.classList.remove("active", "stage-enter", "stage-exit");
    });
    const target = document.getElementById(stageId);
    if (target) target.classList.add("active");
    currentStageId = stageId;
  }

  function transitionStage(nextStageId) {
    const prevEl = document.getElementById(currentStageId);
    const nextEl = document.getElementById(nextStageId);
    if (!nextEl) return;

    if (prevEl && prevEl !== nextEl) {
      prevEl.classList.remove("stage-enter");
      prevEl.classList.add("stage-exit");
      setTimeout(() => {
        prevEl.classList.remove("active", "stage-exit");
        nextEl.classList.add("active", "stage-enter");
        currentStageId = nextStageId;
      }, 310);
    } else {
      showStageImmediate(nextStageId);
      nextEl.classList.add("stage-enter");
    }
  }

  function drawWheel(rotation) {
    const size = 600;
    const cx = size / 2;
    const cy = size / 2;
    const r = 286;
    const n = MISSION_TASKS.length;
    const slice = (Math.PI * 2) / n;

    wheelCtx.clearRect(0, 0, size, size);

    for (let i = 0; i < n; i++) {
      const startA = rotation + i * slice;
      const endA = startA + slice;
      const midA = startA + slice / 2;

      const gx = cx + Math.cos(midA) * r;
      const gy = cy + Math.sin(midA) * r;
      const grad = wheelCtx.createLinearGradient(cx, cy, gx, gy);
      grad.addColorStop(0, WHEEL_PALETTE[i % WHEEL_PALETTE.length][0]);
      grad.addColorStop(1, WHEEL_PALETTE[i % WHEEL_PALETTE.length][1]);

      wheelCtx.beginPath();
      wheelCtx.moveTo(cx, cy);
      wheelCtx.arc(cx, cy, r, startA, endA);
      wheelCtx.closePath();
      wheelCtx.fillStyle = grad;
      wheelCtx.fill();

      wheelCtx.lineWidth = 3;
      wheelCtx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      wheelCtx.stroke();

      wheelCtx.save();
      wheelCtx.translate(cx, cy);
      wheelCtx.rotate(midA);
      wheelCtx.textAlign = "right";
      wheelCtx.fillStyle = "#ffffff";
      wheelCtx.shadowColor = "rgba(0, 0, 0, 0.72)";
      wheelCtx.shadowBlur = 8;
      wheelCtx.font = "700 40px 'Space Grotesk', sans-serif";
      wheelCtx.fillText(String(i + 1), r - 40, 14);
      wheelCtx.restore();

      const pegX = cx + Math.cos(startA) * (r - 11);
      const pegY = cy + Math.sin(startA) * (r - 11);
      wheelCtx.beginPath();
      wheelCtx.arc(pegX, pegY, 6, 0, Math.PI * 2);
      wheelCtx.fillStyle = "#fde047";
      wheelCtx.fill();
      wheelCtx.lineWidth = 2;
      wheelCtx.strokeStyle = "#78350f";
      wheelCtx.stroke();
    }

    const innerRim = wheelCtx.createRadialGradient(cx, cy, r - 16, cx, cy, r);
    innerRim.addColorStop(0, "rgba(0,0,0,0)");
    innerRim.addColorStop(1, "rgba(0,0,0,0.48)");
    wheelCtx.beginPath();
    wheelCtx.arc(cx, cy, r, 0, Math.PI * 2);
    wheelCtx.fillStyle = innerRim;
    wheelCtx.fill();
  }

  function kickPointer() {
    wheelPointer.classList.remove("tick");
    void wheelPointer.offsetWidth;
    wheelPointer.classList.add("tick");
  }

  function populatePosterAndReveal(mission) {
    const app = window.JCApp;
    document.getElementById("wanted-photo-img").src = app.mediaToUrl(
      mission.spotPhoto || app.makeMockPhoto("CEL", "#f59e0b")
    );
    document.getElementById("wanted-location-name").textContent = mission.spotCity;
    document.getElementById("wanted-desc-text").textContent = mission.spotDesc || "";
    document.getElementById("wanted-reward-elo").textContent = `NAGRODA: +${mission.rewardElo} ELO`;
    document.getElementById("wanted-penalty-elo").textContent = `KARA: -${mission.penaltyElo} ELO`;

    if (mission.taskNumber) {
      document.getElementById("reveal-task-num").textContent = `ZADANIE #${mission.taskNumber}`;
      document.getElementById("reveal-spot-name").textContent = mission.spotCity;
      document.getElementById("reveal-task-text").textContent = mission.taskText;
      document.getElementById("reveal-reward-elo").textContent = `+${mission.rewardElo} ELO`;
      document.getElementById("reveal-penalty-elo").textContent = `-${mission.penaltyElo} ELO`;
    }
  }

  function resumeMissionModal(mission) {
    populatePosterAndReveal(mission);
    buildLedRing();
    drawWheel(wheelAngle);

    if (mission.stage === "poster") {
      const poster = document.querySelector(".wanted-poster");
      poster.style.animation = "none";
      void poster.offsetWidth;
      poster.style.animation = "";
      showStageImmediate("bstage-poster");
      bountyModal.classList.add("open");
      return;
    }

    if (mission.stage === "wheel") {
      isWheelSpinning = false;
      wheelSpinBtn.disabled = false;
      wheelWrapper.classList.remove("winner-flash");
      wheelCabinet.classList.remove("spinning");
      wheelStatusText.textContent = "Kliknij w koło";
      showStageImmediate("bstage-wheel");
      bountyModal.classList.add("open");
      return;
    }

    if (mission.stage === "reveal") {
      showStageImmediate("bstage-reveal");
      bountyModal.classList.add("open");
      return;
    }

    openEvidenceModal();
  }

  function updateBountyConfirmDistance() {
    const app = window.JCApp;
    if (!app || !pendingConfirmSpot) return;
    const loc = app.getUserLocation();
    const dist = app.getDistanceMeters(loc.lat, loc.lng, pendingConfirmSpot.lat, pendingConfirmSpot.lng);
    const inRange = dist <= 200;

    bountyDistBox.className = `distance-alert ${inRange ? "ok" : "bad"}`;
    bountyDistBox.innerHTML = inRange
      ? `<strong>W zasięgu: ${dist} m</strong><br/>Możesz przyjąć to zlecenie.`
      : `<strong>Za daleko: ${app.formatDist(dist)}</strong><br/>Musisz znajdować się maksymalnie 200 m od punktu.`;
    bountySimBtn.style.display = inRange ? "none" : "inline-flex";
    bountyConfirmAcceptBtn.disabled = !inRange;
  }

  function openBountyFlow(spotId) {
    const app = window.JCApp;
    if (!app || !app.requireLogin("przyjąć zlecenie")) return;

    const existing = app.getActiveMission();
    if (existing && existing.expiresAt > Date.now()) {
      app.showToast("Masz już aktywne zlecenie");
      resumeMissionModal(existing);
      return;
    }

    const spot = app.getSpots().find((s) => s.id === spotId);
    if (!spot) return;

    pendingConfirmSpot = spot;
    bountyConfirmSpotEl.textContent = spot.city;
    updateBountyConfirmDistance();
    bountyConfirmModal.classList.add("open");
  }

  bountySimBtn.addEventListener("click", () => {
    const app = window.JCApp;
    if (!app || !pendingConfirmSpot) return;
    app.setUserLocation({
      lat: Number((pendingConfirmSpot.lat + 0.00032).toFixed(5)),
      lng: Number((pendingConfirmSpot.lng + 0.00032).toFixed(5))
    });
    updateBountyConfirmDistance();
  });

  bountyConfirmCancelBtn.addEventListener("click", () => {
    pendingConfirmSpot = null;
    bountyConfirmModal.classList.remove("open");
  });

  bountyConfirmAcceptBtn.addEventListener("click", async () => {
    const app = window.JCApp;
    if (!app || !pendingConfirmSpot) return;
    const user = app.getCurrentUser();
    if (!user) return;

    const loc = app.getUserLocation();
    const dist = app.getDistanceMeters(loc.lat, loc.lng, pendingConfirmSpot.lat, pendingConfirmSpot.lng);
    if (dist > 200) {
      updateBountyConfirmDistance();
      return;
    }

    const rewardElo = randInt(100, 180);
    const penaltyElo = randInt(120, 200);
    const spot = pendingConfirmSpot;
    pendingConfirmSpot = null;

    await app.incrementSpotMissions(spot.id);

    const mission = {
      spotId: spot.id,
      spotCity: spot.city,
      spotDesc: spot.desc || "",
      spotPhoto: (spot.photos && spot.photos[0]) || app.makeMockPhoto("CEL", "#f59e0b"),
      authorUsername: user.username,
      rewardElo,
      penaltyElo,
      taskNumber: null,
      taskText: null,
      stage: "poster",
      startedAt: Date.now(),
      expiresAt: Date.now() + 20 * 60 * 1000
    };

    await app.setActiveMission(mission);
    bountyConfirmModal.classList.remove("open");
    updateActiveMissionBar();
    resumeMissionModal(mission);
    app.showToast(`Kontrakt aktywny (+${rewardElo} / -${penaltyElo} ELO)`);
  });

  document.getElementById("bounty-goto-wheel").addEventListener("click", async () => {
    const app = window.JCApp;
    const mission = app && app.getActiveMission();
    if (!mission) return;

    mission.stage = "wheel";
    await app.setActiveMission(mission);

    isWheelSpinning = false;
    wheelSpinBtn.disabled = false;
    wheelWrapper.classList.remove("winner-flash");
    wheelCabinet.classList.remove("spinning");
    wheelStatusText.textContent = "Kliknij w koło";
    drawWheel(wheelAngle);
    transitionStage("bstage-wheel");
  });

  async function spinWheel() {
    const app = window.JCApp;
    const mission = app && app.getActiveMission();
    if (isWheelSpinning || !mission) return;

    isWheelSpinning = true;
    wheelSpinBtn.disabled = true;
    wheelCabinet.classList.add("spinning");
    wheelStatusText.textContent = "Losowanie...";

    const n = MISSION_TASKS.length;
    const slice = (Math.PI * 2) / n;
    drawnTaskIndex = Math.floor(Math.random() * n);

    mission.taskNumber = drawnTaskIndex + 1;
    mission.taskText = MISSION_TASKS[drawnTaskIndex];
    mission.stage = "reveal";
    await app.setActiveMission(mission);
    populatePosterAndReveal(mission);

    const startAngle = wheelAngle;
    const desiredMod =
      (((1.5 * Math.PI - (drawnTaskIndex + 0.5) * slice) % (Math.PI * 2)) +
        Math.PI * 2) %
      (Math.PI * 2);
    const currentMod =
      ((startAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += Math.PI * 2;
    const jitter = (Math.random() - 0.5) * slice * 0.42;
    const totalSpin = Math.PI * 2 * 6 + delta + jitter;

    const duration = 4000;
    const startTime = performance.now();
    let lastSliceTick = Math.floor((startAngle + Math.PI * 0.5) / slice);

    function tick(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      wheelAngle = startAngle + totalSpin * eased;
      drawWheel(wheelAngle);

      const curSliceTick = Math.floor((wheelAngle + Math.PI * 0.5) / slice);
      if (curSliceTick !== lastSliceTick) {
        lastSliceTick = curSliceTick;
        kickPointer();
        playTickSound();
      }

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        isWheelSpinning = false;
        wheelCabinet.classList.remove("spinning");
        wheelWrapper.classList.add("winner-flash");
        wheelStatusText.textContent = `Numer #${drawnTaskIndex + 1}`;
        setTimeout(() => runDockScrollAnimation(drawnTaskIndex), 850);
      }
    }
    requestAnimationFrame(tick);
  }

  wheelWrapper.addEventListener("click", spinWheel);
  wheelSpinBtn.addEventListener("click", spinWheel);

  function runDockScrollAnimation(winnerIdx) {
    document.getElementById("dock-drawn-num").textContent = `#${winnerIdx + 1}`;
    const viewport = document.getElementById("dock-viewport");
    const track = document.getElementById("dock-track");
    viewport.classList.remove("settled");

    const itemsData = [];
    for (let cycle = 0; cycle < 3; cycle++) {
      for (let i = 0; i < MISSION_TASKS.length; i++) {
        itemsData.push({ num: i + 1, preview: MISSION_TASKS[i] });
      }
    }

    const targetGlobalIdx = MISSION_TASKS.length + winnerIdx;
    track.innerHTML = itemsData
      .map(
        (it, gIdx) => `
      <div class="dock-item" data-gidx="${gIdx}">
        <div class="dock-num">${it.num}</div>
        <div class="dock-item-title">Zadanie #${it.num} — ${it.preview}</div>
      </div>
    `
      )
      .join("");

    transitionStage("bstage-dock");

    setTimeout(() => {
      const domItems = Array.from(track.querySelectorAll(".dock-item"));
      const pitch = 70;
      const targetOffset = targetGlobalIdx * pitch;
      const startTime = performance.now();
      const duration = 2600;

      function animateDock(now) {
        const p = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3.4);
        const currentOffset = targetOffset * eased;

        track.style.transform = `translateY(${-currentOffset}px)`;

        domItems.forEach((el, idx) => {
          const distFromCenter = idx * pitch - currentOffset;
          const bell = Math.exp(
            -(distFromCenter * distFromCenter) / (2 * 86 * 86)
          );
          const scale = 0.84 + 0.24 * bell;
          const opacity = 0.26 + 0.74 * bell;
          el.style.transform = `scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(3);
        });

        if (p < 1) {
          requestAnimationFrame(animateDock);
        } else {
          domItems[targetGlobalIdx].classList.add("selected");
          viewport.classList.add("settled");
          playTickSound();
          setTimeout(() => transitionStage("bstage-reveal"), 1100);
        }
      }
      requestAnimationFrame(animateDock);
    }, 360);
  }

  document.getElementById("bounty-accept-start").addEventListener("click", async () => {
    const app = window.JCApp;
    const mission = app && app.getActiveMission();
    if (!mission) return;

    mission.stage = "active";
    await app.setActiveMission(mission);
    bountyModal.classList.remove("open");
    updateActiveMissionBar();
  });

  function formatClock(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  async function updateActiveMissionBar() {
    const app = window.JCApp;
    if (!app) return;
    const mission = app.getActiveMission();
    if (!mission) {
      activeBar.classList.remove("visible");
      return;
    }

    const left = mission.expiresAt - Date.now();
    if (left <= 0) {
      if (penaltyInFlight) return;
      penaltyInFlight = true;
      const targetUser = mission.authorUsername;
      const penaltyAmount = mission.penaltyElo || 150;
      await app.setActiveMission(null);
      evidenceDraft = { video: null, audio: null, photo: null };
      activeBar.classList.remove("visible");
      bountyModal.classList.remove("open");
      evidenceModal.classList.remove("open");
      await app.applyMissionPenalty(targetUser, penaltyAmount);
      penaltyInFlight = false;
      return;
    }

    const clockStr = formatClock(left);
    activeCountdown.textContent = clockStr;
    evidenceTimerEl.textContent = clockStr;
    stageTimerIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = clockStr;
    });

    if (mission.stage === "active") {
      activeLabel.textContent = `Zadanie #${mission.taskNumber}`;
      openEvidenceBtn.textContent = "Dowód";
    } else {
      activeLabel.textContent = "Losowanie";
      openEvidenceBtn.textContent = "Wróć";
    }
    activeBar.classList.add("visible");
  }

  function openEvidenceModal() {
    const app = window.JCApp;
    if (!app) return;
    const mission = app.getActiveMission();
    if (!mission) return;
    if (mission.stage !== "active") {
      resumeMissionModal(mission);
      return;
    }
    document.getElementById("evidence-task-text").innerHTML =
      `<div style="font-size:0.7rem;font-weight:700;color:#60a5fa;text-transform:uppercase;margin-bottom:4px;">${mission.spotCity} — Zadanie #${mission.taskNumber}</div>${mission.taskText}`;
    evidenceEloInfo.textContent = `Nagroda: +${mission.rewardElo} ELO | Kara: -${mission.penaltyElo} ELO`;
    renderEvidencePreview();
    evidenceModal.classList.add("open");
  }

  openEvidenceBtn.addEventListener("click", openEvidenceModal);
  document.getElementById("ev-close-btn").addEventListener("click", () => {
    evidenceModal.classList.remove("open");
  });

  function renderEvidencePreview() {
    const app = window.JCApp;
    if (!app) return;
    const wrap = document.getElementById("ev-preview-area");
    let html = "";
    if (evidenceDraft.video) {
      html += `<video controls playsinline src="${app.mediaToUrl(evidenceDraft.video)}"></video>`;
    }
    if (evidenceDraft.audio) {
      html += `<audio controls src="${app.mediaToUrl(evidenceDraft.audio)}"></audio>`;
    }
    if (evidenceDraft.photo) {
      html += `<img src="${app.mediaToUrl(evidenceDraft.photo)}" alt="Podgląd dowodu" />`;
    }
    wrap.innerHTML = html;
    evSubmitBtn.disabled = !(evidenceDraft.video || evidenceDraft.audio || evidenceDraft.photo);
  }

  document.getElementById("ev-add-video-btn").addEventListener("click", () => evVideoInput.click());
  document.getElementById("ev-add-audio-btn").addEventListener("click", () => evAudioInput.click());
  document.getElementById("ev-add-photo-btn").addEventListener("click", () => evPhotoInput.click());

  evVideoInput.addEventListener("change", async (e) => {
    const app = window.JCApp;
    const f = e.target.files && e.target.files[0];
    if (f) {
      if (f.size > MAX_MEDIA_BYTES) {
        if (app) app.showToast("Plik wideo jest za duży (maks. 6 MB)");
      } else {
        evidenceDraft.video = await blobToDataUrl(f);
        renderEvidencePreview();
      }
    }
    evVideoInput.value = "";
  });

  evAudioInput.addEventListener("change", async (e) => {
    const app = window.JCApp;
    const f = e.target.files && e.target.files[0];
    if (f) {
      if (f.size > MAX_MEDIA_BYTES) {
        if (app) app.showToast("Plik audio jest za duży (maks. 6 MB)");
      } else {
        evidenceDraft.audio = await blobToDataUrl(f);
        renderEvidencePreview();
      }
    }
    evAudioInput.value = "";
  });

  evPhotoInput.addEventListener("change", async (e) => {
    const app = window.JCApp;
    const f = e.target.files && e.target.files[0];
    if (f && app) {
      evidenceDraft.photo = await app.compressImageFile(f);
      renderEvidencePreview();
    }
    evPhotoInput.value = "";
  });

  evRecordBtn.addEventListener("click", async () => {
    const app = window.JCApp;
    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      isRecording = false;
      evRecordBtn.innerHTML = "Nagraj głosówkę";
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (app) app.showToast("Mikrofon niedostępny");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunks.push(ev.data);
      };
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunks, { type: "audio/webm" });
        evidenceDraft.audio = await blobToDataUrl(blob);
        renderEvidencePreview();
        if (app) app.showToast("Głosówka nagrana");
      };
      mediaRecorder.start();
      isRecording = true;
      evRecordBtn.innerHTML = `<span class="rec-dot"></span> Zatrzymaj`;
    } catch {
      if (app) app.showToast("Brak zgody na mikrofon");
    }
  });

  evSubmitBtn.addEventListener("click", async () => {
    const app = window.JCApp;
    if (!app) return;
    const mission = app.getActiveMission();
    const user = app.getCurrentUser();
    if (!mission || !user) return;

    const anonNum = Math.floor(1000 + Math.random() * 9000);
    await app.addChallenge({
      id: Date.now(),
      anonCode: `#${anonNum}`,
      authorUsername: user.username,
      spotId: mission.spotId,
      spotCity: mission.spotCity,
      taskNumber: mission.taskNumber,
      taskText: mission.taskText,
      rewardElo: mission.rewardElo,
      video: evidenceDraft.video || "",
      audio: evidenceDraft.audio || "",
      photo: evidenceDraft.photo || "",
      status: "voting",
      yesCount: 0,
      noCount: 0,
      voters: {},
      createdAt: "Przed chwilą"
    });

    await app.setActiveMission(null);
    evidenceDraft = { video: null, audio: null, photo: null };
    evidenceModal.classList.remove("open");
    updateActiveMissionBar();
    app.renderAllUI();
    app.switchTab("screen-challenges");
    app.showToast(`Wysłano do zakładki Wyzwania (+${mission.rewardElo} ELO)`);
  });

  function init() {
    buildLedRing();
    drawWheel(wheelAngle);
    updateActiveMissionBar();
    if (!timerInterval) {
      timerInterval = setInterval(updateActiveMissionBar, 1000);
    }
  }

  window.JCBounty = {
    MISSION_TASKS,
    openBountyFlow,
    openEvidenceModal,
    updateActiveMissionBar,
    init
  };
})();