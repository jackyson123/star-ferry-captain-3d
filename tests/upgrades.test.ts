import { describe, expect, it } from "vitest";
import {
  BERTH_CENTRES,
  COMBO_WINDOW,
  COURTESY_BONUS,
  GATE_POINTS,
  YIELD_TIME,
} from "@/lib/game/constants";
import { ROUTES } from "@/lib/game/routes";
import {
  captainRank,
  comboMultiplier,
  combineLegResults,
  gatePoints,
  gradeDocking,
  attachBonus,
} from "@/lib/game/scoring";
import { GameSim } from "@/lib/game/simulation";
import { defaultRecord, sanitizeRecord } from "@/lib/game/storage";
import type { DockResult, GameEvent } from "@/lib/game/types";

const B1 = BERTH_CENTRES[0];
const B2 = BERTH_CENTRES[1];

function advance(sim: GameSim, seconds: number): void {
  const n = Math.ceil(seconds / (1 / 60));
  for (let i = 0; i < n; i += 1) sim.step(1 / 60);
}

/** Drop the ferry straight in front of a berth, slow and aimed north. */
function lineUp(sim: GameSim, x: number, over: { z?: number; speed?: number; heading?: number } = {}): void {
  sim.boat.x = x;
  sim.boat.z = over.z ?? -8.5;
  sim.boat.heading = over.heading ?? Math.PI;
  sim.boat.speed = over.speed ?? 0.3;
  sim.boat.yawRate = 0;
  sim.boat.rudder = 0;
  sim.rudderTarget = 0;
  sim.setThrottle(1);
}

function types(events: GameEvent[]): string[] {
  return events.map((e) => e.type);
}

/* ------------------------------------------------------------------ 1. horn yield */

