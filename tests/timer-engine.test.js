const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../timer-engine.js");
const qr = require("../qr.js");

test("formatTime / formatTimeExact / formatStopwatch formatting", () => {
  assert.equal(engine.formatTime(0), "00:00");
  assert.equal(engine.formatTime(4.1), "00:05");
  assert.equal(engine.formatTime(65), "01:05");
  assert.equal(engine.formatTimeExact(4.9), "00:04");
  assert.equal(engine.formatStopwatch(0), "00:00.00");
  assert.equal(engine.formatStopwatch(61250), "01:01.25");
});

test("buildTimeline generates accurate Interval steps with sets and setRest", () => {
  const cfg = {
    mode: "interval",
    prep: 5,
    work: 30,
    rest: 10,
    rounds: 2,
    sets: 2,
    setRest: 45,
    exercises: [
      { icon: "squat", name: "スクワット" },
      { icon: "pushup", name: "腕立て伏せ" },
    ],
  };
  const steps = engine.buildTimeline(cfg);
  // prep(5) + [work(30), rest(10), work(30)] + setrest(45) + [work(30), rest(10), work(30)]
  assert.deepEqual(
    steps.map((s) => `${s.type}:${s.duration}`),
    ["prep:5", "work:30", "rest:10", "work:30", "setrest:45", "work:30", "rest:10", "work:30"]
  );
  const stats = engine.computeConfigStats(cfg);
  assert.equal(stats.total, 190);
  assert.equal(stats.work, 120);
  assert.equal(stats.rest, 65);
});

test("buildTimeline supports EMOM, AMRAP, and Stopwatch modes", () => {
  const emomSteps = engine.buildTimeline({
    mode: "emom",
    prep: 5,
    work: 60,
    rest: 0,
    rounds: 4,
    sets: 1,
    exercises: [],
  });
  assert.equal(emomSteps.length, 5);
  assert.equal(emomSteps[0].type, "prep");
  assert.equal(emomSteps[4].round, 4);
  assert.equal(emomSteps[4].duration, 60);

  const amrapSteps = engine.buildTimeline({
    mode: "amrap",
    prep: 5,
    amrapMinutes: 8,
    exercises: [{ icon: "burpee", name: "バーピー" }],
  });
  assert.equal(amrapSteps.length, 2);
  assert.equal(amrapSteps[1].duration, 480);

  const swSteps = engine.buildTimeline({ mode: "stopwatch" });
  assert.equal(swSteps.length, 0);
});

test("advanceTimerState emits 3-2-1 countdown ticks once each and transitions cleanly", () => {
  const timeline = engine.buildTimeline({
    mode: "interval",
    prep: 5,
    work: 20,
    rest: 10,
    rounds: 2,
    sets: 1,
    setRest: 0,
    exercises: [],
  });

  const state = {
    mode: "interval",
    timeline,
    currentStepIndex: 0,
    stepRemainingMs: 5000,
    stopwatchElapsedMs: 0,
    isRunning: true,
    isCompleted: false,
    lastWallNow: 1000,
    lastAnnouncedSec: null,
  };

  // Advance 1.5s -> 3.5s left (ceil=4, no countdown yet)
  assert.deepEqual(engine.advanceTimerState(state, 2500), []);
  // Advance 1.0s -> 2.5s left (ceil=3 -> countdown 3)
  assert.deepEqual(engine.advanceTimerState(state, 3500), [{ type: "countdown", sec: 3 }]);
  // Advance 0.2s -> 2.3s left (ceil=3 -> no duplicate!)
  assert.deepEqual(engine.advanceTimerState(state, 3700), []);
  // Advance 1.0s -> 1.3s left (ceil=2 -> countdown 2)
  assert.deepEqual(engine.advanceTimerState(state, 4700), [{ type: "countdown", sec: 2 }]);
  // Advance 1.0s -> 0.3s left (ceil=1 -> countdown 1)
  assert.deepEqual(engine.advanceTimerState(state, 5700), [{ type: "countdown", sec: 1 }]);
  // Advance 0.5s -> crosses into work step with 19.8s remaining
  const transEvents = engine.advanceTimerState(state, 6200);
  assert.equal(transEvents.length, 1);
  assert.equal(transEvents[0].type, "phaseStart");
  assert.equal(transEvents[0].step.type, "work");
  assert.equal(state.currentStepIndex, 1);
  assert.equal(state.stepRemainingMs, 19800);
});

