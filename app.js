/* =========================================================
   Shinagawa Marines Workout Timer — Multi-Mode PWA Controller
   Supports: Interval / EMOM / AMRAP / Stopwatch
   Features: Exercise Illustrations, Background Worker, Wake Lock,
             Vibration, OS Notifications, Offline QR Share, Gym Mode
   ========================================================= */

(() => {
  const STORAGE_KEY = "pulse_workout_custom_presets_v2";
  const PREFS_KEY = "pulse_workout_prefs_v2";
  const SESSION_KEY = "pulse_workout_session_v1";
  const EX = window.PULSE_EXERCISES;
  const {
    RECOMMENDED_ROTATION,
    PHASE_LABELS,
    FIELD_LIMITS,
    formatTime,
    formatTimeExact,
    formatStopwatch,
    ensureExercisesLength,
    buildTimeline,
    computeConfigStats,
    computeElapsedTotalMs,
    advanceTimerState,
    encodeWorkoutToParam,
    decodeWorkoutFromParam,
    serializePresetsBackup,
    parsePresetsBackup,
    createSessionSnapshot,
    restoreSessionSnapshot,
  } = window.PULSE_ENGINE;
  const QR = window.PULSE_QR;

  const BUILTIN_PRESETS = [
    {
      id: "marines_footwork",
      mode: "interval",
      name: "マリンズ フットワーク",
      prep: 5,
      work: 30,
      rest: 15,
      rounds: 8,
      sets: 1,
      setRest: 60,
      amrapMinutes: 8,
      exercises: [
        { icon: "sidestep", name: "チャイナステップ" },
        { icon: "badminton", name: "6点フットワーク" },
        { icon: "lunge", name: "前衛ランジ" },
        { icon: "high_knees", name: "腿上げダッシュ" },
        { icon: "squat", name: "ジャンプスクワット" },
        { icon: "climber", name: "マウンテンクライマー" },
        { icon: "badminton", name: "シャトルノック" },
        { icon: "burpee", name: "バーピーフィニッシュ" },
      ],
    },
    {
      id: "marines_knock",
      mode: "interval",
      name: "マリンズ ノック 3分",
      prep: 10,
      work: 180,
      rest: 60,
      rounds: 3,
      sets: 1,
      setRest: 60,
      amrapMinutes: 9,
      exercises: [
        { icon: "badminton", name: "全面ノック（1本目）" },
        { icon: "badminton", name: "スマッシュ＆ネット" },
        { icon: "sidestep", name: "追い込みフットワーク" },
      ],
    },
    {
      id: "tabata",
      mode: "interval",
      name: "タバタ式 (Tabata)",
      prep: 5,
      work: 20,
      rest: 10,
      rounds: 8,
      sets: 1,
      setRest: 60,
      amrapMinutes: 8,
      exercises: [
        { icon: "squat", name: "スクワット" },
        { icon: "pushup", name: "腕立て伏せ" },
        { icon: "climber", name: "マウンテンクライマー" },
        { icon: "burpee", name: "バーピー" },
        { icon: "lunge", name: "ランジ" },
        { icon: "plank", name: "プランク" },
        { icon: "high_knees", name: "腿上げダッシュ" },
        { icon: "crunch", name: "腹筋クランチ" },
      ],
    },
    {
      id: "hiit_full",
      mode: "interval",
      name: "HIIT 全身6種目",
      prep: 10,
      work: 40,
      rest: 20,
      rounds: 6,
      sets: 1,
      setRest: 60,
      amrapMinutes: 8,
      exercises: [
        { icon: "jumping_jack", name: "ジャンピングジャック" },
        { icon: "squat", name: "スクワット" },
        { icon: "pushup", name: "腕立て伏せ" },
        { icon: "climber", name: "マウンテンクライマー" },
        { icon: "lunge", name: "ランジ" },
        { icon: "burpee", name: "バーピー" },
      ],
    },
    {
      id: "circuit_2",
      mode: "interval",
      name: "サーキット 2セット",
      prep: 10,
      work: 45,
      rest: 15,
      rounds: 4,
      sets: 2,
      setRest: 60,
      amrapMinutes: 8,
      exercises: [
        { icon: "kettlebell", name: "ケトルベルスイング" },
        { icon: "pushup", name: "腕立て伏せ" },
        { icon: "plank", name: "プランク" },
        { icon: "high_knees", name: "腿上げダッシュ" },
      ],
    },
    {
      id: "boxing",
      mode: "interval",
      name: "ボクシング",
      prep: 10,
      work: 180,
      rest: 60,
      rounds: 3,
      sets: 1,
      setRest: 60,
      amrapMinutes: 9,
      exercises: [
        { icon: "boxing", name: "シャドーボクシング" },
        { icon: "boxing", name: "コンビネーション" },
        { icon: "jumprope", name: "縄跳びフィニッシュ" },
      ],
    },
    {
      id: "emom_10",
      mode: "emom",
      name: "EMOM 10分",
      prep: 5,
      work: 60,
      rest: 0,
      rounds: 10,
      sets: 1,
      setRest: 0,
      amrapMinutes: 10,
      exercises: [
        { icon: "squat", name: "スクワット 15回" },
        { icon: "pushup", name: "腕立て伏せ 12回" },
        { icon: "crunch", name: "腹筋クランチ 20回" },
        { icon: "burpee", name: "バーピー 10回" },
        { icon: "plank", name: "プランク 40秒" },
      ],
    },
    {
      id: "amrap_8",
      mode: "amrap",
      name: "AMRAP 8分チャレンジ",
      prep: 5,
      work: 480,
      rest: 0,
      rounds: 1,
      sets: 1,
      setRest: 0,
      amrapMinutes: 8,
      exercises: [
        { icon: "burpee", name: "バーピー×5 → スクワット×10 → 腕立て×10" },
      ],
    },
    {
      id: "stretch",
      mode: "interval",
      name: "リラックスストレッチ",
      prep: 5,
      work: 45,
      rest: 15,
      rounds: 6,
      sets: 1,
      setRest: 30,
      amrapMinutes: 6,
      exercises: [
        { icon: "stretch", name: "首・肩ストレッチ" },
        { icon: "stretch", name: "体側伸ばし" },
        { icon: "stretch", name: "前屈・ハムストリング" },
        { icon: "stretch", name: "股関節ストレッチ" },
        { icon: "stretch", name: "背中・腰ねじり" },
        { icon: "rest", name: "深呼吸クールダウン" },
      ],
    },
  ];

  // DOM References
  const rootEl = document.documentElement;
  const dialTicksEl = document.getElementById("dial-ticks");
  const phaseRingEl = document.getElementById("phase-ring-progress");
  const totalRingEl = document.getElementById("total-ring-progress");
  const ringHeadDotEl = document.getElementById("ring-head-dot");

  const activePresetNameEl = document.getElementById("active-preset-name");
  const roundPillEl = document.getElementById("round-pill");
  const roundLabelEl = document.getElementById("round-label");
  const roundDisplayEl = document.getElementById("round-display");
  const setDisplayEl = document.getElementById("set-display");
  const setPillEl = document.getElementById("set-pill");

  const exerciseSpotlightEl = document.getElementById("exercise-spotlight");
  const exerciseSpotlightIconEl = document.getElementById("exercise-spotlight-icon");
  const exerciseSpotlightEyebrowEl = document.getElementById("exercise-spotlight-eyebrow");
  const exerciseSpotlightNameEl = document.getElementById("exercise-spotlight-name");
  const exerciseNextChipEl = document.getElementById("exercise-next-chip");
  const exerciseNextIconEl = document.getElementById("exercise-next-icon");
  const exerciseNextNameEl = document.getElementById("exercise-next-name");

  const phaseBadgeEl = document.getElementById("phase-badge");
  const timeDisplayEl = document.getElementById("time-display");
  const nextUpEl = document.getElementById("next-up");

  const timelineSectionEl = document.getElementById("timeline-section");
  const elapsedDisplayEl = document.getElementById("elapsed-display");
  const remainingDisplayEl = document.getElementById("remaining-display");
  const stepProgressTextEl = document.getElementById("step-progress-text");
  const timelineBarEl = document.getElementById("timeline-bar");

  const amrapCounterSectionEl = document.getElementById("amrap-counter-section");
  const amrapRoundsCountEl = document.getElementById("amrap-rounds-count");
  const btnAmrapPlus = document.getElementById("btn-amrap-plus");
  const btnAmrapMinus = document.getElementById("btn-amrap-minus");

  const stopwatchLapsSectionEl = document.getElementById("stopwatch-laps-section");
  const lapsCountTextEl = document.getElementById("laps-count-text");
  const lapsListEl = document.getElementById("laps-list");

  const btnToggle = document.getElementById("btn-toggle");
  const btnToggleLabel = document.getElementById("btn-toggle-label");
  const btnReset = document.getElementById("btn-reset");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnNextLabel = document.getElementById("btn-next-label");
  const iconNextStep = btnNext.querySelector(".icon-next-step");
  const iconLapFlag = btnNext.querySelector(".icon-lap-flag");

  const btnSound = document.getElementById("btn-sound");
  const btnVoice = document.getElementById("btn-voice");
  const btnVibrate = document.getElementById("btn-vibrate");
  const btnNotify = document.getElementById("btn-notify");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const btnTheme = document.getElementById("btn-theme");
  const installBannerEl = document.getElementById("install-banner");
  const btnInstall = document.getElementById("btn-install");
  const btnDismissInstall = document.getElementById("btn-dismiss-install");
  const wakelockIndicatorEl = document.getElementById("wakelock-indicator");

  const exerciseEditorListEl = document.getElementById("exercise-editor-list");
  const btnAutofillExercises = document.getElementById("btn-autofill-exercises");
  const presetGridEl = document.getElementById("preset-grid");
  const savePresetForm = document.getElementById("save-preset-form");
  const customPresetInput = document.getElementById("custom-preset-name");

  const rowPrepEl = document.getElementById("row-prep");
  const rowWorkEl = document.getElementById("row-work");
  const rowRestEl = document.getElementById("row-rest");
  const rowRoundsEl = document.getElementById("row-rounds");
  const rowSetsEl = document.getElementById("row-sets");
  const rowSetRestEl = document.getElementById("row-set-rest");
  const rowAmrapTimeEl = document.getElementById("row-amrap-time");
  const labelWorkTitleEl = document.getElementById("label-work-title");
  const labelWorkDescEl = document.getElementById("label-work-desc");
  const ratioSummaryEl = document.getElementById("ratio-summary");

  const valEls = {
    prep: document.getElementById("val-prep"),
    work: document.getElementById("val-work"),
    rest: document.getElementById("val-rest"),
    rounds: document.getElementById("val-rounds"),
    sets: document.getElementById("val-sets"),
    setRest: document.getElementById("val-setRest"),
    amrapMinutes: document.getElementById("val-amrapMinutes"),
  };

  const summaryTotalEl = document.getElementById("summary-total");
  const summaryWorkEl = document.getElementById("summary-work");
  const summaryRestEl = document.getElementById("summary-rest");
  const ratioWorkEl = document.getElementById("ratio-work");
  const ratioRestEl = document.getElementById("ratio-rest");

  const iconPickerModal = document.getElementById("icon-picker-modal");
  const iconPickerGrid = document.getElementById("icon-picker-grid");
  const btnClosePicker = document.getElementById("btn-close-picker");
  const btnShareQr = document.getElementById("btn-share-qr");
  const shareModal = document.getElementById("share-modal");
  const btnCloseShare = document.getElementById("btn-close-share");
  const shareMenuNameEl = document.getElementById("share-menu-name");
  const shareMenuMetaEl = document.getElementById("share-menu-meta");
  const qrCodeBoxEl = document.getElementById("qr-code-box");
  const btnCopyShareUrl = document.getElementById("btn-copy-share-url");
  const btnNativeShare = document.getElementById("btn-native-share");
  const btnExportJson = document.getElementById("btn-export-json");
  const btnImportJson = document.getElementById("btn-import-json");
  const inputImportJson = document.getElementById("input-import-json");
  const btnExitGym = document.getElementById("btn-exit-gym");
  const srAnnouncerEl = document.getElementById("sr-announcer");
  const toastEl = document.getElementById("toast");

  const PHASE_RADIUS = 146;
  const TOTAL_RADIUS = 126;
  const PHASE_CIRC = 2 * Math.PI * PHASE_RADIUS;
  const TOTAL_CIRC = 2 * Math.PI * TOTAL_RADIUS;

  phaseRingEl.style.strokeDasharray = `${PHASE_CIRC}`;
  totalRingEl.style.strokeDasharray = `${TOTAL_CIRC}`;

  const audio = new window.WorkoutAudio();
  audio.onWakeLockChange = (active) => {
    wakelockIndicatorEl.hidden = !active;
  };

  // Dedicated Background Web Worker
  let worker = null;
  let fallbackIntervalId = null;
  try {
    worker = new Worker("./timer-worker.js");
    worker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "tick") {
        advanceClock(event.data.now);
      }
    });
  } catch {
    worker = null;
  }

  // Application State
  let customPresets = loadCustomPresets();
  let config = clonePreset(BUILTIN_PRESETS[0]);
  let activePresetId = BUILTIN_PRESETS[0].id;
  let timeline = [];
  let totalDurationSec = 0;

  let currentStepIndex = 0;
  let stepRemainingMs = 0;
  let amrapRounds = 0;
  let stopwatchElapsedMs = 0;
  let stopwatchLaps = [];

  let isRunning = false;
  let isCompleted = false;
  let lastWallNow = null;
  let rafId = null;
  let lastAnnouncedSec = null;
  let editingExerciseIndex = null;
  let deferredInstallPrompt = null;
  let toastTimeout = null;

  // ---------- Helpers ----------
  function clonePreset(p) {
    return {
      ...p,
      exercises: Array.isArray(p.exercises)
        ? p.exercises.map((e) => ({ icon: e.icon, name: e.name }))
        : [],
    };
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  function announceForScreenReader(text) {
    if (!srAnnouncerEl || !text) return;
    srAnnouncerEl.textContent = "";
    requestAnimationFrame(() => {
      srAnnouncerEl.textContent = text;
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadCustomPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCustomPresets() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customPresets));
    } catch {}
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const prefs = JSON.parse(raw);
      if (prefs.theme === "light" || prefs.theme === "dark") {
        rootEl.setAttribute("data-theme", prefs.theme);
      }
      if (typeof prefs.sound === "boolean") audio.soundEnabled = prefs.sound;
      if (typeof prefs.voice === "boolean") audio.voiceEnabled = prefs.voice;
      if (typeof prefs.vibrate === "boolean") audio.vibrateEnabled = prefs.vibrate;
      if (typeof prefs.notify === "boolean" && "Notification" in window && Notification.permission === "granted") {
        audio.notifyEnabled = prefs.notify;
      }
    } catch {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          theme: rootEl.getAttribute("data-theme"),
          sound: audio.soundEnabled,
          voice: audio.voiceEnabled,
          vibrate: audio.vibrateEnabled,
          notify: audio.notifyEnabled,
        })
      );
    } catch {}
  }

  function syncToolbarButtons() {
    btnSound.classList.toggle("active", audio.soundEnabled);
    btnSound.setAttribute("aria-pressed", String(audio.soundEnabled));
    btnVoice.classList.toggle("active", audio.voiceEnabled);
    btnVoice.setAttribute("aria-pressed", String(audio.voiceEnabled));
    btnVibrate.classList.toggle("active", audio.vibrateEnabled);
    btnVibrate.setAttribute("aria-pressed", String(audio.vibrateEnabled));
    btnNotify.classList.toggle("active", audio.notifyEnabled);
    btnNotify.setAttribute("aria-pressed", String(audio.notifyEnabled));
  }

  // ---------- Dial Ticks ----------
  function renderDialTicks() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const rOuter = 171;
      const rInner = isMajor ? 161 : 165;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", (180 + rInner * Math.cos(angle)).toFixed(2));
      line.setAttribute("y1", (180 + rInner * Math.sin(angle)).toFixed(2));
      line.setAttribute("x2", (180 + rOuter * Math.cos(angle)).toFixed(2));
      line.setAttribute("y2", (180 + rOuter * Math.sin(angle)).toFixed(2));
      line.setAttribute("stroke-width", isMajor ? "2.4" : "1.4");
      if (isMajor) line.classList.add("major");
      frag.appendChild(line);
    }
    dialTicksEl.appendChild(frag);
  }

  // ---------- Mode Switching ----------
  function setMode(mode) {
    if (config.mode === mode) return;
    pauseTimer();

    if (mode === "emom") {
      const emomPreset = BUILTIN_PRESETS.find((p) => p.mode === "emom");
      if (emomPreset) {
        config = clonePreset(emomPreset);
        activePresetId = emomPreset.id;
        activePresetNameEl.textContent = emomPreset.name;
      } else {
        config.mode = "emom";
        config.name = "EMOM タイマー";
        config.work = 60;
        config.rest = 0;
        config.sets = 1;
        config.rounds = 10;
        activePresetId = "custom";
        activePresetNameEl.textContent = config.name;
      }
    } else if (mode === "amrap") {
      const amrapPreset = BUILTIN_PRESETS.find((p) => p.mode === "amrap");
      if (amrapPreset) {
        config = clonePreset(amrapPreset);
        activePresetId = amrapPreset.id;
        activePresetNameEl.textContent = amrapPreset.name;
      } else {
        config.mode = "amrap";
        config.amrapMinutes = config.amrapMinutes || 8;
        config.name = `AMRAP ${config.amrapMinutes}分`;
        activePresetId = "custom";
        activePresetNameEl.textContent = config.name;
      }
    } else if (mode === "stopwatch") {
      config.mode = "stopwatch";
      config.name = "ストップウォッチ";
      config.exercises = [];
      activePresetId = "stopwatch";
      activePresetNameEl.textContent = config.name;
    } else {
      const intervalPreset = BUILTIN_PRESETS[0];
      config = clonePreset(intervalPreset);
      activePresetId = intervalPreset.id;
      activePresetNameEl.textContent = intervalPreset.name;
    }

    ensureExercisesLength(config);
    syncModeUI();
    rebuildAndReset();
    renderPresets();
  }

  function syncModeUI() {
    rootEl.setAttribute("data-mode", config.mode);
    document.querySelectorAll(".mode-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.modeSelect === config.mode);
    });

    const isStopwatch = config.mode === "stopwatch";
    const isAmrap = config.mode === "amrap";
    const isEmom = config.mode === "emom";
    const isInterval = config.mode === "interval";

    exerciseSpotlightEl.hidden = isStopwatch;
    timelineSectionEl.hidden = isStopwatch || isAmrap;
    amrapCounterSectionEl.hidden = !isAmrap;
    stopwatchLapsSectionEl.hidden = !isStopwatch;

    roundPillEl.hidden = isStopwatch;
    roundLabelEl.textContent = isAmrap ? "達成" : "ラウンド";
    setPillEl.style.display = isInterval && config.sets > 1 ? "flex" : "none";

    // Control buttons adapt to Stopwatch
    btnPrev.hidden = isStopwatch || isAmrap;
    btnNext.hidden = isAmrap;
    iconNextStep.hidden = isStopwatch;
    iconLapFlag.hidden = !isStopwatch;
    btnNextLabel.textContent = isStopwatch ? "ラップ" : "次へ";
    btnNext.setAttribute("aria-label", isStopwatch ? "ラップを記録" : "次の区間");
    btnNext.setAttribute("title", isStopwatch ? "ラップを記録 (→)" : "次の区間 (→)");

    // Settings rows adapt cleanly to mode
    rowPrepEl.hidden = isStopwatch;
    rowWorkEl.hidden = isStopwatch || isAmrap;
    rowRestEl.hidden = !isInterval;
    rowRoundsEl.hidden = isStopwatch || isAmrap;
    rowSetsEl.hidden = !isInterval;
    rowSetRestEl.hidden = !isInterval;
    rowAmrapTimeEl.hidden = !isAmrap;
    ratioSummaryEl.hidden = !isInterval;

    labelWorkTitleEl.textContent = isEmom ? "1ラウンド間隔" : "運動時間";
    labelWorkDescEl.textContent = isEmom ? "毎ラウンドの制限時間（通常60秒）" : "高強度トレーニング区間";

    timeDisplayEl.classList.toggle("is-stopwatch", isStopwatch);
  }

  // ---------- Render Exercise Editor ----------
  function renderExerciseEditor() {
    exerciseEditorListEl.innerHTML = "";
    if (config.mode === "stopwatch") {
      exerciseEditorListEl.innerHTML = `<div class="laps-empty">ストップウォッチモードでは種目設定は不要です。インターバル / EMOM / AMRAP に切り替えると各ラウンドの種目とイラストを編集できます。</div>`;
      return;
    }

    const exercises = ensureExercisesLength(config);
    const activeRound = !isCompleted && timeline[currentStepIndex] ? timeline[currentStepIndex].round : -1;

    exercises.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "exercise-row" + (idx + 1 === activeRound ? " is-active" : "");

      const roundLabel = config.mode === "amrap" ? "Menu" : `R${idx + 1}`;
      row.innerHTML = `
        <span class="ex-round-num">${roundLabel}</span>
        <button class="ex-icon-btn" type="button" title="イラストを変更" aria-label="${roundLabel}のイラストを変更">
          ${EX.getSvg(item.icon)}
        </button>
        <input class="ex-name-input" type="text" maxlength="36" value="${escapeHtml(item.name)}" placeholder="種目名を入力..." aria-label="${roundLabel}の種目名" />
      `;

      const iconBtn = row.querySelector(".ex-icon-btn");
      const nameInput = row.querySelector(".ex-name-input");

      iconBtn.addEventListener("click", () => openIconPicker(idx));
      nameInput.addEventListener("input", () => {
        config.exercises[idx].name = nameInput.value || `ラウンド ${idx + 1}`;
        timeline = buildTimeline(config);
        updateVisuals();
      });

      exerciseEditorListEl.appendChild(row);
    });
  }

  // ---------- Icon Picker Modal ----------
  function openIconPicker(roundIdx) {
    editingExerciseIndex = roundIdx;
    const currentIcon = config.exercises[roundIdx]?.icon;
    iconPickerGrid.innerHTML = "";

    EX.list.forEach((ex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "picker-item" + (ex.id === currentIcon ? " selected" : "");
      btn.innerHTML = `
        <div class="picker-svg">${ex.svg}</div>
        <div class="picker-name">${escapeHtml(ex.name)}</div>
        <div class="picker-cat">${escapeHtml(ex.category)}</div>
      `;
      btn.addEventListener("click", () => {
        if (editingExerciseIndex !== null && config.exercises[editingExerciseIndex]) {
          config.exercises[editingExerciseIndex].icon = ex.id;
          config.exercises[editingExerciseIndex].name = ex.name;
          timeline = buildTimeline(config);
          renderExerciseEditor();
          renderTimelineStrip();
          updateVisuals();
        }
        closeIconPicker();
      });
      iconPickerGrid.appendChild(btn);
    });

    iconPickerModal.hidden = false;
  }

  function closeIconPicker() {
    iconPickerModal.hidden = true;
    editingExerciseIndex = null;
  }

  // ---------- Render Presets ----------
  function renderPresets() {
    const allPresets = [
      ...BUILTIN_PRESETS.map((p) => ({ ...p, isCustom: false })),
      ...customPresets.map((p) => ({ ...p, isCustom: true })),
    ];

    presetGridEl.innerHTML = "";
    allPresets.forEach((p) => {
      const stats = computeConfigStats(p);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "preset-card" + (p.id === activePresetId ? " active" : "");

      const modeTag =
        p.mode === "emom" ? "EMOM" : p.mode === "amrap" ? "AMRAP" : "HIIT";
      const metaText =
        p.mode === "emom"
          ? `${modeTag} ${formatTimeExact(p.work)} × ${p.rounds}R`
          : p.mode === "amrap"
          ? `${modeTag} ${p.amrapMinutes}分 限界挑戦`
          : `運動 ${formatTimeExact(p.work)} / 休憩 ${formatTimeExact(p.rest)} × ${p.rounds}R${p.sets > 1 ? ` × ${p.sets}S` : ""}`;

      const previewIcons = (p.exercises || [])
        .slice(0, 4)
        .map((e) => `<span class="preset-mini-icon">${EX.getSvg(e.icon)}</span>`)
        .join("");

      card.innerHTML = `
        <div class="preset-top">
          <span class="preset-name">${escapeHtml(p.name)}</span>
          <span class="preset-duration">${formatTimeExact(stats.total)}</span>
        </div>
        <div class="preset-meta">${metaText}</div>
        ${previewIcons ? `<div class="preset-icons-preview">${previewIcons}</div>` : ""}
      `;

      card.addEventListener("click", () => selectPreset(p));

      if (p.isCustom) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "preset-delete";
        del.title = "削除";
        del.textContent = "×";
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          customPresets = customPresets.filter((item) => item.id !== p.id);
          saveCustomPresets();
          if (activePresetId === p.id) {
            activePresetId = "custom";
            activePresetNameEl.textContent = "カスタム設定";
          }
          renderPresets();
        });
        card.appendChild(del);
      }

      presetGridEl.appendChild(card);
    });
  }

  function selectPreset(preset) {
    pauseTimer();
    config = clonePreset(preset);
    config.mode = preset.mode || "interval";
    activePresetId = preset.id;
    activePresetNameEl.textContent = preset.name;
    syncModeUI();
    rebuildAndReset();
    renderPresets();
    setMobileTab("timer");
  }

  // ---------- Render Settings ----------
  function renderSettings() {
    valEls.prep.textContent = formatTimeExact(config.prep);
    valEls.work.textContent = formatTimeExact(config.work);
    valEls.rest.textContent = formatTimeExact(config.rest);
    valEls.rounds.textContent = `${config.rounds} 回`;
    valEls.sets.textContent = `${config.sets} セット`;
    valEls.setRest.textContent = formatTimeExact(config.setRest);
    valEls.amrapMinutes.textContent = formatTimeExact((config.amrapMinutes || 8) * 60);

    rowSetRestEl.classList.toggle("is-dimmed", config.sets <= 1);
    setPillEl.style.display = config.mode === "interval" && config.sets > 1 ? "flex" : "none";

    const stats = computeConfigStats(config);
    summaryTotalEl.textContent = config.mode === "stopwatch" ? "自由計測" : formatTimeExact(stats.total);
    summaryWorkEl.textContent = formatTimeExact(stats.work);
    summaryRestEl.textContent = formatTimeExact(stats.rest);

    const activeSpan = stats.work + stats.rest;
    const workPct = activeSpan > 0 ? (stats.work / activeSpan) * 100 : 100;
    const restPct = activeSpan > 0 ? (stats.rest / activeSpan) * 100 : 0;
    ratioWorkEl.style.width = `${workPct.toFixed(1)}%`;
    ratioRestEl.style.width = `${restPct.toFixed(1)}%`;
  }

  // ---------- Render Timeline Strip ----------
  function renderTimelineStrip() {
    timelineBarEl.innerHTML = "";
    timeline.forEach((step, idx) => {
      const seg = document.createElement("div");
      seg.className = "timeline-seg";
      seg.dataset.type = step.type;
      seg.style.flexGrow = String(Math.max(step.duration, 1));
      const exTitle = step.exercise ? `・${step.exercise.name}` : "";
      seg.title = `${step.label}${exTitle} ${formatTimeExact(step.duration)}`;
      seg.innerHTML = `<div class="seg-fill"></div>`;
      seg.addEventListener("click", () => jumpToStep(idx));
      timelineBarEl.appendChild(seg);
    });
  }

  // ---------- Render Stopwatch Laps ----------
  function renderLaps() {
    lapsCountTextEl.textContent = `${stopwatchLaps.length} ラップ`;
    if (stopwatchLaps.length === 0) {
      lapsListEl.innerHTML = `<div class="laps-empty">スタート後、「ラップ」ボタンでタイムを記録できます</div>`;
      return;
    }
    lapsListEl.innerHTML = stopwatchLaps
      .slice()
      .reverse()
      .map(
        (lap) => `
        <div class="lap-item">
          <span>ラップ #${lap.num}</span>
          <span>区間 +${formatStopwatch(lap.splitMs)}</span>
          <strong>${formatStopwatch(lap.totalMs)}</strong>
        </div>`
      )
      .join("");
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  function persistSession() {
    if (isCompleted) {
      clearSession();
      return;
    }
    const now = Date.now();
    if (isRunning && lastWallNow !== null) {
      advanceClock(now);
      if (isCompleted) {
        clearSession();
        return;
      }
    }
    const hasProgress =
      isRunning ||
      amrapRounds > 0 ||
      stopwatchElapsedMs > 0 ||
      stopwatchLaps.length > 0 ||
      (config.mode !== "stopwatch" && elapsedTotalMs() > 0);
    if (!hasProgress) {
      clearSession();
      return;
    }
    const snapshot = createSessionSnapshot(
      {
        activePresetId,
        config,
        isRunning,
        currentStepIndex,
        stepRemainingMs,
        amrapRounds,
        stopwatchElapsedMs,
        stopwatchLaps,
      },
      now
    );
    if (!snapshot) return;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
    } catch {}
  }

  function armOneShotAudioUnlock() {
    const unlock = () => {
      audio.ensureContext();
      if (isRunning) audio.acquireWakeLock();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  function restoreSavedSession() {
    try {
      const rawStr = localStorage.getItem(SESSION_KEY);
      if (!rawStr) return false;
      const raw = JSON.parse(rawStr);
      const restored = restoreSessionSnapshot(raw, Date.now());
      if (!restored) {
        clearSession();
        return false;
      }
      if (restored.status === "expired_completed") {
        clearSession();
        if (restored.ageMs <= 30 * 60 * 1000) {
          showToast("前回のワークアウトは終了済みのためリセットしました");
        }
        return false;
      }

      config = restored.config;
      activePresetId = restored.activePresetId;
      timeline = restored.timeline;
      totalDurationSec = restored.totalDurationSec;
      currentStepIndex = restored.currentStepIndex;
      stepRemainingMs = restored.stepRemainingMs;
      amrapRounds = restored.amrapRounds;
      stopwatchElapsedMs = restored.stopwatchElapsedMs;
      stopwatchLaps = restored.stopwatchLaps;
      isCompleted = false;
      lastAnnouncedSec = null;

      activePresetNameEl.textContent = config.name;
      amrapRoundsCountEl.textContent = String(amrapRounds);
      syncModeUI();
      renderPresets();
      renderSettings();
      renderExerciseEditor();
      renderTimelineStrip();
      renderLaps();

      if (restored.status === "restored_running") {
        isRunning = true;
        lastWallNow = Date.now();
        startBackgroundTicker();
        armOneShotAudioUnlock();
        updateVisuals();
        rafId = requestAnimationFrame(renderLoop);
        persistSession();
        showToast(
          audio.soundEnabled
            ? "前回のセッションを復帰しました（音声は画面タップで有効）"
            : "前回のセッションを復帰しました"
        );
      } else {
        isRunning = false;
        lastWallNow = null;
        updateVisuals();
        showToast("一時停止中のセッションを復帰しました");
      }
      return true;
    } catch {
      clearSession();
      return false;
    }
  }

  // ---------- Rebuild & Reset ----------
  function rebuildAndReset() {
    clearSession();
    ensureExercisesLength(config);
    timeline = buildTimeline(config);
    totalDurationSec = timeline.reduce((acc, s) => acc + s.duration, 0);
    currentStepIndex = 0;
    stepRemainingMs = timeline.length > 0 ? timeline[0].duration * 1000 : 0;
    amrapRounds = 0;
    stopwatchElapsedMs = 0;
    stopwatchLaps = [];
    isCompleted = false;
    lastAnnouncedSec = null;

    amrapRoundsCountEl.textContent = "0";
    renderSettings();
    renderExerciseEditor();
    renderTimelineStrip();
    renderLaps();
    updateVisuals();
  }

  // ---------- Visual Update ----------
  function updateVisuals() {
    // Stopwatch Mode Visuals
    if (config.mode === "stopwatch") {
      rootEl.setAttribute("data-phase", isRunning ? "work" : stopwatchElapsedMs > 0 ? "prep" : "rest");
      phaseBadgeEl.textContent = isRunning ? "計測中" : stopwatchElapsedMs > 0 ? "一時停止" : "ストップウォッチ";
      timeDisplayEl.textContent = formatStopwatch(stopwatchElapsedMs);
      nextUpEl.textContent = stopwatchLaps.length > 0 ? `最新ラップ: #${stopwatchLaps.length}` : "ラップボタンを押して区間記録";

      // 60-second sweeping chronograph dial
      const secCycle = (stopwatchElapsedMs % 60000) / 60000;
      phaseRingEl.style.strokeDashoffset = `${PHASE_CIRC * (1 - secCycle)}`;
      totalRingEl.style.strokeDashoffset = `${TOTAL_CIRC}`;

      const headAngle = -Math.PI / 2 + secCycle * Math.PI * 2;
      ringHeadDotEl.setAttribute("cx", (180 + PHASE_RADIUS * Math.cos(headAngle)).toFixed(2));
      ringHeadDotEl.setAttribute("cy", (180 + PHASE_RADIUS * Math.sin(headAngle)).toFixed(2));
      ringHeadDotEl.style.opacity = stopwatchElapsedMs > 0 ? "1" : "0";

      btnToggle.classList.toggle("is-running", isRunning);
      btnToggleLabel.textContent = isRunning ? "一時停止" : stopwatchElapsedMs > 0 ? "再開" : "スタート";
      return;
    }

    // Countdown Modes (Interval / EMOM / AMRAP)
    const step = timeline[currentStepIndex];
    const phaseKey = isCompleted ? "complete" : step ? step.type : "prep";
    rootEl.setAttribute("data-phase", phaseKey);

    // Find next work step for preview
    let nextWorkStep = null;
    for (let i = currentStepIndex + 1; i < timeline.length; i++) {
      if (timeline[i].type === "work") {
        nextWorkStep = timeline[i];
        break;
      }
    }

    if (isCompleted) {
      phaseBadgeEl.textContent = PHASE_LABELS.complete;
      timeDisplayEl.textContent = "00:00";
      nextUpEl.textContent =
        config.mode === "amrap"
          ? `AMRAP達成: ${amrapRounds} ラウンド！`
          : "お疲れ様でした！素晴らしいワークアウト！";
      roundDisplayEl.textContent =
        config.mode === "amrap" ? `${amrapRounds} R` : `${config.rounds} / ${config.rounds}`;
      setDisplayEl.textContent = `${config.sets} / ${config.sets}`;
      stepProgressTextEl.textContent = `完了 ${timeline.length} / ${timeline.length}`;

      exerciseSpotlightEyebrowEl.textContent = "ワークアウト完了";
      exerciseSpotlightNameEl.textContent = "ナイスファイト！";
      exerciseSpotlightIconEl.innerHTML = EX.getSvg("burpee");
      exerciseNextChipEl.hidden = true;
    } else if (step) {
      const elapsedMs = elapsedTotalMs();
      phaseBadgeEl.textContent = isRunning
        ? step.label
        : elapsedMs > 0
        ? `${step.label} (一時停止)`
        : `${step.label} ・ 待機中`;
      timeDisplayEl.textContent = formatTime(stepRemainingMs / 1000);
      roundDisplayEl.textContent =
        config.mode === "amrap" ? `${amrapRounds} R` : `${step.round} / ${config.rounds}`;
      setDisplayEl.textContent = `${step.set} / ${config.sets}`;
      stepProgressTextEl.textContent = `ステップ ${currentStepIndex + 1} / ${timeline.length}`;

      // Exercise spotlight content
      const ex = step.exercise || { icon: "squat", name: step.label };
      if (step.type === "prep") {
        exerciseSpotlightEyebrowEl.textContent = "まもなく開始（最初の種目）";
        exerciseSpotlightNameEl.textContent = ex.name;
        exerciseSpotlightIconEl.innerHTML = EX.getSvg(ex.icon);
      } else if (step.type === "rest" || step.type === "setrest") {
        exerciseSpotlightEyebrowEl.textContent = step.label;
        exerciseSpotlightNameEl.textContent = nextWorkStep ? `次は「${nextWorkStep.exercise.name}」` : ex.name;
        exerciseSpotlightIconEl.innerHTML = EX.getSvg(nextWorkStep ? nextWorkStep.exercise.icon : "rest");
      } else {
        exerciseSpotlightEyebrowEl.textContent =
          config.mode === "amrap" ? "AMRAP メニュー" : `ラウンド ${step.round} / ${config.rounds}`;
        exerciseSpotlightNameEl.textContent = ex.name;
        exerciseSpotlightIconEl.innerHTML = EX.getSvg(ex.icon);
      }

      if (nextWorkStep && step.type === "work") {
        exerciseNextChipEl.hidden = false;
        exerciseNextIconEl.innerHTML = EX.getSvg(nextWorkStep.exercise.icon);
        exerciseNextNameEl.textContent = nextWorkStep.exercise.name;
      } else {
        exerciseNextChipEl.hidden = true;
      }

      const nextStep = timeline[currentStepIndex + 1];
      if (nextStep) {
        const nextTitle =
          nextStep.type === "work" && nextStep.exercise
            ? `${nextStep.exercise.name} ${formatTimeExact(nextStep.duration)}`
            : `${nextStep.label} ${formatTimeExact(nextStep.duration)}`;
        nextUpEl.textContent = `次: ${nextTitle}`;
      } else {
        nextUpEl.textContent = config.mode === "amrap" ? "限界までラウンドを積み上げよう！" : "最後の区間です！";
      }
    }

    // Ring geometry
    let phaseProgress = 0;
    if (isCompleted) {
      phaseProgress = 1;
    } else if (step && step.duration > 0) {
      phaseProgress = 1 - Math.max(0, Math.min(1, stepRemainingMs / (step.duration * 1000)));
    }
    const remainingRatio = isCompleted ? 1 : 1 - phaseProgress;
    phaseRingEl.style.strokeDashoffset = `${PHASE_CIRC * (1 - remainingRatio)}`;

    const headAngle = -Math.PI / 2 + remainingRatio * Math.PI * 2;
    ringHeadDotEl.setAttribute("cx", (180 + PHASE_RADIUS * Math.cos(headAngle)).toFixed(2));
    ringHeadDotEl.setAttribute("cy", (180 + PHASE_RADIUS * Math.sin(headAngle)).toFixed(2));
    ringHeadDotEl.style.opacity = remainingRatio > 0.005 ? "1" : "0";

    const elapsedMs = elapsedTotalMs();
    const totalMs = totalDurationSec * 1000;
    const overallRatio = totalMs > 0 ? Math.min(1, elapsedMs / totalMs) : 0;
    totalRingEl.style.strokeDashoffset = `${TOTAL_CIRC * (1 - overallRatio)}`;

    elapsedDisplayEl.textContent = formatTimeExact(elapsedMs / 1000);
    remainingDisplayEl.textContent = formatTime(Math.max(0, totalMs - elapsedMs) / 1000);

    // Timeline bar fills
    const segs = timelineBarEl.children;
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const fill = seg.firstElementChild;
      seg.classList.toggle("active", !isCompleted && i === currentStepIndex);
      if (isCompleted || i < currentStepIndex) {
        fill.style.width = "100%";
      } else if (i === currentStepIndex) {
        fill.style.width = `${(phaseProgress * 100).toFixed(2)}%`;
      } else {
        fill.style.width = "0%";
      }
    }

    // Highlight active exercise row in editor
    const editorRows = exerciseEditorListEl.children;
    const activeRound = !isCompleted && step ? step.round : -1;
    for (let i = 0; i < editorRows.length; i++) {
      editorRows[i].classList.toggle("is-active", i + 1 === activeRound);
    }

    btnToggle.classList.toggle("is-running", isRunning);
    if (isCompleted) {
      btnToggleLabel.textContent = "もう一度";
    } else if (isRunning) {
      btnToggleLabel.textContent = "一時停止";
    } else if (elapsedMs > 0) {
      btnToggleLabel.textContent = "再開";
    } else {
      btnToggleLabel.textContent = "スタート";
    }
  }

  function elapsedTotalMs() {
    return computeElapsedTotalMs({
      isCompleted,
      totalDurationSec,
      timeline,
      currentStepIndex,
      stepRemainingMs,
    });
  }

  // ---------- Drift-Free Wall-Clock Engine ----------
  function announcePhaseStart(step) {
    if (!step) return;
    const exName = step.exercise ? step.exercise.name : "";
    if (step.type === "work") {
      audio.workStart();
      audio.speak(`ラウンド${step.round}、${exName}、スタート`);
      audio.sendBackgroundNotification(`運動スタート (R${step.round})`, `${exName} · ${formatTimeExact(step.duration)}`);
      announceForScreenReader(`ラウンド${step.round}、${exName}、${formatTimeExact(step.duration)}開始`);
    } else if (step.type === "rest") {
      audio.restStart();
      audio.speak("休憩");
      audio.sendBackgroundNotification("休憩", `${formatTimeExact(step.duration)} 休んでください`);
      announceForScreenReader(`休憩 ${formatTimeExact(step.duration)}`);
    } else if (step.type === "setrest") {
      audio.setRestStart();
      audio.speak("セット休憩");
      audio.sendBackgroundNotification("セット休憩", `${formatTimeExact(step.duration)} リカバリー`);
      announceForScreenReader(`セット休憩 ${formatTimeExact(step.duration)}`);
    } else if (step.type === "prep") {
      audio.prepStart();
      audio.speak(`準備してください。次は${exName}`);
      announceForScreenReader(`準備カウント ${formatTimeExact(step.duration)}、次は${exName}`);
    }
  }

  function pulseTimeDisplay() {
    timeDisplayEl.classList.remove("pulse-tick");
    void timeDisplayEl.offsetWidth;
    timeDisplayEl.classList.add("pulse-tick");
  }

  function advanceClock(wallNow) {
    if (!isRunning) return;
    const state = {
      mode: config.mode,
      timeline,
      currentStepIndex,
      stepRemainingMs,
      stopwatchElapsedMs,
      isRunning,
      isCompleted,
      lastWallNow,
      lastAnnouncedSec,
    };

    const events = advanceTimerState(state, wallNow);

    currentStepIndex = state.currentStepIndex;
    stepRemainingMs = state.stepRemainingMs;
    stopwatchElapsedMs = state.stopwatchElapsedMs;
    lastWallNow = state.lastWallNow;
    lastAnnouncedSec = state.lastAnnouncedSec;

    for (const ev of events) {
      if (ev.type === "complete") {
        finishWorkout();
        return;
      } else if (ev.type === "phaseStart") {
        announcePhaseStart(ev.step);
        persistSession();
      } else if (ev.type === "countdown") {
        audio.countdownTick();
        pulseTimeDisplay();
      }
    }
  }

  function renderLoop() {
    if (!isRunning) return;
    advanceClock(Date.now());
    updateVisuals();
    rafId = requestAnimationFrame(renderLoop);
  }

  function startBackgroundTicker() {
    if (worker) {
      worker.postMessage({ command: "start", intervalMs: 100 });
    } else {
      clearInterval(fallbackIntervalId);
      fallbackIntervalId = setInterval(() => advanceClock(Date.now()), 100);
    }
  }

  function stopBackgroundTicker() {
    if (worker) {
      worker.postMessage({ command: "stop" });
    }
    clearInterval(fallbackIntervalId);
    fallbackIntervalId = null;
  }

  function startTimer() {
    if (config.mode !== "stopwatch" && timeline.length === 0) return;
    audio.ensureContext();

    if (isCompleted) {
      rebuildAndReset();
    }

    const startingFresh = config.mode === "stopwatch" ? stopwatchElapsedMs === 0 : elapsedTotalMs() === 0;
    isRunning = true;
    lastWallNow = Date.now();

    audio.acquireWakeLock();
    startBackgroundTicker();

    if (startingFresh) {
      if (config.mode === "stopwatch") {
        audio.workStart();
      } else {
        announcePhaseStart(timeline[currentStepIndex]);
      }
    }

    updateVisuals();
    persistSession();
    rafId = requestAnimationFrame(renderLoop);
  }

  function pauseTimer() {
    if (isRunning) {
      advanceClock(Date.now());
    }
    isRunning = false;
    lastWallNow = null;
    stopBackgroundTicker();
    audio.releaseWakeLock();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateVisuals();
    persistSession();
  }

  function toggleTimer() {
    if (isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  }

  function resetTimer() {
    pauseTimer();
    rebuildAndReset();
  }

  function jumpToStep(index) {
    if (config.mode === "stopwatch" || index < 0 || index >= timeline.length) return;
    isCompleted = false;
    currentStepIndex = index;
    stepRemainingMs = timeline[index].duration * 1000;
    lastAnnouncedSec = null;
    if (isRunning) {
      lastWallNow = Date.now();
      announcePhaseStart(timeline[index]);
    }
    updateVisuals();
    persistSession();
  }

  function prevStep() {
    if (timeline.length === 0) return;
    if (isCompleted) {
      jumpToStep(timeline.length - 1);
      return;
    }
    const currentStep = timeline[currentStepIndex];
    const elapsedInStep = currentStep.duration * 1000 - stepRemainingMs;
    if (elapsedInStep > 2000 || currentStepIndex === 0) {
      jumpToStep(currentStepIndex);
    } else {
      jumpToStep(currentStepIndex - 1);
    }
  }

  function nextOrLap() {
    if (config.mode === "stopwatch") {
      if (stopwatchElapsedMs === 0 && !isRunning) return;
      const prevTotal = stopwatchLaps.length > 0 ? stopwatchLaps[stopwatchLaps.length - 1].totalMs : 0;
      const totalMs = stopwatchElapsedMs;
      stopwatchLaps.push({
        num: stopwatchLaps.length + 1,
        splitMs: totalMs - prevTotal,
        totalMs,
      });
      audio.lapBeep();
      renderLaps();
      updateVisuals();
      persistSession();
      return;
    }

    if (timeline.length === 0 || isCompleted) return;
    if (currentStepIndex < timeline.length - 1) {
      jumpToStep(currentStepIndex + 1);
    } else {
      finishWorkout();
    }
  }

  function finishWorkout() {
    isRunning = false;
    isCompleted = true;
    stepRemainingMs = 0;
    lastWallNow = null;
    clearSession();
    stopBackgroundTicker();
    audio.releaseWakeLock();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    audio.completeFanfare();
    audio.speak("ワークアウト完了！お疲れ様でした！");
    audio.sendBackgroundNotification("ワークアウト完了！", "お疲れ様でした！素晴らしいセッションでした！");
    announceForScreenReader("ワークアウト完了！お疲れ様でした！");
    launchConfetti();
    updateVisuals();
  }

  // Persist right before background/unload & re-sync on foreground return
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      persistSession();
    } else if (isRunning) {
      advanceClock(Date.now());
      updateVisuals();
      audio.acquireWakeLock();
    }
  });

  window.addEventListener("pagehide", () => {
    persistSession();
  });

  // ---------- Confetti ----------
  function launchConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#ff4d4f", "#ff7a33", "#06d6a0", "#00d2ff", "#fbbf24", "#a855f7"];
    const particles = Array.from({ length: 110 }, () => ({
      x: canvas.width * (0.25 + Math.random() * 0.5),
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 11,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    let frames = 0;
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rot += p.vrot;
        if (frames > 75) p.alpha -= 0.02;
        if (p.alpha > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
        }
      }
      frames++;
      if (alive && frames < 160) {
        requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(draw);
  }

  // ---------- Tab Navigation (Desktop Side Tabs & Mobile Bottom Nav) ----------
  function setDesktopSideTab(tabName) {
    document.querySelectorAll(".panel-tab").forEach((b) => {
      const active = b.dataset.sideTab === tabName;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".side-view").forEach((view) => {
      view.classList.toggle("active", view.dataset.sideView === tabName);
    });
  }

  function setMobileTab(tabName) {
    rootEl.setAttribute("data-mobile-tab", tabName);
    document.querySelectorAll(".mobile-nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mobileNav === tabName);
    });
    if (tabName !== "timer") {
      setDesktopSideTab(tabName);
    }
  }

  // ---------- Event Listeners ----------
  document.querySelectorAll(".mode-tab").forEach((tab) => {
    tab.addEventListener("click", () => setMode(tab.dataset.modeSelect));
  });

  document.querySelectorAll(".panel-tab").forEach((tab) => {
    tab.addEventListener("click", () => setDesktopSideTab(tab.dataset.sideTab));
  });

  document.querySelectorAll(".mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMobileTab(btn.dataset.mobileNav));
  });

  btnToggle.addEventListener("click", toggleTimer);
  btnReset.addEventListener("click", resetTimer);
  btnPrev.addEventListener("click", prevStep);
  btnNext.addEventListener("click", nextOrLap);

  btnAmrapPlus.addEventListener("click", () => {
    amrapRounds += 1;
    amrapRoundsCountEl.textContent = String(amrapRounds);
    audio.lapBeep();
    updateVisuals();
    persistSession();
  });

  btnAmrapMinus.addEventListener("click", () => {
    amrapRounds = Math.max(0, amrapRounds - 1);
    amrapRoundsCountEl.textContent = String(amrapRounds);
    updateVisuals();
    persistSession();
  });

  btnAutofillExercises.addEventListener("click", () => {
    const count = config.mode === "amrap" ? 1 : config.rounds;
    config.exercises = Array.from({ length: count }, (_, i) => {
      const pick = RECOMMENDED_ROTATION[i % RECOMMENDED_ROTATION.length];
      return { icon: pick.icon, name: pick.name };
    });
    timeline = buildTimeline(config);
    renderExerciseEditor();
    renderTimelineStrip();
    updateVisuals();
    showToast("おすすめの全身メニューを自動配置しました");
  });

  btnClosePicker.addEventListener("click", closeIconPicker);
  iconPickerModal.addEventListener("click", (e) => {
    if (e.target === iconPickerModal) closeIconPicker();
  });

  btnSound.addEventListener("click", () => {
    audio.soundEnabled = !audio.soundEnabled;
    syncToolbarButtons();
    savePrefs();
    if (audio.soundEnabled) audio.countdownTick();
  });

  btnVoice.addEventListener("click", () => {
    audio.voiceEnabled = !audio.voiceEnabled;
    syncToolbarButtons();
    savePrefs();
    if (audio.voiceEnabled) audio.speak("音声ガイドオン");
  });

  btnVibrate.addEventListener("click", () => {
    audio.vibrateEnabled = !audio.vibrateEnabled;
    syncToolbarButtons();
    savePrefs();
    if (audio.vibrateEnabled) audio.vibrate(60);
    showToast(audio.vibrateEnabled ? "バイブレーション ON" : "バイブレーション OFF");
  });

  btnNotify.addEventListener("click", async () => {
    if (!audio.notifyEnabled) {
      const perm = await audio.requestNotificationPermission();
      if (perm === "granted") {
        audio.notifyEnabled = true;
        showToast("バックグラウンド通知をオンにしました");
      } else if (perm === "unsupported") {
        showToast("このブラウザはOS通知に未対応です");
      } else {
        showToast("通知の許可が拒否されています");
      }
    } else {
      audio.notifyEnabled = false;
      showToast("バックグラウンド通知をオフにしました");
    }
    syncToolbarButtons();
    savePrefs();
  });

  // ---------- Gym / Court Large-Screen Display Mode ----------
  let isGymMode = false;

  function setGymMode(enabled) {
    isGymMode = Boolean(enabled);
    rootEl.setAttribute("data-gym-mode", isGymMode ? "true" : "false");
    btnFullscreen.classList.toggle("active", isGymMode);
    btnFullscreen.setAttribute("aria-pressed", String(isGymMode));
    btnExitGym.hidden = !isGymMode;

    if (isGymMode) {
      setMobileTab("timer");
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  btnFullscreen.addEventListener("click", () => setGymMode(!isGymMode));
  btnExitGym.addEventListener("click", () => setGymMode(false));

  // ---------- QR Code & URL Share + JSON Backup ----------
  let currentShareUrl = "";

  function isIdenticalToBuiltinPreset(cfg, preset) {
    if (!preset || cfg.mode !== (preset.mode || "interval")) return false;
    if (
      cfg.name !== preset.name ||
      cfg.prep !== preset.prep ||
      cfg.work !== preset.work ||
      cfg.rest !== preset.rest ||
      cfg.rounds !== preset.rounds ||
      cfg.sets !== preset.sets ||
      cfg.setRest !== preset.setRest ||
      (cfg.amrapMinutes || 8) !== (preset.amrapMinutes || 8)
    ) {
      return false;
    }
    const curEx = ensureExercisesLength(clonePreset(cfg));
    const refEx = ensureExercisesLength(clonePreset(preset));
    if (curEx.length !== refEx.length) return false;
    for (let i = 0; i < curEx.length; i++) {
      if (curEx[i].icon !== refEx[i].icon || curEx[i].name !== refEx[i].name) return false;
    }
    return true;
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    if (config.mode === "stopwatch") {
      url.searchParams.set("p", "stopwatch");
      return url.toString();
    }
    const matchedBuiltin = BUILTIN_PRESETS.find((p) => isIdenticalToBuiltinPreset(config, p));
    if (matchedBuiltin) {
      url.searchParams.set("p", matchedBuiltin.id);
      return url.toString();
    }
    const encoded = encodeWorkoutToParam(config);
    url.searchParams.set("m", encoded);
    return url.toString();
  }

  function openShareModal() {
    currentShareUrl = buildShareUrl();
    const stats = computeConfigStats(config);
    const modeName =
      config.mode === "emom"
        ? "EMOM"
        : config.mode === "amrap"
        ? "AMRAP"
        : config.mode === "stopwatch"
        ? "ストップウォッチ"
        : "インターバル";

    shareMenuNameEl.textContent = config.name || "カスタムメニュー";
    shareMenuMetaEl.textContent =
      config.mode === "stopwatch"
        ? `${modeName}モード`
        : `${modeName} · 合計 ${formatTimeExact(stats.total)} · ${config.rounds}ラウンド`;

    if (QR) {
      try {
        qrCodeBoxEl.innerHTML = QR.toSvg(currentShareUrl, 4);
      } catch {
        qrCodeBoxEl.innerHTML = `<div class="laps-empty">メニューが長すぎるためQRを生成できませんでした（URLコピーをご利用ください）</div>`;
      }
    }

    btnNativeShare.hidden = typeof navigator.share !== "function";
    shareModal.hidden = false;
  }

  function closeShareModal() {
    shareModal.hidden = true;
  }

  btnShareQr.addEventListener("click", openShareModal);
  btnCloseShare.addEventListener("click", closeShareModal);
  shareModal.addEventListener("click", (e) => {
    if (e.target === shareModal) closeShareModal();
  });

  btnCopyShareUrl.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(currentShareUrl);
      showToast("共有URLをコピーしました！");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = currentShareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("共有URLをコピーしました！");
    }
  });

  btnNativeShare.addEventListener("click", async () => {
    if (typeof navigator.share !== "function") return;
    try {
      await navigator.share({
        title: `品川マリンズ 練習メニュー: ${config.name || "ワークアウト"}`,
        text: "品川マリンズ ワークアウトタイマーの練習メニューを共有します。",
        url: currentShareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  });

  btnExportJson.addEventListener("click", () => {
    const json = serializePresetsBackup(customPresets, config);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shinagawa-marines-menus.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("メニューをJSONファイルに書き出しました");
  });

  btnImportJson.addEventListener("click", () => {
    inputImportJson.value = "";
    inputImportJson.click();
  });

  inputImportJson.addEventListener("change", () => {
    const file = inputImportJson.files && inputImportJson.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parsePresetsBackup(String(reader.result || ""));
      if (!parsed) {
        showToast("JSONファイルの形式が正しくありません");
        return;
      }
      let added = 0;
      const existingIds = new Set(customPresets.map((p) => p.id));
      for (const preset of parsed.customPresets) {
        if (!existingIds.has(preset.id)) {
          customPresets.push(preset);
          existingIds.add(preset.id);
          added++;
        }
      }
      saveCustomPresets();
      if (parsed.activeWorkout) {
        selectPreset(parsed.activeWorkout);
      } else {
        renderPresets();
      }
      closeShareModal();
      showToast(`メニューを読み込みました（プリセット +${added}件）`);
    };
    reader.readAsText(file);
  });

  function loadSharedWorkoutFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const presetId = params.get("p");
      if (presetId === "stopwatch") {
        config = { ...config, mode: "stopwatch", name: "ストップウォッチ", exercises: [] };
        activePresetId = "stopwatch";
        activePresetNameEl.textContent = config.name;
        showToast("共有メニュー「ストップウォッチ」を読み込みました");
        return true;
      }
      if (presetId) {
        const builtin = BUILTIN_PRESETS.find((p) => p.id === presetId);
        if (builtin) {
          config = clonePreset(builtin);
          activePresetId = builtin.id;
          activePresetNameEl.textContent = builtin.name;
          showToast(`共有メニュー「${builtin.name}」を読み込みました`);
          return true;
        }
      }
      const encoded = params.get("m");
      if (!encoded) return false;
      const decoded = decodeWorkoutFromParam(encoded);
      if (!decoded) return false;
      config = decoded;
      activePresetId = decoded.id;
      activePresetNameEl.textContent = decoded.name;
      showToast(`共有メニュー「${decoded.name}」を読み込みました`);
      return true;
    } catch {
      return false;
    }
  }

  btnTheme.addEventListener("click", () => {
    const next = rootEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
    rootEl.setAttribute("data-theme", next);
    savePrefs();
  });

  // Stepper controls (click & press-and-hold)
  document.querySelectorAll(".step-btn").forEach((btn) => {
    let holdTimer = null;
    let holdInterval = null;

    const applyDelta = () => {
      const field = btn.dataset.field;
      const delta = Number(btn.dataset.delta);
      const limits = FIELD_LIMITS[field];
      if (!limits) return;

      const current = config[field] ?? 0;
      const nextVal = Math.max(limits.min, Math.min(limits.max, current + delta));
      if (nextVal === current) return;

      pauseTimer();
      config[field] = nextVal;
      activePresetId = "custom";
      config.name =
        config.mode === "amrap"
          ? `AMRAP ${config.amrapMinutes}分`
          : config.mode === "emom"
          ? `EMOM ${config.rounds}R`
          : "カスタム設定";
      activePresetNameEl.textContent = config.name;
      rebuildAndReset();
      renderPresets();
    };

    const stopHold = () => {
      clearTimeout(holdTimer);
      clearInterval(holdInterval);
      holdTimer = null;
      holdInterval = null;
    };

    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      applyDelta();
      holdTimer = setTimeout(() => {
        holdInterval = setInterval(applyDelta, 85);
      }, 360);
    });

    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointerleave", stopHold);
    btn.addEventListener("pointercancel", stopHold);
  });

  // Save custom preset (with exercises & mode!)
  savePresetForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawName = customPresetInput.value.trim();
    const name = rawName || `マイメニュー ${customPresets.length + 1}`;
    const newPreset = {
      id: `custom_${Date.now()}`,
      mode: config.mode === "stopwatch" ? "interval" : config.mode,
      name,
      prep: config.prep,
      work: config.work,
      rest: config.rest,
      rounds: config.rounds,
      sets: config.sets,
      setRest: config.setRest,
      amrapMinutes: config.amrapMinutes || 8,
      exercises: ensureExercisesLength(config).map((ex) => ({ icon: ex.icon, name: ex.name })),
    };
    customPresets.push(newPreset);
    saveCustomPresets();
    customPresetInput.value = "";
    activePresetId = newPreset.id;
    config.name = newPreset.name;
    activePresetNameEl.textContent = newPreset.name;
    renderPresets();
    showToast(`「${name}」を保存しました`);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "Escape") {
      if (!shareModal.hidden) {
        closeShareModal();
        return;
      }
      if (!iconPickerModal.hidden) {
        closeIconPicker();
        return;
      }
      if (isGymMode) {
        setGymMode(false);
        return;
      }
    }
    if (e.code === "Space") {
      e.preventDefault();
      toggleTimer();
    } else if (e.key === "r" || e.key === "R") {
      resetTimer();
    } else if (e.key === "ArrowLeft") {
      prevStep();
    } else if (e.key === "ArrowRight") {
      nextOrLap();
    } else if (e.key === "m" || e.key === "M") {
      btnSound.click();
    } else if (e.key === "f" || e.key === "F" || e.key === "g" || e.key === "G") {
      setGymMode(!isGymMode);
    }
  });

  // ---------- PWA Install Prompt & Service Worker ----------
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBannerEl.hidden = false;
  });

  btnInstall.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const result = await deferredInstallPrompt.userChoice;
    if (result.outcome === "accepted") {
      showToast("ホーム画面に追加しました！");
    }
    deferredInstallPrompt = null;
    installBannerEl.hidden = true;
  });

  btnDismissInstall.addEventListener("click", () => {
    installBannerEl.hidden = true;
  });

  window.addEventListener("appinstalled", () => {
    installBannerEl.hidden = true;
    showToast("PWAアプリのインストール完了！");
  });

  if ("serviceWorker" in navigator) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) {
        showToast("アプリが最新版に更新されました（再読み込みで反映）");
      }
      hadController = true;
    });

    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // ---------- Init ----------
  loadPrefs();
  syncToolbarButtons();
  renderDialTicks();
  const loadedFromUrl = loadSharedWorkoutFromUrl();
  const restoredSession = !loadedFromUrl && restoreSavedSession();
  if (!restoredSession) {
    activePresetNameEl.textContent = config.name;
    syncModeUI();
    renderPresets();
    rebuildAndReset();
  }
})();
