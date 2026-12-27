import { expect, test, type Page } from "@playwright/test";
import {
  autopilot,
  boot,
  collectErrors,
  mouseDrag,
  press,
  startRoute,
  state,
  stepFrames,
  touchDrag,
} from "./helpers";

/** Drag the steering wheel horizontally by `dx` CSS px (real mouse drag, or touch on mobile). */
async function dragWheel(page: Page, dx: number, mobile: boolean, cdp?: import("@playwright/test").CDPSession, release = false) {
  const box = await page.getByTestId("steering-wheel").boundingBox();
  if (!box) throw new Error("no steering wheel box");
  const from = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  const to = { x: from.x + dx, y: from.y };
  if (mobile && cdp) await touchDrag(cdp, from, to, 6, !release);
  else await mouseDrag(page, from, to, 6, release);
}

test.describe("helm & engine telegraph", () => {
  test("throttle notches work by click/tap and drive the ferry forward, coast and astern", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => window.__ferry!.clearBarges());
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "2");

    await press(page, "throttle-notch-4", mobile);
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "4");
    expect((await state(page)).throttle).toBe(4);
    await expect(page.getByTestId("throttle-knob")).toHaveAttribute("data-notch", "4");
    await expect(page.getByTestId("throttle-notch-4")).toHaveAttribute("aria-pressed", "true");

    // FULL ahead for 1.5 s → the ferry accelerates and moves along its heading
    const s0 = await state(page);
    const s1 = await stepFrames(page, 90, 1 / 60);
    expect(s1.speed).toBeGreaterThan(0.9);
    const moved = Math.hypot(s1.x - s0.x, s1.z - s0.z);
    expect(moved).toBeGreaterThan(0.6);
    // forward = (sin h, cos h)
    const fx = Math.sin(s0.heading);
    const fz = Math.cos(s0.heading);
    expect((s1.x - s0.x) * fx + (s1.z - s0.z) * fz).toBeGreaterThan(0.5);

    // STOP → coasts to rest
    await press(page, "throttle-notch-1", mobile);
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "1");
    const s2 = await stepFrames(page, 420, 1 / 60);
    expect(Math.abs(s2.speed)).toBeLessThan(0.05);

    // REVERSE → astern
    await press(page, "throttle-notch-0", mobile);
    const s3 = await stepFrames(page, 150, 1 / 60);
    expect(s3.speed).toBeLessThan(-0.4);
    expect(errors).toEqual([]);
  });

  test("dragging the throttle lever knob sets the notch", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    const track = await page.getByTestId("throttle-lever").boundingBox();
    expect(track).not.toBeNull();
    const top = { x: Math.round(track!.x + track!.width / 2), y: Math.round(track!.y + 12) };
    const mid = { x: top.x, y: Math.round(track!.y + track!.height / 2) };
    const cdp = mobile ? await page.context().newCDPSession(page) : undefined;
    if (mobile && cdp) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mid.x, y: mid.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: top.x, y: top.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await mouseDrag(page, mid, top, 5, true);
    }
    await expect.poll(async () => (await state(page)).throttle).toBe(4);
    await expect(page.getByTestId("throttle-lever")).toHaveAttribute("data-throttle", "4");
    if (!mobile) {
      const low = { x: top.x, y: Math.round(track!.y + track!.height - 12) };
      await mouseDrag(page, { x: top.x, y: Math.round(track!.y + 30) }, low, 5, true);
      await expect.poll(async () => (await state(page)).throttle).toBe(0);
    }
    expect(errors).toEqual([]);
  });

  test("dragging the steering wheel turns the helm and swings the ferry", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => window.__ferry!.clearBarges());
    await press(page, "throttle-notch-3", mobile);
    await stepFrames(page, 40, 1 / 60);
    const cdp = mobile ? await page.context().newCDPSession(page) : undefined;
    const before = await state(page);

    await dragWheel(page, 96, mobile, cdp, false); // hold at +96 px → rudderTarget = +1
    const held = await state(page);
    expect(held.rudderTarget).toBeGreaterThan(0.85);
    await expect(page.getByTestId("steering-wheel")).toHaveAttribute("data-rudder-target", /0\.[89]|1\.00/);
    const transform = await page.getByTestId("steering-wheel").locator("svg").getAttribute("style");
    expect(transform ?? "").toContain("rotate(");

    const turned = await stepFrames(page, 60, 1 / 60);
    expect(turned.heading).toBeLessThan(before.heading - 0.15); // starboard = heading decreases
    expect(turned.yawRate).toBeLessThan(-0.2);
    expect(turned.rudder).toBeGreaterThan(0.8);

    if (mobile && cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.mouse.up();
    await expect.poll(async () => (await state(page)).rudderTarget).toBe(0);
    const settled = await stepFrames(page, 90, 1 / 60);
    expect(Math.abs(settled.yawRate)).toBeLessThan(0.15);

    // port helm: drag the other way
    const beforeL = await state(page);
    await dragWheel(page, -96, mobile, cdp, true);
    const left = await stepFrames(page, 60, 1 / 60);
    expect(left.heading).toBeGreaterThan(beforeL.heading + 0.1);
    expect(errors).toEqual([]);
  });

  test("horn button and Space blow the horn once per echo", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    await press(page, "horn-button", mobile);
    const s = await state(page);
    expect(s.hornCount).toBe(1);
    expect(s.horn).toBeGreaterThan(0.5);
    await expect(page.getByTestId("horn-float")).toBeVisible();
    await expect(page.getByTestId("horn-button")).toHaveClass(/sounding/);
    expect((await page.evaluate(() => window.__ferry!.horn())).ok).toBe(false); // still echoing
    expect((await state(page)).hornCount).toBe(1);
    await stepFrames(page, 70, 1 / 60); // 1.17 s → echo ends
    expect((await page.evaluate(() => window.__ferry!.horn())).ok).toBe(true);
    expect((await state(page)).hornCount).toBe(2);
    expect(errors).toEqual([]);
  });

  test("route button cycles routes mid-run and resets the clock", async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    const mobile = testInfo.project.name === "mobile";
    await boot(page);
    await startRoute(page, "central");
    await stepFrames(page, 60, 1 / 60);

    await press(page, "route-button", mobile);
    await expect.poll(async () => (await state(page)).routeId).toBe("wanchai");
    let s = await state(page);
    expect(s.phase).toBe("playing");
    expect(s.timeLeft).toBeGreaterThan(139);
    await expect(page.getByTestId("route-name")).toHaveText("灣仔 → 尖沙咀");

    await press(page, "route-button", mobile);
    await expect.poll(async () => (await state(page)).routeId).toBe("night");
    s = await state(page);
    expect(s.pools.barges).toBe(3);
    await expect(page.getByTestId("route-name")).toHaveText("夜航強風挑戰");

    await press(page, "route-button", mobile);
    await expect.poll(async () => (await state(page)).routeId).toBe("shuttle");
    s = await state(page);
    expect(s.pools.barges).toBe(2);
    expect(s.legs).toBe(2);
    await expect(page.getByTestId("route-name")).toContainText("連泊挑戰");

    await press(page, "route-button", mobile);
    await expect.poll(async () => (await state(page)).routeId).toBe("central");
    s = await state(page);
    expect(s.timeLeft).toBeGreaterThan(119);

    // reset button restarts the same route
    await page.evaluate(() => window.__ferry!.clearBarges());
    await stepFrames(page, 60, 1 / 60);
    await press(page, "reset-button", mobile);
    s = await state(page);
    expect(s.phase).toBe("playing");
    expect(s.time).toBeLessThan(0.5);
    expect(s.x).toBeCloseTo(-6.2, 1);
    expect(errors).toEqual([]);
  });
});

