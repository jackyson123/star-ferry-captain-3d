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

/* ------------------------------------------------------------------ harbour geometry */
/** Centre-line x of the Star Ferry berth at Tsim Sha Tsui. */
export const BERTH_X = 0;
/** Half-width of the berth slot (bow must cross the fender line inside this). */
export const BERTH_HALF_WIDTH = 2.75;
/** Fender line: bow reaching this z means contact with the pier. */
export const PIER_FRONT_Z = -10.9;
/** Recessed back wall of the berth slot. */
export const SLOT_BACK_Z = -13.8;
/** Outer extent of the pier / promenade wall along the north edge of the basin. */
export const PIER_HALF_WIDTH = 12.5;
/** Heading the ferry must hold to berth nose-first into TST (forward = -Z). */
export const TARGET_HEADING = Math.PI;
/** Where the bow should end up when perfectly berthed (used for progress / guidance). */
export const DOCK_POINT = { x: BERTH_X, z: PIER_FRONT_Z + 0.25 };

/** Navigable basin limits (the north side is the pier / promenade wall). */
export const BASIN = {
  minX: -11.4,
  maxX: 11.4,
  maxZ: 12.2,
  minZ: PIER_FRONT_Z,
};

/** Visibility of buoys & barge travel range along x. */
export const BARGE_WRAP_X = 15.5;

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
