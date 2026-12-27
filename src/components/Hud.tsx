"use client";

import {
  ClockIcon,
  FerryGlyph,
  GlobeIcon,
  ResetIcon,
  RouteIcon,
  SoundIcon,
  StarIcon,
} from "@/components/icons";
import { Radar, type RadarData } from "@/components/Radar";
import { WheelControls } from "@/components/WheelControls";
import type { Strings } from "@/lib/game/i18n";
import { ROUTES } from "@/lib/game/routes";
import { formatClock, formatScore } from "@/lib/game/scoring";
import type { HudSnapshot, Lang } from "@/lib/game/types";

export interface ToastItem {
  id: number;
  text: string;
  tone: "info" | "good" | "bad" | "gold";
}

export interface HudProps {
  hud: HudSnapshot;
  s: Strings;
  lang: Lang;
  muted: boolean;
  toasts: ToastItem[];
  onToggleMute: () => void;
  onReset: () => void;
  onCycleRoute: () => void;
  onToggleLang: () => void;
  onTogglePause: () => void;
  onThrottle: (notch: number) => void;
  onRudder: (v: number) => void;
  onHorn: () => void;
  getRadar: () => RadarData;
}

function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <rect x="5" y="4" width="5" height="16" rx="1.4" />
      <rect x="14" y="4" width="5" height="16" rx="1.4" />
    </svg>
  );
}

export function Hud({
  hud,
  s,
  lang,
  muted,
  toasts,
  onToggleMute,
  onReset,
  onCycleRoute,
  onToggleLang,
  onTogglePause,
  onThrottle,
  onRudder,
  onHorn,
  getRadar,
}: HudProps) {
  const route = ROUTES[hud.routeId];
  const routeLabel = lang === "tc" ? route.name : route.nameEn;
  const speedKts = Math.round(Math.abs(hud.speed) * 10);
  const showApproach = hud.phase === "playing";

  return (
    <div className="hud" data-testid="hud">
      {/* ------------------------------------------------ top-left brand + actions */}
      <header className="hud-brand" data-testid="brand-badge">
        <div className="brand-plaque">
          <div className="brand-ferry" aria-hidden="true">
            <FerryGlyph size={56} />
          </div>
          <h1 className="brand-cn" data-testid="brand-cn">
            天星小輪・泊岸王 3D
          </h1>
          <p className="brand-en">STAR FERRY CAPTAIN 3D</p>
          <div className="brand-stars" data-testid="brand-stars" data-stars={hud.bestStars} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <StarIcon key={i} filled={i < hud.bestStars} size={17} />
            ))}
          </div>
        </div>
        <div className="brand-actions">
          <button type="button" className="pill wide" data-testid="route-button" onClick={onCycleRoute} aria-label={s.routeButton}>
            <RouteIcon size={14} />
            <span>{routeLabel}</span>
          </button>
          <button type="button" className="pill icon" data-testid="reset-button" onClick={onReset} aria-label={s.reset} title={s.reset}>
            <ResetIcon size={16} />
          </button>
          <button
            type="button"
            className="pill icon"
            data-testid="mute-button"
            onClick={onToggleMute}
            aria-label={muted ? s.unmute : s.mute}
            title={muted ? s.unmute : s.mute}
            data-muted={muted ? "true" : "false"}
          >
            <SoundIcon muted={muted} size={16} />
          </button>
          <button type="button" className="pill wide" data-testid="lang-button" onClick={onToggleLang} aria-label="Language">
            <GlobeIcon size={14} />
            <span>{s.langButton}</span>
          </button>
          {hud.phase === "playing" && (
            <button type="button" className="pill icon" data-testid="pause-button" onClick={onTogglePause} aria-label="Pause">
              <PauseIcon />
            </button>
          )}
        </div>
      </header>

      {/* ------------------------------------------------ top-centre route panel */}
      <section className="route-panel" data-testid="route-panel">
        <div className="route-name" data-testid="route-name">
          {routeLabel}
        </div>
        <div className="progress-row">
          <div className="progress-track" data-testid="route-progress" data-progress={hud.progress.toFixed(3)}>
            <div className="progress-fill" style={{ width: `${Math.round(hud.progress * 1000) / 10}%` }} />
            <div className="progress-ferry" style={{ left: `${Math.round(hud.progress * 1000) / 10}%` }} aria-hidden="true">
              <FerryGlyph size={26} />
            </div>
          </div>
          <span className="progress-pct left">0%</span>
          <span className="progress-pct right">100%</span>
        </div>
        <div className="route-meta">
          <span className={`timer-chip${hud.timeLeft < 15 ? " low" : ""}`} data-testid="timer">
            <ClockIcon size={15} />
            <b>{formatClock(hud.timeLeft)}</b>
          </span>
          <span className="speed-chip" data-testid="speed-value">
            {speedKts} {s.unitKts}
          </span>
          <span className="wind-chip" data-testid="wind" data-knots={hud.knots}>
            <span>
              {s.windPrefix} {hud.knots} {s.knotsUnit}
            </span>
            <i style={{ transform: `rotate(${hud.windAngle.toFixed(1)}deg)` }} aria-hidden="true">
              ↑
            </i>
          </span>
        </div>
      </section>

      {/* ------------------------------------------------ top-right score */}
      <section className="score-panel" data-testid="score-panel">
        <span className="score-label">{s.score}</span>
        <strong className="score-value" data-testid="score-value">
          {formatScore(hud.score)}
        </strong>
        <div className="score-stars" data-testid="best-stars" data-stars={hud.bestStars} aria-label={`${s.best} ${hud.bestStars}/3`}>
          {[0, 1, 2].map((i) => (
            <StarIcon key={i} filled={i < hud.bestStars} size={21} />
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ centre hints */}
      {showApproach && (
        <div className={`approach-hint tone-${hud.approach}`} data-testid="approach-hint" data-status={hud.approach}>
          {s.approach[hud.approach]}
        </div>
      )}
      {hud.horn > 0 && (
        <div className="horn-float" data-testid="horn-float">
          {s.toastHorn}
        </div>
      )}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast tone-${t.tone}`} data-testid="toast">
            {t.text}
          </div>
        ))}
      </div>

      {/* ------------------------------------------------ bottom-left radar */}
      <Radar getData={getRadar} label={s.radarLabel} />

      {/* ------------------------------------------------ bottom-right helm */}
      <WheelControls
        rudderTarget={hud.rudderTarget}
        rudder={hud.rudder}
        throttle={hud.throttle}
        horn={hud.horn}
        s={s}
        onRudder={onRudder}
        onThrottle={onThrottle}
        onHorn={onHorn}
      />
    </div>
  );
}
