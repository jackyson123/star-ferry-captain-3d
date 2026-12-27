import { describe, expect, it } from "vitest";
import { DOCK_POINTS, DOCK_THRESHOLDS } from "@/lib/game/constants";
import { formatClock, formatScore, gradeDocking, windArrowDeg } from "@/lib/game/scoring";

describe("gradeDocking", () => {
  it("awards a Perfect Kiss (3★) for a slow, straight, centred touch", () => {
    const r = gradeDocking({ speed: 0.25, angleDeg: 2, offset: 0.4, timeLeft: 60 });
    expect(r.grade).toBe("perfect");
    expect(r.stars).toBe(3);
    expect(r.base).toBe(DOCK_POINTS.base.perfect);
    expect(r.timeBonus).toBe(60 * DOCK_POINTS.timePerSecond);
    expect(r.precisionBonus).toBeGreaterThan(0);
    expect(r.precisionBonus).toBeLessThanOrEqual(DOCK_POINTS.precisionPerfect);
    expect(r.score).toBe(r.base + r.timeBonus + r.precisionBonus);
  });

  it("gives the maximum precision bonus to a textbook zero-speed touch on the centre line", () => {
    const r = gradeDocking({ speed: 0, angleDeg: 0, offset: 0, timeLeft: 0 });
    expect(r.grade).toBe("perfect");
    expect(r.precisionBonus).toBe(DOCK_POINTS.precisionPerfect);
    expect(r.score).toBe(DOCK_POINTS.base.perfect + DOCK_POINTS.precisionPerfect);
  });

  it("thresholds are inclusive at the boundary", () => {
    const t = DOCK_THRESHOLDS;
    expect(gradeDocking({ speed: t.perfect.speed, angleDeg: t.perfect.angle, offset: t.perfect.offset, timeLeft: 10 }).grade).toBe("perfect");
    const over = gradeDocking({ speed: t.perfect.speed + 0.01, angleDeg: 0, offset: 0, timeLeft: 10 });
    expect(over.grade).toBe("gentle");
    expect(over.stars).toBe(2);
    expect(gradeDocking({ speed: t.gentle.speed, angleDeg: t.gentle.angle, offset: 1, timeLeft: 10 }).grade).toBe("gentle");
    expect(gradeDocking({ speed: t.gentle.speed + 0.01, angleDeg: 0, offset: 0, timeLeft: 10 }).grade).toBe("hard");
    expect(gradeDocking({ speed: t.hard.speed, angleDeg: t.hard.angle, offset: 1, timeLeft: 10 }).grade).toBe("hard");
  });

  it("crashes when too fast, too crooked, or outside the slot", () => {
    const fast = gradeDocking({ speed: 2.5, angleDeg: 0, offset: 0, timeLeft: 50 });
    expect(fast.grade).toBe("crash");
    expect(fast.stars).toBe(0);
    expect(fast.score).toBe(0);
    expect(fast.timeBonus).toBe(0);
    expect(fast.precisionBonus).toBe(0);

    expect(gradeDocking({ speed: 0.2, angleDeg: 30, offset: 0, timeLeft: 50 }).grade).toBe("crash");
    expect(gradeDocking({ speed: 0.2, angleDeg: 0, offset: 3.2, timeLeft: 50 }).grade).toBe("crash");
    expect(gradeDocking({ speed: -0.4, angleDeg: 0, offset: 0, timeLeft: 50 }).grade).toBe("perfect"); // reversing is never a "fast" crash
  });

  it("rewards more time left and gentler / straighter approaches", () => {
    const a = gradeDocking({ speed: 0.3, angleDeg: 3, offset: 0.8, timeLeft: 100 });
    const b = gradeDocking({ speed: 0.3, angleDeg: 3, offset: 0.8, timeLeft: 20 });
    expect(a.score).toBeGreaterThan(b.score);
    expect(a.timeBonus - b.timeBonus).toBe(80 * DOCK_POINTS.timePerSecond);

    const gentle = gradeDocking({ speed: 0.8, angleDeg: 10, offset: 1.2, timeLeft: 50 });
    expect(gentle.grade).toBe("gentle");
    expect(gentle.base).toBe(DOCK_POINTS.base.gentle);
    expect(gentle.precisionBonus).toBeGreaterThan(0);
    expect(gentle.precisionBonus).toBeLessThanOrEqual(DOCK_POINTS.precisionGentle);

    const harder = gradeDocking({ speed: 1.6, angleDeg: 20, offset: 1.2, timeLeft: 50 });
    expect(harder.grade).toBe("hard");
    expect(harder.base).toBe(DOCK_POINTS.base.hard);
    expect(harder.score).toBeLessThan(gentle.score);
    expect(harder.score).toBeLessThan(a.score);
  });

  it("rounds the reported speed / angle / offset cleanly", () => {
    const r = gradeDocking({ speed: 0.33333, angleDeg: 2.3456, offset: 0.5678, timeLeft: 10.26 });
    expect(r.speed).toBeCloseTo(0.33333, 6);
    expect(r.angleDeg).toBe(2.3);
    expect(r.offset).toBe(0.57);
    expect(r.timeLeft).toBe(10.3);
  });
});

describe("formatters", () => {
  it("formatScore adds thousands separators without Intl", () => {
    expect(formatScore(0)).toBe("0");
    expect(formatScore(999)).toBe("999");
    expect(formatScore(1000)).toBe("1,000");
    expect(formatScore(12450)).toBe("12,450");
    expect(formatScore(1234567)).toBe("1,234,567");
    expect(formatScore(-5)).toBe("0");
  });

  it("formatClock renders a mm:ss countdown rounded up", () => {
    expect(formatClock(120)).toBe("02:00");
    expect(formatClock(102.9)).toBe("01:43");
    expect(formatClock(102.0)).toBe("01:42");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-3)).toBe("00:00");
    expect(formatClock(59.2)).toBe("01:00");
  });

  it("windArrowDeg points the arrow the way the wind blows on screen", () => {
    expect(windArrowDeg(0, -1)).toBeCloseTo(0, 10);
    expect(windArrowDeg(1, 0)).toBeCloseTo(90, 10);
    expect(Math.abs(windArrowDeg(0, 1))).toBeCloseTo(180, 10);
    expect(windArrowDeg(-1, 0)).toBeCloseTo(-90, 10);
  });
});
