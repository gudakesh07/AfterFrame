import { expect, test } from "@playwright/test";

test("dragging stays below the editor and position survives navigation", async ({ page }) => {
  await page.goto("/imagestudio/screenshotstudio");
  const mascot = page.getByRole("button", { name: "Dismiss mascot message" });
  await expect(mascot.locator("..")).toHaveAttribute("data-side", "left");
  await expect(mascot).toBeVisible();
  const start = (await mascot.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(0, 0, { steps: 5 });
  await page.mouse.up();
  const moved = (await mascot.boundingBox())!;
  expect(moved.x).toBeLessThan(start.x);
  expect(moved.x).toBeGreaterThanOrEqual(0);
  expect(moved.y).toBeGreaterThan(500);
  await page.goto("/imagestudio/tweetstudio");
  await expect(mascot).toBeVisible();
  await expect.poll(async () => (await mascot.boundingBox())!.x).toBeCloseTo(moved.x);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(mascot).toBeInViewport();
  const preview = await page.getByTestId("tweet-render-canvas").boundingBox();
  expect((await mascot.boundingBox())!.y).toBeGreaterThanOrEqual(preview!.y + preview!.height);
});

test("landing mascot ignores saved positions and stays fixed during a drag", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mascot-position", "0"));
  await page.goto("/");
  const mascot = page.getByRole("button", { name: "Dismiss mascot message" });
  await expect(mascot).toBeVisible();
  const start = (await mascot.boundingBox())!;
  expect(start.x + start.width).toBeGreaterThan(page.viewportSize()!.width - 30);
  await page.mouse.move(start.x + 30, start.y + 30);
  await page.mouse.down();
  await page.mouse.move(100, 100, { steps: 5 });
  await page.mouse.up();
  expect((await mascot.boundingBox())!.x).toBe(start.x);
  await page.goto("/imagestudio");
  await expect(mascot).toBeVisible();
  await expect.poll(async () => (await mascot.boundingBox())!.x).toBeLessThan(30);
});

test("studio reactions follow upload and export with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/imagestudio/screenshotstudio");
  const face = page.getByRole("button", { name: "Dismiss mascot message" }).locator("svg");
  await expect(face).toHaveCSS("animation-name", "none");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  await expect(face).toHaveAttribute("data-mood", "excited");
  const cloud = page.locator("[data-companion] [role=status]");
  await expect(cloud).toContainText("Yayyy! Image ready!");
  await expect.poll(async () => {
    const box = (await cloud.boundingBox())!;
    const mascot = (await face.boundingBox())!;
    const center = mascot.x + mascot.width / 2;
    return box.y + box.height <= mascot.y && box.x <= center && center <= box.x + box.width
      && box.x >= 0 && box.x + box.width <= 390;
  }).toBe(true);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Export image" });
  const exportFace = dialog.locator("[data-mood]");
  await expect(exportFace).toHaveAttribute("data-mood", "happy");
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download PNG" }).click();
  await download;
  await expect(exportFace).toHaveAttribute("data-mood", "excited");
  await expect(dialog.getByText("Yayyy!", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("status")).toHaveCount(1);
  await expect(dialog.getByRole("status")).toContainText("Download started");
});

test("the companion has no motion toggle", async ({ page }) => {
  await page.goto("/");
  const companion = page.locator("[data-companion]");
  await expect(companion.getByRole("button", { name: "Dismiss mascot message" })).toBeVisible();
  await expect(companion.getByRole("button", { name: "Mascot motion" })).toHaveCount(0);
});

test("the bottom companion greets new and returning visitors", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const companion = page.locator("[data-companion]");
  await expect(companion).toContainText("Welcome!!");
  const dots = companion.locator('[role="status"] i');
  await expect(dots).toHaveCount(3);
  await expect(dots.first()).toBeVisible();
  await expect(dots.first()).toBeHidden();
  await expect(companion).toContainText("Hi, I’m Moo");
  const box = (await companion.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(800);
  const mascot = companion.getByRole("button", { name: "Dismiss mascot message" });
  await mascot.click();
  await expect(companion.getByRole("status")).toHaveCount(0);
  await page.reload();
  await expect(companion).toContainText("Welcome back!");
});

test("eyes follow the pointer and settle when motion is reduced", async ({ page }) => {
  await page.goto("/imagestudio/screenshotstudio");
  const mascot = page.getByRole("button", { name: "Dismiss mascot message" });
  await mascot.click();
  const eyes = mascot.locator("[data-gaze] g");
  await page.mouse.move(10, 10);
  await expect.poll(() => eyes.evaluate(node => node.getBoundingClientRect().x)).toBeLessThan(
    (await mascot.boundingBox())!.x + 25
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const gaze = mascot.locator("[data-gaze]");
  await expect(gaze).toHaveCSS("transform", "none");
  await page.mouse.move(20, 20);
  await expect(gaze).toHaveCSS("transform", "none");
});

test("Tweet Studio keeps Moo clear of the dock after restore, drag and resize", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("mascot-position", "0.5"));
  await page.goto("/imagestudio/tweetstudio");
  const moo = page.getByRole("button", { name: "Dismiss mascot message" });
  const dock = page.getByRole("group", { name: "Composition customization" });
  const clear = async () => {
    const m = (await moo.boundingBox())!;
    const d = (await dock.boundingBox())!;
    return m.x + m.width <= d.x || m.x >= d.x + d.width ||
      m.y + m.height <= d.y || m.y >= d.y + d.height;
  };
  await expect.poll(clear).toBe(true);
  const m = (await moo.boundingBox())!;
  await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
  await page.mouse.down();
  await page.mouse.move(720, m.y + m.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(clear).toBe(true);
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 768 }]) {
    await page.setViewportSize(viewport);
    await expect(moo).toBeInViewport();
    await expect.poll(clear).toBe(true);
  }
  await page.getByRole("button", { name: "Choose background" }).click();
  await expect(page.getByRole("dialog", { name: "Background picker" })).toBeVisible();
});
