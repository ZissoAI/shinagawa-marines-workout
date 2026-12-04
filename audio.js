/* =========================================================
   Shinagawa Marines — Audio, Voice, Vibration, Notify & WakeLock
   Zero-dependency cues engineered for mobile & background use
   ========================================================= */

class WorkoutAudio {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.voiceEnabled = false;
    this.vibrateEnabled = true;
    this.notifyEnabled = false;
    this.wakeLockSentinel = null;
    this.onWakeLockChange = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone(freq, duration = 0.14, type = "sine", volume = 0.24, delay = 0) {
    if (!this.soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  vibrate(pattern) {
    if (!this.vibrateEnabled) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported / blocked vibration calls
      }
    }
  }

  countdownTick() {
    this.playTone(660, 0.1, "triangle", 0.22, 0);
    this.vibrate(45);
  }

  workStart() {
    this.playTone(880, 0.12, "triangle", 0.26, 0);
    this.playTone(1318.5, 0.24, "triangle", 0.28, 0.1);
    this.vibrate([110, 60, 140]);
  }

  restStart() {
    this.playTone(659.25, 0.14, "sine", 0.22, 0);
    this.playTone(523.25, 0.22, "sine", 0.2, 0.12);
    this.vibrate([180]);
  }

  setRestStart() {
    this.playTone(587.33, 0.14, "sine", 0.22, 0);
    this.playTone(493.88, 0.14, "sine", 0.2, 0.12);
    this.playTone(392.0, 0.26, "sine", 0.2, 0.24);
    this.vibrate([120, 80, 220]);
  }

  prepStart() {
    this.playTone(523.25, 0.12, "sine", 0.18, 0);
    this.vibrate(60);
  }

  lapBeep() {
    this.playTone(1046.5, 0.09, "triangle", 0.2, 0);
    this.vibrate(35);
  }

  completeFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === notes.length - 1 ? 0.45 : 0.14, "triangle", 0.26, i * 0.11);
    });
    this.vibrate([120, 70, 120, 70, 320]);
  }

  speak(text) {
    if (!this.voiceEnabled || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "ja-JP";
      utter.rate = 1.12;
      utter.pitch = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  }

  async requestNotificationPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    try {
      return await Notification.requestPermission();
    } catch {
      return "denied";
    }
  }

  sendBackgroundNotification(title, body) {
    if (!this.notifyEnabled) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    // Only push OS notification when page is backgrounded/hidden
    if (!document.hidden) return;
    try {
      new Notification(title, {
        body,
        icon: "./icons/icon-192.png",
        badge: "./icons/icon-192.png",
        tag: "pulse-phase-change",
        renotify: true,
        silent: false,
      });
    } catch {
      // Some mobile browsers require ServiceWorkerRegistration.showNotification
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready
          .then((reg) => {
            reg.showNotification(title, {
              body,
              icon: "./icons/icon-192.png",
              tag: "pulse-phase-change",
              renotify: true,
            });
          })
          .catch(() => {});
      }
    }
  }

  async acquireWakeLock() {
    if (!("wakeLock" in navigator)) return false;
    try {
      if (this.wakeLockSentinel && !this.wakeLockSentinel.released) return true;
      this.wakeLockSentinel = await navigator.wakeLock.request("screen");
      this.wakeLockSentinel.addEventListener("release", () => {
        this.onWakeLockChange?.(false);
      });
      this.onWakeLockChange?.(true);
      return true;
    } catch {
      this.onWakeLockChange?.(false);
      return false;
    }
  }

  async releaseWakeLock() {
    if (this.wakeLockSentinel) {
      try {
        await this.wakeLockSentinel.release();
      } catch {
        // ignore
      }
      this.wakeLockSentinel = null;
    }
    this.onWakeLockChange?.(false);
  }
}

window.WorkoutAudio = WorkoutAudio;
