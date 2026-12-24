import { expect, test } from "@playwright/test";

test("hero reassurance decrypts once and respects reduced motion", async ({ page }) => {
  const message = "Free forever. No account required.";
  await page.goto("/");
  const line = page.locator(".hero .btn-row p");
  const scrambled = line.locator('[aria-hidden="true"]');
  await expect(scrambled).toBeVisible();
  await expect(scrambled).not.toHaveText(message);
  await expect(scrambled).toHaveCount(0);
  await expect(line).toHaveText(message);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(line).toHaveText(message);
  await expect(scrambled).toHaveCount(0);
});

test("landing navigation reaches its destinations", async ({ page }) => {
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });

  for (const [name, hash] of [["Features", "#features"], ["Pricing", "#pricing"]]) {
    await navigation.getByRole("link", { name }).click();
    await expect(page).toHaveURL(`/${hash}`);
    await expect(page.getByRole("heading", { name: name === "Pricing" ? "Your screenshots deserve better." : "Studio features" })).toBeInViewport();
    await page.goto("/");
  }

  const creator = navigation.getByRole("link", { name: "Creator on X (opens in a new tab)" });
  await expect(creator).toHaveAttribute("href", "https://x.com/Gudakesh_07");
  await expect(creator).toHaveAttribute("target", "_blank");
  await expect(creator).toHaveAttribute("rel", /\bnoopener\b/);
});

test("hero fits the review viewports and honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[1440, 900], [1280, 800], [820, 1180], [768, 1024], [390, 844], [320, 720]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const heading = page.getByRole("heading", { level: 1 });
    const cta = page.getByRole("region", { name: "Make the ordinary look extraordinary." }).getByRole("link", { name: "Open Studio" });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(cta).toBeInViewport({ ratio: 1 });
    await expect(heading).toHaveCSS("transition-duration", "0s");
    await expect(cta).toHaveCSS("transform", "none");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("the Studio illustration is static and the old pricing section is removed", async ({ page }) => {
  await page.goto("/");
  const preview = page.getByRole("figure", { name: "Afterframe Studio editor preview" });
  await expect(preview.getByRole("img", { name: "Fictional terminal showing a completed field notes build" })).toBeVisible();
  await expect(preview.getByRole("button")).toHaveCount(0);
  await expect(preview.getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Free forever" })).toHaveCount(0);
});

test("floating navigation follows scroll position and preserves landing anchors", async ({ page }) => {
  await page.goto("/");
  const floating = page.locator('nav[aria-label="Floating navigation"]');
  await expect(floating).toBeHidden();
  await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");

  await expect(page.locator("html")).toHaveClass(/\blenis\b/);
  await page.mouse.move(100, 450);
  await page.mouse.wheel(0, 380);
  await expect(floating).toBeVisible();
  await floating.getByRole("link", { name: "Features" }).click();
  await expect(page).toHaveURL("/#features");
  await expect(page.getByRole("heading", { name: "Studio features" })).toBeFocused();
  await expect(floating.getByRole("link", { name: "Features" })).toHaveAttribute("aria-current", "location");

  await page.keyboard.press("End");
  await expect.poll(() =>
    page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight),
  ).toBe(true);
  await expect(floating.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "location");
  await page.keyboard.press("Home");
  await expect(floating).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeInViewport();
});

test("the mobile pill fits and uses the reduced-motion preference", async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 320, height: 720 },
    reducedMotion: "reduce",
    isMobile: true,
    hasTouch: true,
  });
  try {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Pricing" }).tap();
    const navigation = page.getByRole("navigation", { name: "Floating navigation" });
    await expect(navigation).toBeInViewport({ ratio: 1 });
    await expect(navigation).toHaveCSS("transition-duration", "0s");
    await expect(navigation.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "location");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await navigation.getByRole("link", { name: "Open Studio" }).tap();
    await expect(page).toHaveURL(/\/tools$/);
    await expect(page.locator("html")).not.toHaveClass(/\blenis\b/);
    await expect(page.locator("html")).not.toHaveCSS("scrollbar-width", "none");
  } finally {
    await page.close();
  }
});

test("features bento grid layout, cards, and animations work cleanly across viewports", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const features = page.locator("#features");
  await features.scrollIntoViewIfNeeded();

  const titles = [
    "Beautiful Screenshot Frames",
    "Smart Trim",
    "Made for Every Platform",
    "Make It Yours",
    "Private by Design",
  ];
  for (const title of titles) {
    await expect(features.getByRole("heading", { level: 3, name: title })).toBeVisible();
  }

  // Verify asymmetric 3-column bento grid once staggered entrance finishes:
  // Row 1 (2 cols + 1 col), Row 2 (3 cols)
  await expect(async () => {
    const boxes = await Promise.all(
      titles.map((title) =>
        features.locator("article", { has: page.getByRole("heading", { level: 3, name: title }) }).boundingBox(),
      ),
    );
    for (const box of boxes) {
      expect(box).not.toBeNull();
    }
    const [frameBox, trimBox, platformBox, bgBox, privacyBox] = boxes as NonNullable<(typeof boxes)[number]>[];
    expect(Math.abs(frameBox.y - trimBox.y)).toBeLessThanOrEqual(4);
    expect(frameBox.x).toBeLessThan(trimBox.x);
    expect(frameBox.width).toBeGreaterThan(trimBox.width * 1.7);
    expect(Math.abs(platformBox.y - bgBox.y)).toBeLessThanOrEqual(4);
    expect(Math.abs(bgBox.y - privacyBox.y)).toBeLessThanOrEqual(4);
    expect(platformBox.y).toBeGreaterThan(trimBox.y + trimBox.height);
  }).toPass({ timeout: 2500 });

  // Confirm no horizontal overflow across tablet and mobile widths
  for (const [width, height] of [[820, 1180], [390, 844], [320, 720]]) {
    await page.setViewportSize({ width, height });
    await features.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  expect(browserErrors).toEqual([]);
});

