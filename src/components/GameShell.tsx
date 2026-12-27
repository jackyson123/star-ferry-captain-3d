"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Hud, type ToastItem } from "@/components/Hud";
import { Overlays } from "@/components/Overlays";
import type { RadarData } from "@/components/Radar";
import { THROTTLE_MAX, THROTTLE_MIN } from "@/lib/game/constants";
import { strings } from "@/lib/game/i18n";
import { nextRoute } from "@/lib/game/routes";
import { GameSim } from "@/lib/game/simulation";
import { formatScore } from "@/lib/game/scoring";
import { loadRecord, saveRecord } from "@/lib/game/storage";
import type {
  GameEvent,
  GameRecord,
  HudSnapshot,
  Lang,
  RouteId,
  RouteRecord,
} from "@/lib/game/types";

function buildRadar(sim: GameSim): RadarData {
  return {
    x: sim.boat.x,
    z: sim.boat.z,
    heading: sim.boat.heading,
    barges: sim.barges.map((b) => ({ x: b.x, z: b.z, len: b.len, wid: b.wid, yielding: b.yieldT > 0 })),
    buoys: sim.route.buoys.map((b) => ({ ...b })),
    status: sim.approachStatus(),
    berths: sim.berthSnapshots(),
    gates: sim.gates.map((g) => ({ ...g })),
    police: sim.police ? { x: sim.police.x, z: sim.police.z, dir: sim.police.dir, active: sim.police.active, yielded: sim.police.yielded } : null,
    alert: sim.alertT > 0 ? sim.alert : null,
    occupied: sim.occupied,
    combo: sim.combo,
  };
}
import { GameAudio } from "@/lib/scene/audio";
import { GameWorld, type WorldDiagnostics, type WorldPoolStats } from "@/lib/scene/world";

export interface FerryState extends HudSnapshot {
  diagnostics: WorldDiagnostics;
  pools: WorldPoolStats;
  muted: boolean;
  lang: Lang;
  canvas: { w: number; h: number };
  boatScreen: { x: number; y: number; visible: boolean };
  berthScreen: { x: number; y: number; visible: boolean };
  zoneColor: string;
  hornCount: number;
  fixedSteps: number;
  night: number;
  drift: { x: number; z: number };
}

interface FerryDebugApi {
  readonly ready: boolean;
  getState: () => FerryState;
  start: (routeId?: RouteId) => FerryState;
  retry: () => FerryState;
  continueLeg: () => { ok: boolean; state: FerryState };
  home: () => FerryState;
  selectRoute: (id: RouteId) => FerryState;
  pause: () => FerryState;
  resume: () => FerryState;
  togglePause: () => void;
  setThrottle: (n: number) => FerryState;
  stepThrottle: (dir: 1 | -1) => FerryState;
  setRudder: (v: number) => FerryState;
  horn: () => { ok: boolean; count: number };
  advance: (seconds: number) => FerryState;
  stepFrames: (n: number, dt?: number) => FerryState;
  setBoat: (p: { x?: number; z?: number; heading?: number; speed?: number; yawRate?: number }) => FerryState;
  setTimeLeft: (s: number) => FerryState;
  clearBarges: () => FerryState;
  setMuted: (m: boolean) => void;
  setLang: (l: Lang) => void;
  radarData: () => RadarData;
  boatScreen: () => { x: number; y: number; visible: boolean };
  berthScreen: () => { x: number; y: number; visible: boolean };
  zoneColor: () => string;
  loseContext: () => boolean;
  restoreContext: () => boolean;
}

function debugWindow(): { __ferry?: FerryDebugApi } {
  return window as unknown as { __ferry?: FerryDebugApi };
}

const TOAST_MS = 1600;

