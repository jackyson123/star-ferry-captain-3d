import { CAPTAIN_RANKS, COMBO_MULTIPLIERS, DOCK_POINTS, DOCK_THRESHOLDS, GATE_POINTS } from "@/lib/game/constants";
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
    bonus: 0,
    courtesyBonus: 0,
    gateBonus: 0,
    gatesHit: 0,
    bestCombo: 0,
    speed,
    angleDeg: Math.round(angleDeg * 10) / 10,
    offset: Math.round(offset * 100) / 100,
    timeLeft: Math.max(0, Math.round(input.timeLeft * 10) / 10),
  };
}

/** Combo multiplier for the n-th consecutive channel gate (1-based chain length). */
export function comboMultiplier(chain: number): number {
  if (chain <= 0) return 0;
  return COMBO_MULTIPLIERS[Math.min(COMBO_MULTIPLIERS.length - 1, chain - 1)];
}

/** Points awarded for the n-th consecutive channel gate. */
export function gatePoints(chain: number): number {
  return Math.round(GATE_POINTS * comboMultiplier(chain));
}

/** Add the run's courtesy + gate bonuses into a graded docking result. */
export function attachBonus(
  res: DockResult,
  bonus: { courtesyBonus: number; gateBonus: number; gatesHit: number; bestCombo: number },
): DockResult {
  const total = bonus.courtesyBonus + bonus.gateBonus;
  return {
    ...res,
    bonus: total,
    courtesyBonus: bonus.courtesyBonus,
    gateBonus: bonus.gateBonus,
    gatesHit: bonus.gatesHit,
    bestCombo: bonus.bestCombo,
    score: res.score + total,
  };
}

/** Merge the per-leg results of a multi-pier shuttle run into one combined score card. */
export function combineLegResults(legs: DockResult[]): DockResult {
  const last = legs[legs.length - 1];
  const sum = (pick: (r: DockResult) => number) => legs.reduce((a, r) => a + pick(r), 0);
  const stars = Math.min(...legs.map((r) => r.stars));
  const grade: Grade = stars === 3 ? "perfect" : stars === 2 ? "gentle" : stars === 1 ? "hard" : "crash";
  return {
    ...last,
    grade,
    stars,
    score: sum((r) => r.score),
    base: sum((r) => r.base),
    timeBonus: sum((r) => r.timeBonus),
    precisionBonus: sum((r) => r.precisionBonus),
    bonus: sum((r) => r.bonus),
    courtesyBonus: sum((r) => r.courtesyBonus),
    gateBonus: sum((r) => r.gateBonus),
    gatesHit: sum((r) => r.gatesHit),
    bestCombo: Math.max(...legs.map((r) => r.bestCombo)),
    legs: legs.map((r) => ({ ...r })),
  };
}

export interface CaptainRankInfo {
  index: number;
  id: string;
  name: string;
  nameEn: string;
  icon: string;
  minStars: number;
  nextStars: number | null;
  nextName: string | null;
  progress: number;
}

/** Captain rank for a total star count across all routes (max 12). */
export function captainRank(totalStars: number): CaptainRankInfo {
  const stars = Math.max(0, Math.floor(Number.isFinite(totalStars) ? totalStars : 0));
  let index = 0;
  for (let i = 0; i < CAPTAIN_RANKS.length; i += 1) {
    if (stars >= CAPTAIN_RANKS[i].minStars) index = i;
  }
  const cur = CAPTAIN_RANKS[index];
  const next = CAPTAIN_RANKS[index + 1] ?? null;
  const progress = next ? clamp01((stars - cur.minStars) / (next.minStars - cur.minStars)) : 1;
  return {
    index,
    id: cur.id,
    name: cur.name,
    nameEn: cur.nameEn,
    icon: cur.icon,
    minStars: cur.minStars,
    nextStars: next ? next.minStars : null,
    nextName: next ? next.name : null,
    progress,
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