test.describe("harbour physics inside the app", () => {
  test("crosswind drifts an idle ferry sideways without turning her", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -6, z: 8, heading: Math.PI, speed: 0 });
      window.__ferry!.setThrottle(1);
    });
    const s0 = await state(page);
    const s1 = await stepFrames(page, 120, 1 / 60);
    expect(s1.x - s0.x).toBeCloseTo(s0.drift.x * 2, 1);
    expect(s1.drift.x).toBeCloseTo(0.111, 3);
    expect(s1.heading).toBeCloseTo(Math.PI, 6);
    expect(Math.abs(s1.speed)).toBeLessThan(0.01);

    // the night gale pushes harder
    await startRoute(page, "night");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -7, z: 8, heading: Math.PI, speed: 0 });
      window.__ferry!.setThrottle(1);
    });
    const n0 = await state(page);
    expect(n0.knots).toBe(41);
    const n1 = await stepFrames(page, 60, 1 / 60);
    expect(Math.abs(n1.x - n0.x - n0.drift.x)).toBeLessThan(0.05);
    expect(n0.drift.x).toBeGreaterThan(0.3);
    expect(errors).toEqual([]);
  });

  test("barges travel, wrap around and show on the radar", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "wanchai");
    const r0 = await page.evaluate(() => window.__ferry!.radarData());
    expect(r0.barges).toHaveLength(2);
    expect(r0.buoys).toHaveLength(3);
    const s0 = await state(page);
    await page.waitForTimeout(500);
    const r1 = await page.evaluate(() => window.__ferry!.radarData());
    expect(r1.barges[0].x).not.toBe(r0.barges[0].x);
    // barge 0 heads west (dir -1)
    expect(r1.barges[0].x).toBeLessThan(r0.barges[0].x);
    await expect(page.getByTestId("radar")).toHaveAttribute("data-barges", "2");
    await expect(page.getByTestId("radar")).toHaveAttribute("data-buoys", "3");
    expect(s0.phase).toBe("playing");
    expect(errors).toEqual([]);
  });

  test("markers on the HUD follow the simulation (timer, progress, radar heading)", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setThrottle(3);
      window.__ferry!.setBoat({ x: -2.9, z: 2.0, heading: 2.95, speed: 1.2 });
      window.__ferry!.stepFrames(100, 1 / 60);
      // coast to a stop mid-harbour so the follow-up HUD polls stay readable
      window.__ferry!.setThrottle(1);
    });
    await expect.poll(async () => Number(await page.getByTestId("route-progress").getAttribute("data-progress")), { timeout: 10_000 }).toBeGreaterThan(0.2);
    await expect(page.getByTestId("timer")).not.toContainText("02:00");
    await expect
      .poll(
        async () => {
          const st = await state(page);
          const h = Number(await page.getByTestId("radar").getAttribute("data-heading"));
          return Math.abs(h - st.heading) < 0.1;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("docking, grades and failure cards", () => {
  test("gentle, hard and crooked touches produce the right cards", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);

    // GENTLE: SLOW notch, 0.8 u/s at the fender line
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -2.65, z: -8.2, heading: Math.PI, speed: 0.8 });
      window.__ferry!.setThrottle(2);
      window.__ferry!.stepFrames(120, 1 / 60);
    });
    await expect(page.getByTestId("result-overlay")).toBeVisible();
    await expect(page.getByTestId("result-overlay")).toHaveAttribute("data-grade", "gentle");
    await expect(page.getByTestId("result-overlay")).toHaveAttribute("data-stars", "2");
    await expect(page.getByTestId("grade-title")).toContainText("GENTLE BUMP");
    await expect(page.getByTestId("result-stars").locator('svg[data-filled="true"]')).toHaveCount(2);
    const gentleScore = await page.getByTestId("result-score").textContent();
    expect(gentleScore).not.toBe("0");

    // retry keeps the route and clears the result
    await page.getByTestId("retry-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("playing");
    expect((await state(page)).result).toBeNull();

    // HARD: too fast on the fender line
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -2.65, z: -8.15, heading: Math.PI, speed: 1.7 });
      window.__ferry!.setThrottle(2);
      window.__ferry!.stepFrames(120, 1 / 60);
    });
    await expect(page.getByTestId("result-overlay")).toHaveAttribute("data-grade", "hard");
    await expect(page.getByTestId("result-overlay")).toHaveAttribute("data-stars", "1");
    await expect(page.getByTestId("grade-title")).toContainText("HARD BUMP");

    // next route button starts the next route
    await page.getByTestId("next-route-button").click();
    await expect.poll(async () => (await state(page)).routeId).toBe("wanchai");
    expect((await state(page)).phase).toBe("playing");

    // CRASH: crooked touch at the fender line (berth 2 is the open berth on this route)
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: 3.05, z: -8.4, heading: Math.PI + 0.5, speed: 0.6 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(120, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toBeVisible();
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "crash");
    await expect(page.getByTestId("fail-title")).toContainText("泊岸失敗");
    expect((await state(page)).result?.grade).toBe("crash");
    expect(errors).toEqual([]);
  });

  test("pier, buoy, barge and timeout failures each show their card and retry restarts", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);

    // PIER: aimed at the pier building beside the slot
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: 7.4, z: -7.0, heading: Math.PI, speed: 1.2 });
      window.__ferry!.setThrottle(3);
      window.__ferry!.stepFrames(150, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "pier");
    await expect(page.getByTestId("fail-title")).toContainText("撞埋碼頭");
    await page.getByTestId("fail-retry-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("playing");

    // BUOY: straight at the green buoy at (-8.2, 3.0)
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -8.2, z: 5.6, heading: Math.PI, speed: 0.9 });
      window.__ferry!.setThrottle(2);
      window.__ferry!.stepFrames(180, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "buoy");
    await expect(page.getByTestId("fail-title")).toContainText("撞到浮標");
    await page.getByTestId("fail-retry-button").click();

    // BARGE: sit in the lane of the central barge (z = 0.5, x = -12 + 0.7 t)
    await page.evaluate(() => {
      window.__ferry!.setBoat({ x: -10.9, z: 0.5, heading: 0, speed: 0 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.stepFrames(240, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "barge");
    await expect(page.getByTestId("fail-title")).toContainText("撞到貨躉");
    await page.getByTestId("fail-home-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("title");
    await expect(page.getByTestId("title-overlay")).toBeVisible();

    // TIMEOUT: park in open water and let the clock run out
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: -10.5, z: 11, heading: Math.PI / 2, speed: 0 });
      window.__ferry!.setThrottle(1);
      window.__ferry!.setTimeLeft(0.4);
      window.__ferry!.stepFrames(60, 1 / 60);
    });
    await expect(page.getByTestId("fail-overlay")).toHaveAttribute("data-reason", "timeout");
    await expect(page.getByTestId("fail-title")).toContainText("唔夠時間");
    expect((await state(page)).timeLeft).toBe(0);
    expect(errors).toEqual([]);
  });

  test("boundary clamping keeps the ferry in the basin", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    await page.evaluate(() => {
      window.__ferry!.clearBarges();
      window.__ferry!.setBoat({ x: 11.2, z: 2, heading: Math.PI / 2, speed: 1.0 });
      window.__ferry!.setThrottle(3);
      window.__ferry!.stepFrames(120, 1 / 60);
    });
    const s = await state(page);
    expect(s.phase).toBe("playing");
    expect(s.x).toBeLessThanOrEqual(11.4 + 1e-6);
    await expect(page.getByTestId("toast").first()).toContainText("航道邊界");
    expect(errors).toEqual([]);
  });

  test("a full autopilot run wins a Perfect Kiss, saves the best and shows it on the title", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "long autopilot run is desktop-only");
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "central");
    const run = await autopilot(page, 90, { clearBarges: true });
    expect(run.phase).toBe("docked");
    expect(run.grade).toBe("perfect");
    expect(run.stars).toBe(3);
    await expect(page.getByTestId("result-overlay")).toBeVisible();
    await expect(page.getByTestId("result-overlay")).toHaveAttribute("data-grade", "perfect");
    await expect(page.getByTestId("grade-title")).toContainText("PERFECT KISS");
    await expect(page.getByTestId("new-best")).toBeVisible();
    const shown = await page.getByTestId("result-score").textContent();
    expect(shown).toBe(Number(run.score).toLocaleString("en-US"));

    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("star-ferry-captain-3d:v1") ?? "{}"));
    expect(stored.bestByRoute.central.score).toBe(run.score);
    expect(stored.bestByRoute.central.stars).toBe(3);

    // HUD score, best stars and brand update after a win
    await expect(page.getByTestId("score-value")).toHaveText(shown!);
    await expect(page.getByTestId("best-stars")).toHaveAttribute("data-stars", "3");

    await page.getByTestId("result-home-button").click();
    await expect.poll(async () => (await state(page)).phase).toBe("title");
    await expect(page.getByTestId("route-best-central")).toContainText("★ 3");

    // reload → record persists
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__ferry?.ready), null, { timeout: 120_000 });
    await expect(page.getByTestId("route-best-central")).toContainText("★ 3");
    expect(errors).toEqual([]);
  });

  test("the night gale route can be docked too", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "long autopilot run is desktop-only");
    const errors = collectErrors(page);
    await boot(page);
    await startRoute(page, "night");
    const run = await autopilot(page, 110, { clearBarges: true });
    expect(run.phase).toBe("docked");
    expect(["perfect", "gentle"]).toContain(run.grade);
    expect(run.timeLeft).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });
});
