import { expect, type CDPSession, type Page } from "@playwright/test";

export interface FerrySnapshot {
  phase: "title" | "playing" | "paused" | "docked" | "failed";
  routeId: "central" | "wanchai" | "night";
  time: number;
  timeLeft: number;
  progress: number;
  score: number;
  bestScore: number;
  bestStars: number;
  newBest: boolean;
  speed: number;
  heading: number;
  x: number;
  z: number;
  rudder: number;
  rudderTarget: number;
  throttle: number;
  yawRate: number;
  wind: { x: number; z: number };
  knots: number;
  windAngle: number;
  approach: "far" | "ok" | "fast" | "angle" | "offset";
  horn: number;
  result: {
    grade: "perfect" | "gentle" | "hard" | "crash";
    stars: number;
    score: number;
    base: number;
    timeBonus: number;
    precisionBonus: number;
    speed: number;
    angleDeg: number;
    offset: number;
    timeLeft: number;
  } | null;
  failReason: string | null;
  diagnostics: {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
    programs: number;
    dpr: number;
    width: number;
    height: number;
    contextLost: boolean;
    restores: number;
    camera: { x: number; y: number; z: number; fov: number };
  };
  pools: {
    foamActive: number;
    smokeActive: number;
    sceneChildren: number;
    barges: number;
    buoys: number;
    ferryVisible: boolean;
  };
  muted: boolean;
  lang: "tc" | "en";
  canvas: { w: number; h: number };
  boatScreen: { x: number; y: number; visible: boolean };
  berthScreen: { x: number; y: number; visible: boolean };
  zoneColor: string;
  hornCount: number;
  fixedSteps: number;
  night: number;
  drift: { x: number; z: number };
}

export interface AutopilotResult {
  phase: string;
  grade: string | null;
  stars: number;
  score: number;
  failReason: string | null;
  t: number;
  x: number;
  z: number;
  speed: number;
  timeLeft: number;
  offset: number;
  angleDeg: number;
}

declare global {
  interface Window {
    __ferry?: {
      readonly ready: boolean;
      getState: () => FerrySnapshot;
      start: (routeId?: string) => FerrySnapshot;
      retry: () => FerrySnapshot;
      home: () => FerrySnapshot;
      selectRoute: (id: string) => FerrySnapshot;
      pause: () => FerrySnapshot;
      resume: () => FerrySnapshot;
      togglePause: () => void;
      setThrottle: (n: number) => FerrySnapshot;
      stepThrottle: (dir: 1 | -1) => FerrySnapshot;
      setRudder: (v: number) => FerrySnapshot;
      horn: () => { ok: boolean; count: number };
      advance: (seconds: number) => FerrySnapshot;
      stepFrames: (n: number, dt?: number) => FerrySnapshot;
      setBoat: (p: { x?: number; z?: number; heading?: number; speed?: number; yawRate?: number }) => FerrySnapshot;
      setTimeLeft: (s: number) => FerrySnapshot;
      clearBarges: () => FerrySnapshot;
      setMuted: (m: boolean) => void;
      setLang: (l: "tc" | "en") => void;
      radarData: () => {
        x: number;
        z: number;
        heading: number;
        barges: Array<{ x: number; z: number; len: number; wid: number }>;
        buoys: Array<{ id: number; x: number; z: number; color: string }>;
        status: string;
      };
      boatScreen: () => { x: number; y: number; visible: boolean };
      berthScreen: () => { x: number; y: number; visible: boolean };
      zoneColor: () => string;
      loseContext: () => boolean;
      restoreContext: () => boolean;
    };
  }
}

/** Chromium in this headless Linux sandbox has no audio output device; the browser itself logs
 *  this line whenever a WebAudio context starts. It is environment noise, not an app error. */
