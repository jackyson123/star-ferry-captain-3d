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
    bonus: number;
    courtesyBonus: number;
    gateBonus: number;
    gatesHit: number;
    bestCombo: number;
    speed: number;
    angleDeg: number;
    offset: number;
    timeLeft: number;
    legs?: Array<{ grade: string; stars: number; score: number }>;
  } | null;
  failReason: string | null;
  targetBerthX: number;
  targetBerth: 0 | 1;
  occupiedBerth: 0 | 1 | null;
  berths: Array<{ index: 0 | 1; x: number; occupied: boolean; open: boolean; target: boolean }>;
  gates: Array<{ id: number; x: number; z: number; radius: number; collected: boolean; collectedAt: number }>;
  gatesCollected: number;
  combo: number;
  comboT: number;
  bestCombo: number;
  bonusScore: number;
  courtesyBonus: number;
  gateBonus: number;
  gustT: number;
  gustWind: { x: number; z: number } | null;
  gustKnots: number;
  alert: "gust" | "police" | null;
  alertT: number;
  police: { active: boolean; x: number; z: number; dir: 1 | -1; warn: boolean; yieldT: number; yielded: boolean; speed: number } | null;
  yieldFlash: number;
  leg: number;
  legs: number;
  legResults: Array<{
    grade: string;
    stars: number;
    score: number;
    bonus: number;
    gatesHit: number;
    bestCombo: number;
  }>;
  totalStars: number;
  rankIndex: number;
  prevRankIndex: number;
  rain: number;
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
    reflection: boolean;
    reflectionCalls: number;
    post: boolean;
    passes: number;
    bloom: number;
    rain: number;
    gates: number;
  };
  pools: {
    foamActive: number;
    smokeActive: number;
    sceneChildren: number;
    barges: number;
    buoys: number;
    ferryVisible: boolean;
    gates: number;
    occupied: boolean;
    police: boolean;
    rainActive: number;
    mistLayers: number;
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
      continueLeg: () => { ok: boolean; state: FerrySnapshot };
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
        barges: Array<{ x: number; z: number; len: number; wid: number; yielding?: boolean }>;
        buoys: Array<{ id: number; x: number; z: number; color: string }>;
        status: string;
        berths: Array<{ index: 0 | 1; x: number; occupied: boolean; open: boolean; target: boolean }>;
        gates: Array<{ id: number; x: number; z: number; radius: number; collected: boolean }>;
        police: { x: number; z: number; dir: 1 | -1; active: boolean; yielded: boolean } | null;
        alert: "gust" | "police" | null;
        occupied: 0 | 1 | null;
        combo: number;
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
        const tx = s.targetBerthX;
        const bowX = s.x + Math.sin(s.heading) * BOW;
        const bowZ = s.z + Math.cos(s.heading) * BOW;
        const dist = bowZ - FENDER;
        const tau = dist / Math.max(0.22, s.speed);

        // marine police launch crossing: sound the horn to make it yield, and hold if it is about to cut across
        const pol = s.police;
        let hold = false;
        if (pol && pol.active) {
          const pd = Math.hypot(pol.x - s.x, pol.z - s.z);
          if (!pol.yielded && pd < 9.5) api.horn();
          const relX = (tx - pol.x) * pol.dir;
          const closing = relX > -0.5;
          const sp = pol.speed * (pol.yieldT > 0 ? 0.25 : 1);
          const eta = Math.abs(pol.x - tx) / Math.max(0.4, sp);
          if (Math.abs(pol.z - s.z) < 4.2 && closing && eta < 1.6 && dist < 9) hold = true;
        }
        if (hold) {
          if (s.throttle !== 1) api.setThrottle(1);
          api.setRudder(0);
          api.stepFrames(chunk, dt);
          t += chunk * dt;
          continue;
        }

        const vNow = Math.max(0.3, Math.abs(s.speed));
        const tgo = dist / vNow;
        const aimX = tx - d.x * tgo;
        let desired: number;
        if (dist > 11.5) {
          // swing south of the target berth first so an occupied berth is never in the way
          const leadX = Math.max(tx - 2.6, Math.min(tx + 2.6, tx - d.x * tau * 0.8));
          desired = Math.atan2(leadX - s.x, -2.5 - s.z);
        } else if (dist > 1.8) {
          // steer at the wind-compensated intercept point on the fender line
          const lateral = Math.max(-3.5, Math.min(3.5, aimX - bowX));
          desired = Math.PI - Math.max(-0.5, Math.min(0.5, Math.atan2(lateral, Math.max(0.8, dist))));
        } else {
          // straighten for the kiss
          const corr = Math.max(-0.09, Math.min(0.09, (bowX - tx + d.x * (dist / Math.max(0.25, Math.abs(s.speed)))) * 0.06));
          desired = Math.PI + corr;
        }
        const err = wrap(desired - s.heading);
        api.setRudder(-Math.max(-1, Math.min(1, err * 3.2)));

        const angErr = Math.abs(wrap(Math.PI - s.heading));
        const vtCrab = Math.max(0.32, Math.min(1.0, Math.abs(d.x) / 0.23));
        let vt: number;
        if (dist > 11.5) vt = 1.8;
        else if (dist > 6) vt = 1.2;
        else if (dist > 1.8) vt = Math.max(0.45, Math.min(1.0, vtCrab));
        else vt = 0.4;
        if (angErr > 0.25) vt = Math.min(vt, 0.75);
        if (dist < 9 && dist > 1.8 && Math.abs(bowX - tx) > 2.4) vt = Math.min(vt, 0.65);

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
