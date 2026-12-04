/* =========================================================
   Shinagawa Marines — Background Timer Web Worker
   Keeps ticking reliably even when browser tabs are throttled
   ========================================================= */

let intervalId = null;

self.addEventListener("message", (event) => {
  const { command, intervalMs } = event.data || {};
  if (command === "start") {
    if (intervalId !== null) clearInterval(intervalId);
    const step = typeof intervalMs === "number" && intervalMs >= 25 ? intervalMs : 100;
    intervalId = setInterval(() => {
      self.postMessage({ type: "tick", now: Date.now() });
    }, step);
  } else if (command === "stop") {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }
});
