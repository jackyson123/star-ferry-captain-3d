/**
 * Docs / README screenshots for Star Ferry Captain 3D.
 *
 *   node scripts/shoot.mjs                 (boots `next start` on port 3439, then shoots)
 *   BASE=https://star-ferry-captain-3d.vercel.app node scripts/shoot.mjs
 *   ONLY=desktop,mobile
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const PORT = process.env.PORT ?? "3439";
const BASE = process.env.BASE ?? `http://127.0.0.1:${PORT}`;
const OUT = process.env.OUT ?? "docs/screenshots";
mkdirSync(OUT, { recursive: true });

const ALL = [
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "tablet", width: 980, height: 1400, mobile: false },
  { name: "mobile", width: 390, height: 844, mobile: true },
];
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const TARGETS = ALL.filter((t) => !ONLY || ONLY.includes(t.name));

let server = null;
if (!process.env.BASE) {
  server = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", PORT], { stdio: "ignore", detached: true, env: { ...process.env, NEXT_DIST_DIR: process.env.NEXT_DIST_DIR ?? ".next" } });
  const t0 = Date.now();
  for (;;) {
    try {
      const r = await fetch(BASE);
      if (r.status === 200) break;
    } catch {
      // not up yet
    }
    if (Date.now() - t0 > 90_000) throw new Error("server did not start");
    await new Promise((r) => setTimeout(r, 500));
  }
}

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-lcd-text", "--disable-dev-shm-usage"],
});

async function shot(page, path, tries = 4) {
  for (let i = 0; i < tries; i += 1) {
    try {
      await page.screenshot({ path, timeout: 60_000, animations: "disabled" });
      console.log("saved", path);
      return;
    } catch (err) {
      console.log("retry screenshot", path, String(err).slice(0, 90));
      await page.waitForTimeout(500);
    }
  }
  console.log("FAILED screenshot", path);
}

for (const t of TARGETS) {
  const context = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    locale: "zh-HK",
    timezoneId: "Asia/Hong_Kong",
    deviceScaleFactor: 1,
    isMobile: t.mobile,
    hasTouch: t.mobile,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|WebAudio|audio device/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(`${BASE}/?quality=low`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.__ferry?.ready), null, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2200);
  await shot(page, `${OUT}/${t.name}-title.png`);

  // --- central route mid-approach (wake trail, approach zone)
  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: -4.6, z: 0.4, heading: 2.75, speed: 1.5 });
    window.__ferry.setThrottle(3);
    window.__ferry.setRudder(0.25);
  });
  await page.evaluate(() => window.__ferry.stepFrames(46, 1 / 60));
  await page.waitForTimeout(350);
  await shot(page, `${OUT}/${t.name}-play.png`);

  // --- lined up, slow: zone turns green
  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: -3.05, z: -4.8, heading: Math.PI, speed: 0.45 });
    window.__ferry.setThrottle(1);
  });
  await page.evaluate(() => window.__ferry.stepFrames(10, 1 / 60));
  await page.waitForTimeout(300);
  await shot(page, `${OUT}/${t.name}-approach.png`);

  // --- perfect docking result
  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: -3.05, z: -8.62, heading: Math.PI, speed: 0.28 });
    window.__ferry.setThrottle(1);
    window.__ferry.stepFrames(200, 1 / 60);
  });
  await page.waitForTimeout(500);
  await shot(page, `${OUT}/${t.name}-result.png`);

  // --- wanchai: one berth occupied by another docked Star Ferry, open berth glows green
  await page.evaluate(() => {
    window.__ferry.start("wanchai");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: 3.05, z: -4.2, heading: Math.PI, speed: 0.6 });
    window.__ferry.setThrottle(2);
  });
  await page.evaluate(() => window.__ferry.stepFrames(10, 1 / 60));
  await page.waitForTimeout(300);
  await shot(page, `${OUT}/${t.name}-berths.png`);

  // --- shuttle challenge: leg 1 complete card (2-leg streak)
  await page.evaluate(() => {
    window.__ferry.start("shuttle");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: 3.05, z: -8.62, heading: Math.PI, speed: 0.28 });
    window.__ferry.setThrottle(1);
    window.__ferry.stepFrames(200, 1 / 60);
  });
  await page.waitForTimeout(450);
  await shot(page, `${OUT}/${t.name}-shuttle.png`);

  // --- night gale route
  await page.evaluate(() => {
    window.__ferry.start("night");
    window.__ferry.clearBarges();
    window.__ferry.setThrottle(2);
  });
  await page.evaluate(() => window.__ferry.stepFrames(150, 1 / 60));
  await page.waitForTimeout(400);
  await shot(page, `${OUT}/${t.name}-night.png`);

  if (errors.length) console.log("ERRORS", t.name, errors.slice(0, 5));
  await context.close();
}

await browser.close();
if (server) {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}
