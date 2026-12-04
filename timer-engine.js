/* =========================================================
   Shinagawa Marines — Pure Timer Engine Module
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
  const MODE_TO_SHORT = { interval: "i", emom: "e", amrap: "a", stopwatch: "s" };
  const SHORT_TO_MODE = { i: "interval", e: "emom", a: "amrap", s: "stopwatch" };

  // Compact icon table (index 0..15) so custom menu QR URLs stay small & easy to scan
  const COMPACT_ICONS = [
    ["badminton", "フットワーク・ノック"],
    ["sidestep", "チャイナステップ"],
    ["squat", "スクワット"],
    ["pushup", "腕立て伏せ"],
    ["plank", "プランク"],
    ["burpee", "バーピー"],
    ["jumping_jack", "ジャンピングジャック"],
    ["climber", "マウンテンクライマー"],
    ["crunch", "腹筋クランチ"],
    ["lunge", "ランジ"],
    ["boxing", "ボクシング"],
    ["jumprope", "縄跳び"],
    ["high_knees", "腿上げダッシュ"],
    ["stretch", "ストレッチ"],
    ["kettlebell", "ウェイト"],
    ["rest", "休憩・呼吸"],
  ];
  const ICON_ID_TO_INDEX = Object.fromEntries(COMPACT_ICONS.map(([id], idx) => [id, idx]));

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

    const modeCode = MODE_TO_SHORT[clean.mode] || "i";

    // Stopwatch needs minimal payload
    if (clean.mode === "stopwatch") {
      return utf8ToBase64Url(JSON.stringify([2, "s", clean.name]));
    }

    const compactEx = clean.exercises.map((ex) => {
      const idx = ICON_ID_TO_INDEX[ex.icon];
      if (idx !== undefined) {
        if (ex.name === COMPACT_ICONS[idx][1]) return idx;
        return [idx, ex.name];
      }
      return [ex.icon, ex.name];
    });

    // AMRAP compact tuple: [2, "a", name, prep, amrapMinutes, exercises]
    if (clean.mode === "amrap") {
      return utf8ToBase64Url(
        JSON.stringify([2, "a", clean.name, clean.prep, clean.amrapMinutes, compactEx])
      );
    }

    // EMOM compact tuple: [2, "e", name, prep, work, rounds, exercises]
    if (clean.mode === "emom") {
      return utf8ToBase64Url(
        JSON.stringify([2, "e", clean.name, clean.prep, clean.work, clean.rounds, compactEx])
      );
    }

    // Interval compact tuple: [2, "i", name, prep, work, rest, rounds, sets, setRest, exercises]
    return utf8ToBase64Url(
      JSON.stringify([
        2,
        modeCode,
        clean.name,
        clean.prep,
        clean.work,
        clean.rest,
        clean.rounds,
        clean.sets,
        clean.setRest,
        compactEx,
      ])
    );
  }

  function expandCompactExercises(rawEx) {
    if (!Array.isArray(rawEx)) return [];
    return rawEx.map((item, i) => {
      if (typeof item === "number" && COMPACT_ICONS[item]) {
        return { icon: COMPACT_ICONS[item][0], name: COMPACT_ICONS[item][1] };
      }
      if (Array.isArray(item)) {
        const icon =
          typeof item[0] === "number" && COMPACT_ICONS[item[0]]
            ? COMPACT_ICONS[item[0]][0]
            : typeof item[0] === "string"
            ? item[0]
            : "squat";
        const name =
          typeof item[1] === "string" && item[1].trim()
            ? item[1]
            : typeof item[0] === "number" && COMPACT_ICONS[item[0]]
            ? COMPACT_ICONS[item[0]][1]
            : `種目 ${i + 1}`;
        return { icon, name };
      }
      return item;
    });
  }

  function decodeWorkoutFromParam(param) {
    try {
      const jsonStr = base64UrlToUtf8(param);
      if (!jsonStr) return null;
      const d = JSON.parse(jsonStr);
      if (!d) return null;

      // v2 compact array format
      if (Array.isArray(d) && d[0] === 2) {
        const mode = SHORT_TO_MODE[d[1]] || "interval";
        if (mode === "stopwatch") {
          return sanitizeWorkoutConfig({ id: "shared_url", mode: "stopwatch", name: d[2] || "ストップウォッチ", exercises: [] });
        }
        if (mode === "amrap") {
          return sanitizeWorkoutConfig({
            id: "shared_url",
            mode: "amrap",
            name: d[2],
            prep: d[3],
            amrapMinutes: d[4],
            rounds: 1,
            sets: 1,
            exercises: expandCompactExercises(d[5]),
          });
        }
        if (mode === "emom") {
          return sanitizeWorkoutConfig({
            id: "shared_url",
            mode: "emom",
            name: d[2],
            prep: d[3],
            work: d[4],
            rest: 0,
            rounds: d[5],
            sets: 1,
            setRest: 0,
            exercises: expandCompactExercises(d[6]),
          });
        }
        return sanitizeWorkoutConfig({
          id: "shared_url",
          mode: "interval",
          name: d[2],
          prep: d[3],
          work: d[4],
          rest: d[5],
          rounds: d[6],
          sets: d[7],
          setRest: d[8],
          exercises: expandCompactExercises(d[9]),
        });
      }

      // Legacy v1 object format (backward compatible)
      if (typeof d !== "object") return null;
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

  const MAX_SESSION_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

  function sanitizeLaps(laps) {
    if (!Array.isArray(laps)) return [];
    return laps.slice(0, 200).map((lap, idx) => ({
      num: Number.isFinite(Number(lap?.num)) ? Math.max(1, Math.round(Number(lap.num))) : idx + 1,
      splitMs: Math.max(0, Number(lap?.splitMs) || 0),
      totalMs: Math.max(0, Number(lap?.totalMs) || 0),
    }));
  }

  function createSessionSnapshot(session, wallNow) {
    const cleanCfg = sanitizeWorkoutConfig(session?.config);
    if (!cleanCfg || !Number.isFinite(wallNow)) return null;
    return {
      schemaVersion: 1,
      savedAt: Math.round(wallNow),
      activePresetId:
        typeof session.activePresetId === "string" && session.activePresetId
          ? session.activePresetId.slice(0, 64)
          : cleanCfg.id,
      config: cleanCfg,
      isRunning: Boolean(session.isRunning),
      currentStepIndex: Math.max(0, Math.floor(Number(session.currentStepIndex) || 0)),
      stepRemainingMs: Math.max(0, Number(session.stepRemainingMs) || 0),
      amrapRounds: Math.max(0, Math.floor(Number(session.amrapRounds) || 0)),
      stopwatchElapsedMs: Math.max(0, Number(session.stopwatchElapsedMs) || 0),
      stopwatchLaps: sanitizeLaps(session.stopwatchLaps),
    };
  }

  /**
   * Pure session restoration with wall-clock catch-up.
   * Returns:
   *  - null (invalid, empty/untouched, or older than maxAgeMs)
   *  - { status: "expired_completed", config, ageMs }
   *  - { status: "restored_running" | "restored_paused", config, activePresetId, timeline,
   *      totalDurationSec, currentStepIndex, stepRemainingMs, amrapRounds,
   *      stopwatchElapsedMs, stopwatchLaps }
   */
  function restoreSessionSnapshot(raw, wallNow, maxAgeMs = MAX_SESSION_AGE_MS) {
    if (!raw || typeof raw !== "object" || raw.schemaVersion !== 1) return null;
    const savedAt = Number(raw.savedAt);
    if (!Number.isFinite(savedAt) || !Number.isFinite(wallNow)) return null;

    const ageMs = wallNow - savedAt;
    if (ageMs < -60000 || ageMs > maxAgeMs) return null;

    const config = sanitizeWorkoutConfig(raw.config);
    if (!config) return null;

    const timeline = buildTimeline(config);
    const totalDurationSec = timeline.reduce((acc, s) => acc + s.duration, 0);
    const isStopwatch = config.mode === "stopwatch";

    let currentStepIndex = isStopwatch
      ? 0
      : Math.max(0, Math.min(Math.max(0, timeline.length - 1), Math.floor(Number(raw.currentStepIndex) || 0)));

    const currentStep = timeline[currentStepIndex];
    let stepRemainingMs = isStopwatch
      ? 0
      : Math.max(
          0,
          Math.min(
            currentStep ? currentStep.duration * 1000 : 0,
            Number.isFinite(Number(raw.stepRemainingMs))
              ? Number(raw.stepRemainingMs)
              : currentStep
              ? currentStep.duration * 1000
              : 0
          )
        );

    const amrapRounds = Math.max(0, Math.floor(Number(raw.amrapRounds) || 0));
    let stopwatchElapsedMs = Math.max(0, Number(raw.stopwatchElapsedMs) || 0);
    const stopwatchLaps = sanitizeLaps(raw.stopwatchLaps);
    const activePresetId =
      typeof raw.activePresetId === "string" && raw.activePresetId
        ? raw.activePresetId.slice(0, 64)
        : config.id;

    if (raw.isRunning) {
      const simState = {
        mode: config.mode,
        timeline,
        currentStepIndex,
        stepRemainingMs,
        stopwatchElapsedMs,
        isRunning: true,
        isCompleted: false,
        lastWallNow: savedAt,
        lastAnnouncedSec: null,
      };
      advanceTimerState(simState, Math.max(savedAt, wallNow));

      if (simState.isCompleted) {
        return { status: "expired_completed", config, ageMs };
      }

      return {
        status: "restored_running",
        config,
        activePresetId,
        timeline,
        totalDurationSec,
        currentStepIndex: simState.currentStepIndex,
        stepRemainingMs: simState.stepRemainingMs,
        amrapRounds,
        stopwatchElapsedMs: simState.stopwatchElapsedMs,
        stopwatchLaps,
      };
    }

    // Paused session: only restore if actual progress exists
    const elapsedMs = isStopwatch
      ? stopwatchElapsedMs
      : computeElapsedTotalMs({
          isCompleted: false,
          totalDurationSec,
          timeline,
          currentStepIndex,
          stepRemainingMs,
        });

    if (elapsedMs <= 0 && amrapRounds <= 0 && stopwatchLaps.length === 0) {
      return null;
    }

    return {
      status: "restored_paused",
      config,
      activePresetId,
      timeline,
      totalDurationSec,
      currentStepIndex,
      stepRemainingMs,
      amrapRounds,
      stopwatchElapsedMs,
      stopwatchLaps,
    };
  }

  return {
    RECOMMENDED_ROTATION,
    PHASE_LABELS,
    FIELD_LIMITS,
    MAX_SESSION_AGE_MS,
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
    createSessionSnapshot,
    restoreSessionSnapshot,
  };
});