describe("interactive horn yield", () => {
  it("an approaching barge yields to the horn, slows down and pays a courtesy bonus", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = sim.barges.slice(0, 1);
    // place the barge right beside the ferry's bow
    sim.barges[0].x = sim.boat.x + 5.5;
    sim.barges[0].z = sim.boat.z;
    sim.drainEvents();

    expect(sim.blowHorn()).toBe(true);
    const evs = sim.drainEvents();
    const courtesy = evs.find((e) => e.type === "courtesy");
    expect(courtesy).toBeTruthy();
    if (courtesy && courtesy.type === "courtesy") {
      expect(courtesy.target).toBe("barge");
      expect(courtesy.bonus).toBe(COURTESY_BONUS.barge);
    }
    expect(sim.barges[0].yielded).toBe(true);
    expect(sim.barges[0].yieldT).toBeCloseTo(YIELD_TIME.barge, 1);
    expect(sim.courtesyBonus).toBe(COURTESY_BONUS.barge);
    expect(sim.bonusScore).toBe(COURTESY_BONUS.barge);
    expect(sim.yieldFlash).toBeGreaterThan(0);
    expect(sim.getHud().courtesyBonus).toBe(COURTESY_BONUS.barge);

    // while yielding the barge crawls at 25 % speed
    const x0 = sim.barges[0].x;
    advance(sim, 1);
    const movedYielding = sim.barges[0].x - x0;
    expect(movedYielding).toBeLessThan(sim.barges[0].speed * 0.4);

    // the echo can be blown again, but the same barge does not pay twice
    advance(sim, 0.5);
    sim.drainEvents();
    expect(sim.blowHorn()).toBe(true);
    expect(types(sim.drainEvents()).includes("courtesy")).toBe(false);
    expect(sim.courtesyBonus).toBe(COURTESY_BONUS.barge);

    // after the yield time it gets back up to full speed
    advance(sim, YIELD_TIME.barge + 0.2);
    expect(sim.barges[0].yieldT).toBe(0);
    const x1 = sim.barges[0].x;
    advance(sim, 1);
    expect(sim.barges[0].x - x1).toBeGreaterThan(sim.barges[0].speed * 0.8);
  });

  it("does not pay out when the horn is blown far from any vessel", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [];
    sim.drainEvents();
    expect(sim.blowHorn()).toBe(true);
    expect(types(sim.drainEvents())).toEqual(["horn"]);
    expect(sim.courtesyBonus).toBe(0);
    expect(sim.bonusScore).toBe(0);
  });

  it("the crossing marine police launch also yields to the horn for +500", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    sim.start();
    sim.barges = [];
    // park the ferry in the south-west corner while the clock runs to the police launch
    sim.boat.x = -9;
    sim.boat.z = 11;
    sim.boat.heading = Math.PI / 2;
    sim.boat.speed = 0;
    sim.setThrottle(1);
    // wanchai police fires at t = 22 s
    advance(sim, 22.3);
    const p = sim.police!;
    expect(p).toBeTruthy();
    expect(p.active).toBe(true);
    expect(p.z).toBe(1.0);
    expect(p.dir).toBe(1);
    // put the ferry in the launch's path, out of the buoy lanes
    sim.boat.x = sim.police!.x + 4;
    sim.boat.z = 1.0;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.boat.yawRate = 0;
    sim.setThrottle(1);
    sim.horn = 0;
    sim.drainEvents();
    expect(Math.hypot(sim.police!.x - sim.boat.x, sim.police!.z - sim.boat.z)).toBeLessThanOrEqual(7.5);

    expect(sim.blowHorn()).toBe(true);
    const courtesy = sim.drainEvents().find((e) => e.type === "courtesy");
    expect(courtesy).toBeTruthy();
    if (courtesy && courtesy.type === "courtesy") {
      expect(courtesy.target).toBe("police");
      expect(courtesy.bonus).toBe(COURTESY_BONUS.police);
    }
    expect(sim.courtesyBonus).toBe(COURTESY_BONUS.police);
    expect(sim.police!.yielded).toBe(true);
    // yielded launch moves at a quarter of its speed
    const x0 = sim.police!.x;
    advance(sim, 0.5);
    expect(sim.police!.x - x0).toBeLessThan(2.8 * 0.5 * 0.4);
  });

  it("courtesy bonus carries into the docking result score", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [{ ...sim.barges[0], x: sim.boat.x + 5.5, z: sim.boat.z }];
    sim.blowHorn();
    sim.drainEvents();
    advance(sim, 0.6);
    sim.barges = [];
    lineUp(sim, B1, { z: -8.7, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    const res = sim.result!;
    expect(res.grade).toBe("perfect");
    expect(res.courtesyBonus).toBe(COURTESY_BONUS.barge);
    expect(res.bonus).toBeGreaterThanOrEqual(COURTESY_BONUS.barge);
    expect(res.score).toBe(res.base + res.timeBonus + res.precisionBonus + res.bonus);
  });
});

/* ------------------------------------------------------------------ 2. dual berths */

