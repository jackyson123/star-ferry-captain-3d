import {
  BARGE_WRAP_X,
  BERTH_HALF_WIDTH,
  BERTH_X,
  DEFAULT_THROTTLE,
  DOCK_POINTS,
  DOCK_THRESHOLDS,
  HORN_TIME,
  KNOTS_PER_UNIT,
  PHYS_DT,
  PIER_FRONT_Z,
  TARGET_HEADING,
  THROTTLE_MAX,
  THROTTLE_MIN,
} from "@/lib/game/constants";
import {
  bowTip,
  clampToBasin,
  hitsBarge,
  hitsBuoy,
  slotBackHit,
  wallHit,
} from "@/lib/game/collision";
import { clamp, stepBoat, wrapAngle, type BoatPhys } from "@/lib/game/physics";
import { ROUTES, ROUTE_ORDER } from "@/lib/game/routes";
import { gradeDocking, windArrowDeg } from "@/lib/game/scoring";
import { defaultRecord } from "@/lib/game/storage";
import type {
  ApproachStatus,
  BargeState,
  DockResult,
  FailReason,
  GameEvent,
  GameRecord,
  HudSnapshot,
  Phase,
  RouteDef,
  RouteId,
  RouteRecord,
} from "@/lib/game/types";

export interface SimOptions {
  record?: GameRecord;
  routeId?: RouteId;
}

/**
 * Deterministic fixed-timestep simulation of one Star Ferry run. Holds no rendering or audio:
 * the 3D world and the HUD read from it, the React shell feeds it input.
 */
export class GameSim {
  routeId: RouteId;
  route: RouteDef;
  phase: Phase = "title";
  boat: BoatPhys;
  throttle: number = DEFAULT_THROTTLE;
  rudderTarget = 0;
  barges: BargeState[] = [];
  elapsed = 0;
  timeLeft = 0;
  horn = 0;
  hornCount = 0;
  result: DockResult | null = null;
  failReason: FailReason | null = null;
  newBest = false;
  bestByRoute: Record<RouteId, RouteRecord>;

  private acc = 0;
  private events: GameEvent[] = [];
  private boundaryCool = 0;
  private steps = 0;

  constructor(opts: SimOptions = {}) {
    const rec = opts.record ?? defaultRecord();
    this.bestByRoute = {} as Record<RouteId, RouteRecord>;
    for (const id of ROUTE_ORDER) {
      const r = rec.bestByRoute?.[id];
      this.bestByRoute[id] = { score: r?.score ?? 0, stars: r?.stars ?? 0 };
    }
    this.routeId = opts.routeId ?? "central";
    this.route = ROUTES[this.routeId];
    this.boat = { x: 0, z: 0, heading: 0, speed: 0, yawRate: 0, rudder: 0 };
    this.resetRun();
  }

  /* ------------------------------------------------------------------ lifecycle */

  loadRoute(id: RouteId): void {
    this.routeId = id;
    this.route = ROUTES[id];
    this.barges = this.route.barges.map((b) => ({
      id: b.id,
      x: b.startX,
      z: b.z,
      len: b.len,
      wid: b.wid,
      speed: b.speed,
      dir: b.dir,
      paint: b.paint,
    }));
  }

  resetRun(): void {
    const s = this.route.start;
    this.boat = { x: s.x, z: s.z, heading: s.heading, speed: 0, yawRate: 0, rudder: 0 };
    this.throttle = DEFAULT_THROTTLE;
    this.rudderTarget = 0;
    this.elapsed = 0;
    this.timeLeft = this.route.timeLimit;
    this.horn = 0;
    this.result = null;
    this.failReason = null;
    this.newBest = false;
    this.acc = 0;
    this.boundaryCool = 0;
    this.steps = 0;
    this.loadRoute(this.routeId);
  }

  /** Switch route. On the title screen it just loads the route; mid-run it restarts on it. */
  selectRoute(id: RouteId): void {
    const keepPlaying = this.phase === "playing" || this.phase === "paused";
    this.loadRoute(id);
    this.resetRun();
    this.phase = keepPlaying ? "playing" : "title";
    this.events.push({ type: "route", route: id });
  }

  start(id?: RouteId): void {
    if (id && id !== this.routeId) this.loadRoute(id);
    this.resetRun();
    this.phase = "playing";
    this.events.push({ type: "start", route: this.routeId });
  }

  retry(): void {
    this.resetRun();
    this.phase = "playing";
    this.events.push({ type: "start", route: this.routeId });
  }

