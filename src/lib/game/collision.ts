import {
  BASIN,
  BERTH_HALF_WIDTH,
  BOAT_HALF_BEAM,
  BOW_LEN,
  HULL_OFFSETS,
  PIER_FRONT_Z,
  PIER_HALF_WIDTH,
  SLOT_BACK_Z,
  STERN_LEN,
} from "@/lib/game/constants";
import { forwardOf } from "@/lib/game/physics";
import type { Vec2 } from "@/lib/game/types";

export interface Pose {
  x: number;
  z: number;
  heading: number;
}

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Collision radius of a buoy (plus the hull half-beam when testing). */
export const BUOY_RADIUS = 0.42;
/** Collision radius of the hull circles testing the pier walls (a touch forgiving). */
export const WALL_HULL_RADIUS = BOAT_HALF_BEAM * 0.94;

/** The north shore wall left of the berth slot: quay (|x| > 6.4) + pier building (2.75…6.4). */
export const WALL_LEFT: Rect = {
  minX: -PIER_HALF_WIDTH,
  maxX: -BERTH_HALF_WIDTH,
  minZ: -20,
  maxZ: PIER_FRONT_Z,
};
/** The north shore wall right of the berth slot. */
export const WALL_RIGHT: Rect = {
  minX: BERTH_HALF_WIDTH,
  maxX: PIER_HALF_WIDTH,
  minZ: -20,
  maxZ: PIER_FRONT_Z,
};
/** Back wall of the berth recess. */
export const SLOT_BACK: Rect = {
  minX: -BERTH_HALF_WIDTH,
  maxX: BERTH_HALF_WIDTH,
  minZ: -20,
  maxZ: SLOT_BACK_Z,
};

/** Circle centre points along the hull centreline. */
export function hullCircles(pose: Pose): Vec2[] {
  const f = forwardOf(pose.heading);
  return HULL_OFFSETS.map((o) => ({ x: pose.x + f.x * o, z: pose.z + f.z * o }));
}

export function bowTip(pose: Pose): Vec2 {
  const f = forwardOf(pose.heading);
  return { x: pose.x + f.x * BOW_LEN, z: pose.z + f.z * BOW_LEN };
}

export function sternTip(pose: Pose): Vec2 {
  const f = forwardOf(pose.heading);
  return { x: pose.x - f.x * STERN_LEN, z: pose.z - f.z * STERN_LEN };
}

/** Shortest distance from a point to a segment. */
export function pointSegmentDistance(px: number, pz: number, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const len2 = abx * abx + abz * abz;
  let t = len2 > 1e-9 ? ((px - a.x) * abx + (pz - a.z) * abz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (a.x + abx * t), pz - (a.z + abz * t));
}

/** Circle vs axis-aligned rectangle overlap. */
export function circleRectOverlap(cx: number, cz: number, r: number, rect: Rect): boolean {
  const nx = cx < rect.minX ? rect.minX : cx > rect.maxX ? rect.maxX : cx;
  const nz = cz < rect.minZ ? rect.minZ : cz > rect.maxZ ? rect.maxZ : cz;
  return (cx - nx) * (cx - nx) + (cz - nz) * (cz - nz) < r * r;
}

function hullHitsRect(pose: Pose, rect: Rect, radius: number): boolean {
  for (const c of hullCircles(pose)) {
    if (circleRectOverlap(c.x, c.z, radius, rect)) return true;
  }
  return false;
}

/** True when the hull touches the pier building or the promenade wall (outside the berth slot). */
export function wallHit(pose: Pose): boolean {
  return hullHitsRect(pose, WALL_LEFT, WALL_HULL_RADIUS) || hullHitsRect(pose, WALL_RIGHT, WALL_HULL_RADIUS);
}

/** True when the hull has pushed past the recessed back wall inside the berth slot. */
export function slotBackHit(pose: Pose): boolean {
  return hullHitsRect(pose, SLOT_BACK, WALL_HULL_RADIUS * 0.92);
}

/** True when a buoy touches the hull (distance from the buoy to the centreline segment). */
export function hitsBuoy(pose: Pose, buoy: { x: number; z: number }): boolean {
  const a = sternTip(pose);
  const b = bowTip(pose);
  return pointSegmentDistance(buoy.x, buoy.z, a, b) < BOAT_HALF_BEAM + BUOY_RADIUS;
}

/** True when the hull touches a barge (axis-aligned box travelling along x). */
export function hitsBarge(pose: Pose, barge: { x: number; z: number; len: number; wid: number }): boolean {
  const rect: Rect = {
    minX: barge.x - barge.len / 2,
    maxX: barge.x + barge.len / 2,
    minZ: barge.z - barge.wid / 2,
    maxZ: barge.z + barge.wid / 2,
  };
  return hullHitsRect(pose, rect, BOAT_HALF_BEAM);
}

/** Keep the ferry inside the navigable basin. Returns true when the position had to be clamped. */
export function clampToBasin(boat: { x: number; z: number }): boolean {
  let bounded = false;
  if (boat.x < BASIN.minX) {
    boat.x = BASIN.minX;
    bounded = true;
  } else if (boat.x > BASIN.maxX) {
    boat.x = BASIN.maxX;
    bounded = true;
  }
  if (boat.z > BASIN.maxZ) {
    boat.z = BASIN.maxZ;
    bounded = true;
  }
  if (boat.z < BASIN.minZ) {
    boat.z = BASIN.minZ;
    bounded = true;
  }
  return bounded;
}