describe("dual berths and occupied-berth avoidance", () => {
  it("exposes both berths side by side and marks the occupied one per route", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    let h = sim.getHud();
    expect(h.berths).toHaveLength(2);
    expect(h.occupiedBerth).toBe(0);
    expect(h.berths[0]).toMatchObject({ index: 0, x: B1, occupied: true, open: false, target: false });
    expect(h.berths[1]).toMatchObject({ index: 1, x: B2, occupied: false, open: true, target: true });
    expect(h.targetBerth).toBe(1);
    expect(h.targetBerthX).toBeCloseTo(B2, 6);

    sim.selectRoute("night");
    h = sim.getHud();
    expect(h.occupiedBerth).toBe(1);
    expect(h.targetBerth).toBe(0);
    expect(h.targetBerthX).toBeCloseTo(B1, 6);

    sim.selectRoute("central");
    h = sim.getHud();
    expect(h.occupiedBerth).toBeNull();
    expect(h.berths.every((b) => b.open)).toBe(true);
    // both open: the HUD aims for the berth nearest the bow
    sim.boat.x = 5;
    sim.boat.z = 4;
    sim.boat.heading = Math.PI;
    expect(sim.targetBerthIndex()).toBe(1);
    sim.boat.x = -5;
    expect(sim.targetBerthIndex()).toBe(0);
  });

  it("docks into the open berth when the other one is occupied (wanchai → berth 2)", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    sim.start();
    sim.barges = [];
    lineUp(sim, B2, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    expect(sim.result!.grade).toBe("perfect");
    expect(sim.result!.offset).toBeLessThan(0.2);
  });

  it("colliding with the docked ferry in the occupied berth fails with 'occupied'", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    sim.start();
    sim.barges = [];
    lineUp(sim, B1, { z: -3.0, speed: 1.0 });
    sim.setThrottle(2);
    const events: GameEvent[] = [];
    for (let i = 0; i < 400 && sim.phase === "playing"; i += 1) {
      sim.step(1 / 60);
      events.push(...sim.drainEvents());
    }
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("occupied");
    expect(types(events)).toContain("occupied");
    expect(sim.getHud().failReason).toBe("occupied");
  });

  it("the night gale route docks at berth 1 while berth 2 is taken", () => {
    const sim = new GameSim();
    sim.selectRoute("night");
    sim.start();
    sim.barges = [];
    lineUp(sim, B2, { z: -4.0, speed: 0.9 });
    sim.boat.heading = Math.PI;
    for (let i = 0; i < 400 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("occupied");

    sim.start();
    sim.barges = [];
    lineUp(sim, B1, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    expect(sim.result!.grade).toBe("perfect");
  });

  it("a bow over the central pontoon is an offset approach, not a dock", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [];
    lineUp(sim, 0, { z: -6, speed: 0.3 });
    expect(sim.approachStatus()).toBe("offset");
  });
});

/* ------------------------------------------------------------------ 3. gates, gusts, police launch */

