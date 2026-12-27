/** Physical, gameplay and world constants for Star Ferry Captain 3D. */

/* ------------------------------------------------------------------ boat */
/** Half-length of the hull from centre to bow tip. */
export const BOW_LEN = 2.15;
/** Half-length from centre to stern. */
export const STERN_LEN = 2.15;
/** Half-beam of the hull — radius of the collision circles along the centreline. */
export const BOAT_HALF_BEAM = 0.86;
/** Circle centres along the centreline (local forward offset). */
export const HULL_OFFSETS = [-1.45, 0, 1.45] as const;

/* ------------------------------------------------------------------ throttle */
/** 5-notch engine order telegraph: index 0..4. */
export const THROTTLE_LABELS = ["REVERSE", "STOP", "SLOW", "HALF", "FULL"] as const;
export const THROTTLE_ZH = ["倒車", "停車", "慢速", "半速", "全速"] as const;
/** Acceleration (world units / s²) for each notch. */
export const THROTTLE_ACCEL = [-0.7, 0, 0.45, 1.05, 2.3] as const;
export const THROTTLE_MIN = 0;
export const THROTTLE_MAX = 4;
export const DEFAULT_THROTTLE = 2;

/* ------------------------------------------------------------------ helm & hull physics */
/** Drag: dv = -(LINEAR·v + QUAD·v·|v|) per second. Gives ≈ 2.0 / 1.13 / 0.61 u/s at FULL / HALF / SLOW. */
export const DRAG_LINEAR = 0.55;
export const DRAG_QUAD = 0.3;
/** Maximum yaw rate at full helm and full steering authority (rad / s). */
export const MAX_YAW_RATE = 1.05;
/** Steering authority never drops below this fraction (prop wash lets a slow ferry pivot). */
export const STEER_MIN = 0.34;
/** Speed at which steering authority reaches 1. */
export const STEER_FULL_SPEED = 1.1;
/** Helm lag (seconds to follow the wheel). */
export const RUDDER_TAU = 0.22;
/** Yaw-rate lag (seconds). */
export const YAW_TAU = 0.3;
/** Fixed physics timestep. */
export const PHYS_DT = 1 / 120;

/* ------------------------------------------------------------------ harbour geometry (dual berths) */
/** Half-width of each berth slot (bow must cross the fender line inside this). */
export const BERTH_HALF_WIDTH = 2.6;
/** Width of the central pontoon separating 1號泊位 and 2號泊位. */
export const BERTH_GAP = 0.9;
/** Centre-line x of 1號泊位 (west) and 2號泊位 (east), side by side at Tsim Sha Tsui. */
export const BERTH_CENTRES = [-(BERTH_GAP / 2 + BERTH_HALF_WIDTH), BERTH_GAP / 2 + BERTH_HALF_WIDTH] as const;
/** Outer edge of the berth bank (|x| where the pier buildings begin). */
export const BERTH_OUTER = BERTH_GAP / 2 + BERTH_HALF_WIDTH * 2;
/** Fender line: bow reaching this z means contact with the pier. */
export const PIER_FRONT_Z = -10.9;
/** Recessed back wall of the berth slots. */
export const SLOT_BACK_Z = -13.8;
/** Outer extent of the pier / promenade wall along the north edge of the basin. */
export const PIER_HALF_WIDTH = 12.5;
/** Heading the ferry must hold to berth nose-first into TST (forward = -Z). */
export const TARGET_HEADING = Math.PI;
/** Where the bow should end up when perfectly berthed (used for progress / guidance). */
export const DOCK_POINT = { x: BERTH_CENTRES[1], z: PIER_FRONT_Z + 0.25 };
/** A docked ferry berthed at the fender line: collision box centre offset (bow at fender line). */
export const OCCUPIED_FERRY_LEN = 4.3;
export const OCCUPIED_FERRY_WID = 1.75;

/** Navigable basin limits (the north side is the pier / promenade wall). */
export const BASIN = {
  minX: -11.4,
  maxX: 11.4,
  maxZ: 12.2,
  minZ: PIER_FRONT_Z,
};

/** Visibility of buoys & barge travel range along x. */
export const BARGE_WRAP_X = 15.5;

/* ------------------------------------------------------------------ gameplay v2 rewards */
/** Points for sailing through a harbour channel gate before the combo multiplier. */
export const GATE_POINTS = 250;
/** Seconds after a gate before the combo chain expires. */
export const COMBO_WINDOW = 9;
/** Combo multiplier by chain length (1st gate ×1, 2nd ×1.5, 3rd ×2, 4th+ ×3). */
export const COMBO_MULTIPLIERS = [1, 1.5, 2, 3] as const;
/** Courtesy bonus for answering an approaching vessel with the horn. */
export const COURTESY_BONUS = { barge: 300, police: 500 } as const;
/** How close (world units) the horn reaches an approaching vessel. */
export const HORN_YIELD_RANGE = 7.5;
/** How long a yielded barge / police launch stays slow (seconds). */
export const YIELD_TIME = { barge: 4.5, police: 3.5 } as const;
/** Slow-down factor while yielding. */
export const YIELD_SLOW = 0.25;
/** Radar warning lead time for scheduled dynamic events (seconds). */
export const ALERT_WARN = 3.2;

/** Captain ranks unlocked by total stars across all routes (max 12). */
export const CAPTAIN_RANKS = [
  { id: "cadet", minStars: 0, name: "見習水手", nameEn: "Deck Cadet", icon: "⚓" },
  { id: "mate", minStars: 3, name: "維港二副", nameEn: "Harbour Mate", icon: "🧭" },
  { id: "captain", minStars: 6, name: "維港老船長", nameEn: "Harbour Master", icon: "🛳️" },
  { id: "ace", minStars: 10, name: "神級舵手", nameEn: "Legendary Helmsman", icon: "👑" },
] as const;

/* ------------------------------------------------------------------ scoring thresholds */
export const DOCK_THRESHOLDS = {
  perfect: { speed: 0.5, angle: 6, offset: 1.6 },
  gentle: { speed: 1.05, angle: 13, offset: BERTH_HALF_WIDTH },
  hard: { speed: 1.9, angle: 26, offset: BERTH_HALF_WIDTH },
} as const;

export const DOCK_POINTS = {
  base: { perfect: 10000, gentle: 6000, hard: 3000, crash: 0 },
  timePerSecond: 25,
  /** Extra precision points available on a Perfect Kiss. */
  precisionPerfect: 6500,
  precisionGentle: 1500,
} as const;

/* ------------------------------------------------------------------ wind readout */
/** Converts drift magnitude (u/s) to the "kts" figure shown in the HUD. */
export const KNOTS_PER_UNIT = 110;

/** How long the horn sounds / the HUD horn glow lasts (seconds). */
export const HORN_TIME = 0.95;