test("final CTA section renders benefits, single Studio link, and responsive layout", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const finalCta = page.getByRole("region", { name: "Your screenshots deserve better." });
  await finalCta.scrollIntoViewIfNeeded();

  await expect(finalCta.getByText("Built for developers, designers and creators.")).toBeVisible();
  await expect(finalCta.getByRole("heading", { level: 2, name: "Your screenshots deserve better." })).toBeVisible();
  await expect(finalCta.getByText("Turn everyday screenshots into beautiful, share-worthy visuals in seconds. No complicated tools. No unnecessary steps.")).toBeVisible();

  await expect(finalCta.getByText("$0", { exact: true })).toBeVisible();
  await expect(finalCta.getByText("Free to use", { exact: true })).toBeVisible();
  await expect(finalCta.getByText("100%", { exact: true })).toBeVisible({ timeout: 2500 });
  await expect(finalCta.getByText("Local processing", { exact: true })).toBeVisible();
  await expect(finalCta.getByText("Zero", { exact: true })).toBeVisible();
  await expect(finalCta.getByText("Watermarks", { exact: true })).toBeVisible();

  // Horizontal 3-column benefits row on desktop
  await expect(async () => {
    const [b0, b1, b2] = await Promise.all([
      finalCta.getByText("Free to use", { exact: true }).boundingBox(),
      finalCta.getByText("Local processing", { exact: true }).boundingBox(),
      finalCta.getByText("Watermarks", { exact: true }).boundingBox(),
    ]);
    expect(b0).not.toBeNull();
    expect(b1).not.toBeNull();
    expect(b2).not.toBeNull();
    expect(Math.abs(b0!.y - b1!.y)).toBeLessThanOrEqual(4);
    expect(Math.abs(b1!.y - b2!.y)).toBeLessThanOrEqual(4);
    expect(b0!.x).toBeLessThan(b1!.x);
    expect(b1!.x).toBeLessThan(b2!.x);
  }).toPass({ timeout: 2500 });

  // Confirm no buttons or links remain inside this section
  await expect(finalCta.getByRole("link")).toHaveCount(0);
  await expect(finalCta.getByRole("button")).toHaveCount(0);

  // Confirm responsive mobile widths stack without overflow
  for (const [width, height] of [[820, 1180], [390, 844], [320, 720]]) {
    await page.setViewportSize({ width, height });
    await finalCta.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  expect(browserErrors).toEqual([]);
});

test("sponsorship banner renders mountain backdrop, stacked sponsor buttons, and footer", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const support = page.getByRole("region", { name: "Help keep creativity free." });
  await support.scrollIntoViewIfNeeded();

  await expect(support.getByText("Support Afterframe")).toBeVisible();
  await expect(support.getByRole("heading", { level: 2, name: "Help keep creativity free." })).toBeVisible();
  await expect(support.getByText("Afterframe is independently built to make beautiful screenshots accessible to everyone. Your support helps keep it free and makes future improvements possible.")).toBeVisible();

  const mountainImg = support.locator('img[src*="flowering-mountain.webp"]');
  await mountainImg.scrollIntoViewIfNeeded();
  const mountainDimensions = await mountainImg.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(mountainDimensions[0]).toBeGreaterThan(0);
  expect(Math.abs(mountainDimensions[0] / mountainDimensions[1] - 2)).toBeLessThan(0.02);

  const ghButton = support.getByRole("link", { name: /GitHub Sponsors/ });
  const bmcButton = support.getByRole("link", { name: /Buy Me a Coffee/ });
  await expect(ghButton).toBeVisible();
  await expect(bmcButton).toBeVisible();
  await expect(ghButton).toHaveAttribute("href", "https://github.com/sponsors/gudakesh07");
  await expect(bmcButton).toHaveAttribute("href", "https://buymeacoffee.com/gudakesh07");

  const [headlineBox, ghBox, bmcBox] = await Promise.all([
    support.getByRole("heading", { level: 2, name: "Help keep creativity free." }).boundingBox(),
    ghButton.boundingBox(),
    bmcButton.boundingBox(),
  ]);
  expect(headlineBox).not.toBeNull();
  expect(ghBox).not.toBeNull();
  expect(bmcBox).not.toBeNull();
  expect(ghBox!.x).toBeGreaterThan(headlineBox!.x);
  expect(bmcBox!.y).toBeGreaterThan(ghBox!.y + ghBox!.height);

  // Preserves footer below the sponsorship section
  const footer = page.locator("footer");
  await expect(footer.getByText("© 2026 Afterframe. Images stay on your device.")).toBeVisible();
  await expect(footer.getByRole("link", { name: "Gudakesh on X (opens in a new tab)" })).toHaveAttribute("href", "https://x.com/Gudakesh_07");
  await expect(footer.getByRole("link", { name: "Gudakesh on GitHub (opens in a new tab)" })).toHaveAttribute("href", "https://github.com/gudakesh07/");
  await expect(footer.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Features" })).toBeVisible();
  await expect(footer.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(footer.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Support" })).toBeVisible();
  const avatarImg = footer.locator('img[src*="creator-avatar.webp"]');
  await avatarImg.scrollIntoViewIfNeeded();
  const avatarDims = await avatarImg.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(avatarDims[0]).toBeGreaterThanOrEqual(22);
  expect(avatarDims[0]).toBe(avatarDims[1]);

  for (const [width, height] of [[820, 1180], [390, 844], [320, 720]]) {
    await page.setViewportSize({ width, height });
    await support.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  expect(browserErrors).toEqual([]);
});