describe("harbour channel gates and combo", () => {
  it("collects gates on the route, chains the combo and pays scaled points", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [];
    expect(sim.gates).toHaveLength(2);
    sim.drainEvents();

    // fly through gate 0
    const g0 = sim.gates[0];
    sim.boat.x = g0.x;
    sim.boat.z = g0.z;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.setThrottle(1);
    sim.step(1 / 60);
    const evs = sim.drainEvents();
    let gateEv = evs.find((e) => e.type === "gate");
    expect(gateEv).toBeTruthy();
    if (gateEv && gateEv.type === "gate") {
      expect(gateEv.id).toBe(0);
      expect(gateEv.combo).toBe(1);
      expect(gateEv.points).toBe(GATE_POINTS);
    }
    expect(sim.gates[0].collected).toBe(true);
    expect(sim.combo).toBe(1);
    expect(sim.comboT).toBeCloseTo(COMBO_WINDOW, 1);
    expect(sim.gateBonus).toBe(250);
    expect(sim.bonusScore).toBe(250);
    expect(sim.getHud().gatesCollected).toBe(1);

    // a third gate added mid-route keeps chaining: ×1.5 then ×2
    sim.gates.push({ id: 2, x: -3.0, z: -7.8, radius: 1.2, collected: false, collectedAt: 0 });
    const g1 = sim.gates[1];
    sim.boat.x = g1.x;
    sim.boat.z = g1.z;
    sim.step(1 / 60);
    gateEv = sim.drainEvents().find((e) => e.type === "gate");
    expect(gateEv && gateEv.type === "gate" ? gateEv.combo : 0).toBe(2);
    expect(sim.bonusScore).toBe(250 + 375);

    const g2 = sim.gates[2];
    sim.boat.x = g2.x;
    sim.boat.z = g2.z;
    sim.step(1 / 60);
    gateEv = sim.drainEvents().find((e) => e.type === "gate");
    expect(gateEv && gateEv.type === "gate" ? gateEv.combo : 0).toBe(3);
    expect(gateEv && gateEv.type === "gate" ? gateEv.points : 0).toBe(500);
    expect(sim.bestCombo).toBe(3);
    expect(sim.gateBonus).toBe(250 + 375 + 500);

    // a collected gate never pays twice
    sim.boat.x = g0.x;
    sim.boat.z = g0.z;
    sim.step(1 / 60);
    expect(sim.drainEvents().filter((e) => e.type === "gate")).toHaveLength(0);
  });

  it("the combo chain expires after COMBO_WINDOW seconds", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [];
    const g0 = sim.gates[0];
    sim.boat.x = g0.x;
    sim.boat.z = g0.z;
    sim.boat.speed = 0;
    sim.setThrottle(1);
    sim.step(1 / 60);
    expect(sim.combo).toBe(1);
    // park far away to avoid collecting gate 1
    sim.boat.x = 10;
    sim.boat.z = 11;
    sim.boat.heading = Math.PI / 2;
    advance(sim, COMBO_WINDOW + 0.5);
    expect(sim.combo).toBe(0);
    expect(sim.comboT).toBe(0);
    // collecting the next gate after expiry restarts the chain at ×1
    const g1 = sim.gates[1];
    sim.boat.x = g1.x;
    sim.boat.z = g1.z;
    sim.step(1 / 60);
    const ev = sim.drainEvents().find((e) => e.type === "gate");
    expect(ev && ev.type === "gate" ? ev.combo : 0).toBe(1);
    expect(sim.gateBonus).toBe(GATE_POINTS * 2);
  });

  it("comboMultiplier and gatePoints scale 1 → 1.5 → 2 → 3", () => {
    expect(comboMultiplier(0)).toBe(0);
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(2)).toBe(1.5);
    expect(comboMultiplier(3)).toBe(2);
    expect(comboMultiplier(4)).toBe(3);
    expect(comboMultiplier(12)).toBe(3);
    expect(gatePoints(1)).toBe(250);
    expect(gatePoints(2)).toBe(375);
    expect(gatePoints(3)).toBe(500);
    expect(gatePoints(4)).toBe(750);
    expect(gatePoints(9)).toBe(750);
  });

  it("gate bonus is included in the final docking score", () => {
    const sim = new GameSim();
    sim.start("central");
    sim.barges = [];
    const g0 = sim.gates[0];
    sim.boat.x = g0.x;
    sim.boat.z = g0.z;
    sim.step(1 / 60);
    // approach from the south so gate 1 on the final approach chains too
    lineUp(sim, B1, { z: -2.0, speed: 0.3 });
    sim.setThrottle(2);
    for (let i = 0; i < 1500 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    const res = sim.result!;
    expect(res.gateBonus).toBe(250 + 375);
    expect(res.gatesHit).toBe(2);
    expect(res.bestCombo).toBe(2);
    expect(res.bonus).toBe(625);
    expect(res.score).toBe(res.base + res.timeBonus + res.precisionBonus + 625);
  });
});

