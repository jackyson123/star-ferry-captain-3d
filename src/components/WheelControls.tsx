"use client";

import { useCallback, useRef } from "react";
import { HornIcon } from "@/components/icons";
import { THROTTLE_LABELS } from "@/lib/game/constants";
import type { Strings } from "@/lib/game/i18n";

export interface WheelControlsProps {
  rudderTarget: number;
  rudder: number;
  throttle: number;
  horn: number;
  s: Strings;
  onRudder: (v: number) => void;
  onThrottle: (notch: number) => void;
  onHorn: () => void;
}

/** Bottom-right helm: interactive steering wheel, 5-notch engine telegraph and the horn button. */
export function WheelControls({ rudderTarget, rudder, throttle, horn, s, onRudder, onThrottle, onHorn }: WheelControlsProps) {
  const wheelDrag = useRef<{ id: number; startX: number; startRudder: number } | null>(null);
  const leverDrag = useRef<{ id: number; track: DOMRect; knobH: number } | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);

  /* ---------------- steering wheel ---------------- */
  const onWheelDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      wheelDrag.current = { id: e.pointerId, startX: e.clientX, startRudder: rudderTarget };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    },
    [rudderTarget],
  );
  const onWheelMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = wheelDrag.current;
      if (!d || d.id !== e.pointerId) return;
      const delta = (e.clientX - d.startX) / 64;
      const next = Math.max(-1, Math.min(1, d.startRudder + delta));
      onRudder(next);
    },
    [onRudder],
  );
  const endWheel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = wheelDrag.current;
      if (!d || d.id !== e.pointerId) return;
      wheelDrag.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      onRudder(0);
    },
    [onRudder],
  );

  /* ---------------- throttle lever ---------------- */
  const notchFromY = useCallback((clientY: number): number => {
    const track = trackRef.current;
    const knob = knobRef.current;
    if (!track) return 1;
    const rect = track.getBoundingClientRect();
    const knobH = knob?.offsetHeight ?? 26;
    const usable = Math.max(1, rect.height - knobH);
    const top = clientY - knobH / 2 - rect.top;
    const u = 1 - Math.max(0, Math.min(1, top / usable)); // 0 bottom … 1 top
    return Math.round(u * 4);
  }, []);

  const onLeverDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      leverDrag.current = { id: e.pointerId, track: new DOMRect(), knobH: 0 };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      onThrottle(notchFromY(e.clientY));
    },
    [notchFromY, onThrottle],
  );
  const onLeverMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = leverDrag.current;
      if (!d || d.id !== e.pointerId) return;
      onThrottle(notchFromY(e.clientY));
    },
    [notchFromY, onThrottle],
  );
  const endLever = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = leverDrag.current;
    if (!d || d.id !== e.pointerId) return;
    leverDrag.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  const wheelAngle = rudderTarget * 108;

  return (
    <div className="helm-panel" data-testid="helm-panel">
      <div
        className="wheel-wrap"
        data-testid="steering-wheel"
        role="slider"
        aria-label={s.wheelLabel}
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Number(rudderTarget.toFixed(2))}
        data-rudder-target={rudderTarget.toFixed(2)}
        data-rudder={rudder.toFixed(2)}
        onPointerDown={onWheelDown}
        onPointerMove={onWheelMove}
        onPointerUp={endWheel}
        onPointerCancel={endWheel}
        onLostPointerCapture={endWheel}
      >
        <svg viewBox="0 0 120 120" style={{ transform: `rotate(${wheelAngle}deg)` }} aria-hidden="true">
          <circle cx="60" cy="60" r="50" fill="none" stroke="#1b2c48" strokeWidth="15" />
          <circle cx="60" cy="60" r="50" fill="none" stroke="#8fb8d8" strokeWidth="8" />
          <circle cx="60" cy="60" r="50" fill="none" stroke="#e9f5ff" strokeWidth="2.5" strokeDasharray="3 8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <g key={a} transform={`rotate(${a} 60 60)`}>
              <rect x="57" y="12" width="6" height="40" rx="3" fill="#3d5b82" />
              <rect x="57" y="12" width="6" height="40" rx="3" fill="#a9cbe6" opacity="0.6" transform="translate(-1.2,0)" />
            </g>
          ))}
          <circle cx="60" cy="60" r="15" fill="#274a72" stroke="#0f1f36" strokeWidth="3" />
          <circle cx="60" cy="60" r="6" fill="#ffd24a" stroke="#7a5200" strokeWidth="2" />
          {/* top marker: shows wheel centre */}
          <path d="M60 3 l6 10 h-12 Z" fill="#ffd24a" stroke="#7a5200" strokeWidth="1.4" />
        </svg>
      </div>

      <div className="lever-col">
        <div
          ref={trackRef}
          className="lever-track"
          data-testid="throttle-lever"
          data-throttle={throttle}
          role="slider"
          aria-label={s.throttleLabel}
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={throttle}
          onPointerDown={onLeverDown}
          onPointerMove={onLeverMove}
          onPointerUp={endLever}
          onPointerCancel={endLever}
        >
          <div className="lever-rail" />
          {[4, 3, 2, 1, 0].map((n) => (
            <button
              key={n}
              type="button"
              className={`lever-notch${throttle === n ? " active" : ""}`}
              style={{ top: `calc(13px + (100% - 26px) * ${(1 - n / 4).toFixed(3)})` }}
              data-testid={`throttle-notch-${n}`}
              aria-pressed={throttle === n}
              onClick={(e) => {
                e.stopPropagation();
                onThrottle(n);
              }}
            >
              <span className="notch-dot" />
              <span className="notch-label">
                {THROTTLE_LABELS[n]}
                <em>{s.throttleZh[n]}</em>
              </span>
            </button>
          ))}
          <div
            ref={knobRef}
            className="lever-knob"
            data-testid="throttle-knob"
            data-notch={throttle}
            style={{ bottom: `calc((100% - 26px) * ${(throttle / 4).toFixed(3)})` }}
          >
            <span />
            <span />
            <span />
          </div>
        </div>
        <button
          type="button"
          className={`horn-button${horn > 0 ? " sounding" : ""}`}
          data-testid="horn-button"
          data-horn={horn.toFixed(2)}
          onClick={onHorn}
          aria-label={s.horn}
        >
          <HornIcon size={18} />
          <span>{s.horn}</span>
          <kbd>{s.hornKey}</kbd>
        </button>
      </div>
    </div>
  );
}
