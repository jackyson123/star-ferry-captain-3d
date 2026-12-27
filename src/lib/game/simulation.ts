import {
  BARGE_WRAP_X,
  BERTH_CENTRES,
  COMBO_WINDOW,
  COURTESY_BONUS,
  DEFAULT_THROTTLE,
  DOCK_POINTS,
  DOCK_THRESHOLDS,
  HORN_TIME,
  HORN_YIELD_RANGE,
  KNOTS_PER_UNIT,
  PHYS_DT,
  PIER_FRONT_Z,
  TARGET_HEADING,
  THROTTLE_MAX,
  THROTTLE_MIN,
  YIELD_SLOW,
  YIELD_TIME,
} from "@/lib/game/constants";
import {
  berthSlotAt,
  bowTip,
  clampToBasin,
  hitsBarge,
  hitsBuoy,
  hitsOccupiedFerry,
  slotBackHit,
  wallHit,
} from "@/lib/game/collision";
import { clamp, stepBoat, wrapAngle, type BoatPhys } from "@/lib/game/physics";
import { ROUTES, ROUTE_ORDER } from "@/lib/game/routes";
import { attachBonus, captainRank, combineLegResults, gatePoints, gradeDocking, windArrowDeg } from "@/lib/game/scoring";
import { defaultRecord, totalStarsOf } from "@/lib/game/storage";
import type {
  ApproachStatus,
  BargeState,
  BerthIndex,
  BerthSnapshot,
  DockResult,
  DynamicKind,
  FailReason,
  GameEvent,
  GateState,
  GameRecord,
  HudSnapshot,
  Phase,
  PoliceState,
  RouteDef,
  RouteId,
  RouteRecord,
  Vec2,
} from "@/lib/game/types";

export interface SimOptions {
  record?: GameRecord;
  routeId?: RouteId;
}

