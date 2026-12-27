import { ROUTE_ORDER } from "@/lib/game/routes";
import type { GameRecord, Lang, RouteId, RouteRecord } from "@/lib/game/types";

export const STORAGE_KEY = "star-ferry-captain-3d:v1";

export function defaultRecord(): GameRecord {
  const bestByRoute = {} as Record<RouteId, RouteRecord>;
  for (const id of ROUTE_ORDER) bestByRoute[id] = { score: 0, stars: 0 };
  return { bestByRoute, muted: false, lang: "tc", totalStars: 0 };
}

function safeInt(v: unknown, max = 10_000_000): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(max, Math.round(v)) : 0;
}

/** Total stars across every route — drives the captain rank badge. */
export function totalStarsOf(bestByRoute: Record<RouteId, RouteRecord>): number {
  let sum = 0;
  for (const id of ROUTE_ORDER) sum += bestByRoute[id]?.stars ?? 0;
  return sum;
}

/** Coerce whatever was in localStorage into a valid record. */
export function sanitizeRecord(raw: unknown): GameRecord {
  const out = defaultRecord();
  if (!raw || typeof raw !== "object") return out;
  const obj = raw as Record<string, unknown>;
  const best = obj.bestByRoute;
  if (best && typeof best === "object") {
    for (const id of ROUTE_ORDER) {
      const r = (best as Record<string, unknown>)[id];
      if (r && typeof r === "object") {
        const rr = r as Record<string, unknown>;
        out.bestByRoute[id] = {
          score: safeInt(rr.score),
          stars: Math.max(0, Math.min(3, safeInt(rr.stars, 3))),
        };
      }
    }
  }
  out.muted = obj.muted === true;
  out.lang = obj.lang === "en" ? "en" : ("tc" satisfies Lang);
  out.totalStars = totalStarsOf(out.bestByRoute);
  return out;
}

export function loadRecord(): GameRecord {
  if (typeof window === "undefined") return defaultRecord();
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return defaultRecord();
    return sanitizeRecord(JSON.parse(text));
  } catch {
    return defaultRecord();
  }
}

export function saveRecord(record: GameRecord): void {
  if (typeof window === "undefined") return;
  try {
    const payload: GameRecord = { ...record, totalStars: totalStarsOf(record.bestByRoute) };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // storage may be unavailable (private mode / quota) — scores just won't persist
  }
}
