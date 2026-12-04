const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

test("manifest.webmanifest is valid and all declared icons exist on disk", () => {
  const raw = fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8");
  const manifest = JSON.parse(raw);

  assert.equal(manifest.start_url, "./", "start_url must be './' for Cloudflare redirect safety");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "any", "manifest orientation should allow landscape tablet gym use");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    const iconPath = path.join(ROOT, icon.src.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(iconPath), `Missing manifest icon: ${icon.src}`);
  }
});

test("all ASSETS listed in sw.js exist on disk and do not include ./index.html", () => {
  const swText = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const match = swText.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(match, "Could not locate ASSETS array in sw.js");

  const assets = Array.from(match[1].matchAll(/"([^"]+)"/g), (m) => m[1]);
  assert.ok(assets.length > 0, "ASSETS array must not be empty");
  assert.ok(!assets.includes("./index.html"), "sw.js must not precache ./index.html (Cloudflare redirect risk)");

  for (const asset of assets) {
    if (asset === "./") continue;
    const filePath = path.join(ROOT, asset.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(filePath), `Missing precached SW asset: ${asset}`);
  }
});

test("_headers defines required security headers including HSTS", () => {
  const headers = fs.readFileSync(path.join(ROOT, "_headers"), "utf8");
  assert.match(headers, /Strict-Transport-Security:\s*max-age=\d+/);
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(headers, /Permissions-Policy:/);
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /Service-Worker-Allowed:\s*\//);
});

test("index.html defines absolute HTTPS og:image URL and screen-reader live region", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /property="og:image"\s+content="https:\/\/[^"]+"/);
  assert.match(html, /id="sr-announcer"[^>]*aria-live="polite"/);
});

test("repository docs and source contain no hardcoded personal /Users/ paths", () => {
  const filesToCheck = [
    "index.html",
    "styles.css",
    "app.js",
    "timer-engine.js",
    "qr.js",
    "audio.js",
    "exercises.js",
    "sw.js",
    "README.md",
    "DEPLOY.md",
    "LICENSE",
  ];
  for (const file of filesToCheck) {
    const content = fs.readFileSync(path.join(ROOT, file), "utf8");
    assert.ok(!content.includes("/Users/"), `Found hardcoded local /Users/ path in ${file}`);
  }
});
