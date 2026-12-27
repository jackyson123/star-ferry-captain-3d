import { expect, test } from "@playwright/test";
import { autopilot, boot, collectErrors, overflow, press, startRoute, state, stepFrames } from "./helpers";

const B1 = -3.05;
const B2 = 3.05;

test.describe("v2 gameplay: horn yield, dual berths, gates, events, shuttle & ranks", () => {
  test("horn makes an approaching barge yield for a +300 courtesy bonus", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    // stand 3.2 units off the barge lane, right beside wherever the barge currently is
    const before = await page.evaluate(() => {
      const api = window.__ferry!;
      const b = api.radarData().barges[0];
      api.setBoat({ x: Math.max(-11, Math.min(11, b.x + 1)), z: b.z + 3.2, heading: Math.PI, speed: 0 });
      api.setThrottle(1);
      return api.radarData();
    });
    expect(before.barges).toHaveLength(1);
    expect(before.barges[0].yielding).toBe(false);

    await press(page, "horn-button", mobile);
    const s = await state(page);
    expect(s.phase).toBe("playing");
    expect(s.courtesyBonus).toBe(300);
    expect(s.hornCount).toBeGreaterThanOrEqual(1);
    expect(s.bonusScore).toBe(300);
    await expect(page.getByTestId("bonus-chip")).toContainText("+300");
    await expect(page.getByTestId("toast").first()).toContainText("鳴笛禮讓");

    const r1 = await page.evaluate(() => window.__ferry!.radarData());
    expect(r1.barges[0].yielding).toBe(true);
    // the yielded barge crawls at a quarter speed
    const s2 = await stepFrames(page, 60, 1 / 60);
    expect(s2.phase).toBe("playing");
    const r2 = await page.evaluate(() => window.__ferry!.radarData());
    expect(r2.barges[0].x - r1.barges[0].x).toBeLessThan(0.7 * 0.5);
    expect(r2.barges[0].x).toBeGreaterThan(r1.barges[0].x);

    // a second blast never pays the same barge twice
    await stepFrames(page, 60, 1 / 60);
    await page.evaluate(() => window.__ferry!.horn());
    expect((await state(page)).courtesyBonus).toBe(300);
    expect(errors).toEqual([]);
  });

  test("occupied berth: HUD and radar flag it, collision fails, the open berth docks", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const s0 = await startRoute(page, "wanchai");
    expect(s0.occupiedBerth).toBe(0);
    expect(s0.targetBerth).toBe(1);
    expect(s0.targetBerthX).toBeCloseTo(B2, 5);
    expect(s0.berths).toHaveLength(2);
    expect(s0.berths[0].occupied).toBe(true);
    expect(s0.berths[1].target).toBe(true);
    expect(s0.pools.occupied).toBe(true);
    await expect(page.getByTestId("berth-chip-0")).toHaveAttribute("data-occupied", "true");
    await expect(page.getByTestId("berth-chip-1")).toHaveAttribute("data-target", "true");
    await expect(page.getByTestId("radar")).toHaveAttribute("data-occupied", "0");
    await expect(page.getByTestId("radar")).toHaveAttribute("data-berths", "2");

    // sailing into the occupied berth collides with the docked ferry
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -3.05, z: -3.0, heading: Math.PI, speed: 1.0 });
      window.__ferry!.setThrottle(2);
      window.__ferry!.stepFrames(240, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "occupied");
    await expect(page.getByTestId("fail-title")).toContainText("停泊中");

    // retry and dock into the open berth 2
    await page.getByTestId("fail-retry-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: 3.05, z: -8.6, heading: Math.PI, speed: 0.3 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(200, 1 / 60);
    });
    await expect(page.getByTestId("result-overlay")).toBeVisible();
    const s1 = await state(page);
    expect(s1.result?.grade).toBe("perfect");
    expect(s1.phase).toBe("docked");
    expect(errors).toEqual([]);
  });

  test("channel gates chain a combo multiplier and pay bonus points", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const s0 = await startRoute(page, "central");
    expect(s0.gates).toHaveLength(2);
    expect(s0.pools.gates).toBe(2);
    await expect(page.getByTestId("gate-chip")).toHaveAttribute("data-collected", "0");
    await expect(page.getByTestId("gate-chip")).toHaveAttribute("data-total", "2");

    // fly through gate 0 → ×1, +250
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      const g = window.__ferry!.getState().gates[0];
      window.__ferry!.setBoat({ x: g.x, z: g.z, heading: Math.PI, speed: 0 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(2, 1 / 60);
    });
    let s = await state(page);
    expect(s.gatesCollected).toBe(1);
    expect(s.combo).toBe(1);
    expect(s.gateBonus).toBe(250);
    await expect(page.getByTestId("gate-chip")).toHaveAttribute("data-collected", "1");
    await expect(page.getByTestId("combo-chip")).toHaveAttribute("data-combo", "1");
    await expect(page.getByTestId("bonus-chip")).toContainText("+250");
    await expect(page.getByTestId("toast").first()).toContainText("光道光環");

    // chain through gate 1 within the window → ×1.5, +375
    await page.evaluate(() => {
      const g = window.__ferry!.getState().gates[1];
      window.__ferry!.setBoat({ x: g.x, z: g.z, heading: Math.PI, speed: 0 });
      window.__ferry!.stepFrames(2, 1 / 60);
    });
    s = await state(page);
    expect(s.gatesCollected).toBe(2);
    expect(s.combo).toBe(2);
    expect(s.bestCombo).toBe(2);
    expect(s.gateBonus).toBe(625);
    await expect(page.getByTestId("combo-chip")).toHaveAttribute("data-mult", "1.5");
    await expect(page.getByTestId("bonus-chip")).toContainText("+625");
    await expect(page.getByTestId("radar")).toHaveAttribute("data-gates", "0");
    expect(errors).toEqual([]);
  });

  test("gust warning, gust drift, police launch alert and horn yield on the launch", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "night");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -10.5, z: 11, heading: Math.PI / 2, speed: 0 });
      window.__ferry!.setThrottle(1);
    });
    // gust fires at 9 s with a 3 s warning → alert from 6 s
    let s = await page.evaluate(() => window.__ferry!.advance(7.0));
    await expect(page.getByTestId("alert-banner")).toBeVisible();
    await expect(page.getByTestId("alert-banner")).toHaveAttribute("data-alert", "gust");
    await expect(page.getByTestId("radar")).toHaveAttribute("data-alert", "gust");
    expect(s.alert).toBe("gust");
    expect(s.gustT).toBe(0);
    expect(s.gustWind).toBeNull();

    s = await page.evaluate(() => window.__ferry!.advance(3.0)); // t ≈ 10 s: gust blowing
    expect(s.gustT).toBeGreaterThan(2);
    expect(s.gustWind).not.toBeNull();
    expect(s.gustKnots).toBeGreaterThan(25);
    await expect(page.getByTestId("wind")).toHaveAttribute("data-gust", "true");
    await expect(page.getByTestId("alert-banner")).toHaveAttribute("data-alert", "gust");

    // police launch fires at 18 s with a 3 s warning → alert from 15 s
    s = await page.evaluate(() => window.__ferry!.advance(6.6)); // t ≈ 16.6 s
    expect(s.alert).toBe("police");
    await expect(page.getByTestId("alert-banner")).toHaveAttribute("data-alert", "police");
    s = await page.evaluate(() => window.__ferry!.advance(2.2)); // t ≈ 18.8 s: launch in the basin
    expect(s.police?.active).toBe(true);
    expect(s.pools.police).toBe(true);
    await expect(page.getByTestId("alert-banner")).toHaveAttribute("data-alert", "police");

    // sound the horn beside the launch → +500 courtesy and it slows down
    s = await page.evaluate(() => window.__ferry!.advance(1.6)); // t ≈ 20.4 s
    const p0 = s.police!;
    expect(p0.active).toBe(true);
    await page.evaluate(() => {
      const p = window.__ferry!.getState().police!;
      window.__ferry!.setBoat({ x: p.x + 4, z: p.z, heading: Math.PI, speed: 0 });
      window.__ferry!.setThrottle(1);
    });
    await press(page, "horn-button", mobile);
    s = await state(page);
    expect(s.courtesyBonus).toBeGreaterThanOrEqual(500);
    expect(s.police?.yielded).toBe(true);
    await expect(page.getByTestId("bonus-chip")).toContainText("+500");
    const px0 = s.police!.x;
    s = await stepFrames(page, 30, 1 / 60); // 0.5 s
    expect(Math.abs((s.police?.x ?? px0) - px0)).toBeLessThan(3.1 * 0.5 * 0.45);
    expect(errors).toEqual([]);
  });

  test("shuttle challenge: leg card, second leg, combined score and captain rank-up", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const s0 = await startRoute(page, "shuttle");
    expect(s0.legs).toBe(2);
    expect(s0.leg).toBe(0);
    expect(s0.occupiedBerth).toBe(0);
    expect(s0.targetBerthX).toBeCloseTo(B2, 5);
    await expect(page.getByTestId("leg-chip")).toContainText("第 1 程");

    // leg 1: dock at berth 2
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: 3.05, z: -8.6, heading: Math.PI, speed: 0.3 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(200, 1 / 60);
    });
    await expect(page.getByTestId("leg-overlay")).toBeVisible();
    let s = await state(page);
    expect(s.phase).toBe("leg");
    expect(s.legResults).toHaveLength(1);
    expect(s.result?.grade).toBe("perfect");
    const leg1Score = s.result!.score;
    await expect(page.getByTestId("leg-title")).toContainText("PERFECT KISS");

    await page.getByTestId("continue-leg-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    s = await state(page);
    expect(s.leg).toBe(1);
    expect(s.occupiedBerth).toBe(1);
    expect(s.targetBerthX).toBeCloseTo(B1, 5);
    await expect(page.getByTestId("leg-chip")).toContainText("第 2 程");

    // leg 2: dock at berth 1
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -3.05, z: -8.6, heading: Math.PI, speed: 0.3 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(200, 1 / 60);
    });
    await expect(page.getByTestId("result-overlay")).toBeVisible();
    s = await state(page);
    expect(s.phase).toBe("docked");
    expect(s.result?.legs).toHaveLength(2);
    expect(s.result!.score).toBe(leg1Score + s.result!.legs![1].score);
    expect(s.result!.stars).toBe(3);
    await expect(page.getByTestId("leg-breakdown")).toBeVisible();
    await expect(page.getByTestId("leg-score-0")).toContainText("第 1 程");
    await expect(page.getByTestId("leg-score-1")).toContainText("第 2 程");
    await expect(page.getByTestId("result-score")).toHaveText(s.result!.score.toLocaleString("en-US"));
    // 3 stars on the shuttle lifts the rank from 見習水手 (0) to 維港二副 (1)
    await expect(page.getByTestId("result-rank")).toHaveAttribute("data-rank", "1");
    await expect(page.getByTestId("rank-up")).toBeVisible();

    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("star-ferry-captain-3d:v1") ?? "{}"));
    expect(stored.bestByRoute.shuttle.score).toBe(s.result!.score);
    expect(stored.bestByRoute.shuttle.stars).toBe(3);
    expect(stored.totalStars).toBe(3);

    // back to the title: rank card + shuttle best are saved
    await page.getByTestId("result-home-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("title");
    await expect(page.getByTestId("rank-card")).toHaveAttribute("data-rank", "1");
    await expect(page.getByTestId("rank-name")).toHaveText("維港二副");
    await expect(page.getByTestId("route-best-shuttle")).toContainText("★ 3");
    expect(errors).toEqual([]);
  });
});