describe("dynamic wind gusts and marine police launch", () => {
  it("warns on the radar before a gust, blows harder during it and calms afterwards", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai"); // gust at t = 13 s, warn 3 s, wind (-0.28, 0.03) for 5 s
    sim.start();
    sim.barges = [];
    // park the ferry in open water, STOP
    sim.boat.x = 0;
    sim.boat.z = 8.5;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.setThrottle(1);

    advance(sim, 9.6);
    expect(sim.alert).toBeNull();
    expect(sim.gustWind).toBeNull();

    advance(sim, 0.7); // ≈ 10.3 s → inside the 3 s warning window
    expect(sim.alert).toBe("gust");
    expect(sim.gustT).toBe(0);
    expect(types(sim.drainEvents())).toContain("alert");
    const baseDrift = sim.drift();
    expect(baseDrift.x).toBeCloseTo(ROUTES.wanchai.wind.x + ROUTES.wanchai.current.x, 6);

    advance(sim, 2.9); // ≈ 13.2 s → gust is blowing
    expect(sim.gustWind).not.toBeNull();
    expect(sim.gustT).toBeGreaterThan(3.5);
    expect(sim.drift().x).toBeCloseTo(baseDrift.x - 0.28, 6);
    expect(sim.gustKnots()).toBeGreaterThan(25);
    const hud = sim.getHud();
    expect(hud.alert).toBe("gust");
    expect(hud.gustWind?.x).toBeCloseTo(-0.28, 6);

    // a stopped ferry really drifts at the stronger gust speed
    sim.boat.x = 0;
    sim.boat.z = 9.5;
    sim.boat.speed = 0;
    const x0 = sim.boat.x;
    advance(sim, 0.5);
    expect((sim.boat.x - x0) / 0.5).toBeCloseTo(baseDrift.x - 0.28, 1);

    // after the 5 s duration the gust is gone and the base drift is back
    advance(sim, 4.6);
    expect(sim.gustWind).toBeNull();
    expect(sim.gustT).toBe(0);
    expect(sim.drift().x).toBeCloseTo(baseDrift.x, 6);
  });

  it("the marine police launch is announced, crosses the harbour fast and can be hit", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai"); // police at t = 22 s, lane z = 1.0, +x at 2.8 u/s
    sim.start();
    sim.barges = [];
    sim.boat.x = -10;
    sim.boat.z = 10.5;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.setThrottle(1);

    advance(sim, 18.7); // warn starts at 19 s
    expect(sim.police).toBeNull();
    sim.drainEvents();
    advance(sim, 0.5);
    expect(sim.alert).toBe("police");
    expect(types(sim.drainEvents())).toContain("alert");

    advance(sim, 2.9); // ≈ 22.1 s → launch has entered the basin
    const p = sim.police!;
    expect(p).toBeTruthy();
    expect(p.active).toBe(true);
    expect(p.z).toBe(1.0);
    expect(p.dir).toBe(1);
    expect(p.x).toBeLessThan(-13);
    const px0 = p.x;
    advance(sim, 1);
    expect(sim.police!.x - px0).toBeCloseTo(2.8, 1);

    // put the ferry right in the launch's path → police collision
    const q = sim.police!;
    sim.boat.x = q.x + 2.2;
    sim.boat.z = q.z;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.boat.yawRate = 0;
    sim.setThrottle(1);
    const events: GameEvent[] = [];
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) {
      sim.step(1 / 60);
      events.push(...sim.drainEvents());
    }
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("police");
    expect(types(events)).toContain("police");
  });

  it("events reset when a run or leg restarts", () => {
    const sim = new GameSim();
    sim.selectRoute("wanchai");
    sim.start();
    sim.barges = [];
    sim.boat.x = -10;
    sim.boat.z = 11;
    sim.boat.heading = Math.PI;
    sim.boat.speed = 0;
    sim.setThrottle(1);
    advance(sim, 23);
    expect(sim.police).not.toBeNull();
    expect(sim.gustT >= 0).toBe(true);
    sim.retry();
    expect(sim.police).toBeNull();
    expect(sim.gustWind).toBeNull();
    expect(sim.police).toBeNull();
    expect(sim.elapsed).toBe(0);
  });
});

/* ------------------------------------------------------------------ 4. shuttle challenge + captain ranks */

