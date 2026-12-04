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
  };
});
