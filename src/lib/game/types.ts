/** Core shared types for 《香港天星小輪・泊岸王 3D · Star Ferry Captain 3D》. */

export type RouteId = "central" | "wanchai" | "night" | "shuttle";

export type Phase = "title" | "playing" | "paused" | "docked" | "leg" | "failed";

export type Grade = "perfect" | "gentle" | "hard" | "crash";

export type FailReason = "crash" | "barge" | "buoy" | "pier" | "occupied" | "police" | "timeout";

export type Lang = "tc" | "en";

/** Which of the two TST berths: 0 = 1號泊位 (west), 1 = 2號泊位 (east). */
export type BerthIndex = 0 | 1;

/** Where the bow is relative to the berth: drives the HUD / water-zone colour. */
export type ApproachStatus = "far" | "ok" | "fast" | "angle" | "offset";

/** Dynamic mid-voyage events: sudden wind gusts and the crossing marine police launch. */
export type DynamicKind = "gust" | "police";

export interface Vec2 {
  x: number;
  z: number;
}

export interface BargeDef {
  id: number;
  /** Centre line of the lane (world z). Barges sail along x. */
  z: number;
  len: number;
  wid: number;
  /** World units per second. */
  speed: number;
  startX: number;
  dir: 1 | -1;
  /** Hull / container palette index. */
  paint: 0 | 1 | 2;
}

export interface BargeState {
  id: number;
  x: number;
  z: number;
  len: number;
  wid: number;
  speed: number;
  dir: 1 | -1;
  paint: 0 | 1 | 2;
  /** Seconds left yielding to the ferry's horn (slowed down, lights flashing). */
  yieldT: number;
  /** True once this barge has answered the horn this leg. */
  yielded: boolean;
}

export interface BuoyDef {
  id: number;
  x: number;
  z: number;
  color: "red" | "green";
}

/** A glowing harbour channel gate (ring) that grants combo points when sailed through. */
export interface GateDef {
  id: number;
  x: number;
  z: number;
  radius: number;
}

export interface GateState {
  id: number;
  x: number;
  z: number;
  radius: number;
  collected: boolean;
  /** Elapsed leg time when collected (for the burst animation). */
  collectedAt: number;
}

/** A scheduled mid-voyage event (wind gust or marine police launch). */
export interface DynamicEventDef {
  id: number;
  type: DynamicKind;
  /** Seconds after the leg starts when the event fires. */
  at: number;
  /** Radar yellow warning lead time (seconds before `at`). */
  warn: number;
  /** Gust: drift vector added to wind + current, and how long it lasts. */
  wind?: Vec2;
  duration?: number;
  /** Police launch: lane z, direction along x and speed. */
  z?: number;
  dir?: 1 | -1;
  speed?: number;
}

export interface PoliceState {
  id: number;
  active: boolean;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  baseSpeed: number;
  /** Seconds left yielding to the ferry's horn. */
  yieldT: number;
  yielded: boolean;
  /** True once the launch has crossed the basin (no longer a threat). */
  passed: boolean;
}

export interface LegStart {
  x: number;
  z: number;
  heading: number;
}

export interface RouteDef {
  id: RouteId;
  name: string;
  nameEn: string;
  from: string;
  fromEn: string;
  to: string;
  toEn: string;
  tagline: string;
  taglineEn: string;
  night: boolean;
  difficulty: 1 | 2 | 3;
  start: LegStart;
  /** Per-leg starts (length = legs). `start` mirrors starts[0]. */
  starts: LegStart[];
  /** Number of consecutive docking legs (1 = normal, 2 = shuttle challenge). */
  legs: 1 | 2;
  /** Berth occupied by another docked Star Ferry per leg (null = both open). */
  legOccupied: Array<BerthIndex | null>;
  /** Wind drift (world units / second) pushed onto the hull. */
  wind: Vec2;
  /** Tidal current drift (world units / second). */
  current: Vec2;
  timeLimit: number;
  barges: BargeDef[];
  buoys: BuoyDef[];
  gates: GateDef[];
  events: DynamicEventDef[];
  /** Rain intensity 0…1 (light drizzle → night gale downpour). */
  rain: number;
}

export interface DockInput {
  /** Forward speed at the fender line (world units / second). */
  speed: number;
  /** Absolute heading error to the berth axis, in degrees. */
  angleDeg: number;
  /** Absolute lateral offset of the bow from the berth centre, world units. */
  offset: number;
  /** Seconds left on the clock. */
  timeLeft: number;
}

export interface DockResult {
  grade: Grade;
  stars: number;
  score: number;
  base: number;
  timeBonus: number;
  precisionBonus: number;
  /** Total bonus earned in this leg (courtesy + channel gates). */
  bonus: number;
  courtesyBonus: number;
  gateBonus: number;
  gatesHit: number;
  bestCombo: number;
  speed: number;
  angleDeg: number;
  offset: number;
  timeLeft: number;
  /** Per-leg results for the multi-pier shuttle challenge. */
  legs?: DockResult[];
}

export type GameEvent =
  | { type: "start"; route: RouteId; leg?: number }
  | { type: "route"; route: RouteId }
  | { type: "horn" }
  | { type: "throttle"; notch: number }
  | { type: "docked"; result: DockResult; newBest: boolean }
  | { type: "legComplete"; result: DockResult; leg: number }
  | { type: "failed"; reason: FailReason; result: DockResult | null }
  | { type: "buoy"; id: number }
  | { type: "barge"; id: number }
  | { type: "pier" }
  | { type: "occupied" }
  | { type: "police" }
  | { type: "crash"; result: DockResult }
  | { type: "boundary" }
  | { type: "timeout" }
  | { type: "courtesy"; target: "barge" | "police"; id: number; bonus: number }
  | { type: "gate"; id: number; combo: number; points: number }
  | { type: "alert"; kind: DynamicKind }
  | { type: "gust"; wind: Vec2; duration: number };

export interface RouteRecord {
  score: number;
  stars: number;
}

export interface GameRecord {
  bestByRoute: Record<RouteId, RouteRecord>;
  muted: boolean;
  lang: Lang;
  /** Total stars across all routes (persisted for the captain rank badge). */
  totalStars?: number;
}

export interface BerthSnapshot {
  index: BerthIndex;
  /** World x of the berth centre line. */
  x: number;
  occupied: boolean;
  open: boolean;
  /** True for the berth the HUD is guiding the player toward. */
  target: boolean;
}

export interface HudSnapshot {
  phase: Phase;
  routeId: RouteId;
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
  wind: Vec2;
  knots: number;
  windAngle: number;
  approach: ApproachStatus;
  horn: number;
  result: DockResult | null;
  failReason: FailReason | null;
  /* ----- v2 gameplay ----- */
  /** Centre x of the berth the HUD guides toward (open berth when one is occupied). */
  targetBerthX: number;
  targetBerth: BerthIndex;
  occupiedBerth: BerthIndex | null;
  berths: BerthSnapshot[];
  gates: GateState[];
  gatesCollected: number;
  combo: number;
  comboT: number;
  bestCombo: number;
  bonusScore: number;
  courtesyBonus: number;
  gateBonus: number;
  gustT: number;
  gustWind: Vec2 | null;
  gustKnots: number;
  alert: DynamicKind | null;
  alertT: number;
  police: { active: boolean; x: number; z: number; dir: 1 | -1; speed: number; warn: boolean; yieldT: number; yielded: boolean } | null;
  yieldFlash: number;
  leg: number;
  legs: number;
  legResults: DockResult[];
  totalStars: number;
  rankIndex: number;
  prevRankIndex: number;
  rain: number;
}