describe("multi-pier shuttle challenge", () => {
  it("route 4 is a two-leg shuttle with per-leg berths and starts", () => {
    const r = ROUTES.shuttle;
    expect(r.legs).toBe(2);
    expect(r.starts).toHaveLength(2);
    expect(r.legOccupied).toEqual([0, 1]);
    const sim = new GameSim();
    sim.selectRoute("shuttle");
    expect(sim.getHud().legs).toBe(2);
    expect(sim.getHud().leg).toBe(0);
    expect(sim.occupied).toBe(0);
    expect(sim.getHud().targetBerthX).toBeCloseTo(B2, 6);
    expect(Object.keys(defaultRecord().bestByRoute)).toContain("shuttle");
  });

  it("docking leg 1 pauses on the leg card, then leg 2 docks for a combined score", () => {
    const sim = new GameSim();
    sim.selectRoute("shuttle");
    sim.start();
    sim.barges = [];
    expect(sim.boat.x).toBe(ROUTES.shuttle.starts[0].x);

    lineUp(sim, B2, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("leg");
    expect(sim.leg).toBe(0);
    expect(sim.legResults).toHaveLength(1);
    expect(sim.legResults[0].grade).toBe("perfect");
    const leg1 = sim.legResults[0];
    expect(sim.result!.score).toBe(leg1.score);
    const evs = sim.drainEvents();
    expect(types(evs)).toContain("legComplete");
    expect(types(evs)).not.toContain("docked");
    // best record not written until the whole shuttle is done
    expect(sim.bestByRoute.shuttle.score).toBe(0);
    // nothing simulates while the leg card waits
    const t = sim.timeLeft;
    advance(sim, 1);
    expect(sim.timeLeft).toBe(t);
    expect(sim.continueLeg()).toBe(true);
    expect(sim.phase).toBe("playing");
    expect(sim.leg).toBe(1);
    expect(sim.occupied).toBe(1);
    expect(sim.getHud().targetBerthX).toBeCloseTo(B1, 6);
    expect(sim.boat.x).toBe(ROUTES.shuttle.starts[1].x);
    expect(sim.timeLeft).toBe(ROUTES.shuttle.timeLimit);
    expect(sim.gates.every((g) => !g.collected)).toBe(true);
    expect(sim.continueLeg()).toBe(false); // not on the leg card any more

    sim.barges = [];
    lineUp(sim, B1, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    const res = sim.result!;
    expect(res.legs).toHaveLength(2);
    expect(res.score).toBe(res.legs![0].score + res.legs![1].score);
    expect(res.stars).toBe(Math.min(res.legs![0].stars, res.legs![1].stars));
    expect(res.grade).toBe("perfect");
    expect(sim.bestByRoute.shuttle).toEqual({ score: res.score, stars: res.stars });
    expect(sim.bestByRoute.shuttle.score).toBeGreaterThan(leg1.score);
  });

  it("a weaker second leg gives the combined result the lower star rating", () => {
    const a = attachBonus(gradeDocking({ speed: 0.3, angleDeg: 2, offset: 0.3, timeLeft: 60 }), {
      courtesyBonus: 300,
      gateBonus: 250,
      gatesHit: 1,
      bestCombo: 1,
    });
    const b = attachBonus(gradeDocking({ speed: 0.8, angleDeg: 8, offset: 1.2, timeLeft: 30 }), {
      courtesyBonus: 0,
      gateBonus: 375,
      gatesHit: 2,
      bestCombo: 2,
    });
    expect(a.stars).toBe(3);
    expect(b.stars).toBe(2);
    const combined = combineLegResults([a, b]);
    expect(combined.stars).toBe(2);
    expect(combined.grade).toBe("gentle");
    expect(combined.score).toBe(a.score + b.score);
    expect(combined.base).toBe(a.base + b.base);
    expect(combined.bonus).toBe(a.bonus + b.bonus);
    expect(combined.gatesHit).toBe(3);
    expect(combined.bestCombo).toBe(2);
    expect(combined.legs).toHaveLength(2);
  });

  it("a failed second leg fails the whole shuttle and keeps the old record", () => {
    const sim = new GameSim();
    sim.selectRoute("shuttle");
    sim.start();
    sim.barges = [];
    lineUp(sim, B2, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("leg");
    sim.continueLeg();
    sim.barges = [];
    sim.timeLeft = 0.3;
    sim.boat.x = -9.5;
    sim.boat.z = 11;
    sim.boat.heading = Math.PI / 2;
    sim.boat.speed = 0;
    sim.setThrottle(1);
    advance(sim, 1);
    expect(sim.phase).toBe("failed");
    expect(sim.failReason).toBe("timeout");
    expect(sim.bestByRoute.shuttle.score).toBe(0);
  });
});

describe("captain rank progression", () => {
  it("maps total stars onto the four ranks with progress to the next one", () => {
    const r0 = captainRank(0);
    expect(r0.id).toBe("cadet");
    expect(r0.name).toBe("見習水手");
    expect(r0.index).toBe(0);
    expect(r0.nextName).toBe("維港二副");
    expect(r0.progress).toBe(0);

    const r1 = captainRank(3);
    expect(r1.name).toBe("維港二副");
    expect(r1.index).toBe(1);
    expect(r1.nextStars).toBe(6);

    const r2 = captainRank(6);
    expect(r2.name).toBe("維港老船長");
    expect(r2.index).toBe(2);
    expect(captainRank(9).index).toBe(2);

    const r3 = captainRank(10);
    expect(r3.name).toBe("神級舵手");
    expect(r3.index).toBe(3);
    expect(r3.nextStars).toBeNull();
    expect(r3.progress).toBe(1);
    expect(captainRank(12).index).toBe(3);
    expect(captainRank(4.9).progress).toBeCloseTo((4 - 3) / 3, 6);
    expect(captainRank(-3).index).toBe(0);
    expect(captainRank(Number.NaN).index).toBe(0);
  });

  it("derives total stars from the best-of-each-route record and shows the rank on the HUD", () => {
    const rec = defaultRecord();
    rec.bestByRoute.central = { score: 12000, stars: 3 };
    rec.bestByRoute.wanchai = { score: 9000, stars: 2 };
    rec.bestByRoute.night = { score: 5000, stars: 1 };
    rec.bestByRoute.shuttle = { score: 20000, stars: 2 };
    const clean = sanitizeRecord(rec);
    expect(clean.totalStars).toBe(8);
    const sim = new GameSim({ record: clean });
    const h = sim.getHud();
    expect(h.totalStars).toBe(8);
    expect(h.rankIndex).toBe(2);
    expect(h.prevRankIndex).toBe(2);
  });

  it("promotes the rank when a new docking pushes total stars over a threshold", () => {
    const rec = defaultRecord();
    rec.bestByRoute.central = { score: 5000, stars: 2 };
    const sim = new GameSim({ record: rec });
    expect(sim.getHud().rankIndex).toBe(0);
    sim.start("central");
    sim.barges = [];
    lineUp(sim, B1, { z: -8.6, speed: 0.3 });
    for (let i = 0; i < 300 && sim.phase === "playing"; i += 1) sim.step(1 / 60);
    expect(sim.phase).toBe("docked");
    expect(sim.result!.stars).toBe(3);
    const h = sim.getHud();
    expect(h.totalStars).toBe(3);
    expect(h.prevRankIndex).toBe(0);
    expect(h.rankIndex).toBe(1);
  });

  it("sanitizeRecord fills the new shuttle route and recomputes totalStars", () => {
    const clean = sanitizeRecord({ bestByRoute: { central: { score: 100, stars: 3 }, shuttle: { score: 500, stars: 2 } } });
    expect(clean.bestByRoute.shuttle).toEqual({ score: 500, stars: 2 });
    expect(clean.bestByRoute.wanchai).toEqual({ score: 0, stars: 0 });
    expect(clean.totalStars).toBe(5);
    const junk = sanitizeRecord({ bestByRoute: { shuttle: { score: -1, stars: 99 } } });
    expect(junk.bestByRoute.shuttle).toEqual({ score: 0, stars: 3 });
  });

  it("attachBonus keeps grade/stars and adds the bonus to the score", () => {
    const base = gradeDocking({ speed: 0.2, angleDeg: 1, offset: 0.2, timeLeft: 40 });
    const withBonus = attachBonus(base, { courtesyBonus: 300, gateBonus: 250, gatesHit: 1, bestCombo: 1 });
    expect(withBonus.grade).toBe(base.grade);
    expect(withBonus.stars).toBe(base.stars);
    expect(withBonus.bonus).toBe(550);
    expect(withBonus.score).toBe(base.score + 550);
    const typed: DockResult = withBonus;
    expect(typed.courtesyBonus).toBe(300);
  });
});
