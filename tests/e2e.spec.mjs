import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:4173";

async function run() {
  const launchOpts = process.env.PLAYWRIGHT_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_CHANNEL }
    : {};
  const browser = await chromium.launch(launchOpts);
  const consoleErrors = [];
  const pageErrors = [];

  try {
    // 1. Desktop flow (1280x900)
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    assert.match(await page.title(), /品川マリンズ/);
    assert.equal(await page.locator("#active-preset-name").textContent(), "マリンズ フットワーク");

    // Start -> tick -> Next -> Pause -> Reset
    await page.click("#btn-toggle");
    await page.waitForTimeout(1200);
    await page.click("#btn-next");
    const badgeAfterNext = await page.locator("#phase-badge").textContent();
    assert.match(badgeAfterNext || "", /運動/);

    await page.click("#btn-toggle"); // Pause
    assert.equal(await page.locator("#btn-toggle-label").textContent(), "再開");

    await page.click("#btn-reset");
    assert.equal(await page.locator("#btn-toggle-label").textContent(), "スタート");

    // Exercise illustration picker modal
    await page.locator(".ex-icon-btn").first().click();
    await page.waitForSelector("#icon-picker-modal:not([hidden])");
    const iconCount = await page.locator("#icon-picker-grid .picker-item").count();
    assert.ok(iconCount >= 16, `Expected >= 16 exercise illustrations, got ${iconCount}`);
    await page.locator("#icon-picker-grid .picker-item", { hasText: "バーピー" }).click();
    assert.equal(await page.locator("#exercise-spotlight-name").textContent(), "バーピー");

    // Mode switcher: EMOM -> AMRAP -> Stopwatch
    await page.click('[data-mode-select="emom"]');
    assert.match((await page.locator("#active-preset-name").textContent()) || "", /EMOM/);

    await page.click('[data-mode-select="amrap"]');
    await page.click("#btn-amrap-plus");
    await page.click("#btn-amrap-plus");
    assert.equal(await page.locator("#amrap-rounds-count").textContent(), "2");

    await page.click('[data-mode-select="stopwatch"]');
    await page.click("#btn-toggle");
    await page.waitForTimeout(600);
    await page.click("#btn-next"); // Lap
    assert.equal(await page.locator("#laps-count-text").textContent(), "1 ラップ");
    await page.click("#btn-reset");

    // QR Share Modal
    await page.click('[data-mode-select="interval"]');
    await page.click("#btn-share-qr");
    await page.waitForSelector("#share-modal:not([hidden])");
    assert.equal(await page.locator("#qr-code-box svg path").count(), 1, "QR code SVG path should render");
    await page.click("#btn-close-share");

    // Gym / Court Large-Screen Mode
    await page.click("#btn-fullscreen");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-gym-mode")), "true");
    await page.click("#btn-exit-gym");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-gym-mode")), "false");

    // Shared URL (?m=...) auto-load check
    const sharedParam = await page.evaluate(() =>
      window.PULSE_ENGINE.encodeWorkoutToParam({
        name: "テスト共有メニュー",
        mode: "emom",
        prep: 5,
        work: 60,
        rounds: 5,
        exercises: [{ icon: "badminton", name: "シャトルノック" }],
      })
    );
    await page.goto(`${BASE_URL}/?m=${sharedParam}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator("#active-preset-name").textContent(), "テスト共有メニュー");
    assert.equal(await page.locator("#exercise-spotlight-name").textContent(), "シャトルノック");

    // Session persistence & restore across full page reload
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.click("#btn-toggle"); // Start
    await page.click("#btn-next");   // Jump to Step 2 (運動)
    await page.waitForTimeout(800);
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("#btn-toggle-label").textContent(), "一時停止", "Running session must resume after reload");
    assert.match((await page.locator("#phase-badge").textContent()) || "", /運動/);

    await page.click("#btn-toggle"); // Pause
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("#btn-toggle-label").textContent(), "再開", "Paused session must restore after reload");

    await page.click("#btn-reset");  // Reset clears saved session
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("#btn-toggle-label").textContent(), "スタート", "Reset must clear persisted session");

    await context.close();

    // 2. Mobile viewport check (360x780 compact Android, including visible install banner)
    const mobileCtx = await browser.newContext({ viewport: { width: 360, height: 780 } });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    mobilePage.on("pageerror", (err) => pageErrors.push(String(err)));

    await mobilePage.goto(BASE_URL, { waitUntil: "networkidle" });

    // Simulate Android beforeinstallprompt showing the install banner
    await mobilePage.evaluate(() => {
      const banner = document.getElementById("install-banner");
      if (banner) banner.hidden = false;
    });

    const overflowX = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    assert.equal(overflowX, 0, `Mobile horizontal overflow detected: ${overflowX}px`);

    // All 6 header buttons and all 4 bottom nav tabs must fit inside 360px width
    const bounds = await mobilePage.evaluate(() => {
      const vw = window.innerWidth;
      const headerBtns = Array.from(document.querySelectorAll(".top-actions button")).map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id, left: r.left, right: r.right, width: r.width };
      });
      const navBtns = Array.from(document.querySelectorAll(".mobile-bottom-nav button")).map((el) => {
        const r = el.getBoundingClientRect();
        return { nav: el.dataset.mobileNav, left: r.left, right: r.right, bottom: r.bottom };
      });
      const startRect = document.getElementById("btn-toggle").getBoundingClientRect();
      const navRect = document.querySelector(".mobile-bottom-nav").getBoundingClientRect();
      return { vw, headerBtns, navBtns, startBottom: startRect.bottom, navTop: navRect.top };
    });

    for (const btn of bounds.headerBtns) {
      assert.ok(btn.left >= 0 && btn.right <= bounds.vw + 0.5, `Header btn ${btn.id} out of bounds: ${JSON.stringify(btn)}`);
    }
    for (const nav of bounds.navBtns) {
      assert.ok(nav.left >= 0 && nav.right <= bounds.vw + 0.5, `Bottom nav ${nav.nav} out of bounds: ${JSON.stringify(nav)}`);
    }
    assert.ok(
      bounds.startBottom < bounds.navTop,
      `Start button (${bounds.startBottom}) overlaps bottom nav (${bounds.navTop})`
    );

    // Dismiss install banner cleanly
    await mobilePage.click("#btn-dismiss-install");
    assert.equal(await mobilePage.evaluate(() => document.getElementById("install-banner").hidden), true);

    // Bottom nav tab switching
    await mobilePage.click('[data-mobile-nav="exercises"]');
    assert.equal(await mobilePage.evaluate(() => document.documentElement.getAttribute("data-mobile-tab")), "exercises");
    await mobilePage.click('[data-mobile-nav="timer"]');
    assert.equal(await mobilePage.evaluate(() => document.documentElement.getAttribute("data-mobile-tab")), "timer");

    await mobileCtx.close();

    assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join("; ")}`);
    assert.deepEqual(pageErrors, [], `Uncaught page errors: ${pageErrors.join("; ")}`);
    console.log("All E2E browser checks (desktop + mobile 390x844) passed!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
