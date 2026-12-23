import { expect, test } from "@playwright/test";
import { studioThemeRoot, themeStorageKey } from "../../lib/theme";

test("the saved Studio theme applies before hydration and stays off the landing page", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.getByRole("button", { name: "Dark mode" })).toHaveCount(0);

  const studioLink = page.getByRole("region", { name: "Make the ordinary look extraordinary." })
    .getByRole("link", { name: "Open Studio" });
  await studioLink.click();
  await expect(page).toHaveURL("/tools");
  const workspace = page.locator(`#${studioThemeRoot}`);
  const toggle = page.getByRole("button", { name: "Dark mode" });
  await expect(workspace).toHaveCSS("color-scheme", "light");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.focus();
  await toggle.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(workspace).toHaveCSS("color-scheme", "dark");

  await page.getByRole("link", { name: "Open Screenshot Studio" }).click();
  await expect(page).toHaveURL("/studio");
  await expect(workspace).toHaveCSS("color-scheme", "dark");
  await page.getByRole("link", { name: "Back to Image Studio" }).click();
  await expect(page).toHaveURL("/tools");
  await expect(workspace).toHaveCSS("color-scheme", "dark");

  const freshTab = await context.newPage();
  await freshTab.route(/\/_next\/static\/.*\.js(?:\?|$)/, (route) => route.abort());
  await freshTab.goto("/studio");
  await expect(freshTab.locator(`#${studioThemeRoot}`)).toHaveCSS("color-scheme", "dark");
  await freshTab.close();

  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Back to Afterframe" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 250, 242)");
  await expect(toggle).toHaveCount(0);

  await studioLink.click();
  await expect(page).toHaveURL("/tools");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await page.reload();
  await expect(workspace).toHaveCSS("color-scheme", "light");
  expect(await page.evaluate((key) => localStorage.getItem(key), themeStorageKey)).toBe("light");
  expect(errors).toEqual([]);
});
