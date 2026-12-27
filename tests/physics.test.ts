import { describe, expect, it } from "vitest";
import {
  DRAG_LINEAR,
  DRAG_QUAD,
  MAX_YAW_RATE,
  PHYS_DT,
  THROTTLE_ACCEL,
} from "@/lib/game/constants";
import { forwardOf, stepBoat, wrapAngle, type BoatPhys } from "@/lib/game/physics";

function makeBoat(over: Partial<BoatPhys> = {}): BoatPhys {
  return { x: 0, z: 0, heading: Math.PI, speed: 0, yawRate: 0, rudder: 0, ...over };
}

function run(boat: BoatPhys, throttle: number, rudder: number, drift: { x: number; z: number }, seconds: number): void {
  const n = Math.round(seconds / PHYS_DT);
  for (let i = 0; i < n; i += 1) stepBoat(boat, throttle, rudder, drift, PHYS_DT);
}

describe("throttle notches and water drag", () => {
  it("reaches the designed terminal speeds at each notch", () => {
    const full = makeBoat();
    run(full, 4, 0, { x: 0, z: 0 }, 25);
    expect(full.speed).toBeGreaterThan(1.95);
    expect(full.speed).toBeLessThan(2.08);

    const half = makeBoat();
    run(half, 3, 0, { x: 0, z: 0 }, 25);
    expect(half.speed).toBeGreaterThan(1.1);
    expect(half.speed).toBeLessThan(1.17);

    const slow = makeBoat();
    run(slow, 2, 0, { x: 0, z: 0 }, 25);
    expect(slow.speed).toBeGreaterThan(0.59);
    expect(slow.speed).toBeLessThan(0.65);

    const rev = makeBoat();
    run(rev, 0, 0, { x: 0, z: 0 }, 25);
    expect(rev.speed).toBeLessThan(-0.82);
    expect(rev.speed).toBeGreaterThan(-0.92);

    const stop = makeBoat();
    run(stop, 1, 0, { x: 0, z: 0 }, 10);
    expect(stop.speed).toBe(0);
  });

  it("coasts to a stop on STOP and brakes faster in reverse", () => {
    const coast = makeBoat({ speed: 2 });
    run(coast, 1, 0, { x: 0, z: 0 }, 1);
    expect(coast.speed).toBeLessThan(2);
    expect(coast.speed).toBeGreaterThan(0);
    run(coast, 1, 0, { x: 0, z: 0 }, 12);
    expect(coast.speed).toBe(0);

    const brake = makeBoat({ speed: 2 });
    run(brake, 0, 0, { x: 0, z: 0 }, 1.5);
    expect(brake.speed).toBeLessThan(0.55);
  });

  it("applies the quadratic drag law for the first step", () => {
    const b = makeBoat({ speed: 1.5 });
    stepBoat(b, 1, 0, { x: 0, z: 0 }, PHYS_DT);
    const expected = 1.5 - (DRAG_LINEAR * 1.5 + DRAG_QUAD * 1.5 * 1.5) * PHYS_DT;
    expect(b.speed).toBeCloseTo(expected, 8);
  });
});