const AUDIO_ENV_NOISE = /AudioContext encountered an error from the audio device|WebAudio renderer|Failed to start the audio device/i;

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && !AUDIO_ENV_NOISE.test(msg.text())) errors.push(`console: ${msg.text()}`);
    if (msg.type() === "warning" && /hydrat|did not match/i.test(msg.text())) errors.push(`hydration: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${String(err)}`));
  page.on("requestfailed", (req) => errors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText ?? ""}`));
  return errors;
}

export async function boot(page: Page, quality: "low" | "high" = "low"): Promise<void> {
  await page.goto(quality === "high" ? "/" : "/?quality=low", { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.__ferry?.ready), null, { timeout: 120_000 });
  await expect(page.getByTestId("hud")).toBeVisible();
  await expect(page.getByTestId("title-overlay")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}

export async function state(page: Page): Promise<FerrySnapshot> {
  return page.evaluate(() => window.__ferry!.getState());
}

export async function advance(page: Page, seconds: number): Promise<FerrySnapshot> {
  return page.evaluate((s) => window.__ferry!.advance(s), seconds);
}

export async function stepFrames(page: Page, n: number, dt = 1 / 60): Promise<FerrySnapshot> {
  return page.evaluate(([count, h]) => window.__ferry!.stepFrames(count, h), [n, dt] as const);
}

export async function startRoute(page: Page, id = "central"): Promise<FerrySnapshot> {
  return page.evaluate((r) => window.__ferry!.start(r), id);
}

export async function overflow(page: Page): Promise<{ scrollWidth: number; clientWidth: number; scrollHeight: number; clientHeight: number }> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));
}

/** Tap helper: touch on mobile, click on desktop/tablet. */
export async function press(page: Page, testId: string, mobile: boolean): Promise<void> {
  const loc = page.getByTestId(testId);
  if (mobile) await loc.tap();
  else await loc.click();
}

/** Dispatch a real touch drag through CDP (mobile) — pointerdown → move → up. */
export async function touchDrag(
  cdp: CDPSession,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 6,
  holdAtEnd = false,
): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  for (let i = 1; i <= steps; i += 1) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] });
  }
  if (!holdAtEnd) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

/** A real mouse drag (desktop/tablet): press, move in steps, release. */
export async function mouseDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 6, release = true): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(14);
  }
  if (release) await page.mouse.up();
}

/** Compare two PNG screenshots (base64) for sameness via byte equality. */
export function sameShot(a: Buffer, b: Buffer): boolean {
  return a.equals(b);
}

/**
 * Autopilot: sails from wherever the ferry is to the TST berth through the real game API
 * (setRudder / setThrottle / stepFrames — the same path the HUD controls take), compensating
 * for wind drift and easing the throttle down for a gentle touch.
 */
export async function autopilot(page: Page, maxSeconds = 100, opts: { clearBarges?: boolean } = {}): Promise<AutopilotResult> {
  return page.evaluate(
    ({ limit, clear }) => {
      const api = window.__ferry!;
      if (clear) api.clearBarges();
      const dt = 1 / 60;
      const chunk = 3;
      const FENDER = -10.9;
      const BOW = 2.15;
      const wrap = (a: number) => {
        let r = a % (Math.PI * 2);
        if (r > Math.PI) r -= Math.PI * 2;
        if (r <= -Math.PI) r += Math.PI * 2;
        return r;
      };
      let t = 0;
      while (t < limit) {
        const s = api.getState();
        if (s.phase !== "playing") break;
        const d = s.drift;
        const bowX = s.x + Math.sin(s.heading) * BOW;
        const bowZ = s.z + Math.cos(s.heading) * BOW;
        const dist = bowZ - FENDER;
        const tau = dist / Math.max(0.22, s.speed);
        const predictedX = bowX + d.x * tau;

        let desired: number;
        if (dist > 4.5) {
          const leadX = Math.max(-3.2, Math.min(3.2, -d.x * tau * 0.95));
          const aimZ = FENDER - 5;
          desired = Math.atan2(leadX - s.x, aimZ - s.z);
        } else {
          const corr = Math.max(-0.09, Math.min(0.09, predictedX * 0.05));
          desired = Math.PI + corr;
        }
        const err = wrap(desired - s.heading);
        api.setRudder(-Math.max(-1, Math.min(1, err * 3.2)));

        const angErr = Math.abs(wrap(Math.PI - s.heading));
        let vt: number;
        if (dist > 9) vt = 1.9;
        else if (dist > 5) vt = 1.15;
        else if (dist > 2.2) vt = 0.6;
        else vt = 0.3;
        if (angErr > 0.22) vt = Math.min(vt, 0.75);
        if (Math.abs(bowX) > 2.4) vt = Math.min(vt, 0.55);

        let want = s.throttle;
        if (s.speed < vt - 0.1) want = s.throttle + 1;
        else if (s.speed > vt + 0.06) want = s.throttle - 1;
        want = Math.max(0, Math.min(4, want));
        if (want !== s.throttle) api.setThrottle(want);

        api.stepFrames(chunk, dt);
        t += chunk * dt;
      }
      const s = api.getState();
      return {
        phase: s.phase,
        grade: s.result?.grade ?? null,
        stars: s.result?.stars ?? 0,
        score: s.result?.score ?? 0,
        failReason: s.failReason,
        t: Number(t.toFixed(1)),
        x: Number(s.x.toFixed(2)),
        z: Number(s.z.toFixed(2)),
        speed: Number(s.speed.toFixed(2)),
        timeLeft: Number(s.timeLeft.toFixed(1)),
        offset: s.result?.offset ?? 0,
        angleDeg: s.result?.angleDeg ?? 0,
      };
    },
    { limit: maxSeconds, clear: Boolean(opts.clearBarges) },
  );
}
