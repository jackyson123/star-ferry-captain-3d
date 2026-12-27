/** Core shared types for 《香港天星小輪・泊岸王 3D · Star Ferry Captain 3D》. */

export type RouteId = "central" | "wanchai" | "night";

export type Phase = "title" | "playing" | "paused" | "docked" | "failed";

export type Grade = "perfect" | "gentle" | "hard" | "crash";

export type FailReason = "crash" | "barge" | "buoy" | "pier" | "timeout";

export type Lang = "tc" | "en";

/** Where the bow is relative to the berth: drives the HUD / water-zone colour. */
export type ApproachStatus = "far" | "ok" | "fast" | "angle" | "offset";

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
}

export interface BuoyDef {
  id: number;
  x: number;
  z: number;
  color: "red" | "green";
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
  start: { x: number; z: number; heading: number };
  /** Wind drift (world units / second) pushed onto the hull. */
  wind: Vec2;
  /** Tidal current drift (world units / second). */
  current: Vec2;
  timeLimit: number;
  barges: BargeDef[];
  buoys: BuoyDef[];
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
  speed: number;
  angleDeg: number;
  offset: number;
  timeLeft: number;
}

export type GameEvent =
  | { type: "start"; route: RouteId }
  | { type: "route"; route: RouteId }
  | { type: "horn" }
  | { type: "throttle"; notch: number }
  | { type: "docked"; result: DockResult; newBest: boolean }
  | { type: "failed"; reason: FailReason; result: DockResult | null }
  | { type: "buoy"; id: number }
  | { type: "barge"; id: number }
  | { type: "pier" }
  | { type: "crash"; result: DockResult }
  | { type: "boundary" }
  | { type: "timeout" };

export interface RouteRecord {
  score: number;
  stars: number;
}

export interface GameRecord {
  bestByRoute: Record<RouteId, RouteRecord>;
  muted: boolean;
  lang: Lang;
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
}
