import type { RouteDef, RouteId } from "@/lib/game/types";

/**
 * The three Star Ferry routes across Victoria Harbour. All of them end nose-first at the
 * Tsim Sha Tsui berth (berth centre x = 0, fender line z = -10.9, bow pointing -Z).
 * Heading convention: forward = (sin h, cos h) in (x, z); h = π points due north (-Z).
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
    tagline: "風平浪靜，最啱第一次揸天星小輪",
    taglineEn: "Calm harbour — your first watch on the bridge",
    night: false,
    difficulty: 1,
    start: { x: -6.2, z: 7.4, heading: 2.32 },
    wind: { x: 0.105, z: 0.03 },
    current: { x: 0.006, z: -0.004 },
    timeLimit: 120,
    barges: [{ id: 0, z: 0.5, len: 4.6, wid: 1.7, speed: 0.7, startX: -12, dir: 1, paint: 0 }],
    buoys: [
      { id: 0, x: -8.2, z: 3.0, color: "green" },
      { id: 1, x: 4.4, z: -2.6, color: "red" },
    ],
  },
  wanchai: {
    id: "wanchai",
    name: "灣仔 → 尖沙咀",
    nameEn: "WAN CHAI → TST",
    from: "灣仔",
    fromEn: "WAN CHAI",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "側風吹埋嚟，兩隻貨躉同浮標要睇路",
    taglineEn: "Crosswind ahead — two barges and buoys in the fairway",
    night: false,
    difficulty: 2,
    start: { x: 6.6, z: 6.8, heading: -2.25 },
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
  },
  night: {
    id: "night",
    name: "夜航強風挑戰",
    nameEn: "NIGHT GALE CHALLENGE",
    from: "中環",
    fromEn: "CENTRAL",
    to: "尖沙咀",
    toEn: "TST",
    tagline: "霓虹夜維港、強烈側風同水流，三隻貨躉衝過",
    taglineEn: "Neon harbour, a gale on the beam and three barges on the move",
    night: true,
    difficulty: 3,
    start: { x: -7.4, z: 8.6, heading: 2.05 },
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
      { id: 3, x: -4.4, z: -6.9, color: "green" },
    ],
  },
};

export const ROUTE_ORDER: RouteId[] = ["central", "wanchai", "night"];

export function nextRoute(id: RouteId): RouteId {
  const i = ROUTE_ORDER.indexOf(id);
  return ROUTE_ORDER[(i + 1) % ROUTE_ORDER.length];
}

export function getRoute(id: RouteId): RouteDef {
  return ROUTES[id];
}
