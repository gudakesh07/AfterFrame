import { expect, test } from "@playwright/test";

test("Image Studio filters tools and restores the full collection using the keyboard", async ({ page }) => {
  await page.goto("/tools");
  const tools = page.getByRole("region", { name: "Creative tools" });
  const search = page.getByRole("searchbox", { name: "Find a creative tool" });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to tools" })).toBeFocused();
  await expect(tools.getByRole("heading")).toHaveCount(2);
  await expect(tools.getByRole("link", { name: "Open Tweet Studio" })).toBeVisible();
  await expect(tools.getByRole("link")).toHaveCount(2);

  await search.fill("  TWITTER  ");
  await expect(tools.getByRole("heading", { name: "Tweet Studio" })).toBeVisible();
  await expect(tools.getByRole("heading", { name: "Screenshot Studio" })).toHaveCount(0);
  await expect(tools.getByRole("link", { name: "Open Tweet Studio" })).toBeVisible();
  await expect(tools.getByRole("link")).toHaveCount(1);
  await search.fill("frame");
  await expect(tools.getByRole("heading", { name: "Screenshot Studio" })).toBeVisible();
  await search.fill("no such tool");
  await expect(tools.getByRole("heading", { name: "No tools found" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).focus();
  await page.keyboard.press("Enter");
  await expect(search).toBeFocused();
  await expect(tools.getByRole("heading")).toHaveCount(2);
  await search.press("Tab");
  const open = tools.getByRole("link", { name: "Open Screenshot Studio" });
  await expect(open).toBeFocused();
  await open.press("Enter");
  await expect(page).toHaveURL("/studio");
  await page.goBack();
  await expect(page).toHaveURL("/tools");
  await page.goForward();
  await expect(page).toHaveURL("/studio");
  await page.getByRole("link", { name: "Back to Image Studio" }).click();
  await expect(page).toHaveURL("/tools");
});

test("Image Studio fits all specified widths and displays both local previews", async ({ page }) => {
  await page.goto("/tools");
  const images = page.getByRole("region", { name: "Creative tools" }).getByRole("img");
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width <= 430 ? 844 : 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      expect(await image.evaluate(async (element: HTMLImageElement) => {
        await element.decode();
        return element.naturalWidth;
      })).toBeGreaterThan(0);
    }
  }
  await page.goto("/studio/screenshotstudio");
  await expect(page).toHaveURL("/studio");
  await expect(page.getByRole("heading", { name: "Style your screenshot." })).toBeVisible();
});