  toTitle(): void {
    this.resetRun();
    this.phase = "title";
  }

  pause(): void {
    if (this.phase === "playing") this.phase = "paused";
  }

  resume(): void {
    if (this.phase === "paused") this.phase = "playing";
  }

  togglePause(): void {
    if (this.phase === "playing") this.pause();
    else if (this.phase === "paused") this.resume();
  }

  /* ------------------------------------------------------------------ input */

  setThrottle(notch: number): number {
    const n = clamp(Math.round(notch), THROTTLE_MIN, THROTTLE_MAX);
    if (n !== this.throttle) {
      this.throttle = n;
      this.events.push({ type: "throttle", notch: n });
    }
    return this.throttle;
  }

  throttleStep(dir: 1 | -1): number {
    return this.setThrottle(this.throttle + dir);
  }

  setRudder(v: number): number {
    this.rudderTarget = clamp(v, -1, 1);
    return this.rudderTarget;
  }

  /** Sound the horn (ignored while it is still echoing, or outside play). */
  blowHorn(): boolean {
    if (this.phase !== "playing" && this.phase !== "title") return false;
    if (this.horn > 0.3) return false;
    this.horn = HORN_TIME;
    this.hornCount += 1;
    this.events.push({ type: "horn" });
    return true;
  }

  /* ------------------------------------------------------------------ stepping */

