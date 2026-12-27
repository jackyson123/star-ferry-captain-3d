/** Small inline SVG icons for the Star Ferry HUD (no icon font, no images). */

export function FerryGlyph({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 64 46" aria-hidden="true">
      <g stroke="#10203f" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6 30 h52 l-6 10 H12 Z" fill="#1f7a4e" />
        <rect x="12" y="17" width="40" height="13" rx="2" fill="#f6f1e2" />
        <rect x="16" y="7" width="32" height="10" rx="2" fill="#fbf7ea" />
        <rect x="26" y="0.5" width="8" height="8" rx="1.5" fill="#f6f1e2" />
        <path d="M28 1.5 h4 v2 h-4 z" fill="#1f7a4e" stroke="none" />
      </g>
      <g fill="#ffc95a">
        <rect x="16" y="21" width="5" height="5" rx="1" />
        <rect x="24" y="21" width="5" height="5" rx="1" />
        <rect x="32" y="21" width="5" height="5" rx="1" />
        <rect x="40" y="21" width="5" height="5" rx="1" />
        <rect x="19" y="9.5" width="4" height="4" rx="1" />
        <rect x="27" y="9.5" width="4" height="4" rx="1" />
        <rect x="35" y="9.5" width="4" height="4" rx="1" />
      </g>
      <path d="M3 42 q6 3 12 0 t12 0 t12 0 t12 0 t10 0" fill="none" stroke="#9fe4ff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function StarIcon({ filled, size = 22 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" data-filled={filled ? "true" : "false"}>
      <path
        d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5 6.2 20.5l1.1-6.5L2.6 9.45l6.5-.95Z"
        fill={filled ? "#ffd24a" : "rgba(20,34,60,0.35)"}
        stroke={filled ? "#8a5a00" : "rgba(190,215,250,0.55)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HornIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10v4h3l5 4V6l-5 4H3Z" fill="currentColor" stroke="none" />
      <path d="M14.5 8.5c1.4 1 1.4 6 0 7" />
      <path d="M17.5 6c2.6 2 2.6 10 0 12" />
    </svg>
  );
}

export function ResetIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12a8 8 0 1 0 2.6-5.9" />
      <path d="M4 4v4.5h4.5" />
    </svg>
  );
}

export function SoundIcon({ muted, size = 18 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" stroke="none" />
      {muted ? (
        <>
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5c1.6 1.6 1.6 5.4 0 7" />
          <path d="M18.4 6c2.8 2.8 2.8 9.2 0 12" />
        </>
      )}
    </svg>
  );
}

export function GlobeIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 2.6 3 15.4 0 18M12 3c-3 2.6-3 15.4 0 18" />
    </svg>
  );
}

export function RouteIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="18" r="2.6" />
      <circle cx="18.5" cy="6" r="2.6" />
      <path d="M8 16.5c3-1.4 2.5-4.2 4.5-5.7 1.6-1.2 2.7-1.8 3.6-2.6" strokeDasharray="3 3" />
    </svg>
  );
}

export function ClockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="12" cy="12.5" r="8" />
      <path d="M9.5 3h5" />
      <path d="M12 8v5l3 2" />
    </svg>
  );
}

export function AnchorIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="5" r="2.2" />
      <path d="M12 7.2V21M5 13H2.5c0 4.4 4.2 7.5 9.5 7.5s9.5-3.1 9.5-7.5H19M8 10.5h8" />
    </svg>
  );
}
