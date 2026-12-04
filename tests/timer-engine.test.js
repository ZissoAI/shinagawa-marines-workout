const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../timer-engine.js");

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