describe("helm, heading and thrust direction", () => {
  it("forward vector matches (sin h, cos h) and heading π sails due north (-Z)", () => {
    const f = forwardOf(Math.PI);
    expect(f.x).toBeCloseTo(0, 10);
    expect(f.z).toBeCloseTo(-1, 10);
    const b = makeBoat({ x: 0, z: 4 });
    run(b, 4, 0, { x: 0, z: 0 }, 2);
    expect(b.z).toBeLessThan(3);
    expect(Math.abs(b.x)).toBeLessThan(1e-6);
  });

  it("starboard helm (+rudder) turns clockwise on the chart: heading decreases when going ahead", () => {
    const b = makeBoat({ speed: 1.5 });
    run(b, 3, 1, { x: 0, z: 0 }, 1);
    expect(b.rudder).toBeGreaterThan(0.95);
    expect(b.yawRate).toBeLessThan(-0.2);
    expect(b.heading).toBeLessThan(Math.PI - 0.1);
  });

  it("port helm (-rudder) turns the other way", () => {
    const b = makeBoat({ speed: 1.5 });
    run(b, 3, -1, { x: 0, z: 0 }, 1);
    expect(b.yawRate).toBeGreaterThan(0.2);
    expect(wrapAngle(b.heading - Math.PI)).toBeGreaterThan(0.1);
  });

  it("never exceeds the maximum yaw rate and wraps the heading", () => {
    const b = makeBoat({ speed: 2 });
    run(b, 4, 1, { x: 0, z: 0 }, 6);
    expect(Math.abs(b.yawRate)).toBeLessThanOrEqual(MAX_YAW_RATE + 1e-6);
    expect(b.heading).toBeGreaterThan(-Math.PI - 1e-9);
    expect(b.heading).toBeLessThanOrEqual(Math.PI + 1e-9);
  });

  it("steering authority is weaker at low speed", () => {
    const slow = makeBoat({ speed: 0.1 });
    const fast = makeBoat({ speed: 2 });
    run(slow, 1, 1, { x: 0, z: 0 }, 0.4);
    run(fast, 4, 1, { x: 0, z: 0 }, 0.4);
    expect(Math.abs(slow.yawRate)).toBeLessThan(Math.abs(fast.yawRate) * 0.75);
    expect(Math.abs(slow.yawRate)).toBeGreaterThan(0.05);
  });

  it("flips the helm when going astern", () => {
    const b = makeBoat({ speed: -0.6 });
    run(b, 0, 1, { x: 0, z: 0 }, 0.8);
    expect(b.yawRate).toBeGreaterThan(0.05);
  });

  it("rudder follows the wheel with a lag instead of jumping", () => {
    const b = makeBoat({ speed: 1 });
    stepBoat(b, 2, 1, { x: 0, z: 0 }, PHYS_DT);
    expect(b.rudder).toBeGreaterThan(0);
    expect(b.rudder).toBeLessThan(0.2);
    run(b, 2, 1, { x: 0, z: 0 }, 1.5);
    expect(b.rudder).toBeGreaterThan(0.98);
  });

  it("clamps out-of-range rudder requests", () => {
    const b = makeBoat({ speed: 1 });
    run(b, 2, 7, { x: 0, z: 0 }, 1.5);
    expect(b.rudder).toBeCloseTo(1, 2);
    const c = makeBoat({ speed: 1 });
    run(c, 2, -7, { x: 0, z: 0 }, 1.5);
    expect(c.rudder).toBeCloseTo(-1, 2);
  });
});

describe("wind and current drift", () => {
  it("pushes a stopped ferry sideways at the drift velocity", () => {
    const b = makeBoat({ x: 0, z: 0, heading: Math.PI });
    run(b, 1, 0, { x: 0.5, z: -0.2 }, 2);
    expect(b.x).toBeCloseTo(1.0, 6);
    expect(b.z).toBeCloseTo(-0.4, 6);
    expect(b.speed).toBe(0);
  });

  it("adds to the heading velocity while under way", () => {
    const b = makeBoat({ x: 0, z: 0, heading: Math.PI, speed: 1 });
    run(b, 3, 0, { x: 0.4, z: 0 }, 1);
    expect(b.x).toBeGreaterThan(0.35);
    expect(b.z).toBeLessThan(-0.8);
  });

  it("does not change the heading or the helm", () => {
    const b = makeBoat({ x: 0, z: 0, heading: Math.PI });
    run(b, 1, 0, { x: 0.6, z: -0.3 }, 3);
    expect(b.heading).toBeCloseTo(Math.PI, 10);
    expect(b.yawRate).toBe(0);
    expect(b.rudder).toBe(0);
  });
});

describe("helpers and determinism", () => {
  it("wrapAngle folds into (-π, π]", () => {
    expect(wrapAngle(0)).toBe(0);
    expect(wrapAngle(Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(Math.PI + 0.2)).toBeCloseTo(-Math.PI + 0.2, 12);
    expect(wrapAngle(-Math.PI - 0.2)).toBeCloseTo(Math.PI - 0.2, 12);
    expect(wrapAngle(7 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(-7 * Math.PI)).toBeCloseTo(Math.PI, 12);
  });

  it("acceleration table has five notches with STOP at zero", () => {
    expect(THROTTLE_ACCEL).toHaveLength(5);
    expect(THROTTLE_ACCEL[1]).toBe(0);
    expect(THROTTLE_ACCEL[0]).toBeLessThan(0);
    expect(THROTTLE_ACCEL[4]).toBeGreaterThan(THROTTLE_ACCEL[3]);
  });

  it("is bit-for-bit deterministic for the same inputs", () => {
    const a = makeBoat();
    const b = makeBoat();
    for (let i = 0; i < 900; i += 1) {
      const throttle = i < 300 ? 4 : i < 500 ? 2 : 1;
      const rudder = i < 200 ? 0 : i < 450 ? 0.6 : -0.3;
      stepBoat(a, throttle, rudder, { x: 0.2, z: -0.05 }, PHYS_DT);
      stepBoat(b, throttle, rudder, { x: 0.2, z: -0.05 }, PHYS_DT);
    }
    expect(a).toEqual(b);
  });
});
