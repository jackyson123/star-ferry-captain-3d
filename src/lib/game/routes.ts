import type { RouteDef, RouteId } from "@/lib/game/types";

/**
 * The four Star Ferry routes across Victoria Harbour. Every leg ends nose-first at one of the
 * two Tsim Sha Tsui berths (1號泊位 at x = -3.05, 2號泊位 at x = +3.05, fender line z = -10.9,
 * bow pointing -Z). Heading convention: forward = (sin h, cos h) in (x, z); h = π points due north (-Z).
 */
export const ROUTES: Record<RouteId, RouteDef> = {
  central: {
    id: "central",
    name: "中環 → 尖沙咀",
    nameEn: "CENTRAL → TST",
    from: "中環",
    fromEn: "CENTRAL",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "風平浪靜，兩個泊位任你揀，最啱第一次揸天星小輪",
    taglineEn: "Calm harbour — pick either berth on your first watch",
    night: false,
    difficulty: 1,
    start: { x: -6.2, z: 7.4, heading: 2.32 },
    starts: [{ x: -6.2, z: 7.4, heading: 2.32 }],
    legs: 1,
    legOccupied: [null],
    wind: { x: 0.105, z: 0.03 },
    current: { x: 0.006, z: -0.004 },
    timeLimit: 120,
    barges: [{ id: 0, z: 0.5, len: 4.6, wid: 1.7, speed: 0.7, startX: -12, dir: 1, paint: 0 }],
    buoys: [
      { id: 0, x: -8.2, z: 3.0, color: "green" },
      { id: 1, x: 4.4, z: -2.6, color: "red" },
    ],
    gates: [
      { id: 0, x: -4.6, z: 2.2, radius: 2.3 },
      { id: 1, x: -3.3, z: -3.6, radius: 2.3 },
    ],
    events: [{ id: 0, type: "gust", at: 26, warn: 3, wind: { x: 0.14, z: 0.02 }, duration: 4.5 }],
    rain: 0.12,
  },
  wanchai: {
    id: "wanchai",
    name: "灣仔 → 尖沙咀",
    nameEn: "WAN CHAI → TST",
    from: "灣仔",
    fromEn: "WAN CHAI",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "1號泊位有船停緊 — 側風、貨躉、水警輪夾擊，要轉入 2號泊位",
    taglineEn: "Berth 1 is taken — crosswind, barges and the police launch guard Berth 2",
    night: false,
    difficulty: 2,
    start: { x: 6.6, z: 6.8, heading: -2.25 },
    starts: [{ x: 6.6, z: 6.8, heading: -2.25 }],
    legs: 1,
    legOccupied: [0],
    wind: { x: -0.27, z: 0.02 },
    current: { x: 0.04, z: -0.03 },
    timeLimit: 140,
    barges: [
      { id: 0, z: 2.2, len: 4.4, wid: 1.6, speed: 0.9, startX: 12, dir: -1, paint: 1 },
      { id: 1, z: -3.4, len: 5.0, wid: 1.8, speed: 0.7, startX: -10, dir: 1, paint: 2 },
    ],
    buoys: [
      { id: 0, x: -3.6, z: 2.2, color: "green" },
      { id: 1, x: 6.2, z: -3.5, color: "red" },
      { id: 2, x: 1.6, z: 5.4, color: "red" },
    ],
    gates: [
      { id: 0, x: 4.9, z: 1.2, radius: 2.3 },
      { id: 1, x: 3.5, z: -4.2, radius: 2.3 },
    ],
    events: [
      { id: 0, type: "gust", at: 13, warn: 3, wind: { x: -0.28, z: 0.03 }, duration: 5 },
      { id: 1, type: "police", at: 22, warn: 3, z: 1.0, dir: 1, speed: 2.8 },
    ],
    rain: 0.42,
  },
  night: {
    id: "night",
    name: "夜航強風挑戰",
    nameEn: "NIGHT GALE CHALLENGE",
    from: "中環",
    fromEn: "CENTRAL",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "霓虹夜雨、強風陣風同水警輪 — 2號泊位被佔，要泊 1號泊位",
    taglineEn: "Neon rain, gale gusts and the police launch — Berth 2 is taken, dock at Berth 1",
    night: true,
    difficulty: 3,
    start: { x: -7.4, z: 8.6, heading: 2.05 },
    starts: [{ x: -7.4, z: 8.6, heading: 2.05 }],
    legs: 1,
    legOccupied: [1],
    wind: { x: 0.3, z: -0.22 },
    current: { x: 0.05, z: -0.08 },
    timeLimit: 160,
    barges: [
      { id: 0, z: 3.0, len: 4.6, wid: 1.7, speed: 1.0, startX: -4, dir: 1, paint: 0 },
      { id: 1, z: -1.8, len: 5.2, wid: 1.8, speed: 0.75, startX: 9, dir: -1, paint: 1 },
      { id: 2, z: -6.0, len: 4.2, wid: 1.6, speed: 0.9, startX: -15, dir: 1, paint: 2 },
    ],
    buoys: [
      { id: 0, x: -9.4, z: 2.4, color: "green" },
      { id: 1, x: 3.4, z: 4.2, color: "red" },
      { id: 2, x: 4.8, z: -4.6, color: "red" },
      { id: 3, x: -9.2, z: -5.2, color: "green" },
    ],
    gates: [
      { id: 0, x: -5.2, z: 2.4, radius: 2.3 },
      { id: 1, x: -3.5, z: -3.5, radius: 2.3 },
    ],
    events: [
      { id: 0, type: "gust", at: 9, warn: 3, wind: { x: 0.34, z: -0.2 }, duration: 5.5 },
      { id: 1, type: "police", at: 18, warn: 3, z: 1.8, dir: -1, speed: 3.1 },
      { id: 2, type: "gust", at: 36, warn: 3, wind: { x: -0.3, z: 0.15 }, duration: 5 },
    ],
    rain: 0.92,
  },
  shuttle: {
    id: "shuttle",
    name: "連泊挑戰（雙程）",
    nameEn: "SHUTTLE CHALLENGE · 2 LEGS",
    from: "中環",
    fromEn: "CENTRAL",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "一程接一程：先泊 2號泊位再回航泊 1號泊位，兩程分數合計",
    taglineEn: "Two dockings back to back: Berth 2 first, then turn round for Berth 1 — scores combined",
    night: false,
    difficulty: 3,
    start: { x: -6.2, z: 7.4, heading: 2.32 },
    starts: [
      { x: -6.2, z: 7.4, heading: 2.32 },
      { x: 6.6, z: 6.8, heading: -2.25 },
    ],
    legs: 2,
    legOccupied: [0, 1],
    wind: { x: 0.16, z: 0.02 },
    current: { x: 0.012, z: -0.012 },
    timeLimit: 125,
    barges: [
      { id: 0, z: 2.4, len: 4.4, wid: 1.6, speed: 0.85, startX: 10, dir: -1, paint: 1 },
      { id: 1, z: -3.2, len: 4.8, wid: 1.7, speed: 0.7, startX: -11, dir: 1, paint: 2 },
    ],
    buoys: [
      { id: 0, x: -8.4, z: 2.0, color: "green" },
      { id: 1, x: 0.6, z: 4.8, color: "red" },
      { id: 2, x: -5.2, z: -3.0, color: "green" },
    ],
    gates: [
      { id: 0, x: -1.2, z: 1.2, radius: 2.5 },
      { id: 1, x: -0.2, z: -4.0, radius: 2.5 },
    ],
    events: [
      { id: 0, type: "gust", at: 12, warn: 3, wind: { x: -0.2, z: 0.02 }, duration: 4.5 },
      { id: 1, type: "police", at: 21, warn: 3, z: 1.6, dir: 1, speed: 2.9 },
    ],
    rain: 0.25,
  },
};

export const ROUTE_ORDER: RouteId[] = ["central", "wanchai", "night", "shuttle"];

export function nextRoute(id: RouteId): RouteId {
  const i = ROUTE_ORDER.indexOf(id);
  return ROUTE_ORDER[(i + 1) % ROUTE_ORDER.length];
}

export function getRoute(id: RouteId): RouteDef {
  return ROUTES[id];
}