const POLICE_LEN = 2.8;
const POLICE_WID = 1.05;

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
  /** Seconds since the current leg started (drives the scheduled dynamic events). */
  legTime = 0;
  timeLeft = 0;
  horn = 0;
  hornCount = 0;
  result: DockResult | null = null;
  failReason: FailReason | null = null;
  newBest = false;
  bestByRoute: Record<RouteId, RouteRecord>;

  /* ----- v2 gameplay state ----- */
  leg = 0;
  legResults: DockResult[] = [];
  legScore = 0;
  occupied: BerthIndex | null = null;
  gates: GateState[] = [];
  combo = 0;
  comboT = 0;
  bestCombo = 0;
  courtesyBonus = 0;
  gateBonus = 0;
  bonusScore = 0;
  gustT = 0;
  gustWind: Vec2 | null = null;
  police: PoliceState | null = null;
  alert: DynamicKind | null = null;
  alertT = 0;
  yieldFlash = 0;
  rankBefore = 0;
  rankAfter = 0;

  private acc = 0;
  private events: GameEvent[] = [];
  private boundaryCool = 0;
  private steps = 0;
  private eventWarned: boolean[] = [];
  private eventFired: boolean[] = [];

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
    this.loadLegScenery();
  }

  private loadLegScenery(): void {
    const r = this.route;
    this.barges = r.barges.map((b) => ({
      id: b.id,
      x: b.startX,
      z: b.z,
      len: b.len,
      wid: b.wid,
      speed: b.speed,
      dir: b.dir,
      paint: b.paint,
      yieldT: 0,
      yielded: false,
    }));
    this.gates = r.gates.map((g) => ({ ...g, collected: false, collectedAt: 0 }));
    this.eventWarned = r.events.map(() => false);
    this.eventFired = r.events.map(() => false);
  }

  resetRun(): void {
    this.leg = 0;
    this.legResults = [];
    this.legScore = 0;
    this.elapsed = 0;
    this.result = null;
    this.failReason = null;
    this.newBest = false;
    this.steps = 0;
    this.rankBefore = captainRank(totalStarsOf(this.bestByRoute)).index;
    this.rankAfter = this.rankBefore;
    this.resetLeg();
  }

  /** Reset everything that belongs to a single leg (boat, clock, gates, gusts, launch). */
  resetLeg(): void {
    const s = this.route.starts[this.leg] ?? this.route.start;
    this.boat = { x: s.x, z: s.z, heading: s.heading, speed: 0, yawRate: 0, rudder: 0 };
    this.throttle = DEFAULT_THROTTLE;
    this.rudderTarget = 0;
    this.legTime = 0;
    this.timeLeft = this.route.timeLimit;
    this.horn = 0;
    this.acc = 0;
    this.boundaryCool = 0;
    this.occupied = this.route.legOccupied[this.leg] ?? null;
    this.loadLegScenery();
    this.combo = 0;
    this.comboT = 0;
    this.bestCombo = 0;
    this.courtesyBonus = 0;
    this.gateBonus = 0;
    this.bonusScore = 0;
    this.gustT = 0;
    this.gustWind = null;
    this.police = null;
    this.alert = null;
    this.alertT = 0;
    this.yieldFlash = 0;
  }

  /** Switch route. On the title screen it just loads the route; mid-run it restarts on it. */
  selectRoute(id: RouteId): void {
    const keepPlaying = this.phase === "playing" || this.phase === "paused";
    this.routeId = id;
    this.route = ROUTES[id];
    this.resetRun();
    this.phase = keepPlaying ? "playing" : "title";
    this.events.push({ type: "route", route: id });
  }

  start(id?: RouteId): void {
    if (id && id !== this.routeId) {
      this.routeId = id;
      this.route = ROUTES[id];
    }
    this.resetRun();
    this.phase = "playing";
    this.events.push({ type: "start", route: this.routeId, leg: 0 });
  }

  retry(): void {
    this.resetRun();
    this.phase = "playing";
    this.events.push({ type: "start", route: this.routeId, leg: 0 });
  }

  /** Shuttle challenge: after the leg-complete card, sail the next leg. */
  continueLeg(): boolean {
    if (this.phase !== "leg") return false;
    if (this.leg + 1 >= this.route.legs) return false;
    this.leg += 1;
    this.result = null;
    this.resetLeg();
    this.phase = "playing";
    this.events.push({ type: "start", route: this.routeId, leg: this.leg });
    return true;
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
    if (this.phase === "playing") this.tryHornYield();
    return true;
  }

  /**
   * Horn yield: an approaching cargo barge or the crossing marine police launch that hears the
   * horn flashes its lights, slows right down to let the ferry through, and pays a courtesy bonus.
   */
  private tryHornYield(): boolean {
    let any = false;
    for (const b of this.barges) {
      if (b.yielded) continue;
      const d = Math.hypot(b.x - this.boat.x, b.z - this.boat.z);
      if (d <= HORN_YIELD_RANGE && Math.abs(b.z - this.boat.z) <= 5.5) {
        b.yielded = true;
        b.yieldT = YIELD_TIME.barge;
        this.addCourtesy("barge", b.id, COURTESY_BONUS.barge);
        any = true;
      }
    }
    const p = this.police;
    if (p && p.active && !p.yielded && Math.hypot(p.x - this.boat.x, p.z - this.boat.z) <= HORN_YIELD_RANGE) {
      p.yielded = true;
      p.yieldT = YIELD_TIME.police;
      this.addCourtesy("police", p.id, COURTESY_BONUS.police);
      any = true;
    }
    return any;
  }

  private addCourtesy(target: "barge" | "police", id: number, bonus: number): void {
    this.courtesyBonus += bonus;
    this.bonusScore = this.courtesyBonus + this.gateBonus;
    this.yieldFlash = HORN_TIME;
    this.events.push({ type: "courtesy", target, id, bonus });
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

  /** Current wind + current + any active gust (world units / second). */
  drift(): Vec2 {
    const w = this.route.wind;
    const c = this.route.current;
    const g = this.gustWind;
    return {
      x: w.x + c.x + (g?.x ?? 0),
      z: w.z + c.z + (g?.z ?? 0),
    };
  }

  private stepFixed(h: number): void {
    if (this.phase !== "playing") return;
    this.steps += 1;
    this.elapsed += h;
    this.legTime += h;
    this.timeLeft = Math.max(0, this.timeLeft - h);
    if (this.horn > 0) this.horn = Math.max(0, this.horn - h);
    if (this.boundaryCool > 0) this.boundaryCool -= h;
    if (this.yieldFlash > 0) this.yieldFlash = Math.max(0, this.yieldFlash - h);
    if (this.comboT > 0) {
      this.comboT = Math.max(0, this.comboT - h);
      if (this.comboT === 0) this.combo = 0;
    }
    if (this.gustT > 0) {
      this.gustT = Math.max(0, this.gustT - h);
      if (this.gustT === 0) this.gustWind = null;
    }
    if (this.alertT > 0) {
      this.alertT = Math.max(0, this.alertT - h);
      if (this.alertT === 0) this.alert = null;
    }

    const drift = this.drift();
    stepBoat(this.boat, this.throttle, this.rudderTarget, drift, h);

    for (const b of this.barges) {
      if (b.yieldT > 0) b.yieldT = Math.max(0, b.yieldT - h);
      const factor = b.yieldT > 0 ? YIELD_SLOW : 1;
      b.x += b.dir * b.speed * factor * h;
      if (b.x > BARGE_WRAP_X) b.x = -BARGE_WRAP_X;
      else if (b.x < -BARGE_WRAP_X) b.x = BARGE_WRAP_X;
    }

    const p = this.police;
    if (p && p.active) {
      if (p.yieldT > 0) p.yieldT = Math.max(0, p.yieldT - h);
      const factor = p.yieldT > 0 ? YIELD_SLOW : 1;
      p.x += p.dir * p.speed * factor * h;
      if (p.x > BARGE_WRAP_X + 2.6) {
        p.active = false;
        p.passed = true;
      } else if (p.x < -BARGE_WRAP_X - 2.6) {
        p.active = false;
        p.passed = true;
      }
    }

    this.stepDynamicEvents();

    // harbour channel gates: flying through the ring builds the combo and pays bonus points
    for (const g of this.gates) {
      if (g.collected) continue;
      const d = Math.hypot(this.boat.x - g.x, this.boat.z - g.z);
      if (d <= g.radius) {
        g.collected = true;
        g.collectedAt = this.legTime;
        this.combo = this.combo > 0 && this.comboT > 0 ? this.combo + 1 : 1;
        this.comboT = COMBO_WINDOW;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;
        const pts = gatePoints(this.combo);
        this.gateBonus += pts;
        this.bonusScore = this.courtesyBonus + this.gateBonus;
        this.events.push({ type: "gate", id: g.id, combo: this.combo, points: pts });
      }
    }

    // 1) the bow crossing the fender line over a berth slot → docking attempt
    const bow = bowTip(this.boat);
    if (bow.z <= PIER_FRONT_Z + 0.06) {
      const slot = berthSlotAt(bow.x);
      if (slot < 0) {
        this.fail("pier", null);
        return;
      }
      if (this.occupied === slot) {
        this.events.push({ type: "occupied" });
        this.fail("occupied", null);
        return;
      }
      const slotX = slot === 0 ? BERTH_CENTRES[0] : BERTH_CENTRES[1];
      const offset = Math.abs(bow.x - slotX);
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

    // 2) hitting the pier building / promenade wall / centre pontoon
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

    // 3) the other Star Ferry already docked at the occupied berth
    if (this.occupied !== null && hitsOccupiedFerry(this.boat, this.occupied)) {
      this.events.push({ type: "occupied" });
      this.fail("occupied", null);
      return;
    }

    // 4) buoys
    for (const buoy of this.route.buoys) {
      if (hitsBuoy(this.boat, buoy)) {
        this.events.push({ type: "buoy", id: buoy.id });
        this.fail("buoy", null);
        return;
      }
    }

    // 5) barges
    for (const b of this.barges) {
      if (hitsBarge(this.boat, b)) {
        this.events.push({ type: "barge", id: b.id });
        this.fail("barge", null);
        return;
      }
    }

    // 6) the crossing marine police launch
    if (p && p.active && hitsBarge(this.boat, { x: p.x, z: p.z, len: POLICE_LEN, wid: POLICE_WID })) {
      this.events.push({ type: "police" });
      this.fail("police", null);
      return;
    }

    // 7) basin edges
    if (clampToBasin(this.boat) && this.boundaryCool <= 0) {
      this.boundaryCool = 1.6;
      this.events.push({ type: "boundary" });
    }

    // 8) clock
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.events.push({ type: "timeout" });
      this.fail("timeout", null);
    }
  }

  private stepDynamicEvents(): void {
    const defs = this.route.events;
    for (let i = 0; i < defs.length; i += 1) {
      const def = defs[i];
      if (!this.eventWarned[i] && def.warn > 0 && this.legTime >= def.at - def.warn) {
        this.eventWarned[i] = true;
        if (!this.eventFired[i]) {
          this.alert = def.type;
          this.alertT = def.at - this.legTime;
          this.events.push({ type: "alert", kind: def.type });
        }
      }
      if (!this.eventFired[i] && this.legTime >= def.at) {
        this.eventFired[i] = true;
        if (def.type === "gust") {
          this.gustWind = { x: def.wind?.x ?? 0.2, z: def.wind?.z ?? 0 };
          this.gustT = def.duration ?? 5;
          this.alert = "gust";
          this.alertT = this.gustT;
          this.events.push({ type: "gust", wind: { ...this.gustWind }, duration: this.gustT });
        } else {
          const dir = def.dir ?? 1;
          this.police = {
            id: def.id,
            active: true,
            x: dir > 0 ? -BARGE_WRAP_X : BARGE_WRAP_X,
            z: def.z ?? 1.5,
            dir,
            speed: def.speed ?? 2.8,
            baseSpeed: def.speed ?? 2.8,
            yieldT: 0,
            yielded: false,
            passed: false,
          };
          this.alert = "police";
          this.alertT = 2.6;
          this.events.push({ type: "alert", kind: "police" });
        }
      }
    }
  }

  private dock(res: DockResult): void {
    const legRes = attachBonus(res, {
      courtesyBonus: this.courtesyBonus,
      gateBonus: this.gateBonus,
      gatesHit: this.gates.filter((g) => g.collected).length,
      bestCombo: this.bestCombo,
    });
    this.boat.speed = 0;
    this.boat.yawRate = 0;
    this.boat.rudder = 0;
    this.rudderTarget = 0;
    this.gustT = 0;
    this.gustWind = null;
    this.alert = null;
    this.alertT = 0;

    if (this.leg < this.route.legs - 1) {
      this.legResults.push(legRes);
      this.legScore += legRes.score;
      this.result = legRes;
      this.phase = "leg";
      this.events.push({ type: "legComplete", result: legRes, leg: this.leg });
      return;
    }

    const all = [...this.legResults, legRes];
    const finalRes = all.length > 1 ? combineLegResults(all) : legRes;
    this.result = finalRes;
    const prev = this.bestByRoute[this.routeId];
    const newBest = finalRes.score > prev.score || finalRes.stars > prev.stars;
    this.newBest = newBest;
    this.bestByRoute[this.routeId] = {
      score: Math.max(prev.score, finalRes.score),
      stars: Math.max(prev.stars, finalRes.stars),
    };
    this.rankAfter = captainRank(totalStarsOf(this.bestByRoute)).index;
    this.phase = "docked";
    this.events.push({ type: "docked", result: finalRes, newBest });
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

  /** The berth the HUD guides toward: the open berth if one is occupied, else the nearest one. */
  targetBerthIndex(): BerthIndex {
    if (this.occupied !== null) return this.occupied === 0 ? 1 : 0;
    const bow = bowTip(this.boat);
    return Math.abs(bow.x - BERTH_CENTRES[0]) <= Math.abs(bow.x - BERTH_CENTRES[1]) ? 0 : 1;
  }

  targetBerthX(): number {
    return BERTH_CENTRES[this.targetBerthIndex()];
  }

  berthSnapshots(): BerthSnapshot[] {
    const target = this.targetBerthIndex();
    return BERTH_CENTRES.map((x, i) => ({
      index: i as BerthIndex,
      x,
      occupied: this.occupied === i,
      open: this.occupied !== i,
      target: target === i,
    }));
  }

  /** Progress along the straight line from this leg's start to the target berth (0…1). */
  progress(): number {
    const s = this.route.starts[this.leg] ?? this.route.start;
    const tx = this.targetBerthX();
    const dx = tx - s.x;
    const dz = PIER_FRONT_Z - s.z;
    const len2 = dx * dx + dz * dz;
    const bow = bowTip(this.boat);
    const p = ((bow.x - s.x) * dx + (bow.z - s.z) * dz) / len2;
    return clamp(p, 0, 1);
  }

  /** How the approach looks right now — drives the berth-zone colour and the HUD hint. */
  approachStatus(): ApproachStatus {
    if (this.phase === "docked" || this.phase === "leg") return "ok";
    if (this.phase === "failed") return "far";
    const bow = bowTip(this.boat);
    const tx = this.targetBerthX();
    const dist = Math.hypot(bow.x - tx, bow.z - PIER_FRONT_Z);
    if (dist > 13) return "far";
    const slot = berthSlotAt(bow.x);
    if (slot < 0 || this.occupied === slot) return "offset";
    const angleDeg = (Math.abs(wrapAngle(TARGET_HEADING - this.boat.heading)) * 180) / Math.PI;
    if (angleDeg > DOCK_THRESHOLDS.gentle.angle) return "angle";
    if (this.boat.speed > DOCK_THRESHOLDS.gentle.speed) return "fast";
    return "ok";
  }

  /** Live "potential score" shown top-right: falls as the clock runs, locked in on docking. */
  liveScore(): number {
    if (this.phase === "docked" || this.phase === "failed" || this.phase === "leg") return this.result?.score ?? 0;
    return DOCK_POINTS.base.perfect + Math.round(this.timeLeft * DOCK_POINTS.timePerSecond) + this.bonusScore + this.legScore;
  }

  knots(): number {
    return Math.round(Math.hypot(this.route.wind.x, this.route.wind.z) * KNOTS_PER_UNIT);
  }

  gustKnots(): number {
    if (!this.gustWind) return 0;
    return Math.round(Math.hypot(this.gustWind.x, this.gustWind.z) * KNOTS_PER_UNIT);
  }

  windAngle(): number {
    return windArrowDeg(this.route.wind.x, this.route.wind.z);
  }

  totalStars(): number {
    return totalStarsOf(this.bestByRoute);
  }

  rainIntensity(): number {
    return clamp(this.route.rain + (this.gustT > 0 ? 0.25 : 0), 0, 1);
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
      targetBerthX: this.targetBerthX(),
      targetBerth: this.targetBerthIndex(),
      occupiedBerth: this.occupied,
      berths: this.berthSnapshots(),
      gates: this.gates.map((g) => ({ ...g })),
      gatesCollected: this.gates.filter((g) => g.collected).length,
      combo: this.combo,
      comboT: this.comboT,
      bestCombo: this.bestCombo,
      bonusScore: this.bonusScore,
      courtesyBonus: this.courtesyBonus,
      gateBonus: this.gateBonus,
      gustT: this.gustT,
      gustWind: this.gustWind ? { ...this.gustWind } : null,
      gustKnots: this.gustKnots(),
      alert: this.alertT > 0 ? this.alert : null,
      alertT: this.alertT,
      police: this.police
        ? {
            active: this.police.active,
            x: this.police.x,
            z: this.police.z,
            dir: this.police.dir,
            speed: this.police.speed,
            warn: this.police.yieldT > 0,
            yieldT: this.police.yieldT,
            yielded: this.police.yielded,
          }
        : null,
      yieldFlash: this.yieldFlash,
      leg: this.leg,
      legs: this.route.legs,
      legResults: this.legResults.map((r) => ({ ...r })),
      totalStars: this.totalStars(),
      rankIndex: captainRank(this.totalStars()).index,
      prevRankIndex: this.rankBefore,
      rain: this.rainIntensity(),
    };
  }

  /** Coarse key so React only re-renders when something visible changed. */
  hudKey(): string {
    const h = this.getHud();
    const r = h.result;
    return [
      h.phase,
      h.routeId,
      h.leg,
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
      h.targetBerth,
      h.occupiedBerth ?? "x",
      h.gatesCollected,
      h.combo,
      Math.round(h.comboT * 4),
      h.bonusScore,
      h.gustT > 0 ? 1 : 0,
      h.gustKnots,
      h.alert ?? "",
      h.police ? `${h.police.active ? 1 : 0}:${Math.round(h.police.x * 2)}:${Math.round(h.police.yieldT * 4)}` : "",
      h.yieldFlash > 0 ? 1 : 0,
      h.totalStars,
      h.rankIndex,
    ].join("|");
  }

  get fixedSteps(): number {
    return this.steps;
  }
}
