import { expect, test } from "@playwright/test";
import { boot, collectErrors, startRoute, state, stepFrames } from "./helpers";

test.describe("long-run stability", () => {
  test("a simulated 90-second cruise does not leak geometries, textures or particles", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "heavy soak runs on desktop / tablet");
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");

    const first = await page.evaluate(() => {
      const api = window.__ferry!;
      api.clearBarges();
      api.setBoat({ x: -6, z: 6, heading: 2.32, speed: 1.2 });
      return api.getState();
    });
    const baseGeo = first.diagnostics.geometries;
    const baseTex = first.diagnostics.textures;
    const baseChildren = first.pools.sceneChildren;

    const last = await page.evaluate(() => {
      const api = window.__ferry!;
      let snap = api.getState();
      for (let i = 0; i < 60; i += 1) {
        api.setBoat({ x: -6, z: 6, heading: 2.32 + (i % 5) * 0.08, speed: 1.2 });
        api.setThrottle(i % 2 === 0 ? 4 : 3);
        api.setRudder(Math.sin(i * 1.1) * 0.5);
        snap = api.stepFrames(90, 1 / 60); // 1.5 s × 60 = 90 s of simulation
      }
      return snap;
    });
    expect(last.phase).toBe("playing");
    expect(last.diagnostics.geometries).toBe(baseGeo);
    expect(last.diagnostics.textures).toBe(baseTex);
    expect(last.pools.sceneChildren).toBe(baseChildren);
    expect(last.pools.foamActive).toBeLessThanOrEqual(300);
    expect(last.pools.smokeActive).toBeLessThanOrEqual(40);
    expect(last.diagnostics.calls).toBeLessThan(900);
    expect(last.diagnostics.contextLost).toBe(false);
    expect(errors).toEqual([]);
  });

  test("WebGL context loss is handled and the scene restores", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    const lost = await page.evaluate(() => window.__ferry!.loseContext());
    expect(lost).toBe(true);
    await expect.poll(async () => (await state(page)).diagnostics.contextLost).toBe(true);
    const restored = await page.evaluate(() => window.__ferry!.restoreContext());
    expect(restored).toBe(true);
    await expect.poll(async () => (await state(page)).diagnostics.contextLost, { timeout: 15_000 }).toBe(false);
    const s = await stepFrames(page, 30, 1 / 60);
    expect(s.diagnostics.restores).toBeGreaterThanOrEqual(1);
    expect(s.phase).toBe("playing");
    expect(s.diagnostics.calls).toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });

  test("restarting and switching routes repeatedly leaks nothing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "restart loop runs on desktop / tablet");
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");

    // warm up: one full cycle through all 4 routes brings GPU resources to steady state
    for (let i = 0; i < 4; i += 1) {
      await page.evaluate((n) => {
        const api = window.__ferry!;
        api.selectRoute(["central", "wanchai", "night", "shuttle"][n % 4]);
        api.retry();
        api.stepFrames(30, 1 / 60);
      }, i);
    }
    await page.evaluate(() => window.__ferry!.start("central"));
    const base = await stepFrames(page, 20, 1 / 60);

    for (let i = 0; i < 12; i += 1) {
      await page.evaluate((n) => {
        const api = window.__ferry!;
        const routes = ["central", "wanchai", "night", "shuttle"];
        api.selectRoute(routes[n % 4]);
        api.retry();
        api.stepFrames(30, 1 / 60);
      }, i);
    }
    await page.evaluate(() => {
      window.__ferry!.start("central");
    });
    const after = await stepFrames(page, 20, 1 / 60);
    expect(after.routeId).toBe("central");
    expect(after.pools.buoys).toBe(2);
    expect(after.pools.barges).toBe(1);
    expect(after.pools.gates).toBe(2);
    expect(after.pools.sceneChildren).toBe(base.pools.sceneChildren);
    expect(after.diagnostics.geometries).toBe(base.diagnostics.geometries);
    expect(Math.abs(after.diagnostics.textures - base.diagnostics.textures)).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test("rapid input spam keeps the simulation sane", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "wanchai");
    const res = await page.evaluate(() => {
      const api = window.__ferry!;
      api.clearBarges();
      let ok = 0;
      for (let i = 0; i < 120; i += 1) {
        if (i % 12 === 0) api.setBoat({ x: -5, z: 7, heading: 2.4, speed: 0.5 });
        api.setThrottle(i % 5);
        api.setRudder(((i % 7) - 3) / 3);
        if (api.horn().ok) ok += 1;
        api.stepFrames(6, 1 / 60);
      }
      return { ok, state: api.getState() };
    });
    expect(res.state.phase).toBe("playing");
    expect(res.ok).toBeGreaterThan(0);
    expect(res.ok).toBeLessThan(60);
    expect(Number.isFinite(res.state.x)).toBe(true);
    expect(Number.isFinite(res.state.heading)).toBe(true);
    expect(res.state.timeLeft).toBeGreaterThan(100);
    expect(errors).toEqual([]);
  });
});
