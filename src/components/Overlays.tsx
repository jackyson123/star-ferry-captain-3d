"use client";

import { AnchorIcon, FerryGlyph, StarIcon } from "@/components/icons";
import { CAPTAIN_RANKS } from "@/lib/game/constants";
import type { Strings } from "@/lib/game/i18n";
import { ROUTES, ROUTE_ORDER } from "@/lib/game/routes";
import { captainRank, formatClock, formatScore } from "@/lib/game/scoring";
import type { DockResult, HudSnapshot, Lang, RouteId, RouteRecord } from "@/lib/game/types";

export interface OverlaysProps {
  hud: HudSnapshot;
  s: Strings;
  lang: Lang;
  selectedRoute: RouteId;
  records: Record<RouteId, RouteRecord>;
  onSelectRoute: (id: RouteId) => void;
  onStart: (id?: RouteId) => void;
  onRetry: () => void;
  onNext: () => void;
  onHome: () => void;
  onResume: () => void;
  onContinueLeg: () => void;
}

function RankCard({ totalStars, lang, s }: { totalStars: number; lang: Lang; s: Strings }) {
  const tc = lang === "tc";
  const rank = captainRank(totalStars);
  const maxStars = ROUTE_ORDER.length * 3;
  return (
    <div className="rank-card" data-testid="rank-card" data-rank={rank.index} data-stars={totalStars}>
      <span className="rank-icon" aria-hidden="true">
        {rank.icon}
      </span>
      <div className="rank-info">
        <span className="rank-kicker">{s.rankLabel}</span>
        <strong className="rank-name" data-testid="rank-name">
          {tc ? rank.name : rank.nameEn}
        </strong>
        <div className="rank-progress" aria-hidden="true">
          <i style={{ width: `${Math.round(rank.progress * 100)}%` }} />
        </div>
        <span className="rank-next" data-testid="rank-next">
          ⭐ {totalStars}/{maxStars} ·{" "}
          {rank.nextStars !== null
            ? `${s.nextRank}: ${rank.nextName} (${rank.nextStars}★)`
            : s.maxRank}
        </span>
      </div>
      <span className="rank-medals" aria-hidden="true">
        {CAPTAIN_RANKS.map((r) => (
          <i key={r.id} className={r.minStars <= totalStars ? "on" : ""} title={tc ? r.name : r.nameEn}>
            {r.icon}
          </i>
        ))}
      </span>
    </div>
  );
}

function LegBreakdown({ res, s, tc }: { res: DockResult; s: Strings; tc: boolean }) {
  if (!res.legs || res.legs.length < 2) return null;
  return (
    <div className="leg-breakdown" data-testid="leg-breakdown">
      {res.legs.map((leg, i) => (
        <div key={i} className="leg-row" data-testid={`leg-score-${i}`}>
          <span>
            {tc ? (i === 0 ? "第 1 程" : "第 2 程") : `LEG ${i + 1}`} · {s.gradeTitle[leg.grade].split("·")[0].trim()}
          </span>
          <b>+{formatScore(leg.score)}</b>
        </div>
      ))}
    </div>
  );
}

