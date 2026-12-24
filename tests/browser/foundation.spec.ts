import { expect, test } from "@playwright/test";

test("the landing page and Studio navigate and retain the light theme", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.goto("/");
  await expect(page).toHaveTitle("Afterframe");
  await expect(page.getByRole("heading", { name: "Make the ordinary look extraordinary." })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 250, 242)");
  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((font) => font.status === "loaded")
      .map((font) => font.family.replace(/["']/g, ""));
  });
  expect(loadedFonts).toEqual(expect.arrayContaining(["Geist", "Instrument Serif"]));

  const studioLink = page.getByRole("region", { name: "Make the ordinary look extraordinary." }).getByRole("link", { name: "Open Studio" });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const focusOrder = [
    nav.getByRole("link", { name: "Skip to content" }),
    nav.getByRole("link", { name: "Afterframe" }),
    nav.getByRole("link", { name: "Features" }),
    nav.getByRole("link", { name: "Pricing" }),
    nav.getByRole("link", { name: "Creator on X (opens in a new tab)" }),
    studioLink,
  ];
  for (const link of focusOrder) {
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
  }
  await expect(studioLink).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tools");
  await page.getByRole("link", { name: "Open Screenshot Studio" }).click();
  await expect(page).toHaveURL("/studio");
  await expect(page).toHaveTitle("Afterframe Studio");
  await expect(page.getByRole("heading", { name: "Style your screenshot." })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.getByRole("link", { name: "Back to Afterframe" }).click();
  await expect(page).toHaveURL("/");
  expect(browserErrors).toEqual([]);
});

test("the supplied hero asset decodes locally and the favicon resolves", async ({ page, request }) => {
  await page.goto("/");
  const heroImage = page.locator('img[src*="cloudy-meadow.webp"]');
  await expect(heroImage).toBeVisible();
  const hero = await heroImage.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(hero[0]).toBeGreaterThan(0);
  expect(Math.abs(hero[0] / hero[1] - 1774 / 887)).toBeLessThan(0.02);

  const heroAsset = await request.get("/images/cloudy-meadow.webp");
  expect(heroAsset.ok()).toBe(true);
  expect(heroAsset.headers()["content-type"]).toContain("image/webp");

  const iconUrl = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(iconUrl).toBeTruthy();
  const icon = await request.get(iconUrl!);
  expect(icon.ok()).toBe(true);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});
