/**
 * Live verification + screenshots for https://star-ferry-captain-3d.vercel.app
 *
 *   BASE=https://star-ferry-captain-3d.vercel.app node scripts/shoot-live.mjs
 *   ONLY=desktop,mobile    pick viewports (default: desktop, tablet, mobile)
 *
 * For every viewport: HTTP 200, zero console/page errors, zero failed requests, zero horizontal
 * overflow, Chinese brand top-left, canvas drawing buffer == viewport, a REAL drag on the throttle
 * lever and steering wheel moves the ferry, the horn sounds, route switching works, and the berth
 * zone reacts to the approach. Saves screenshots to /workspace/downloads.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "https://star-ferry-captain-3d.vercel.app";
const OUT = process.env.OUT ?? "/workspace/downloads";
mkdirSync(OUT, { recursive: true });

const ALL = [
  { name: "desktop", width: 1440, height: 900, mobile: false, shot: "star-ferry-captain-3d-desktop.png" },
  { name: "tablet", width: 980, height: 1400, mobile: false, shot: "star-ferry-captain-3d-tablet.png" },
  { name: "mobile", width: 390, height: 844, mobile: true, shot: "star-ferry-captain-3d-mobile.png" },
];
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const TARGETS = ALL.filter((t) => !ONLY || ONLY.includes(t.name));
const AUDIO_ENV_NOISE = /AudioContext encountered an error from the audio device|WebAudio renderer|Failed to start the audio device/i;

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-lcd-text", "--disable-dev-shm-usage"],
});

async function shot(page, path, tries = 4) {
  for (let i = 0; i < tries; i += 1) {
    try {
      await page.screenshot({ path, timeout: 60_000, animations: "disabled" });
      return true;
    } catch (err) {
      console.log("retry screenshot", path, String(err).slice(0, 100));
      await page.waitForTimeout(600);
    }
  }
  console.log("FAILED screenshot", path);
  return false;
}

const report = [];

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
  const problems = [];
  const badResponses = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !AUDIO_ENV_NOISE.test(m.text())) problems.push(`console: ${m.text()}`);
    if (m.type() === "warning" && /hydrat|did not match/i.test(m.text())) problems.push(`hydration: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${String(e)}`));
  page.on("requestfailed", (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ""}`));
  page.on("response", (r) => {
    if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
  });

  const cdp = await context.newCDPSession(page);
  if (t.mobile) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });

  const started = Date.now();
  const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.__ferry?.ready), null, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2200);

  const titleText = await page.title();
  const brandText = (await page.getByTestId("brand-cn").textContent())?.trim();
  const brandBox = await page.getByTestId("brand-cn").boundingBox();
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  const canvasDims = await page.evaluate(() => {
    const c = document.querySelector("canvas");
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
  });
  await shot(page, `${OUT}/star-ferry-captain-3d-${t.name}-title.png`);

  // start the Central route through the real UI
  const startBtn = page.getByTestId("start-button");
  if (t.mobile) await startBtn.tap();
  else await startBtn.click();
  await page.waitForFunction(() => window.__ferry.getState().phase === "playing", null, { timeout: 30_000 });
  await page.evaluate(() => window.__ferry.clearBarges());

  // --- REAL drag on the throttle lever: SLOW → FULL
  const track = await page.getByTestId("throttle-lever").boundingBox();
  const mid = { x: Math.round(track.x + track.width / 2), y: Math.round(track.y + track.height * 0.6) };
  const top = { x: mid.x, y: Math.round(track.y + 12) };
  if (t.mobile) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mid.x, y: mid.y, id: 1 }] });
    for (let i = 1; i <= 6; i += 1) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: top.x, y: mid.y + ((top.y - mid.y) * i) / 6, id: 1 }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i += 1) {
      await page.mouse.move(top.x, mid.y + ((top.y - mid.y) * i) / 6);
      await page.waitForTimeout(14);
    }
    await page.mouse.up();
  }
  await page.waitForTimeout(200);
  const afterThrottle = await page.evaluate(() => window.__ferry.getState());
  const afterMove = await page.evaluate(() => window.__ferry.stepFrames(100, 1 / 60));
  const moved = Math.hypot(afterMove.x - afterThrottle.x, afterMove.z - afterThrottle.z);

  // --- REAL drag on the steering wheel: turn starboard
  const wheel = await page.getByTestId("steering-wheel").boundingBox();
  const wc = { x: Math.round(wheel.x + wheel.width / 2), y: Math.round(wheel.y + wheel.height / 2) };
  const wTo = { x: wc.x + Math.round(wheel.width * 0.62), y: wc.y };
  if (t.mobile) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: wc.x, y: wc.y, id: 1 }] });
    for (let i = 1; i <= 6; i += 1) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: wc.x + ((wTo.x - wc.x) * i) / 6, y: wc.y, id: 1 }] });
    }
  } else {
    await page.mouse.move(wc.x, wc.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i += 1) {
      await page.mouse.move(wc.x + ((wTo.x - wc.x) * i) / 6, wc.y);
      await page.waitForTimeout(14);
    }
  }
  await page.waitForTimeout(150);
  const heldRudder = (await page.evaluate(() => window.__ferry.getState())).rudderTarget;
  const turned = await page.evaluate(() => window.__ferry.stepFrames(50, 1 / 60));
  if (t.mobile) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  else await page.mouse.up();
  await page.waitForTimeout(120);
  const releasedRudder = (await page.evaluate(() => window.__ferry.getState())).rudderTarget;

  // --- horn
  const hornBtn = page.getByTestId("horn-button");
  if (t.mobile) await hornBtn.tap();
  else await hornBtn.click();
  await page.waitForTimeout(150);
  const hornState = await page.evaluate(() => window.__ferry.getState());

  // --- staged gameplay frame matching the preview: ferry lining up for the berth
  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: 0.1, z: -4.8, heading: Math.PI, speed: 0.45 });
    window.__ferry.setThrottle(1);
    window.__ferry.stepFrames(10, 1 / 60);
  });
  await page.waitForTimeout(350);
  const zoneOk = await page.evaluate(() => window.__ferry.zoneColor());
  await shot(page, `${OUT}/${t.shot}`);

  // extras: mid-harbour action frame + perfect result + night route
  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: -4.6, z: 0.4, heading: 2.75, speed: 1.5 });
    window.__ferry.setThrottle(3);
    window.__ferry.setRudder(0.25);
    window.__ferry.stepFrames(46, 1 / 60);
  });
  await page.waitForTimeout(350);
  await shot(page, `${OUT}/star-ferry-captain-3d-${t.name}-play.png`);

  await page.evaluate(() => {
    window.__ferry.start("central");
    window.__ferry.clearBarges();
    window.__ferry.setBoat({ x: 0, z: -8.62, heading: Math.PI, speed: 0.28 });
    window.__ferry.setThrottle(1);
    window.__ferry.stepFrames(200, 1 / 60);
  });
  await page.waitForTimeout(450);
  const resultState = await page.evaluate(() => window.__ferry.getState());
  const resultVisible = await page.getByTestId("result-overlay").isVisible();
  await shot(page, `${OUT}/star-ferry-captain-3d-${t.name}-result.png`);

  await page.evaluate(() => {
    window.__ferry.start("night");
    window.__ferry.setBoat({ x: -8.6, z: 0.6, heading: 2.95, speed: 0.9 });
    window.__ferry.setThrottle(2);
    window.__ferry.stepFrames(150, 1 / 60);
  });
  await page.waitForTimeout(400);
  const nightState = await page.evaluate(() => window.__ferry.getState());
  await shot(page, `${OUT}/star-ferry-captain-3d-${t.name}-night.png`);

  // route switching
  await page.evaluate(() => window.__ferry.start("central"));
  const routeBtn = page.getByTestId("route-button");
  if (t.mobile) await routeBtn.tap();
  else await routeBtn.click();
  await page.waitForTimeout(150);
  const cycled = await page.evaluate(() => window.__ferry.getState());

  report.push({
    viewport: `${t.width}x${t.height}`,
    httpStatus: res?.status(),
    loadMs: Date.now() - started,
    title: titleText,
    brandText,
    brandTopLeft: brandBox ? brandBox.x < t.width * 0.35 && brandBox.y < t.height * 0.09 : false,
    overflow: overflow.sw - overflow.cw,
    canvasDims,
    throttle: { notch: afterThrottle.throttle, speed: Number(afterThrottle.speed.toFixed(3)) },
    moved: Number(moved.toFixed(2)),
    movedAfter: { speed: Number(afterMove.speed.toFixed(2)), x: Number(afterMove.x.toFixed(2)), z: Number(afterMove.z.toFixed(2)) },
    wheel: { heldRudder: Number(heldRudder.toFixed(2)), releasedRudder: Number(releasedRudder.toFixed(2)), headingBefore: Number(afterMove.heading.toFixed(3)), headingAfter: Number(turned.heading.toFixed(3)) },
    horn: { count: hornState.hornCount, horn: Number(hornState.horn.toFixed(2)) },
    zoneOk,
    result: { visible: resultVisible, grade: resultState.result?.grade ?? null, stars: resultState.result?.stars ?? 0, score: resultState.result?.score ?? 0 },
    night: Number(nightState.night.toFixed(2)),
    cycledRoute: cycled.routeId,
    diagnostics: nightState.diagnostics,
    pools: nightState.pools,
    badResponses,
    problems,
  });

  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));

const failed =
  report.some(
    (r) =>
      r.httpStatus !== 200 ||
      r.brandText !== "天星小輪・泊岸王 3D" ||
      !r.brandTopLeft ||
      r.overflow > 0 ||
      r.problems.length > 0 ||
      r.badResponses.length > 0 ||
      r.canvasDims.w !== r.canvasDims.cw ||
      r.canvasDims.h !== r.canvasDims.ch ||
      r.throttle.notch !== 4 ||
      r.moved < 0.5 ||
      !(r.wheel.heldRudder > 0.7) ||
      !(r.wheel.releasedRudder === 0) ||
      !(r.wheel.headingAfter < r.wheel.headingBefore - 0.05) ||
      r.horn.count < 1 ||
      r.zoneOk !== "#46ff8e" ||
      !r.result.visible ||
      r.result.grade !== "perfect" ||
      r.result.stars !== 3 ||
      r.night < 0.8 ||
      r.cycledRoute !== "wanchai",
  );
if (failed) {
  console.error("LIVE VERIFICATION FAILED");
  process.exitCode = 1;
} else {
  console.log("LIVE VERIFICATION PASSED");
}
