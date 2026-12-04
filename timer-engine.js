/* =========================================================
   PULSE / Shinagawa Marines — Pure Timer Engine Module
   Universal module (Browser global window.PULSE_ENGINE + Node.js CJS)
   Zero dependencies; deterministic & unit-testable.
   ========================================================= */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PULSE_ENGINE = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, () => {
  const RECOMMENDED_ROTATION = [
    { icon: "jumping_jack", name: "ジャンピングジャック" },
    { icon: "squat", name: "スクワット" },
    { icon: "pushup", name: "腕立て伏せ" },
    { icon: "climber", name: "マウンテンクライマー" },
    { icon: "lunge", name: "ランジ" },
    { icon: "plank", name: "プランク" },
    { icon: "crunch", name: "腹筋クランチ" },
    { icon: "burpee", name: "バーピー" },
  ];

  const PHASE_LABELS = {
    prep: "準備",
    work: "運動",
    rest: "休憩",
    setrest: "セット休憩",
    complete: "完了！",
  };

  const FIELD_LIMITS = {
    prep: { min: 0, max: 60 },
    work: { min: 5, max: 3600 },
    rest: { min: 0, max: 1800 },
    rounds: { min: 1, max: 50 },
    sets: { min: 1, max: 20 },
    setRest: { min: 0, max: 1800 },
    amrapMinutes: { min: 1, max: 60 },
  };

  function formatTime(totalSeconds) {
    const sec = Math.max(0, Math.ceil(totalSeconds));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatTimeExact(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatStopwatch(ms) {
    const clamped = Math.max(0, ms);
    const totalSec = Math.floor(clamped / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const centis = Math.floor((clamped % 1000) / 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
  }

  function ensureExercisesLength(cfg) {
    const needed = cfg.mode === "amrap" ? 1 : cfg.mode === "stopwatch" ? 0 : Math.max(1, cfg.rounds || 1);
    if (!Array.isArray(cfg.exercises)) cfg.exercises = [];
    while (cfg.exercises.length < needed) {
      const idx = cfg.exercises.length;
      const fallback = RECOMMENDED_ROTATION[idx % RECOMMENDED_ROTATION.length];
      cfg.exercises.push({ icon: fallback.icon, name: fallback.name });
    }
    return cfg.exercises.slice(0, needed);
  }

  function getExerciseForRound(cfg, roundNum) {
    const list = ensureExercisesLength(cfg);
    if (list.length === 0) return { icon: "squat", name: "ワークアウト" };
    return list[(roundNum - 1) % list.length];
  }

  function buildTimeline(cfg) {
    if (cfg.mode === "stopwatch") return [];
    const steps = [];

    if (cfg.prep > 0) {
      const firstEx = getExerciseForRound(cfg, 1);
      steps.push({
        type: "prep",
        label: PHASE_LABELS.prep,
        duration: cfg.prep,
        round: 1,
        set: 1,
        exercise: firstEx,
      });
    }

    if (cfg.mode === "amrap") {
      const ex = getExerciseForRound(cfg, 1);
      steps.push({
        type: "work",
        label: "AMRAP",
        duration: (cfg.amrapMinutes || 8) * 60,
        round: 1,
        set: 1,
        exercise: ex,
      });
      return steps;
    }

    if (cfg.mode === "emom") {
      for (let r = 1; r <= cfg.rounds; r++) {
        steps.push({
          type: "work",
          label: "EMOM",
          duration: cfg.work,
          round: r,
          set: 1,
          exercise: getExerciseForRound(cfg, r),
        });
      }
      return steps;
    }

    // Default: Interval mode
    const sets = Math.max(1, cfg.sets || 1);
    const rounds = Math.max(1, cfg.rounds || 1);
    for (let s = 1; s <= sets; s++) {
      for (let r = 1; r <= rounds; r++) {
        steps.push({
          type: "work",
          label: PHASE_LABELS.work,
          duration: cfg.work,
          round: r,
          set: s,
          exercise: getExerciseForRound(cfg, r),
        });

        const isLastRoundInSet = r === rounds;
        const isLastSet = s === sets;

        if (!isLastRoundInSet && cfg.rest > 0) {
          steps.push({
            type: "rest",
            label: PHASE_LABELS.rest,
            duration: cfg.rest,
            round: r,
            set: s,
            exercise: { icon: "rest", name: "休憩・呼吸を整える" },
          });
        } else if (isLastRoundInSet && !isLastSet && cfg.setRest > 0) {
          steps.push({
            type: "setrest",
            label: PHASE_LABELS.setrest,
            duration: cfg.setRest,
            round: r,
            set: s,
            exercise: { icon: "rest", name: "セット間休憩・水分補給" },
          });
        }
      }
    }
    return steps;
  }

  function computeConfigStats(cfg) {
    const steps = buildTimeline(cfg);
    let total = 0;
    let work = 0;
    let rest = 0;
    for (const st of steps) {
      total += st.duration;
      if (st.type === "work") work += st.duration;
      if (st.type === "rest" || st.type === "setrest") rest += st.duration;
    }
    return { total, work, rest, steps };
  }

  function computeElapsedTotalMs({ isCompleted, totalDurationSec, timeline, currentStepIndex, stepRemainingMs }) {
    if (isCompleted) return totalDurationSec * 1000;
    let sum = 0;
    for (let i = 0; i < currentStepIndex; i++) {
      sum += timeline[i].duration * 1000;
    }
    const step = timeline[currentStepIndex];
    if (step) {
      sum += Math.max(0, step.duration * 1000 - stepRemainingMs);
    }
    return sum;
  }

  /**
   * Pure deterministic clock advancement.
   * Mutates/returns next timer fields and emits an ordered list of cue events:
   *  - { type: "countdown", sec }
   *  - { type: "phaseStart", step }   (emitted ONCE for the final landed step after multi-step catch-up)
   *  - { type: "complete" }
   */
  function advanceTimerState(state, wallNow) {
    const events = [];
    if (!state.isRunning) return events;

    if (state.lastWallNow === null) {
      state.lastWallNow = wallNow;
      return events;
    }

    const dt = Math.max(0, wallNow - state.lastWallNow);
    state.lastWallNow = wallNow;
    if (dt === 0) return events;

    if (state.mode === "stopwatch") {
      state.stopwatchElapsedMs += dt;
      return events;
    }

    state.stepRemainingMs -= dt;

    let transitionedStep = null;
    while (state.stepRemainingMs <= 0 && state.isRunning) {
      const overflow = -state.stepRemainingMs;
      state.currentStepIndex += 1;
      state.lastAnnouncedSec = null;

      if (state.currentStepIndex >= state.timeline.length) {
        state.isRunning = false;
        state.isCompleted = true;
        state.stepRemainingMs = 0;
        state.lastWallNow = null;
        events.push({ type: "complete" });
        return events;
      }

      const nextStep = state.timeline[state.currentStepIndex];
      state.stepRemainingMs = nextStep.duration * 1000 - overflow;
      transitionedStep = nextStep;
    }

    if (transitionedStep) {
      events.push({ type: "phaseStart", step: transitionedStep });
      return events;
    }

    const ceilSec = Math.ceil(state.stepRemainingMs / 1000);
    if (dt < 2500 && ceilSec >= 1 && ceilSec <= 3 && ceilSec !== state.lastAnnouncedSec) {
      state.lastAnnouncedSec = ceilSec;
      events.push({ type: "countdown", sec: ceilSec });
    }

    return events;
  }

  const VALID_MODES = new Set(["interval", "emom", "amrap", "stopwatch"]);

  function clampField(field, value, fallback) {
    const lim = FIELD_LIMITS[field];
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    if (!lim) return num;
    return Math.max(lim.min, Math.min(lim.max, Math.round(num)));
  }

  function utf8ToBase64Url(str) {
    let bytes;
    if (typeof TextEncoder !== "undefined") {
      bytes = new TextEncoder().encode(str);
    } else if (typeof Buffer !== "undefined") {
      bytes = Buffer.from(str, "utf8");
    }
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 =
      typeof btoa === "function"
        ? btoa(bin)
        : Buffer.from(bytes).toString("base64");
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToUtf8(b64url) {
    if (typeof b64url !== "string" || b64url.length === 0 || b64url.length > 4000) return null;
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
    if (typeof atob === "function") {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(b64, "base64").toString("utf8");
  }

  function sanitizeWorkoutConfig(raw) {
    if (!raw || typeof raw !== "object") return null;
    const mode = VALID_MODES.has(raw.mode) ? raw.mode : "interval";
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 32) : "共有メニュー";
    const rounds = clampField("rounds", raw.rounds, 8);
    const exercises = Array.isArray(raw.exercises)
      ? raw.exercises.slice(0, 50).map((ex, idx) => {
          if (Array.isArray(ex)) {
            return {
              icon: typeof ex[0] === "string" && ex[0] ? ex[0].slice(0, 24) : "squat",
              name: typeof ex[1] === "string" && ex[1].trim() ? ex[1].trim().slice(0, 36) : `種目 ${idx + 1}`,
            };
          }
          return {
            icon: ex && typeof ex.icon === "string" && ex.icon ? ex.icon.slice(0, 24) : "squat",
            name: ex && typeof ex.name === "string" && ex.name.trim() ? ex.name.trim().slice(0, 36) : `種目 ${idx + 1}`,
          };
        })
      : [];

    const cfg = {
      id: typeof raw.id === "string" && raw.id ? raw.id.slice(0, 48) : `shared_${Date.now()}`,
      mode,
      name,
      prep: clampField("prep", raw.prep, 5),
      work: clampField("work", raw.work, 30),
      rest: clampField("rest", raw.rest, 15),
      rounds,
      sets: clampField("sets", raw.sets, 1),
      setRest: clampField("setRest", raw.setRest, 60),
      amrapMinutes: clampField("amrapMinutes", raw.amrapMinutes, 8),
      exercises,
    };
    ensureExercisesLength(cfg);
    return cfg;
  }

  function encodeWorkoutToParam(cfg) {
    const clean = sanitizeWorkoutConfig(cfg);
    if (!clean) return "";
    const compact = {
      v: 1,
      n: clean.name,
      m: clean.mode,
      p: clean.prep,
      w: clean.work,
      r: clean.rest,
      c: clean.rounds,
      s: clean.sets,
      sr: clean.setRest,
      a: clean.amrapMinutes,
      e: clean.exercises.map((ex) => [ex.icon, ex.name]),
    };
    return utf8ToBase64Url(JSON.stringify(compact));
  }

  function decodeWorkoutFromParam(param) {
    try {
      const jsonStr = base64UrlToUtf8(param);
      if (!jsonStr) return null;
      const d = JSON.parse(jsonStr);
      if (!d || typeof d !== "object") return null;
      return sanitizeWorkoutConfig({
        id: "shared_url",
        name: d.n ?? d.name,
        mode: d.m ?? d.mode,
        prep: d.p ?? d.prep,
        work: d.w ?? d.work,
        rest: d.r ?? d.rest,
        rounds: d.c ?? d.rounds,
        sets: d.s ?? d.sets,
        setRest: d.sr ?? d.setRest,
        amrapMinutes: d.a ?? d.amrapMinutes,
        exercises: d.e ?? d.exercises,
      });
    } catch {
      return null;
    }
  }

  function serializePresetsBackup(customPresets, activeConfig) {
    return JSON.stringify(
      {
        app: "shinagawa-marines-workout",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        activeWorkout: sanitizeWorkoutConfig(activeConfig),
        customPresets: (Array.isArray(customPresets) ? customPresets : [])
          .map((p) => sanitizeWorkoutConfig(p))
          .filter(Boolean),
      },
      null,
      2
    );
  }

  function parsePresetsBackup(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== "object") return null;
      // Support both full backup objects and single workout JSON
      if (Array.isArray(parsed.customPresets) || parsed.activeWorkout) {
        const presets = Array.isArray(parsed.customPresets)
          ? parsed.customPresets.map((p) => sanitizeWorkoutConfig(p)).filter(Boolean)
          : [];
        const activeWorkout = parsed.activeWorkout ? sanitizeWorkoutConfig(parsed.activeWorkout) : null;
        return { customPresets: presets, activeWorkout };
      }
      const single = sanitizeWorkoutConfig(parsed);
      return single ? { customPresets: [single], activeWorkout: single } : null;
    } catch {
      return null;
    }
  }

  return {
    RECOMMENDED_ROTATION,
    PHASE_LABELS,
    FIELD_LIMITS,
    formatTime,
    formatTimeExact,
    formatStopwatch,
    ensureExercisesLength,
    getExerciseForRound,
    buildTimeline,
    computeConfigStats,
    computeElapsedTotalMs,
    advanceTimerState,
    sanitizeWorkoutConfig,
    encodeWorkoutToParam,
    decodeWorkoutFromParam,
    serializePresetsBackup,
    parsePresetsBackup,
  };
});
