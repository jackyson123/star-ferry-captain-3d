import { describe, expect, it } from "vitest";
import { BERTH_CENTRES, BERTH_OUTER, DOCK_POINTS, PHYS_DT, PIER_FRONT_Z } from "@/lib/game/constants";
import { ROUTES } from "@/lib/game/routes";
import { GameSim } from "@/lib/game/simulation";
import { defaultRecord, sanitizeRecord, STORAGE_KEY } from "@/lib/game/storage";
import type { GameEvent, RouteId } from "@/lib/game/types";

function advance(sim: GameSim, seconds: number): void {
  const n = Math.ceil(seconds / (1 / 60));
  for (let i = 0; i < n; i += 1) sim.step(1 / 60);
}

/** Drop the ferry just short of the fender line, aimed straight at the berth. */
function placeOnApproach(sim: GameSim, over: { x?: number; z?: number; heading?: number; speed?: number } = {}): void {
  sim.boat.x = over.x ?? BERTH_CENTRES[0];
  sim.boat.z = over.z ?? -7.6;
  sim.boat.heading = over.heading ?? Math.PI;
  sim.boat.speed = over.speed ?? 0.4;
  sim.boat.yawRate = 0;
  sim.boat.rudder = 0;
  sim.rudderTarget = 0;
  sim.barges = [];
}

function types(events: GameEvent[]): string[] {
  return events.map((e) => e.type);
}

describe("lifecycle and HUD snapshot", () => {
  it("starts on the title screen with the Central route loaded", () => {
    const sim = new GameSim();
    expect(sim.phase).toBe("title");
    expect(sim.routeId).toBe("central");
    expect(sim.barges).toHaveLength(1);
    const h = sim.getHud();
    expect(h.timeLeft).toBe(ROUTES.central.timeLimit);
    expect(h.score).toBe(DOCK_POINTS.base.perfect + ROUTES.central.timeLimit * DOCK_POINTS.timePerSecond);
    expect(h.approach).toBe("far");
    expect(h.throttle).toBe(2);
    expect(h.bestScore).toBe(0);
  });

  it("start() resets the run, enters playing and queues a start event", () => {
    const sim = new GameSim();
    sim.start();
    expect(sim.phase).toBe("playing");
    expect(types(sim.drainEvents())).toEqual(["start"]);
    expect(sim.drainEvents()).toEqual([]);
    advance(sim, 1);
    expect(sim.elapsed).toBeCloseTo(1, 1);
    expect(sim.timeLeft).toBeCloseTo(ROUTES.central.timeLimit - 1, 1);
    expect(sim.boat.z).toBeLessThan(ROUTES.central.start.z - 0.1);
  });

  it("does not simulate anything outside the playing phase", () => {
    const sim = new GameSim();
    advance(sim, 2);
    expect(sim.elapsed).toBe(0);
    expect(sim.boat.z).toBe(ROUTES.central.start.z);

    sim.start();
    sim.pause();
    const z = sim.boat.z;
    advance(sim, 2);
    expect(sim.phase).toBe("paused");
    expect(sim.boat.z).toBe(z);
    sim.togglePause();
    expect(sim.phase).toBe("playing");
    advance(sim, 0.5);
    expect(sim.boat.z).not.toBe(z);
  });

  it("retry() restarts the same route and toTitle() clears the run", () => {
    const sim = new GameSim();
    sim.selectRoute("night");
    sim.start();
    advance(sim, 2);
    sim.retry();
    expect(sim.phase).toBe("playing");
    expect(sim.routeId).toBe("night");
    expect(sim.boat.x).toBe(ROUTES.night.start.x);
    expect(sim.timeLeft).toBe(ROUTES.night.timeLimit);
    sim.toTitle();
    expect(sim.phase).toBe("title");
  });

  it("selectRoute() loads barges, buoys and wind readouts per route", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    expect(sim.barges).toHaveLength(2);
    expect(sim.route.buoys.length).toBeGreaterThanOrEqual(2);
    expect(sim.knots()).toBeGreaterThan(25);
    sim.selectRoute("night");
    expect(sim.barges).toHaveLength(3);
    expect(sim.route.night).toBe(true);
    expect(sim.knots()).toBeGreaterThan(sim.bestByRoute ? 40 : 0);
    // mid-run route switch restarts on the new route and keeps playing
    sim.start();
    advance(sim, 1);
    sim.selectRoute("central");
    expect(sim.phase).toBe("playing");
    expect(sim.routeId).toBe("central");
    expect(sim.boat.x).toBe(ROUTES.central.start.x);
  });
});