test.describe("v2 rendering pipeline: reflections, bloom, mist, rain", () => {
  test("post-processing is live on every viewport with 4 routes, rank card and no overflow", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    // title screen: 4 routes + captain rank card
    await expect(page.getByTestId("route-card-central")).toBeVisible();
    await expect(page.getByTestId("route-card-wanchai")).toBeVisible();
    await expect(page.getByTestId("route-card-night")).toBeVisible();
    await expect(page.getByTestId("route-card-shuttle")).toBeVisible();
    await expect(page.getByTestId("rank-card")).toBeVisible();
    await expect(page.getByTestId("rank-name")).toHaveText("見習水手");

    let s = await state(page);
    expect(s.diagnostics.reflection).toBe(true);
    expect(s.diagnostics.post).toBe(true);
    expect(s.diagnostics.passes).toBe(4);
    expect(s.diagnostics.bloom).toBeGreaterThan(0.1);
    expect(s.diagnostics.reflectionCalls).toBeGreaterThan(20);
    expect(s.diagnostics.calls).toBeGreaterThan(50);
    expect(s.diagnostics.triangles).toBeGreaterThan(15000);
    expect(s.diagnostics.gates).toBe(2);
    expect(s.pools.mistLayers).toBe(8);
    expect(s.totalStars).toBe(0);
    let ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);

    // central: light drizzle; night gale: heavy rain, more streaks, neon night blend
    await startRoute(page, "central");
    await page.evaluate(() => window.__ferry!.clearBarges());
    s = await stepFrames(page, 90, 1 / 60);
    expect(s.rain).toBeLessThan(0.3);
    expect(s.pools.rainActive).toBeGreaterThan(0);
    const drizzle = s.pools.rainActive;

    await startRoute(page, "night");
    await page.evaluate(() => window.__ferry!.clearBarges());
    s = await stepFrames(page, 90, 1 / 60);
    expect(s.rain).toBeGreaterThan(0.8);
    expect(s.pools.rainActive).toBeGreaterThan(drizzle);
    expect(s.night).toBeGreaterThan(0.05);

    // HUD fits the viewport on every project
    ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);
    const vp = page.viewportSize()!;
    for (const id of ["berth-row", "gate-chip", "rank-badge", "radar", "horn-button", "steering-wheel", "throttle-lever", "route-panel"]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.x, id).toBeGreaterThanOrEqual(-1);
      expect(box!.y, id).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width, id).toBeLessThanOrEqual(vp.width + 1);
      expect(box!.y + box!.height, id).toBeLessThanOrEqual(vp.height + 1);
    }
    expect(errors).toEqual([]);
  });

  test("autopilot sails both shuttle legs back to back", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "long autopilot run is desktop-only");
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "shuttle");
    const leg1 = await autopilot(page, 80, { clearBarges: true });
    expect(leg1.phase).toBe("leg");
    expect(["perfect", "gentle"]).toContain(leg1.grade);
    const cont = await page.evaluate(() => window.__ferry!.continueLeg());
    expect(cont.ok).toBe(true);
    expect(cont.state.phase).toBe("playing");
    const leg2 = await autopilot(page, 80, { clearBarges: true });
    const dbg = await state(page);
    expect(leg2.phase, JSON.stringify({ fail: leg2.failReason, t: leg2.t, x: leg2.x, z: leg2.z, timeLeft: leg2.timeLeft, courtesy: dbg.courtesyBonus, alert: dbg.alert })).toBe("docked");
    const s = await state(page);
    expect(s.result?.legs).toHaveLength(2);
    expect(["perfect", "gentle"]).toContain(s.result?.grade);
    expect(s.result!.score).toBeGreaterThan(10000);
    expect(errors).toEqual([]);
  });
});