test("advanceTimerState preserves exact time across pause and resume", () => {
  const timeline = engine.buildTimeline({
    mode: "interval",
    prep: 0,
    work: 30,
    rest: 10,
    rounds: 2,
    sets: 1,
    exercises: [],
  });
  const state = {
    mode: "interval",
    timeline,
    currentStepIndex: 0,
    stepRemainingMs: 30000,
    stopwatchElapsedMs: 0,
    isRunning: true,
    isCompleted: false,
    lastWallNow: 10000,
    lastAnnouncedSec: null,
  };

  engine.advanceTimerState(state, 15000); // 5s elapsed
  assert.equal(state.stepRemainingMs, 25000);

  // Pause for 60 seconds
  state.isRunning = false;
  state.lastWallNow = null;
  assert.deepEqual(engine.advanceTimerState(state, 75000), []);
  assert.equal(state.stepRemainingMs, 25000);

  // Resume at t=75000, then tick 3s later
  state.isRunning = true;
  state.lastWallNow = 75000;
  engine.advanceTimerState(state, 78000);
  assert.equal(state.stepRemainingMs, 22000);
});

test("background sleep catch-up skips multiple intervals and emits ONLY ONE phaseStart event", () => {
  const timeline = engine.buildTimeline({
    mode: "interval",
    prep: 5,
    work: 20,
    rest: 10,
    rounds: 4,
    sets: 1,
    exercises: [],
  });
  // Steps: [0]prep:5, [1]work:20, [2]rest:10, [3]work:20, [4]rest:10, [5]work:20, [6]rest:10, [7]work:20
  const state = {
    mode: "interval",
    timeline,
    currentStepIndex: 0,
    stepRemainingMs: 5000,
    stopwatchElapsedMs: 0,
    isRunning: true,
    isCompleted: false,
    lastWallNow: 0,
    lastAnnouncedSec: null,
  };

  // Sleep 60 seconds -> 5 + 20 + 10 + 20 = 55s passed -> lands 5s into [4]rest:10 (5s remaining)
  const events = engine.advanceTimerState(state, 60000);
  assert.equal(events.length, 1, "Must emit only a single landed phaseStart event (no cue burst)");
  assert.equal(events[0].type, "phaseStart");
  assert.equal(events[0].step.type, "rest");
  assert.equal(state.currentStepIndex, 4);
  assert.equal(state.stepRemainingMs, 5000);
});

test("sleeping past total workout duration cleanly emits a single complete event", () => {
  const timeline = engine.buildTimeline({
    mode: "interval",
    prep: 5,
    work: 10,
    rest: 0,
    rounds: 1,
    sets: 1,
    exercises: [],
  });
  const state = {
    mode: "interval",
    timeline,
    currentStepIndex: 0,
    stepRemainingMs: 5000,
    stopwatchElapsedMs: 0,
    isRunning: true,
    isCompleted: false,
    lastWallNow: 0,
    lastAnnouncedSec: null,
  };

  const events = engine.advanceTimerState(state, 999000);
  assert.deepEqual(events, [{ type: "complete" }]);
  assert.equal(state.isRunning, false);
  assert.equal(state.isCompleted, true);
  assert.equal(state.stepRemainingMs, 0);
});

test("stopwatch mode advances monotonically without phase transitions", () => {
  const state = {
    mode: "stopwatch",
    timeline: [],
    currentStepIndex: 0,
    stepRemainingMs: 0,
    stopwatchElapsedMs: 0,
    isRunning: true,
    isCompleted: false,
    lastWallNow: 1000,
    lastAnnouncedSec: null,
  };

  assert.deepEqual(engine.advanceTimerState(state, 3550), []);
  assert.equal(state.stopwatchElapsedMs, 2550);
  assert.equal(engine.formatStopwatch(state.stopwatchElapsedMs), "00:02.55");
});

test("URL share codec round-trips Japanese workout menus and rejects malformed payloads", () => {
  const original = {
    name: "品川マリンズ 特別フットワーク",
    mode: "interval",
    prep: 10,
    work: 40,
    rest: 20,
    rounds: 3,
    sets: 2,
    setRest: 60,
    amrapMinutes: 8,
    exercises: [
      { icon: "sidestep", name: "チャイナステップ" },
      { icon: "badminton", name: "6点フットワーク" },
      { icon: "burpee", name: "バーピー" },
    ],
  };

  const encoded = engine.encodeWorkoutToParam(original);
  assert.ok(encoded.length > 20 && !/[+/=]/.test(encoded), "Must produce clean Base64URL string");

  const decoded = engine.decodeWorkoutFromParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded.name, original.name);
  assert.equal(decoded.mode, "interval");
  assert.equal(decoded.work, 40);
  assert.equal(decoded.sets, 2);
  assert.equal(decoded.exercises.length, 3);
  assert.equal(decoded.exercises[0].name, "チャイナステップ");

  assert.equal(engine.decodeWorkoutFromParam("%%%invalid%%%"), null);
  assert.equal(engine.decodeWorkoutFromParam(""), null);
});

