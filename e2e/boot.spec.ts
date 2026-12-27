import { expect, test } from "@playwright/test";
import { boot, collectErrors, overflow, press, startRoute, state } from "./helpers";

const BRAND = "天星小輪・泊岸王 3D";

test.describe("boot, brand and chrome", () => {
  test("boots to the title screen with the Chinese brand top-left, 3 routes and no overflow", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const vp = page.viewportSize()!;

    await expect(page.getByTestId("brand-cn")).toHaveText(BRAND);
    await expect(page).toHaveTitle(/天星小輪・泊岸王 3D/);
    const brandBox = await page.getByTestId("brand-cn").boundingBox();
    expect(brandBox).not.toBeNull();
    expect(brandBox!.x).toBeLessThan(vp.width * 0.35);
    expect(brandBox!.y).toBeLessThan(vp.height * 0.09);
    expect(brandBox!.x + brandBox!.width).toBeLessThan(vp.width);

    await expect(page.getByTestId("title-overlay")).toBeVisible();
    await expect(page.getByTestId("route-card-central")).toBeVisible();
    await expect(page.getByTestId("route-card-wanchai")).toBeVisible();
    await expect(page.getByTestId("route-card-night")).toBeVisible();
    await expect(page.getByTestId("route-card-central")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("start-button")).toContainText("中環 → 尖沙咀");

    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);

    const canvasDims = await page.evaluate(() => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
    });
    expect(canvasDims.w).toBe(canvasDims.cw);
    expect(canvasDims.h).toBe(canvasDims.ch);
    expect(canvasDims.cw).toBe(vp.width);
    expect(canvasDims.ch).toBe(vp.height);

    const s = await state(page);
    expect(s.phase).toBe("title");
    expect(s.routeId).toBe("central");
    expect(s.diagnostics.contextLost).toBe(false);
    expect(s.diagnostics.calls).toBeGreaterThan(30);
    expect(s.pools.ferryVisible).toBe(true);
    expect(s.pools.buoys).toBe(2);
    expect(s.pools.barges).toBe(1);
    expect(s.knots).toBe(12);
    expect(errors).toEqual([]);
  });

  test("route cards select a route and the start button launches it", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    const tap = (id: string) => press(page, id, mobile);

    await tap("route-card-night");
    await expect(page.getByTestId("route-card-night")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("route-card-central")).toHaveAttribute("aria-checked", "false");
    await expect(page.getByTestId("start-button")).toContainText("夜航強風挑戰");

    await tap("route-card-wanchai");
    await expect(page.getByTestId("start-button")).toContainText("灣仔 → 尖沙咀");

    await tap("start-button");
    await expect.poll(async () => (await state(page)).phase, { timeout: 20_000 }).toBe("playing");
    await expect(page.getByTestId("title-overlay")).toHaveCount(0);

    const s = await state(page);
    expect(s.routeId).toBe("wanchai");
    expect(s.pools.barges).toBe(2);
    expect(s.pools.buoys).toBe(3);
    expect(s.knots).toBe(30);
    expect(s.throttle).toBe(2);

    await expect(page.getByTestId("route-name")).toHaveText("灣仔 → 尖沙咀");
    await expect(page.getByTestId("timer")).toContainText("02:20");
    await expect(page.getByTestId("wind")).toContainText("30 kts");
    const live = await state(page);
    expect(live.score).toBeGreaterThan(12_800);
    expect(live.score).toBeLessThanOrEqual(13_500);
    await expect(page.getByTestId("score-value")).toHaveText(/^1[23],[0-9]{3}$/);
    await expect(page.getByTestId("speed-value")).toContainText("kts");
    await expect(page.getByTestId("route-progress")).toBeVisible();
    await expect(page.getByTestId("radar")).toBeVisible();
    await expect(page.getByTestId("steering-wheel")).toBeVisible();
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "2");
    await expect(page.getByTestId("horn-button")).toBeVisible();
    await expect(page.getByTestId("mute-button")).toBeVisible();
    await expect(page.getByTestId("pause-button")).toBeVisible();
    await expect(page.getByTestId("brand-cn")).toHaveText(BRAND);
    await expect(page.getByTestId("approach-hint")).toBeVisible();

    const vp = page.viewportSize()!;
    const brandBox = await page.getByTestId("brand-cn").boundingBox();
    expect(brandBox!.x).toBeLessThan(vp.width * 0.35);
    expect(brandBox!.y).toBeLessThan(vp.height * 0.09);

    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);

    // pause → pause modal → resume
    await tap("pause-button");
    await expect.poll(async () => (await state(page)).phase).toBe("paused");
    await expect(page.getByTestId("pause-overlay")).toBeVisible();
    const tPaused = (await state(page)).time;
    await page.waitForTimeout(350);
    expect((await state(page)).time).toBe(tPaused);
    await tap("resume-modal-button");
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    await expect(page.getByTestId("pause-overlay")).toHaveCount(0);

    // pause → restart keeps the same route
    await tap("pause-button");
    await tap("restart-button");
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    const restarted = await state(page);
    expect(restarted.routeId).toBe("wanchai");
    expect(restarted.time).toBeLessThan(1);

    // pause → home returns to the title
    await tap("pause-button");
    await tap("pause-home-button");
    await expect.poll(async () => (await state(page)).phase).toBe("title");
    await expect(page.getByTestId("title-overlay")).toBeVisible();
    await expect(page.getByTestId("route-card-wanchai")).toHaveAttribute("aria-checked", "true");
    expect(errors).toEqual([]);
  });

  test("mute button toggles sound state and persists", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    const tap = (id: string) => press(page, id, mobile);
    await expect(page.getByTestId("mute-button")).toHaveAttribute("aria-label", "靜音");
    await tap("mute-button");
    expect((await state(page)).muted).toBe(true);
    await expect(page.getByTestId("mute-button")).toHaveAttribute("aria-label", "開聲");
    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("star-ferry-captain-3d:v1") ?? "{}"));
    expect(stored.muted).toBe(true);
    await tap("mute-button");
    expect((await state(page)).muted).toBe(false);
    expect(errors).toEqual([]);
  });

  test("language button switches the HUD between 中文 and English and persists", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    const tap = (id: string) => press(page, id, mobile);
    await expect(page.getByTestId("route-name")).toHaveText("中環 → 尖沙咀");
    await tap("lang-button");
    expect((await state(page)).lang).toBe("en");
    await expect(page.getByTestId("route-name")).toHaveText("CENTRAL → TST");
    await expect(page.getByTestId("start-button")).toContainText("SET SAIL!");
    await expect(page.getByTestId("horn-button")).toContainText("HORN");
    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("star-ferry-captain-3d:v1") ?? "{}"));
    expect(stored.lang).toBe("en");
    // stays English while playing
    await tap("start-button");
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    await expect(page.getByTestId("approach-hint")).toHaveText("Head for the TST pier");
    await tap("lang-button");
    await expect(page.getByTestId("approach-hint")).toHaveText("駛向尖沙咀碼頭");
    await expect(page.getByTestId("brand-cn")).toHaveText(BRAND);
    expect(errors).toEqual([]);
  });

  test("keyboard drives the game (start, steer, telegraph, horn, pause, mute)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "keyboard shortcuts are for desktop / tablet");
    const errors = collectErrors(page);
    await boot(page);

    await page.keyboard.press("Enter");
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    expect((await state(page)).routeId).toBe("central");

    await page.keyboard.press("KeyW");
    expect((await state(page)).throttle).toBe(3);
    await page.keyboard.press("ArrowUp");
    expect((await state(page)).throttle).toBe(4);
    await page.keyboard.press("ArrowDown");
    expect((await state(page)).throttle).toBe(3);

    // steering: hold D (starboard) → heading decreases while the ferry has steerage
    const before = await state(page);
    await page.keyboard.down("KeyD");
    await expect.poll(async () => (await state(page)).rudderTarget).toBeGreaterThan(0.9);
    const after = await page.evaluate(() => window.__ferry!.stepFrames(45, 1 / 60));
    await page.keyboard.up("KeyD");
    expect(after.heading).toBeLessThan(before.heading - 0.05);
    await expect.poll(async () => (await state(page)).rudderTarget).toBe(0);
    expect(after.fixedSteps).toBeGreaterThan(before.fixedSteps);

    await page.keyboard.press("Space");
    const horned = await state(page);
    expect(horned.hornCount).toBe(1);
    await expect(page.getByTestId("horn-float")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect.poll(async () => (await state(page)).phase).toBe("paused");
    await expect(page.getByTestId("pause-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect.poll(async () => (await state(page)).phase).toBe("playing");

    await page.keyboard.press("KeyM");
    expect((await state(page)).muted).toBe(true);
    await page.keyboard.press("KeyM");
    expect((await state(page)).muted).toBe(false);
    expect(errors).toEqual([]);
  });

  test("SSR HTML is deterministic and carries the Chinese brand", async ({ request }) => {
    const a = await request.get("/?quality=low");
    expect(a.status()).toBe(200);
    const htmlA = await a.text();
    const b = await request.get("/?quality=low");
    const htmlB = await b.text();
    expect(htmlA).toBe(htmlB);
    expect(htmlA).toContain("天星小輪・泊岸王 3D");
    expect(htmlA).toContain("準備啟航中");
    expect(htmlA).toContain('lang="zh-Hant-HK"');
  });
});

test.describe("title → playing via debug API (smoke)", () => {
  test("start() drops the ferry at the route start with the HUD live", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const s = await startRoute(page, "night");
    expect(s.phase).toBe("playing");
    expect(s.routeId).toBe("night");
    expect(s.knots).toBe(41);
    expect(s.pools.barges).toBe(3);
    await expect(page.getByTestId("route-name")).toHaveText("夜航強風挑戰");
    await expect(page.getByTestId("timer")).toContainText("02:40");
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "2");
    expect(errors).toEqual([]);
  });
});