describe("input: telegraph and horn", () => {
  it("throttle moves notch by notch within 0..4 and emits events only on change", () => {
    const sim = new GameSim();
    sim.drainEvents();
    expect(sim.throttleStep(1)).toBe(3);
    expect(sim.throttleStep(1)).toBe(4);
    expect(sim.throttleStep(1)).toBe(4);
    expect(sim.throttleStep(-1)).toBe(3);
    expect(sim.setThrottle(99)).toBe(4);
    expect(sim.setThrottle(-5)).toBe(0);
    expect(sim.setThrottle(0)).toBe(0);
    const evs = sim.drainEvents();
    expect(evs.every((e) => e.type === "throttle")).toBe(true);
    expect(evs.map((e) => (e.type === "throttle" ? e.notch : -1))).toEqual([3, 4, 3, 4, 0]);
  });

  it("horn sounds for HORN_TIME and cannot retrigger while echoing", () => {
    const sim = new GameSim();
    sim.start();
    expect(sim.blowHorn()).toBe(true);
    expect(sim.hornCount).toBe(1);
    expect(sim.horn).toBeGreaterThan(0.8);
    expect(sim.blowHorn()).toBe(false);
    expect(sim.hornCount).toBe(1);
    advance(sim, 0.5);
    expect(sim.blowHorn()).toBe(false);
    advance(sim, 0.6);
    expect(sim.blowHorn()).toBe(true);
    expect(sim.hornCount).toBe(2);
    expect(types(sim.drainEvents()).filter((t) => t === "horn")).toHaveLength(2);
  });

  it("horn is ignored while paused", () => {
    const sim = new GameSim();
    sim.start();
    sim.pause();
    expect(sim.blowHorn()).toBe(false);
  });
});

describe("docking evaluation", () => {
  it("docks with a Perfect Kiss when slow, centred and straight", () => {
    const sim = new GameSim();
    sim.start();
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -8.6, speed: 0.3 });
    sim.setThrottle(1);
    const events: GameEvent[] = [];
    for (let i = 0; i < 400 && sim.phase === "playing"; i += 1) {
      sim.step(1 / 60);
      events.push(...sim.drainEvents());
    }
    expect(sim.phase).toBe("docked");
    const res = sim.result!;
    expect(res.grade).toBe("perfect");
    expect(res.stars).toBe(3);
    expect(res.score).toBeGreaterThan(DOCK_POINTS.base.perfect);
    expect(sim.boat.speed).toBe(0);
    const dockedEv = events.find((e) => e.type === "docked");
    expect(dockedEv).toBeTruthy();
    if (dockedEv && dockedEv.type === "docked") expect(dockedEv.newBest).toBe(true);
    expect(sim.bestByRoute.central).toEqual({ score: res.score, stars: 3 });
    expect(sim.getHud().score).toBe(res.score);
    expect(sim.getHud().bestStars).toBe(3);
    expect(sim.progress()).toBeGreaterThan(0.95);
  });

  it("grades a firmer or crooked touch as Gentle / Hard / Crash", () => {
    const run = (speed: number, heading: number, x: number, throttle = 1, z = -8.2) => {
      const sim = new GameSim();
      sim.start();
      placeOnApproach(sim, { x, z, heading, speed });
      sim.setThrottle(throttle);
      for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
      return sim;
    };
    const gentle = run(0.8, Math.PI, BERTH_CENTRES[0] + 0.5, 2);
    expect(gentle.phase).toBe("docked");
    expect(gentle.result!.grade).toBe("gentle");
    expect(gentle.result!.stars).toBe(2);

    const hard = run(1.7, Math.PI, BERTH_CENTRES[0] + 0.5);
    expect(hard.phase).toBe("docked");
    expect(hard.result!.grade).toBe("hard");
    expect(hard.result!.stars).toBe(1);

    const crooked = run(0.6, Math.PI + 0.5, BERTH_CENTRES[0], 1, -8.4);
    expect(crooked.phase).toBe("failed");
    expect(crooked.failReason).toBe("crash");
    expect(crooked.result!.grade).toBe("crash");
    expect(crooked.result!.stars).toBe(0);
  });

  it("a crash at the fender line keeps the result for the failure card", () => {
    const sim = new GameSim();
    sim.start();
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -9, speed: 2.2 });
    sim.setThrottle(4);
    let sawCrash = false;
    let sawFailed = false;
    for (let i = 0; i < 200 && sim.phase === "playing"; i += 1) {
      sim.step(1 / 60);
      for (const e of sim.drainEvents()) {
        if (e.type === "crash") sawCrash = true;
        if (e.type === "failed" && e.reason === "crash") sawFailed = true;
      }
    }
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("crash");
    expect(sawCrash && sawFailed).toBe(true);
    expect(sim.bestByRoute.central.score).toBe(0);
  });

  it("keeps the better of two dockings in the route record", () => {
    const sim = new GameSim({ record: { ...defaultRecord(), bestByRoute: { ...defaultRecord().bestByRoute, central: { score: 999_999, stars: 3 } } } });
    sim.start();
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -8.6, speed: 0.3 });
    sim.setThrottle(1);
    advance(sim, 3);
    expect(sim.phase).toBe("docked");
    expect(sim.newBest).toBe(false);
    expect(sim.bestByRoute.central.score).toBe(999_999);
    expect(sim.bestByRoute.central.stars).toBe(3);

    // a better star rating is a new best even when the old score is lower
    const sim2 = new GameSim({ record: { ...defaultRecord(), bestByRoute: { ...defaultRecord().bestByRoute, central: { score: 100, stars: 1 } } } });
    sim2.start();
    placeOnApproach(sim2, { x: BERTH_CENTRES[0], z: -8.6, speed: 0.3 });
    sim2.setThrottle(1);
    advance(sim2, 3);
    expect(sim2.phase).toBe("docked");
    expect(sim2.newBest).toBe(true);
    expect(sim2.bestByRoute.central).toEqual({ score: sim2.result!.score, stars: 3 });
  });

  it("counts the bay offset: a bow outside the slot hits the pier instead of docking", () => {
    const sim = new GameSim();
    sim.start();
    placeOnApproach(sim, { x: BERTH_OUTER + 1.2, z: -8.2, speed: 0.4 });
    sim.setThrottle(1);
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("pier");
  });

  it("a low-speed touch just outside the perfect offset lands Gentle rather than Perfect", () => {
    const sim = new GameSim();
    sim.start();
    placeOnApproach(sim, { x: BERTH_CENTRES[0] + 2.0, z: -8.5, speed: 0.2 });
    sim.setThrottle(1);
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    expect(sim.result!.grade).toBe("gentle");
  });
});