test("v2 compact codec keeps custom EMOM, AMRAP, and Stopwatch QR codes low-density (Version <= 9)", () => {
  const cases = [
    {
      name: "EMOM 10R",
      mode: "emom",
      prep: 5,
      work: 60,
      rounds: 10,
      exercises: [
        { icon: "squat", name: "スクワット" },
        { icon: "pushup", name: "腕立て伏せ" },
        { icon: "crunch", name: "腹筋クランチ" },
        { icon: "burpee", name: "バーピー" },
        { icon: "plank", name: "プランク" },
        { icon: "lunge", name: "ランジ" },
        { icon: "climber", name: "マウンテンクライマー" },
        { icon: "high_knees", name: "腿上げダッシュ" },
        { icon: "sidestep", name: "チャイナステップ" },
        { icon: "badminton", name: "フットワーク・ノック" },
      ],
    },
    {
      name: "AMRAP 12分",
      mode: "amrap",
      prep: 5,
      amrapMinutes: 12,
      exercises: [{ icon: "burpee", name: "バーピー" }],
    },
    {
      name: "ストップウォッチ",
      mode: "stopwatch",
      exercises: [],
    },
  ];

  for (const cfg of cases) {
    const encoded = engine.encodeWorkoutToParam(cfg);
    const decoded = engine.decodeWorkoutFromParam(encoded);
    assert.ok(decoded);
    assert.equal(decoded.mode, cfg.mode);
    assert.equal(decoded.name, cfg.name);
    if (cfg.mode === "emom") {
      assert.equal(decoded.rounds, 10);
      assert.equal(decoded.exercises.length, 10);
      assert.equal(decoded.exercises[9].name, "フットワーク・ノック");
    }
    if (cfg.mode === "amrap") {
      assert.equal(decoded.amrapMinutes, 12);
    }

    const url = `https://workout-timer.shinagawamarines.com/?m=${encoded}`;
    const q = qr.encode(url);
    assert.ok(q.version <= 9, `Expected low-density QR (<= V9) for ${cfg.mode}, got V${q.version} (${url.length}B)`);
  }
});

test("JSON backup serialize / parse round-trips custom presets safely", () => {
  const presets = [
    {
      id: "custom_1",
      name: "親子トレーニング",
      mode: "interval",
      prep: 5,
      work: 20,
      rest: 15,
      rounds: 4,
      sets: 1,
      setRest: 30,
      amrapMinutes: 5,
      exercises: [{ icon: "squat", name: "スクワット" }],
    },
  ];
  const json = engine.serializePresetsBackup(presets, presets[0]);
  const parsed = engine.parsePresetsBackup(json);
  assert.ok(parsed);
  assert.equal(parsed.customPresets.length, 1);
  assert.equal(parsed.customPresets[0].name, "親子トレーニング");
  assert.equal(parsed.activeWorkout.work, 20);
  assert.equal(engine.parsePresetsBackup("not json"), null);
});

test("offline QR encoder conforms to ISO/IEC 18004 format bits, version bits, and SVG output", () => {
  const OFFICIAL_FORMAT_L = {
    0: 0x77c4, 1: 0x72f3, 2: 0x7daa, 3: 0x789d,
    4: 0x662f, 5: 0x6318, 6: 0x6c41, 7: 0x6976,
  };
  const OFFICIAL_VERSION = {
    7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3,
    11: 0x0bbf6, 12: 0x0c762, 13: 0x0d847, 14: 0x0e60d,
    15: 0x0f928, 16: 0x10b78, 17: 0x1145d, 18: 0x12a17,
    19: 0x13532, 20: 0x149a6,
  };

  const payloads = [
    "https://workout-timer.shinagawamarines.com/?p=marines_footwork",
    "https://workout-timer.shinagawamarines.com/?m=" + engine.encodeWorkoutToParam({
      name: "マリンズ フットワーク",
      mode: "interval",
      prep: 5,
      work: 30,
      rest: 15,
      rounds: 4,
      sets: 1,
      setRest: 60,
      exercises: [
        { icon: "sidestep", name: "チャイナステップ" },
        { icon: "badminton", name: "6点フットワーク" },
        { icon: "lunge", name: "ランジ" },
        { icon: "burpee", name: "バーピー" },
      ],
    }),
  ];

  for (const url of payloads) {
    const { version, size, modules: g } = qr.encode(url);
    assert.ok(version >= 1 && version <= 20);
    assert.equal(size, version * 4 + 17);

    // Verify Format Info Copy 1 & Copy 2 match ISO/IEC 18004 Figure 25 & Annex C
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    let f1 = 0;
    for (const [r, c] of coords1) f1 = (f1 << 1) | g[r][c];

    let f2 = 0;
    for (let i = 0; i < 7; i++) f2 = (f2 << 1) | g[size - 1 - i][8];
    for (let i = 0; i < 8; i++) f2 = (f2 << 1) | g[8][size - 8 + i];

    assert.equal(f1, f2, "Format info copies must be identical");
    assert.equal(g[size - 8][8], 1, "Fixed dark module must be 1");
    const unmasked = f1 ^ 0x5412;
    const mask = (unmasked >>> 10) & 7;
    assert.equal(f1, OFFICIAL_FORMAT_L[mask], `Format bits must match ISO Annex C for mask ${mask}`);

    if (version >= 7) {
      let v1 = 0;
      let v2 = 0;
      for (let i = 0; i < 18; i++) {
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        v1 |= g[a][b] << i;
        v2 |= g[b][a] << i;
      }
      assert.equal(v1, OFFICIAL_VERSION[version]);
      assert.equal(v2, OFFICIAL_VERSION[version]);
    }

    const svg = qr.toSvg(url, 4);
    assert.match(svg, /^<svg[^>]+viewBox="0 0 \d+ \d+"/);
    assert.match(svg, /fill="#000000"/);
  }
});

