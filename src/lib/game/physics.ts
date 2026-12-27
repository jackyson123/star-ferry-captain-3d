import {
  DRAG_LINEAR,
  DRAG_QUAD,
  MAX_YAW_RATE,
  RUDDER_TAU,
  STEER_FULL_SPEED,
  STEER_MIN,
  THROTTLE_ACCEL,
  YAW_TAU,
} from "@/lib/game/constants";
import type { Vec2 } from "@/lib/game/types";

/** Mutable kinematic state of the ferry. Heading: forward = (sin h, cos h) in (x, z). */
export interface BoatPhys {
  x: number;
  z: number;
  heading: number;
  /** Forward speed (negative when going astern). */
  speed: number;
  /** Yaw rate (rad/s). Negative = turning starboard (clockwise on the chart). */
  yawRate: number;
  /** Current helm deflection, -1 (hard port / left) … +1 (hard starboard / right). */
  rudder: number;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Wrap an angle to (-π, π]. */
export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r <= -Math.PI) r += Math.PI * 2;
  return r;
}

/** Forward unit vector for a heading. */
export function forwardOf(heading: number): Vec2 {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

/**
 * Advance the ferry by one fixed physics step.
 *
 * Sign convention: the helm (rudder) is positive to starboard. Because forward = (sin h, cos h),
 * turning starboard means *decreasing* the heading, so dh/dt = -rudder · MAX_YAW_RATE · authority.
 */
export function stepBoat(boat: BoatPhys, throttle: number, rudderTarget: number, drift: Vec2, h: number): void {
  const accel = THROTTLE_ACCEL[throttle] ?? 0;

  // helm follows the wheel with a short lag
  const helmK = 1 - Math.exp(-h / RUDDER_TAU);
  boat.rudder += (clamp(rudderTarget, -1, 1) - boat.rudder) * helmK;

  // engine order → acceleration, then water drag (linear + quadratic)
  let v = boat.speed + accel * h;
  v -= (DRAG_LINEAR * v + DRAG_QUAD * v * Math.abs(v)) * h;
  if (accel === 0 && Math.abs(v) < 0.015) v = 0;
  boat.speed = v;

  // steering authority grows with speed; going astern flips the helm like a real launch
  const authority = clamp(Math.abs(v) / STEER_FULL_SPEED, STEER_MIN, 1) * (v < -0.05 ? -1 : 1);
  const targetYaw = -boat.rudder * MAX_YAW_RATE * authority;
  boat.yawRate += (targetYaw - boat.yawRate) * (1 - Math.exp(-h / YAW_TAU));
  boat.heading = wrapAngle(boat.heading + boat.yawRate * h);

  // integrate position: heading thrust + wind / current drift
  const f = forwardOf(boat.heading);
  boat.x += (f.x * v + drift.x) * h;
  boat.z += (f.z * v + drift.z) * h;
}