describe("collisions and failure", () => {
  it("hitting the pier building fails with pier", () => {
    const sim = new GameSim();
    sim.start();
    sim.boat.x = BERTH_OUTER + 1.5;
    sim.boat.z = -7.0;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 1.2;
    sim.setThrottle(3);
    let sawPier = false;
    for (let i = 0; i < 400 && sim.phase === "playing"; i += 1) {
      sim.step(1 / 60);
      if (sim.drainEvents().some((e) => e.type === "pier")) sawPier = true;
    }
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("pier");
    expect(sawPier).toBe(true);
    expect(sim.getHud().score).toBe(0);
  });

  it("hitting a buoy fails with buoy", () => {
    const sim = new GameSim();
    sim.start();
    const buoy = ROUTES.central.buoys[0];
    sim.boat.x = buoy.x;
    sim.boat.z = buoy.z + 4;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 1;
    sim.setThrottle(2);
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("buoy");
  });

  it("running into a barge fails with barge", () => {
    const sim = new GameSim();
    sim.start();
    const b = sim.barges[0];
    sim.boat.x = b.x;
    sim.boat.z = b.z + 4.5;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 1.2;
    sim.setThrottle(3);
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("barge");
  });

  it("barges keep moving, wrap around and only move while playing", () => {
    const sim = new GameSim();
    sim.selectRoute("night");
    const x0 = sim.barges.map((b) => b.x);
    advance(sim, 1);
    expect(sim.barges.map((b) => b.x)).toEqual(x0);
    sim.start();
    const b0 = { ...sim.barges[0] };
    advance(sim, 1);
    expect(sim.barges[0].x).toBeGreaterThan(b0.x);
    // wrap: push it close to the right edge
    sim.barges[0].x = 15.4;
    sim.start();
    sim.barges[0].x = 15.4;
    advance(sim, 1);
    expect(sim.barges[0].x).toBeLessThan(0);
  });

  it("running out of time fails with timeout", () => {
    const sim = new GameSim();
    sim.start();
    // park far from everything and let the clock run down
    sim.timeLeft = 0.4;
    sim.setThrottle(1);
    for (let i = 0; i < 60 && sim.phase === "playing"; i += 1) {
      sim.boat.x = -10.5;
      sim.boat.z = 11;
      sim.boat.heading = Math.PI / 2;
      sim.boat.speed = 0;
      sim.step(1 / 60);
    }
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("timeout");
    expect(sim.timeLeft).toBe(0);
  });

  it("clamps the ferry inside the basin and emits a throttled boundary event", () => {
    const sim = new GameSim();
    sim.start();
    sim.barges = [];
    sim.boat.x = 11.3;
    sim.boat.z = 2;
    sim.boat.heading = Math.PI / 2; // due east into the edge
    sim.boat.speed = 1.2;
    sim.setThrottle(3);
    let boundary = 0;
    for (let i = 0; i < 60; i += 1) {
      sim.step(1 / 60);
      boundary += sim.drainEvents().filter((e) => e.type === "boundary").length;
    }
    expect(sim.boat.x).toBeLessThanOrEqual(11.4 + 1e-9);
    expect(sim.phase).toBe("playing");
    expect(boundary).toBe(1);
  });
});

