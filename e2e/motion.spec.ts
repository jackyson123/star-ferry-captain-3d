import { expect, test } from "@playwright/test";
import { boot, collectErrors, overflow, startRoute, state, stepFrames } from "./helpers";

test.describe("rendering and motion", () => {
  test("the WebGL canvas draws the harbour and keeps updating", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => window.__ferry!.clearBarges());
    const a = await page.screenshot({ animations: "disabled" });
    await page.waitForTimeout(700);
    const b = await page.screenshot({ animations: "disabled" });
    expect(a.equals(b)).toBe(false);

    const s = await state(page);
    expect(s.diagnostics.width).toBe(page.viewportSize()!.width);
    expect(s.diagnostics.height).toBe(page.viewportSize()!.height);
    expect(s.diagnostics.calls).toBeGreaterThan(40);
    expect(s.diagnostics.triangles).toBeGreaterThan(2000);
    expect(s.diagnostics.contextLost).toBe(false);
    expect(s.pools.ferryVisible).toBe(true);
    expect(errors).toEqual([]);
  });

  test("the ferry moves, leaves a foam wake and puffs from the smokestack", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -5.2, z: 5.2, heading: 2.6, speed: 1.4 });
      window.__ferry!.setThrottle(4);
    });
    const s0 = await state(page);
    const s1 = await stepFrames(page, 60, 1 / 60);
    expect(s1.pools.foamActive).toBeGreaterThan(20);
    expect(s1.pools.smokeActive).toBeGreaterThanOrEqual(1);
    expect(s1.pools.foamActive).toBeLessThanOrEqual(300);
    expect(s1.pools.smokeActive).toBeLessThanOrEqual(40);
    expect(s1.pools.sceneChildren).toBe(s0.pools.sceneChildren);
    expect(s1.boatScreen.visible).toBe(true);
    // moved in the heading direction: forward = (sin h, cos h)
    const fx = Math.sin(s0.heading);
    const fz = Math.cos(s0.heading);
    expect((s1.x - s0.x) * fx + (s1.z - s0.z) * fz).toBeGreaterThan(1.0);
    // camera follows the ferry
    expect(Math.abs(s1.diagnostics.camera.z - s0.diagnostics.camera.z)).toBeGreaterThan(0.5);
    expect(errors).toEqual([]);
  });

  test("the berth zone on the water reacts to the approach (gold → green → orange)", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    expect((await state(page)).zoneColor).toBe("#ffcf4a"); // far away → gold
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -3.05, z: -5.2, heading: Math.PI, speed: 0.4 });
      window.__ferry!.setThrottle(1);
    });
    expect((await state(page)).zoneColor).toBe("#46ff8e"); // lined up + slow → green
    await expect(page.getByTestId("approach-hint")).toHaveAttribute("data-status", "ok");

    await page.evaluate(() => window.__ferry!.setBoat({ x: -3.05, z: -5.2, heading: Math.PI, speed: 1.6 }));
    expect((await state(page)).zoneColor).toBe("#ff7a3a"); // too fast → orange
    await expect(page.getByTestId("approach-hint")).toHaveAttribute("data-status", "fast");

    await page.evaluate(() => window.__ferry!.setBoat({ x: -3.05, z: -5.2, heading: Math.PI + 0.6, speed: 0.3 }));
    expect((await state(page)).zoneColor).toBe("#ffa63a"); // crooked → amber
    await expect(page.getByTestId("approach-hint")).toHaveAttribute("data-status", "angle");

    // over the central pontoon between the two berths → off the berth centre line → red
    await page.evaluate(() => window.__ferry!.setBoat({ x: 0, z: -5.2, heading: Math.PI, speed: 0.3 }));
    expect((await state(page)).zoneColor).toBe("#ff5a4a"); // off the centre line → red
    await expect(page.getByTestId("approach-hint")).toHaveAttribute("data-status", "offset");
    expect(errors).toEqual([]);
  });

  test("the radar tracks heading and obstacles live", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "wanchai");
    await page.evaluate(() => window.__ferry!.clearBarges());
    await expect(page.getByTestId("radar")).toHaveAttribute("data-barges", "0");
    await page.evaluate(() => window.__ferry!.setBoat({ x: 0, z: 2, heading: Math.PI, speed: 0.6 }));
    await expect
      .poll(async () => Number(await page.getByTestId("radar").getAttribute("data-heading")), { timeout: 15000 })
      .toBeCloseTo(Math.PI, 1);
    await page.evaluate(() => {
      window.__ferry!.setBoat({ x: 0, z: 2, heading: 1.2, speed: 0.6 });
    });
    await expect
      .poll(async () => Number(await page.getByTestId("radar").getAttribute("data-heading")), { timeout: 15000 })
      .toBeCloseTo(1.2, 1);
    await expect(page.getByTestId("radar")).toHaveAttribute("data-buoys", "3");
    expect(errors).toEqual([]);
  });

  test("the night route blends the harbour into neon dusk", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    expect((await state(page)).night).toBe(0);
    await startRoute(page, "night");
    await page.evaluate(() => window.__ferry!.clearBarges());
    const s = await stepFrames(page, 240, 1 / 60);
    // stepFrames(240) = 4 s sim → nightMix (tau 0.9 s) is nearly complete
    expect(s.night).toBeGreaterThan(0.9);
    expect(s.routeId).toBe("night");
    // back to a day route fades out again
    await startRoute(page, "central");
    const back = await stepFrames(page, 240, 1 / 60);
    expect(back.night).toBeLessThan(0.1);
    expect(errors).toEqual([]);
  });

  test("playing HUD fits every viewport without horizontal overflow", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "night");
    await stepFrames(page, 30, 1 / 60);
    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);
    const vp = page.viewportSize()!;
    for (const id of ["steering-wheel", "throttle-lever", "horn-button", "radar", "brand-badge", "score-panel", "route-panel"]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.x, id).toBeGreaterThanOrEqual(-1);
      expect(box!.y, id).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width, id).toBeLessThanOrEqual(vp.width + 1);
      expect(box!.y + box!.height, id).toBeLessThanOrEqual(vp.height + 1);
    }
    expect(errors).toEqual([]);
  });
});