export function GameShell() {
  const holder = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<GameSim | null>(null);
  const worldRef = useRef<GameWorld | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const recordRef = useRef<GameRecord | null>(null);
  const mutedRef = useRef(false);
  const langRef = useRef<Lang>("tc");
  const selectedRouteRef = useRef<RouteId>("central");
  const toastIdRef = useRef(0);
  const hudKeyRef = useRef("");
  const elapsedRef = useRef(0);
  const readyRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const actionsRef = useRef<{
    start: (id?: RouteId) => void;
    retry: () => void;
    continueLeg: () => void;
    next: () => void;
    home: () => void;
    resume: () => void;
    togglePause: () => void;
    selectRoute: (id: RouteId) => void;
    cycleRoute: () => void;
    setThrottle: (n: number) => void;
    stepThrottle: (dir: 1 | -1) => void;
    setRudder: (v: number) => void;
    horn: () => void;
  } | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [records, setRecords] = useState<Record<RouteId, RouteRecord>>({
    central: { score: 0, stars: 0 },
    wanchai: { score: 0, stars: 0 },
    night: { score: 0, stars: 0 },
    shuttle: { score: 0, stars: 0 },
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [muted, setMutedState] = useState(false);
  const [lang, setLangState] = useState<Lang>("tc");
  const [selectedRoute, setSelectedRoute] = useState<RouteId>("central");

  const pushHud = useCallback((sim: GameSim, force = false) => {
    const key = sim.hudKey();
    if (force || key !== hudKeyRef.current) {
      hudKeyRef.current = key;
      setHud(sim.getHud());
      setRecords({ ...sim.bestByRoute });
    }
  }, []);

  const persist = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const next: GameRecord = {
      bestByRoute: { ...sim.bestByRoute },
      muted: mutedRef.current,
      lang: langRef.current,
      totalStars: sim.totalStars(),
    };
    recordRef.current = next;
    saveRecord(next);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMutedState(next);
    audioRef.current?.setMuted(next);
    persist();
    if (!next) audioRef.current?.unlock();
  }, [persist]);

  const toggleLang = useCallback(() => {
    const next: Lang = langRef.current === "tc" ? "en" : "tc";
    langRef.current = next;
    setLangState(next);
    audioRef.current?.ui();
    persist();
  }, [persist]);

  useEffect(() => {
    let cancelled = false;
    const container = holder.current;
    if (!container) return;

    const timers = new Set<number>();
    const rafRef = { id: 0 };
    let ro: ResizeObserver | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let removeListeners: (() => void) | null = null;

    const boot = async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready;
      } catch {
        // ignore
      }
      if (cancelled || !holder.current) return;

      const record = loadRecord();
      recordRef.current = record;
      mutedRef.current = record.muted;
      langRef.current = record.lang;
      setMutedState(record.muted);
      setLangState(record.lang);
      setRecords({ ...record.bestByRoute });

      canvas = document.createElement("canvas");
      canvas.className = "game-canvas";
      canvas.setAttribute("aria-label", "天星小輪・泊岸王 3D 遊戲畫面");
      canvas.tabIndex = 0;
      container.appendChild(canvas);

      const params = new URLSearchParams(window.location.search);
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      const quality: "low" | "high" = params.get("quality") === "low" || reduced ? "low" : "high";

      const audio = new GameAudio();
      audio.setMuted(record.muted);
      audioRef.current = audio;

      const simInstance = new GameSim({ record, routeId: "central" });
      simRef.current = simInstance;
      selectedRouteRef.current = simInstance.routeId;

      let worldInstance: GameWorld;
      try {
        worldInstance = new GameWorld(canvas, { quality });
      } catch (err) {
        setError(err instanceof Error ? err.message : "WebGL 未能啟動，請更新瀏覽器再試");
        canvas.remove();
        return;
      }
      worldRef.current = worldInstance;

      worldInstance.resize(container.clientWidth, container.clientHeight);
      worldInstance.sync(simInstance, 1 / 60, 0);
      pushHud(simInstance, true);
      readyRef.current = true;
      setReady(true);

      /* ---------- toasts ---------- */
      const showToast = (text: string, tone: ToastItem["tone"]) => {
        toastIdRef.current += 1;
        const id = toastIdRef.current;
        setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, TOAST_MS);
        timers.add(timer);
      };

      /* ---------- events → audio / effects / toasts ---------- */
      const handleEvents = (events: GameEvent[]) => {
        const s = strings(langRef.current);
        for (const ev of events) {
          switch (ev.type) {
            case "start":
              worldInstance.resetEffects();
              worldInstance.burst("start", simInstance.boat.x, simInstance.boat.z);
              break;
            case "route":
              worldInstance.resetEffects();
              showToast(s.routeToast[ev.route], "info");
              break;
            case "horn":
              audio?.unlock();
              audio?.horn();
              break;
            case "courtesy": {
              audio?.courtesy();
              const tx = ev.target === "barge" ? simInstance.barges.find((b) => b.id === ev.id)?.x : simInstance.police?.x;
              const tz = ev.target === "barge" ? simInstance.barges.find((b) => b.id === ev.id)?.z : simInstance.police?.z;
              if (typeof tx === "number" && typeof tz === "number") worldInstance.burst("courtesy", tx, tz);
              showToast(`${s.toastCourtesy} +${formatScore(ev.bonus)}`, "good");
              break;
            }
            case "gate": {
              audio?.gate(ev.combo);
              const gate = simInstance.gates.find((g) => g.id === ev.id);
              if (gate) worldInstance.burst("gate", gate.x, gate.z);
              showToast(`${s.toastGate} ×${ev.combo} +${formatScore(ev.points)}`, "gold");
              break;
            }
            case "alert":
              if (ev.kind === "police") audio?.siren();
              else audio?.gust();
              showToast(s.alert[ev.kind], "bad");
              break;
            case "gust":
              audio?.gust();
              break;
            case "legComplete": {
              worldInstance.resetEffects();
              worldInstance.burst("dock", simInstance.boat.x, simInstance.boat.z);
              audio?.bump(ev.result.grade === "perfect" ? 0.18 : 0.5);
              audio?.legFanfare();
              persist();
              showToast(`${s.legComplete} +${formatScore(ev.result.score)}`, "gold");
              break;
            }
            case "throttle":
              audio?.telegraph();
              break;
            case "docked": {
              const g = ev.result.grade;
              worldInstance.resetEffects();
              worldInstance.burst("dock", simInstance.boat.x, simInstance.boat.z);
              worldInstance.shake(g === "perfect" ? 0.28 : g === "gentle" ? 0.42 : 0.62);
              audio?.bump(g === "perfect" ? 0.18 : g === "gentle" ? 0.45 : 0.85);
              audio?.chime(ev.result.stars);
              persist();
              showToast(`${s.gradeTitle[g]}  +${formatScore(ev.result.score)}`, g === "perfect" ? "gold" : "good");
              break;
            }
            case "crash":
              break;
            case "pier":
              audio?.bump(0.9);
              break;
            case "buoy":
              audio?.buoyBell();
              break;
            case "barge":
              audio?.bump(1);
              break;
            case "occupied":
              audio?.bump(1);
              break;
            case "police":
              audio?.bump(0.9);
              break;
            case "boundary":
              showToast(s.toastBoundary, "bad");
              break;
            case "timeout":
              break;
            case "failed": {
              const hx = simInstance.boat.x + Math.sin(simInstance.boat.heading) * 2.0;
              const hz = simInstance.boat.z + Math.cos(simInstance.boat.heading) * 2.0;
              if (ev.reason === "crash") {
                audio?.crash();
                worldInstance.burst("crash", hx, hz);
                worldInstance.shake(0.95);
              } else if (ev.reason === "timeout") {
                audio?.ui();
              } else {
                worldInstance.burst("crash", hx, hz);
                worldInstance.shake(0.8);
              }
              break;
            }
          }
        }
      };

      /* ---------- actions ---------- */
      const startGame = (id?: RouteId) => {
        audio?.unlock();
        simInstance.start(id);
        if (id) {
          selectedRouteRef.current = id;
          setSelectedRoute(id);
        }
        handleEvents(simInstance.drainEvents());
        worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
        pushHud(simInstance, true);
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const retryGame = () => {
        audio?.unlock();
        simInstance.retry();
        handleEvents(simInstance.drainEvents());
        worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
        pushHud(simInstance, true);
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const continueLeg = () => {
        audio?.unlock();
        if (simInstance.continueLeg()) {
          handleEvents(simInstance.drainEvents());
          worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
          pushHud(simInstance, true);
        }
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const nextGame = () => {
        const nid = nextRoute(simInstance.routeId);
        startGame(nid);
      };
      const goHome = () => {
        simInstance.toTitle();
        simInstance.drainEvents();
        worldInstance.resetEffects();
        worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
        pushHud(simInstance, true);
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const resumeGame = () => {
        simInstance.resume();
        pushHud(simInstance, true);
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const togglePause = () => {
        if (simInstance.phase === "playing") {
          simInstance.pause();
          pushHud(simInstance, true);
          (document.activeElement as HTMLElement | null)?.blur?.();
        } else if (simInstance.phase === "paused") {
          resumeGame();
        }
      };
      const selectRoute = (id: RouteId) => {
        audio?.unlock();
        simInstance.selectRoute(id);
        selectedRouteRef.current = id;
        setSelectedRoute(id);
        handleEvents(simInstance.drainEvents());
        worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
        pushHud(simInstance, true);
        (document.activeElement as HTMLElement | null)?.blur?.();
      };
      const cycleRoute = () => {
        selectRoute(nextRoute(simInstance.routeId));
      };
      const setThrottle = (n: number) => {
        audio?.unlock();
        simInstance.setThrottle(n);
        handleEvents(simInstance.drainEvents());
        pushHud(simInstance);
      };
      const stepThrottle = (dir: 1 | -1) => {
        audio?.unlock();
        simInstance.throttleStep(dir);
        handleEvents(simInstance.drainEvents());
        pushHud(simInstance);
      };
      const setRudder = (v: number) => {
        simInstance.setRudder(v);
        pushHud(simInstance);
      };
      const blowHorn = () => {
        audio?.unlock();
        if (simInstance.blowHorn()) handleEvents(simInstance.drainEvents());
        pushHud(simInstance);
      };

      actionsRef.current = {
        start: startGame,
        retry: retryGame,
        continueLeg,
        next: nextGame,
        home: goHome,
        resume: resumeGame,
        togglePause,
        selectRoute,
        cycleRoute,
        setThrottle,
        stepThrottle,
        setRudder,
        horn: blowHorn,
      };

      /* ---------- keyboard ---------- */
      const applyKeyRudder = () => {
        const k = keysRef.current;
        const left = k.has("KeyA") || k.has("ArrowLeft");
        const right = k.has("KeyD") || k.has("ArrowRight");
        const v = left && !right ? -1 : right && !left ? 1 : 0;
        simInstance.setRudder(v);
      };
      const onKeyDown = (e: KeyboardEvent) => {
        const code = e.code;
        const phase = simInstance.phase;
        if (code === "Space") {
          e.preventDefault();
          if (e.repeat) return;
          audio?.unlock();
          if (phase === "title") startGame(selectedRouteRef.current);
          else if (phase === "docked") retryGame();
          else if (phase === "failed") retryGame();
          else if (phase === "paused") resumeGame();
          else blowHorn();
          return;
        }
        if (code === "Enter") {
          e.preventDefault();
          if (e.repeat) return;
          audio?.unlock();
          if (phase === "title") startGame(selectedRouteRef.current);
          else if (phase === "docked") nextGame();
          else if (phase === "leg") continueLeg();
          else if (phase === "failed") retryGame();
          else if (phase === "paused") resumeGame();
          return;
        }
        if (code === "ArrowLeft" || code === "KeyA" || code === "ArrowRight" || code === "KeyD") {
          if (phase === "playing") {
            e.preventDefault();
            audio?.unlock();
            keysRef.current.add(code);
            applyKeyRudder();
          }
          return;
        }
        if (code === "ArrowUp" || code === "KeyW") {
          e.preventDefault();
          if (!e.repeat && (phase === "playing" || phase === "paused")) stepThrottle(1);
          return;
        }
        if (code === "ArrowDown" || code === "KeyS") {
          e.preventDefault();
          if (!e.repeat && (phase === "playing" || phase === "paused")) stepThrottle(-1);
          return;
        }
        if (code === "KeyR") {
          if (phase === "playing" || phase === "paused" || phase === "docked" || phase === "failed") retryGame();
          return;
        }
        if (code === "Escape" || code === "KeyP") {
          if (phase === "playing" || phase === "paused") {
            e.preventDefault();
            togglePause();
          }
          return;
        }
        if (code === "KeyM") toggleMute();
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (keysRef.current.delete(e.code)) applyKeyRudder();
      };

      const onContextMenu = (e: Event) => e.preventDefault();
      const onVisibility = () => {
        if (document.hidden && simInstance.phase === "playing") {
          simInstance.pause();
          simInstance.setRudder(0);
          keysRef.current.clear();
          pushHud(simInstance, true);
        }
      };

      /* ---------- resize ---------- */
      const onResize = () => worldInstance.resize(container.clientWidth, container.clientHeight);
      ro = new ResizeObserver(onResize);
      ro.observe(container);
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      canvas.addEventListener("contextmenu", onContextMenu);
      window.addEventListener("resize", onResize);
      window.addEventListener("orientationchange", onResize);
      document.addEventListener("visibilitychange", onVisibility);

      removeListeners = () => {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        canvas?.removeEventListener("contextmenu", onContextMenu);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onResize);
        document.removeEventListener("visibilitychange", onVisibility);
        ro?.disconnect();
      };

      /* ---------- release the GL context promptly when the page goes away ---------- */
      let loseExt: WEBGL_lose_context | null = null;
      const onPageHide = () => {
        try {
          const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
          const ext = (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context");
          if (ext && !loseExt) {
            loseExt = ext;
            ext.loseContext();
          }
        } catch {
          // nothing to release
        }
      };
      window.addEventListener("pagehide", onPageHide);
      const removePageHide = () => window.removeEventListener("pagehide", onPageHide);
      const prevRemove = removeListeners;
      removeListeners = () => {
        removePageHide();
        prevRemove?.();
      };

      /* ---------- debug hooks for tests ---------- */

      const snapshot = (): FerryState => ({
        ...simInstance.getHud(),
        diagnostics: worldInstance.diagnostics(),
        pools: worldInstance.poolStats(),
        muted: mutedRef.current,
        lang: langRef.current,
        canvas: { w: canvas?.clientWidth ?? 0, h: canvas?.clientHeight ?? 0 },
        boatScreen: worldInstance.boatScreen(),
        berthScreen: worldInstance.berthScreen(),
        zoneColor: worldInstance.zoneColorHex(),
        hornCount: simInstance.hornCount,
        fixedSteps: simInstance.fixedSteps,
        night: Number(worldInstance.night.toFixed(3)),
        drift: simInstance.drift(),
      });
      const tick = (dt: number) => {
        elapsedRef.current += dt;
        if (simInstance.phase === "playing") simInstance.step(dt);
        handleEvents(simInstance.drainEvents());
        worldInstance.sync(simInstance, dt, elapsedRef.current, false);
      };
      const afterTicks = () => {
        worldInstance.render();
        audio?.setEngine(simInstance.throttle === 0 ? -0.6 : (simInstance.throttle - 1) / 3, simInstance.boat.speed);
        pushHud(simInstance, true);
      };
      const advance = (seconds: number): FerryState => {
        let left = Math.max(0, seconds);
        let stepped = 0;
        let guard = 0;
        while (left > 1e-9 && guard < 12000) {
          const dt = Math.min(1 / 60, left);
          tick(dt);
          left -= dt;
          stepped += 1;
          guard += 1;
        }
        if (stepped > 0) afterTicks();
        return snapshot();
      };
      const radarData = (): RadarData => buildRadar(simInstance);

      debugWindow().__ferry = {
        get ready() {
          return readyRef.current;
        },
        getState: snapshot,
        start: (routeId?: RouteId) => {
          startGame(routeId);
          return snapshot();
        },
        retry: () => {
          retryGame();
          return snapshot();
        },
        continueLeg: () => {
          const ok = simInstance.continueLeg();
          if (ok) {
            handleEvents(simInstance.drainEvents());
            worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
            pushHud(simInstance, true);
          }
          return { ok, state: snapshot() };
        },
        home: () => {
          goHome();
          return snapshot();
        },
        selectRoute: (id: RouteId) => {
          selectRoute(id);
          return snapshot();
        },
        pause: () => {
          simInstance.pause();
          pushHud(simInstance, true);
          return snapshot();
        },
        resume: () => {
          resumeGame();
          return snapshot();
        },
        togglePause,
        setThrottle: (n: number) => {
          simInstance.setThrottle(Math.max(THROTTLE_MIN, Math.min(THROTTLE_MAX, n)));
          handleEvents(simInstance.drainEvents());
          worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
          pushHud(simInstance, true);
          return snapshot();
        },
        stepThrottle: (dir: 1 | -1) => {
          stepThrottle(dir);
          return snapshot();
        },
        setRudder: (v: number) => {
          simInstance.setRudder(v);
          pushHud(simInstance, true);
          return snapshot();
        },
        horn: () => {
          const ok = simInstance.blowHorn();
          if (ok) handleEvents(simInstance.drainEvents());
          pushHud(simInstance, true);
          return { ok, count: simInstance.hornCount };
        },
        advance,
        stepFrames: (n: number, dt = 1 / 60) => {
          const frames = Math.max(0, Math.min(12000, Math.floor(n)));
          for (let i = 0; i < frames; i += 1) tick(dt);
          if (frames > 0) afterTicks();
          return snapshot();
        },
        setBoat: (p: { x?: number; z?: number; heading?: number; speed?: number; yawRate?: number }) => {
          if (typeof p.x === "number") simInstance.boat.x = p.x;
          if (typeof p.z === "number") simInstance.boat.z = p.z;
          if (typeof p.heading === "number") simInstance.boat.heading = p.heading;
          if (typeof p.speed === "number") simInstance.boat.speed = p.speed;
          if (typeof p.yawRate === "number") simInstance.boat.yawRate = p.yawRate;
          simInstance.boat.rudder = 0;
          simInstance.setRudder(0);
          worldInstance.sync(simInstance, 1 / 60, elapsedRef.current, true);
          pushHud(simInstance, true);
          return snapshot();
        },
        setTimeLeft: (sec: number) => {
          simInstance.timeLeft = Math.max(0, sec);
          pushHud(simInstance, true);
          return snapshot();
        },
        clearBarges: () => {
          simInstance.barges = [];
          pushHud(simInstance, true);
          return snapshot();
        },
        setMuted: (m: boolean) => {
          mutedRef.current = m;
          setMutedState(m);
          audio?.setMuted(m);
          persist();
        },
        setLang: (l: Lang) => {
          langRef.current = l;
          setLangState(l);
          persist();
        },
        radarData,
        boatScreen: () => worldInstance.boatScreen(),
        berthScreen: () => worldInstance.berthScreen(),
        zoneColor: () => worldInstance.zoneColorHex(),
        loseContext: () => {
          const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
          const ext = (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context");
          if (!ext) return false;
          loseExt = ext;
          ext.loseContext();
          return true;
        },
        restoreContext: () => {
          if (!loseExt) return false;
          loseExt.restoreContext();
          return true;
        },
      };

      /* ---------- main loop ---------- */
      let last = performance.now();
      const frame = (now: number) => {
        if (cancelled) return;
        rafRef.id = requestAnimationFrame(frame);
        let dt = (now - last) / 1000;
        last = now;
        if (!Number.isFinite(dt) || dt < 0) dt = 0;
        dt = Math.min(dt, 0.05);
        elapsedRef.current += dt;
        if (simInstance.phase === "playing") simInstance.step(dt);
        handleEvents(simInstance.drainEvents());
        worldInstance.sync(simInstance, dt, elapsedRef.current, true);
        audio?.setEngine(simInstance.throttle === 0 ? -0.6 : (simInstance.throttle - 1) / 3, simInstance.boat.speed);
        pushHud(simInstance);
      };
      rafRef.id = requestAnimationFrame(frame);
    };

    void boot();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.id);
      for (const t of timers) window.clearTimeout(t);
      timers.clear();
      removeListeners?.();
      if (debugWindow().__ferry) delete debugWindow().__ferry;
      actionsRef.current = null;
      worldRef.current?.dispose();
      worldRef.current = null;
      simRef.current = null;
      audioRef.current?.dispose();
      audioRef.current = null;
      canvas?.remove();
      readyRef.current = false;
      setReady(false);
    };
  }, [persist, pushHud, toggleMute]);

  /* ---------- React-facing callbacks ---------- */
  const onStart = useCallback((id?: RouteId) => actionsRef.current?.start(id), []);
  const onSelectRoute = useCallback((id: RouteId) => {
    audioRef.current?.unlock();
    audioRef.current?.ui();
    actionsRef.current?.selectRoute(id);
  }, []);
  const onRetry = useCallback(() => actionsRef.current?.retry(), []);
  const onContinueLeg = useCallback(() => actionsRef.current?.continueLeg(), []);
  const onNext = useCallback(() => actionsRef.current?.next(), []);
  const onHome = useCallback(() => actionsRef.current?.home(), []);
  const onResume = useCallback(() => actionsRef.current?.resume(), []);
  const onTogglePause = useCallback(() => actionsRef.current?.togglePause(), []);
  const onCycleRoute = useCallback(() => actionsRef.current?.cycleRoute(), []);
  const onReset = useCallback(() => actionsRef.current?.retry(), []);
  const onThrottle = useCallback((n: number) => actionsRef.current?.setThrottle(n), []);
  const onRudder = useCallback((v: number) => actionsRef.current?.setRudder(v), []);
  const onHorn = useCallback(() => actionsRef.current?.horn(), []);

  const s = strings(lang);

  return (
    <main className="game-root" ref={holder} data-testid="game-root">
      {hud && (
        <Hud
          hud={hud}
          s={s}
          lang={lang}
          muted={muted}
          toasts={toasts}
          onToggleMute={toggleMute}
          onReset={onReset}
          onCycleRoute={onCycleRoute}
          onToggleLang={toggleLang}
          onTogglePause={onTogglePause}
          onThrottle={onThrottle}
          onRudder={onRudder}
          onHorn={onHorn}
          getRadar={() => {
            const sim = simRef.current;
            if (!sim) {
              return {
                x: 0,
                z: 0,
                heading: 0,
                barges: [],
                buoys: [],
                status: "far",
                berths: [],
                gates: [],
                police: null,
                alert: null,
                occupied: null,
                combo: 0,
              };
            }
            return buildRadar(sim);
          }}
        />
      )}
      {hud && (
        <Overlays
          hud={hud}
          s={s}
          lang={lang}
          selectedRoute={selectedRoute}
          records={records}
          onSelectRoute={onSelectRoute}
          onStart={onStart}
          onRetry={onRetry}
          onNext={onNext}
          onHome={onHome}
          onResume={onResume}
          onContinueLeg={onContinueLeg}
        />
      )}
      {(!ready || !hud) && (
        <div className={`loading-screen${error ? " error" : ""}`} data-testid="loading-screen">
          <div className="loading-art" aria-hidden="true">
            <svg viewBox="0 0 120 72" width="120" height="72">
              <g fill="none" stroke="#ffe7b6" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
                <path d="M12 44 h84 l-11 17 H25 Z" fill="#1c6e46" />
                <rect x="24" y="26" width="60" height="18" rx="3" fill="#f6f1e2" />
                <rect x="32" y="12" width="44" height="14" rx="3" fill="#fbf7ea" />
                <rect x="49" y="3" width="10" height="10" rx="2" fill="#f6f1e2" />
              </g>
              <path d="M4 69 q8 4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="#9fe4ff" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <p>{error ?? "天星小輪・準備啟航中…"}</p>
        </div>
      )}
    </main>
  );
}