describe("progress, approach status and HUD key", () => {
  it("progress runs from ~0 at the start to 1 at the berth", () => {
    const sim = new GameSim();
    const p0 = sim.progress();
    expect(p0).toBeGreaterThanOrEqual(0);
    expect(p0).toBeLessThan(0.15);
    sim.start();
    placeOnApproach(sim, { x: -0.4, z: -9, speed: 0.2 });
    expect(sim.progress()).toBeGreaterThan(0.9);
  });

  it("approach status reflects distance, offset, angle and speed", () => {
    const sim = new GameSim();
    sim.start();
    sim.barges = [];
    expect(sim.approachStatus()).toBe("far");
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -6, heading: Math.PI, speed: 0.3 });
    expect(sim.approachStatus()).toBe("ok");
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -6, heading: Math.PI, speed: 1.6 });
    expect(sim.approachStatus()).toBe("fast");
    placeOnApproach(sim, { x: BERTH_CENTRES[0], z: -6, heading: Math.PI + 0.6, speed: 0.3 });
    expect(sim.approachStatus()).toBe("angle");
    placeOnApproach(sim, { x: 0, z: -6, heading: Math.PI, speed: 0.3 });
    expect(sim.approachStatus()).toBe("offset");
  });

  it("hudKey changes when visible state changes", () => {
    const sim = new GameSim();
    const k0 = sim.hudKey();
    expect(sim.hudKey()).toBe(k0);
    sim.start();
    expect(sim.hudKey()).not.toBe(k0);
    sim.setThrottle(4);
    expect(sim.hudKey()).toContain("|4|");
    sim.selectRoute("night");
    expect(sim.hudKey()).toContain("night");
  });

  it("uses the fixed timestep (120 steps per simulated second)", () => {
    const sim = new GameSim();
    sim.start();
    sim.step(1 / 60);
    expect(sim.fixedSteps).toBe(2);
    expect(sim.fixedSteps * PHYS_DT).toBeCloseTo(1 / 60, 12);
  });

  it("is deterministic across two identical runs", () => {
    const run = () => {
      const sim = new GameSim();
      sim.selectRoute("wanchai");
      sim.start();
      const script: Array<[number, number]> = [
        [3, 0.1],
        [4, -0.4],
        [3, 0.7],
        [2, 0.2],
        [1, -0.1],
      ];
      for (const [thr, rud] of script) {
        sim.setThrottle(thr);
        sim.setRudder(rud);
        advance(sim, 1.5);
      }
      return JSON.stringify({ boat: sim.boat, barges: sim.barges, phase: sim.phase, t: sim.timeLeft });
    };
    expect(run()).toBe(run());
  });
});

describe("record storage helpers", () => {
  it("sanitizeRecord fills defaults, clamps stars and rejects junk", () => {
    const fresh = sanitizeRecord(null);
    expect(fresh.bestByRoute.central).toEqual({ score: 0, stars: 0 });
    expect(fresh.muted).toBe(false);
    expect(fresh.lang).toBe("tc");
    expect(STORAGE_KEY).toBe("star-ferry-captain-3d:v1");

    const cleaned = sanitizeRecord({
      bestByRoute: { central: { score: 12345.6, stars: 9 }, night: { score: -5, stars: -2 }, bogus: { score: 1, stars: 1 } },
      muted: true,
      lang: "en",
    });
    expect(cleaned.bestByRoute.central).toEqual({ score: 12346, stars: 3 });
    expect(cleaned.bestByRoute.night).toEqual({ score: 0, stars: 0 });
    expect(cleaned.bestByRoute.wanchai).toEqual({ score: 0, stars: 0 });
    expect(Object.keys(cleaned.bestByRoute).sort()).toEqual(["central", "night", "shuttle", "wanchai"]);
    expect(cleaned.muted).toBe(true);
    expect(cleaned.lang).toBe("en");
    expect(sanitizeRecord({ lang: "fr" }).lang).toBe("tc");
  });

  it("GameSim accepts a loaded record and exposes it without mutating the input", () => {
    const rec = defaultRecord();
    rec.bestByRoute.wanchai = { score: 8000, stars: 2 };
    const sim = new GameSim({ record: rec, routeId: "wanchai" as RouteId });
    expect(sim.routeId).toBe("wanchai");
    expect(sim.getHud().bestScore).toBe(8000);
    expect(sim.getHud().bestStars).toBe(2);
    expect(sim.boat.x).toBe(ROUTES.wanchai.start.x);
    // fender line sanity
    expect(PIER_FRONT_Z).toBeLessThan(-10);
  });
});
