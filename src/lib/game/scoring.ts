import { DOCK_POINTS, DOCK_THRESHOLDS } from "@/lib/game/constants";
import type { DockInput, DockResult, Grade } from "@/lib/game/types";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Grade a berthing attempt at the moment the bow reaches the fender line.
 *
 * - Perfect Kiss (3★): very gentle touch, within 6° of the berth axis, well centred
 * - Gentle Bump (2★): slow, small angle error
 * - Hard Bump   (1★): firm but survivable contact
 * - Crash       (0★): too fast, too crooked, or outside the slot
 */
export function gradeDocking(input: DockInput): DockResult {
  const speed = Math.max(0, input.speed);
  const angleDeg = Math.abs(input.angleDeg);
  const offset = Math.abs(input.offset);
  const t = DOCK_THRESHOLDS;

  let grade: Grade = "crash";
  if (speed <= t.perfect.speed && angleDeg <= t.perfect.angle && offset <= t.perfect.offset) {
    grade = "perfect";
  } else if (speed <= t.gentle.speed && angleDeg <= t.gentle.angle && offset <= t.gentle.offset) {
    grade = "gentle";
  } else if (speed <= t.hard.speed && angleDeg <= t.hard.angle && offset <= t.hard.offset) {
    grade = "hard";
  }

  const stars = grade === "perfect" ? 3 : grade === "gentle" ? 2 : grade === "hard" ? 1 : 0;
  const base = DOCK_POINTS.base[grade];
  const timeBonus = grade === "crash" ? 0 : Math.round(Math.max(0, input.timeLeft) * DOCK_POINTS.timePerSecond);

  let precisionBonus = 0;
  if (grade === "perfect") {
    const speedPart = clamp01((t.perfect.speed - speed) / t.perfect.speed);
    const offsetPart = clamp01(1 - offset / t.perfect.offset);
    const anglePart = clamp01(1 - angleDeg / t.perfect.angle);
    precisionBonus = Math.round(((speedPart + offsetPart + anglePart) / 3) * DOCK_POINTS.precisionPerfect);
  } else if (grade === "gentle") {
    const speedPart = clamp01((t.gentle.speed - speed) / (t.gentle.speed - t.perfect.speed));
    const anglePart = clamp01(1 - Math.max(0, angleDeg - t.perfect.angle) / (t.gentle.angle - t.perfect.angle));
    precisionBonus = Math.round(((speedPart + anglePart) / 2) * DOCK_POINTS.precisionGentle);
  } else if (grade === "hard") {
    const speedPart = clamp01((t.hard.speed - speed) / (t.hard.speed - t.gentle.speed));
    precisionBonus = Math.round(speedPart * 100);
  }

  return {
    grade,
    stars,
    score: base + timeBonus + precisionBonus,
    base,
    timeBonus,
    precisionBonus,
    speed,
    angleDeg: Math.round(angleDeg * 10) / 10,
    offset: Math.round(offset * 100) / 100,
    timeLeft: Math.max(0, Math.round(input.timeLeft * 10) / 10),
  };
}

/** "12450" → "12,450" without relying on Intl (deterministic on server and client). */
export function formatScore(n: number): string {
  const v = Math.max(0, Math.round(n));
  const s = String(v);
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ",";
    out += s[i];
  }
  return out;
}

/** Countdown clock as mm:ss (rounded up so 0:00.2 still shows 00:01). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds - 1e-9));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** "12 kts ↗" arrow rotation in degrees (0° = blowing north / up the screen). */
export function windArrowDeg(x: number, z: number): number {
  // screen: +x right, -z up → clockwise angle from "up"
  return (Math.atan2(x, -z) * 180) / Math.PI;
}