export function Overlays({
  hud,
  s,
  lang,
  selectedRoute,
  records,
  onSelectRoute,
  onStart,
  onRetry,
  onNext,
  onHome,
  onResume,
  onContinueLeg,
}: OverlaysProps) {
  const tc = lang === "tc";

  /* ------------------------------------------------ title */
  if (hud.phase === "title") {
    return (
      <div className="overlay backdrop-title" data-testid="title-overlay">
        <div className="panel title-panel">
          <div className="title-head">
            <FerryGlyph size={64} />
            <div>
              <h2 className="title-cn">天星小輪・泊岸王 3D</h2>
              <p className="title-en">STAR FERRY CAPTAIN 3D</p>
            </div>
          </div>
          <p className="title-desc">{s.titleDesc}</p>
          <p className="title-kicker">{s.chooseRoute}</p>
          <div className="route-cards" role="radiogroup" aria-label={s.chooseRoute}>
            {ROUTE_ORDER.map((id) => {
              const r = ROUTES[id];
              const rec = records[id];
              const active = selectedRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`route-card${active ? " active" : ""}${r.night ? " night" : ""}${r.legs > 1 ? " shuttle" : ""}`}
                  data-testid={`route-card-${id}`}
                  data-occupied={r.legOccupied[0] === null ? "none" : String(r.legOccupied[0])}
                  onClick={() => onSelectRoute(id)}
                >
                  <span className="rc-name">{tc ? r.name : r.nameEn}</span>
                  <span className="rc-tag">{tc ? r.tagline : r.taglineEn}</span>
                  {rec && rec.score > 0 && (
                    <span className="rc-best" data-testid={`route-best-${id}`}>
                      ★ {rec.stars} · {formatScore(rec.score)}
                    </span>
                  )}
                  <span className="rc-diff" aria-label={`${s.difficulty} ${r.difficulty}/3`}>
                    {[1, 2, 3].map((n) => (
                      <i key={n} className={n <= r.difficulty ? "on" : ""} />
                    ))}
                    <em>
                      {s.difficulty} {r.difficulty}/3
                    </em>
                  </span>
                </button>
              );
            })}
          </div>
          <RankCard totalStars={hud.totalStars} lang={lang} s={s} />
          <button type="button" className="cta-button" data-testid="start-button" onClick={() => onStart(selectedRoute)}>
            <AnchorIcon size={20} />
            <span>
              {s.start} · {tc ? ROUTES[selectedRoute].name : ROUTES[selectedRoute].nameEn}
            </span>
          </button>
          <p className="title-hint">{s.startHint}</p>
          <p className="title-controls">{s.controlsKb}</p>
          <p className="title-controls touch-only">{s.controlsTouch}</p>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------ paused */
  if (hud.phase === "paused") {
    return (
      <div className="overlay" data-testid="pause-overlay">
        <div className="panel small-panel">
          <h2 className="panel-title">{s.pausedTitle}</h2>
          <p className="panel-sub">{s.pauseNote}</p>
          <div className="panel-actions">
            <button type="button" className="cta-button" data-testid="resume-modal-button" onClick={onResume}>
              {s.resume}
            </button>
            <button type="button" className="ghost-button" data-testid="restart-button" onClick={onRetry}>
              {s.restart}
            </button>
            <button type="button" className="ghost-button" data-testid="pause-home-button" onClick={onHome}>
              {s.home}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------ shuttle: leg 1 complete, ready for leg 2 */
  if (hud.phase === "leg" && hud.result) {
    const r = hud.result;
    return (
      <div className="overlay" data-testid="leg-overlay" data-grade={r.grade} data-stars={r.stars}>
        <div className={`panel result-panel leg-panel grade-${r.grade}`}>
          <p className="result-kicker">{s.legComplete}</p>
          <h2 className="grade-title" data-testid="leg-title">
            {s.gradeTitle[r.grade]}
          </h2>
          <div className="result-stars" data-testid="leg-stars" data-stars={r.stars}>
            {[0, 1, 2].map((i) => (
              <StarIcon key={i} filled={i < r.stars} size={38} />
            ))}
          </div>
          <div className="result-score-row">
            <strong data-testid="leg-score">{formatScore(r.score)}</strong>
          </div>
          <p className="grade-sub">{s.legCompleteSub}</p>
          <div className="panel-actions">
            <button type="button" className="cta-button" data-testid="continue-leg-button" onClick={onContinueLeg}>
              <AnchorIcon size={20} />
              <span>{s.continueLeg}</span>
            </button>
            <button type="button" className="ghost-button" data-testid="leg-home-button" onClick={onHome}>
              {s.backToRoutes}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------ docked (success) */
  if (hud.phase === "docked" && hud.result) {
    const r = hud.result;
    const rankedUp = hud.rankIndex > hud.prevRankIndex;
    return (
      <div className="overlay" data-testid="result-overlay" data-grade={r.grade} data-stars={r.stars}>
        <div className={`panel result-panel grade-${r.grade}`}>
          <p className="result-kicker">{r.legs && r.legs.length > 1 ? s.resultSubtitle : s.resultScore}</p>
          <h2 className="grade-title" data-testid="grade-title">
            {s.gradeTitle[r.grade]}
          </h2>
          <div className="result-stars" data-testid="result-stars" data-stars={r.stars}>
            {[0, 1, 2].map((i) => (
              <StarIcon key={i} filled={i < r.stars} size={40} />
            ))}
          </div>
          <p className="grade-sub">{s.gradeSub[r.grade]}</p>
          <div className="result-score-row">
            <strong data-testid="result-score">{formatScore(r.score)}</strong>
            {hud.newBest && (
              <span className="new-best" data-testid="new-best">
                {s.newBest}
              </span>
            )}
          </div>
          <LegBreakdown res={r} s={s} tc={tc} />
          <dl className="breakdown">
            <div>
              <dt>{s.labelBase}</dt>
              <dd>+{formatScore(r.base)}</dd>
            </div>
            <div>
              <dt>{s.labelTime}</dt>
              <dd>+{formatScore(r.timeBonus)}</dd>
            </div>
            <div>
              <dt>{s.labelPrecision}</dt>
              <dd>+{formatScore(r.precisionBonus)}</dd>
            </div>
            {r.bonus > 0 && (
              <>
                <div>
                  <dt>{s.labelCourtesy}</dt>
                  <dd>+{formatScore(r.courtesyBonus)}</dd>
                </div>
                <div>
                  <dt>{s.labelGates}</dt>
                  <dd>
                    +{formatScore(r.gateBonus)} ({r.gatesHit})
                  </dd>
                </div>
                <div>
                  <dt>{s.labelCombo}</dt>
                  <dd>×{r.bestCombo}</dd>
                </div>
              </>
            )}
            <div>
              <dt>{s.labelSpeed}</dt>
              <dd>
                {(r.speed * 10).toFixed(1)} {s.unitKts}
              </dd>
            </div>
            <div>
              <dt>{s.labelAngle}</dt>
              <dd>
                {r.angleDeg.toFixed(1)}
                {s.unitDeg}
              </dd>
            </div>
            <div>
              <dt>{s.labelOffset}</dt>
              <dd>
                {r.offset.toFixed(2)} {s.unitM}
              </dd>
            </div>
          </dl>
          <div className="result-rank" data-testid="result-rank" data-rank={hud.rankIndex}>
            <span className="rank-icon" aria-hidden="true">
              {CAPTAIN_RANKS[hud.rankIndex].icon}
            </span>
            <span>
              {s.rankLabel}: <b>{tc ? CAPTAIN_RANKS[hud.rankIndex].name : CAPTAIN_RANKS[hud.rankIndex].nameEn}</b>
            </span>
            {rankedUp && (
              <em className="rank-up" data-testid="rank-up">
                {s.rankUp}! ⭐ {hud.totalStars}
              </em>
            )}
          </div>
          <div className="panel-actions">
            <button type="button" className="cta-button" data-testid="retry-button" onClick={onRetry}>
              {s.retry}
            </button>
            <button type="button" className="ghost-button" data-testid="next-route-button" onClick={onNext}>
              {s.nextRoute}
            </button>
            <button type="button" className="ghost-button" data-testid="result-home-button" onClick={onHome}>
              {s.backToRoutes}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------ failed (crash / pier / barge / buoy / occupied / police / timeout) */
  if (hud.phase === "failed") {
    const reason = hud.failReason ?? "crash";
    return (
      <div className="overlay" data-testid="fail-overlay" data-reason={reason}>
        <div className="panel result-panel fail-panel">
          <h2 className="grade-title" data-testid="fail-title">
            {s.failTitle[reason]}
          </h2>
          <p className="grade-sub">{s.failSub[reason]}</p>
          {hud.result && (
            <dl className="breakdown">
              <div>
                <dt>{s.labelSpeed}</dt>
                <dd>
                  {(hud.result.speed * 10).toFixed(1)} {s.unitKts}
                </dd>
              </div>
              <div>
                <dt>{s.labelAngle}</dt>
                <dd>
                  {hud.result.angleDeg.toFixed(1)}
                  {s.unitDeg}
                </dd>
              </div>
              <div>
                <dt>{s.labelOffset}</dt>
                <dd>
                  {hud.result.offset.toFixed(2)} {s.unitM}
                </dd>
              </div>
            </dl>
          )}
          <p className="fail-clock">
            {s.clockLabel}: {formatClock(hud.timeLeft)}
          </p>
          <div className="panel-actions">
            <button type="button" className="cta-button" data-testid="fail-retry-button" onClick={onRetry}>
              {s.retry}
            </button>
            <button type="button" className="ghost-button" data-testid="fail-home-button" onClick={onHome}>
              {s.backToRoutes}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