  step(dtRaw: number): void {
    if (this.phase !== "playing") return;
    const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0, 0.25);
    this.acc += dt;
    let guard = 0;
    while (this.acc >= PHYS_DT && guard < 64) {
      this.acc -= PHYS_DT;
      guard += 1;
      this.stepFixed(PHYS_DT);
      if (this.phase !== "playing") {
        this.acc = 0;
        break;
      }
    }
    if (guard >= 64) this.acc = 0;
  }

  private stepFixed(h: number): void {
    if (this.phase !== "playing") return;
    this.steps += 1;
    this.elapsed += h;
    this.timeLeft = Math.max(0, this.timeLeft - h);
    if (this.horn > 0) this.horn = Math.max(0, this.horn - h);
    if (this.boundaryCool > 0) this.boundaryCool -= h;

    const drift = {
      x: this.route.wind.x + this.route.current.x,
      z: this.route.wind.z + this.route.current.z,
    };
    stepBoat(this.boat, this.throttle, this.rudderTarget, drift, h);

    for (const b of this.barges) {
      b.x += b.dir * b.speed * h;
      if (b.x > BARGE_WRAP_X) b.x = -BARGE_WRAP_X;
      else if (b.x < -BARGE_WRAP_X) b.x = BARGE_WRAP_X;
    }

    // 1) the bow crossing the fender line inside the slot → docking attempt
    const bow = bowTip(this.boat);
    if (bow.z <= PIER_FRONT_Z + 0.06) {
      const offset = Math.abs(bow.x - BERTH_X);
      if (offset > BERTH_HALF_WIDTH) {
        this.fail("pier", null);
        return;
      }
      const angleDeg = (Math.abs(wrapAngle(TARGET_HEADING - this.boat.heading)) * 180) / Math.PI;
      const res = gradeDocking({ speed: this.boat.speed, angleDeg, offset, timeLeft: this.timeLeft });
      if (res.grade === "crash") {
        this.events.push({ type: "crash", result: res });
        this.fail("crash", res);
        return;
      }
      this.dock(res);
      return;
    }

    // 2) hitting the pier building / promenade wall
    if (wallHit(this.boat)) {
      this.events.push({ type: "pier" });
      this.fail("pier", null);
      return;
    }
    if (slotBackHit(this.boat)) {
      this.events.push({ type: "pier" });
      this.fail("pier", null);
      return;
    }

    // 3) buoys
    for (const buoy of this.route.buoys) {
      if (hitsBuoy(this.boat, buoy)) {
        this.events.push({ type: "buoy", id: buoy.id });
        this.fail("buoy", null);
        return;
      }
    }

    // 4) barges
    for (const b of this.barges) {
      if (hitsBarge(this.boat, b)) {
        this.events.push({ type: "barge", id: b.id });
        this.fail("barge", null);
        return;
      }
    }

    // 5) basin edges
    if (clampToBasin(this.boat) && this.boundaryCool <= 0) {
      this.boundaryCool = 1.6;
      this.events.push({ type: "boundary" });
    }

    // 6) clock
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.events.push({ type: "timeout" });
      this.fail("timeout", null);
    }
  }

  private dock(res: DockResult): void {
    this.result = res;
    const prev = this.bestByRoute[this.routeId];
    const newBest = res.score > prev.score || res.stars > prev.stars;
    this.newBest = newBest;
    this.bestByRoute[this.routeId] = {
      score: Math.max(prev.score, res.score),
      stars: Math.max(prev.stars, res.stars),
    };
    this.boat.speed = 0;
    this.boat.yawRate = 0;
    this.boat.rudder = 0;
    this.rudderTarget = 0;
    this.phase = "docked";
    this.events.push({ type: "docked", result: res, newBest });
  }

  private fail(reason: FailReason, result: DockResult | null): void {
    if (this.phase !== "playing") return;
    this.phase = "failed";
    this.failReason = reason;
    this.result = result;
    if (this.boat.speed > 0) this.boat.speed = 0;
    this.events.push({ type: "failed", reason, result });
  }

  /* ------------------------------------------------------------------ read-outs */

  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /** Progress along the straight line from the start position to the berth (0…1). */
  progress(): number {
    const s = this.route.start;
    const dx = BERTH_X - s.x;
    const dz = PIER_FRONT_Z - s.z;
    const len2 = dx * dx + dz * dz;
    const bow = bowTip(this.boat);
    const p = ((bow.x - s.x) * dx + (bow.z - s.z) * dz) / len2;
    return clamp(p, 0, 1);
  }

  /** How the approach looks right now — drives the berth-zone colour and the HUD hint. */
  approachStatus(): ApproachStatus {
    if (this.phase === "docked") return "ok";
    if (this.phase === "failed") return "far";
    const bow = bowTip(this.boat);
    const dist = Math.hypot(bow.x - BERTH_X, bow.z - PIER_FRONT_Z);
    if (dist > 13) return "far";
    if (Math.abs(bow.x - BERTH_X) > BERTH_HALF_WIDTH + 0.4) return "offset";
    const angleDeg = (Math.abs(wrapAngle(TARGET_HEADING - this.boat.heading)) * 180) / Math.PI;
    if (angleDeg > DOCK_THRESHOLDS.gentle.angle) return "angle";
    if (this.boat.speed > DOCK_THRESHOLDS.gentle.speed) return "fast";
    return "ok";
  }

  /** Live "potential score" shown top-right: falls as the clock runs, locked in on docking. */
  liveScore(): number {
    if (this.phase === "docked" || this.phase === "failed") return this.result?.score ?? 0;
    return DOCK_POINTS.base.perfect + Math.round(this.timeLeft * DOCK_POINTS.timePerSecond);
  }

  knots(): number {
    return Math.round(Math.hypot(this.route.wind.x, this.route.wind.z) * KNOTS_PER_UNIT);
  }

  windAngle(): number {
    return windArrowDeg(this.route.wind.x, this.route.wind.z);
  }

  getHud(): HudSnapshot {
    const best = this.bestByRoute[this.routeId];
    return {
      phase: this.phase,
      routeId: this.routeId,
      time: this.elapsed,
      timeLeft: this.timeLeft,
      progress: this.progress(),
      score: this.liveScore(),
      bestScore: best.score,
      bestStars: best.stars,
      newBest: this.newBest,
      speed: this.boat.speed,
      heading: this.boat.heading,
      x: this.boat.x,
      z: this.boat.z,
      rudder: this.boat.rudder,
      rudderTarget: this.rudderTarget,
      throttle: this.throttle,
      yawRate: this.boat.yawRate,
      wind: { ...this.route.wind },
      knots: this.knots(),
      windAngle: this.windAngle(),
      approach: this.approachStatus(),
      horn: this.horn,
      result: this.result,
      failReason: this.failReason,
    };
  }

  /** Coarse key so React only re-renders when something visible changed. */
  hudKey(): string {
    const h = this.getHud();
    const r = h.result;
    return [
      h.phase,
      h.routeId,
      Math.floor(h.timeLeft * 10),
      Math.round(h.progress * 250),
      h.score,
      h.bestScore,
      h.bestStars,
      h.newBest ? 1 : 0,
      Math.round(h.speed * 50),
      Math.round(h.heading * 60),
      Math.round(h.rudderTarget * 40),
      Math.round(h.rudder * 20),
      h.throttle,
      Math.round(h.yawRate * 20),
      h.approach,
      Math.round(h.horn * 20),
      r ? `${r.grade}:${r.score}:${r.stars}` : "",
      h.failReason ?? "",
    ].join("|");
  }

  get fixedSteps(): number {
    return this.steps;
  }
}
