import { describe, expect, it } from "vitest";
import { BERTH_HALF_WIDTH, BOW_LEN, PIER_FRONT_Z, SLOT_BACK_Z } from "@/lib/game/constants";
import {
  BUOY_RADIUS,
  bowTip,
  circleRectOverlap,
  clampToBasin,
  hitsBarge,
  hitsBuoy,
  hullCircles,
  pointSegmentDistance,
  slotBackHit,
  wallHit,
  type Pose,
} from "@/lib/game/collision";

const NORTH: Pose = { x: 0, z: 0, heading: Math.PI };

describe("geometry helpers", () => {
  it("bow tip sits BOW_LEN ahead along the heading", () => {
    const b = bowTip(NORTH);
    expect(b.x).toBeCloseTo(0, 10);
    expect(b.z).toBeCloseTo(-BOW_LEN, 10);
    const e = bowTip({ x: 0, z: 0, heading: Math.PI / 2 });
    expect(e.x).toBeCloseTo(BOW_LEN, 10);
    expect(e.z).toBeCloseTo(0, 10);
  });

  it("lays three collision circles along the centreline", () => {
    const c = hullCircles(NORTH);
    expect(c).toHaveLength(3);
    expect(c[0].z).toBeCloseTo(1.45, 10);
    expect(c[1].z).toBeCloseTo(0, 10);
    expect(c[2].z).toBeCloseTo(-1.45, 10);
  });

  it("pointSegmentDistance handles on-segment, beyond ends and perpendicular", () => {
    const a = { x: 0, z: 0 };
    const b = { x: 0, z: -10 };
    expect(pointSegmentDistance(3, -5, a, b)).toBeCloseTo(3, 10);
    expect(pointSegmentDistance(0, 2, a, b)).toBeCloseTo(2, 10);
    expect(pointSegmentDistance(4, -13, a, b)).toBeCloseTo(5, 10);
    expect(pointSegmentDistance(0, -4, a, b)).toBeCloseTo(0, 10);
  });

  it("circleRectOverlap detects edges and corners", () => {
    const rect = { minX: 0, maxX: 2, minZ: 0, maxZ: 2 };
    expect(circleRectOverlap(1, 1, 0.5, rect)).toBe(true);
    expect(circleRectOverlap(-0.4, 1, 0.5, rect)).toBe(true);
    expect(circleRectOverlap(-0.6, 1, 0.5, rect)).toBe(false);
    expect(circleRectOverlap(-0.2, -0.2, 0.5, rect)).toBe(true);
    expect(circleRectOverlap(3, 3, 0.5, rect)).toBe(false);
  });
});

describe("pier and promenade walls", () => {
  it("a ferry centred in the berth slot does not touch a wall", () => {
    expect(wallHit({ x: 0, z: -8, heading: Math.PI })).toBe(false);
    expect(wallHit({ x: 0, z: -9, heading: Math.PI })).toBe(false);
    expect(slotBackHit({ x: 0, z: -9, heading: Math.PI })).toBe(false);
  });

  it("clipping the pier building beside the slot counts as a hit", () => {
    expect(wallHit({ x: 4.2, z: PIER_FRONT_Z + 1.2, heading: Math.PI })).toBe(true);
    expect(wallHit({ x: -4.2, z: PIER_FRONT_Z + 1.2, heading: Math.PI })).toBe(true);
  });

  it("the promenade quay further out also blocks the ferry", () => {
    expect(wallHit({ x: 9, z: PIER_FRONT_Z + 1.2, heading: Math.PI })).toBe(true);
    expect(wallHit({ x: -9, z: PIER_FRONT_Z + 1.2, heading: Math.PI })).toBe(true);
  });

  it("clear water in front of the pier is safe", () => {
    expect(wallHit({ x: 4.2, z: -6, heading: Math.PI })).toBe(false);
    expect(wallHit({ x: BERTH_HALF_WIDTH + 0.2, z: -8, heading: 0 })).toBe(false);
  });

  it("pushing past the recessed back wall inside the slot is a hit", () => {
    expect(slotBackHit({ x: 0, z: SLOT_BACK_Z + 0.9, heading: Math.PI })).toBe(true);
    expect(slotBackHit({ x: 0, z: SLOT_BACK_Z + 4, heading: Math.PI })).toBe(false);
  });
});

describe("buoys", () => {
  it("hits a buoy dead ahead inside reach", () => {
    const pose: Pose = { x: 0, z: 0, heading: Math.PI };
    expect(hitsBuoy(pose, { x: 0, z: -1.5 })).toBe(true);
    expect(hitsBuoy(pose, { x: 0.5, z: -1.5 })).toBe(true);
  });

  it("misses a buoy just outside the hull + buoy radius", () => {
    const pose: Pose = { x: 0, z: 0, heading: Math.PI };
    const gap = 0.86 + BUOY_RADIUS + 0.15;
    expect(hitsBuoy(pose, { x: gap, z: -1 })).toBe(false);
  });

  it("does not count a buoy behind the stern or beyond the bow", () => {
    const pose: Pose = { x: 0, z: 0, heading: Math.PI };
    expect(hitsBuoy(pose, { x: 0, z: 3.5 })).toBe(false);
    expect(hitsBuoy(pose, { x: 0, z: -3.5 })).toBe(false);
  });
});

describe("barges", () => {
  const barge = { x: 0, z: 0, len: 4, wid: 1.8 };
  it("detects a hull overlapping the barge box", () => {
    expect(hitsBarge({ x: 0, z: 0.5, heading: 0.3 }, barge)).toBe(true);
    expect(hitsBarge({ x: 1.8, z: 1.2, heading: Math.PI }, barge)).toBe(true);
  });
  it("is clear when the ferry passes well ahead or behind", () => {
    expect(hitsBarge({ x: 0, z: 3.5, heading: Math.PI }, barge)).toBe(false);
    expect(hitsBarge({ x: 4.5, z: 0, heading: Math.PI / 2 }, barge)).toBe(false);
  });
});

describe("basin limits", () => {
  it("clamps x and the south edge and reports it", () => {
    const p = { x: 99, z: 0 };
    expect(clampToBasin(p)).toBe(true);
    expect(p.x).toBe(11.4);
    const q = { x: 0, z: 99 };
    expect(clampToBasin(q)).toBe(true);
    expect(q.z).toBe(12.2);
    const inside = { x: 0, z: 0 };
    expect(clampToBasin(inside)).toBe(false);
  });
});