test("session snapshot restores running interval across reload with exact wall-clock catch-up", () => {
  const cfg = {
    id: "marines_footwork",
    name: "マリンズ フットワーク",
    mode: "interval",
    prep: 5,
    work: 30,
    rest: 15,
    rounds: 4,
    sets: 1,
    setRest: 60,
    amrapMinutes: 8,
    exercises: [
      { icon: "sidestep", name: "チャイナステップ" },
      { icon: "badminton", name: "6点フットワーク" },
      { icon: "lunge", name: "前衛ランジ" },
      { icon: "burpee", name: "バーピー" },
    ],
  };

  // Saved while running at step 0 (prep) with 3s left at t=100_000
  const snap = engine.createSessionSnapshot(
    {
      activePresetId: "marines_footwork",
      config: cfg,
      isRunning: true,
      currentStepIndex: 0,
      stepRemainingMs: 3000,
      amrapRounds: 0,
      stopwatchElapsedMs: 0,
      stopwatchLaps: [],
    },
    100000
  );

  // Reopen 23s later (t=123_000): 3s finishes prep, 20s spent in step 1 (work 30s) -> 10s left
  const restored = engine.restoreSessionSnapshot(snap, 123000);
  assert.ok(restored);
  assert.equal(restored.status, "restored_running");
  assert.equal(restored.currentStepIndex, 1);
  assert.equal(restored.stepRemainingMs, 10000);
});

test("session snapshot handles paused restore, expired completion, staleness, and stopwatch laps", () => {
  const cfg = {
    id: "quick",
    name: "クイック",
    mode: "interval",
    prep: 5,
    work: 20,
    rest: 10,
    rounds: 2,
    sets: 1,
    setRest: 0,
    exercises: [],
  };

  // 1. Paused session preserves exact remaining ms even 10 min later
  const pausedSnap = engine.createSessionSnapshot(
    {
      activePresetId: "quick",
      config: cfg,
      isRunning: false,
      currentStepIndex: 1,
      stepRemainingMs: 12500,
    },
    100000
  );
  const restoredPaused = engine.restoreSessionSnapshot(pausedSnap, 700000);
  assert.equal(restoredPaused.status, "restored_paused");
  assert.equal(restoredPaused.currentStepIndex, 1);
  assert.equal(restoredPaused.stepRemainingMs, 12500);

  // 2. Running session whose workout already finished while closed -> expired_completed
  const runningSnap = engine.createSessionSnapshot(
    {
      activePresetId: "quick",
      config: cfg,
      isRunning: true,
      currentStepIndex: 0,
      stepRemainingMs: 5000,
    },
    100000
  );
  const expired = engine.restoreSessionSnapshot(runningSnap, 100000 + 120000);
  assert.equal(expired.status, "expired_completed");

  // 3. Stale session (> 6 hours) is discarded cleanly
  const stale = engine.restoreSessionSnapshot(pausedSnap, 100000 + engine.MAX_SESSION_AGE_MS + 1000);
  assert.equal(stale, null);

  // 4. Running stopwatch with laps advances accurately
  const swSnap = engine.createSessionSnapshot(
    {
      activePresetId: "custom",
      config: { mode: "stopwatch", name: "ストップウォッチ" },
      isRunning: true,
      stopwatchElapsedMs: 15000,
      stopwatchLaps: [{ num: 1, splitMs: 10000, totalMs: 10000 }],
    },
    50000
  );
  const restoredSw = engine.restoreSessionSnapshot(swSnap, 62500);
  assert.equal(restoredSw.status, "restored_running");
  assert.equal(restoredSw.stopwatchElapsedMs, 27500);
  assert.equal(restoredSw.stopwatchLaps.length, 1);
});
