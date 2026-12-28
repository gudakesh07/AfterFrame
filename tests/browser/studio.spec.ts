import { expect, test, type Page } from "@playwright/test";
import { readdirSync } from "node:fs";

async function selectTool(page: Page, name: string) {
  const nav = page.getByRole("navigation", { name: "Editing tools" });
  await expect(nav).toBeVisible();
  const tool = nav.getByRole("button", { name, exact: true });
  if (!(await tool.isVisible())) {
    await nav.getByRole("button", { name: "More", exact: true }).click();
  }
  await tool.click();
}

test("Tools link has the visible accessible name and opens discovery by keyboard", async ({ page }) => {
  await page.goto("/studio");
  const tools = page.getByRole("link", { name: "Tools", exact: true });
  await expect(tools).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to canvas" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Back to Afterframe" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(tools).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tools");
});

test("Studio exposes editing categories, an empty canvas, and a local image preview", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.getByRole("heading", { name: "Style your screenshot." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Export" })).toHaveCount(0);
  const tools = page.getByRole("navigation", { name: "Editing tools" });
  await expect(tools).toBeHidden();

  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose image" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles("public/images/studio-sample.webp");
  await expect(page).toHaveURL("/studio/screenshotstudio");
  const image = page.getByRole("img", { name: "studio-sample.webp" });
  await expect(image).toHaveJSProperty("complete", true);
  expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await expect(image).toHaveAttribute("src", /^blob:/);
  await expect(tools.getByRole("button")).toHaveText(["More", "Frame", "Background", "Layout", "Crop image"]);
  await tools.getByRole("button", { name: "Background" }).click();
  await expect(tools.getByRole("button", { name: "Background" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("complementary", { name: "Background" }))
    .toContainText("Set the surface behind your screenshot.");

  for (const width of [820, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(page.getByRole("button", { name: "Replace image" })).toBeVisible();
    if (width <= 600) {
      await expect(tools).toBeInViewport({ ratio: 1 });
    } else {
      await expect(tools.getByRole("button", { name: "Crop image", exact: true })).toBeInViewport({ ratio: 1 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("Studio previews dropped and pasted images", async ({ page }) => {
  const { readFile } = await import("node:fs/promises");
  const pixels = Array.from(await readFile("public/images/studio-sample.webp"));
  await page.goto("/studio");
  const canvas = page.getByRole("main", { name: "Afterframe Studio" });
  const dropData = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "dropped.webp", { type: "image/webp" }));
    return data;
  }, pixels);
  await canvas.getByText("Drop or paste a PNG", { exact: false }).dispatchEvent("drop", { dataTransfer: dropData });
  await expect(canvas.getByRole("img", { name: "dropped.webp" })).toHaveAttribute("src", /^blob:/);
  await dropData.dispose();

  const pasteData = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "pasted.webp", { type: "image/webp" }));
    return data;
  }, pixels);
  await page.evaluate((clipboardData) => {
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, pasteData);
  await expect(canvas.getByRole("img", { name: "pasted.webp" })).toHaveAttribute("src", /^blob:/);
  await pasteData.dispose();
});

test("Studio validates replacements before releasing the current original", async ({ page, baseURL }) => {
  const unexpectedRequests: string[] = [];
  const bundledImages = new Set(readdirSync("public/images").map(name => "/images/" + name));
  const bundledAssets = new Set(readdirSync("public/assets", { recursive: true, encoding: "utf8" })
    .map(name => "/assets/" + name.replaceAll("\\", "/")));
  const origin = new URL(baseURL!).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol === "blob:" || url.protocol === "data:") return;
    if (request.method() !== "GET" || url.origin !== origin) {
      unexpectedRequests.push(url.pathname);
      return;
    }
    if (url.pathname === "/_next/image") {
      const source = url.searchParams.get("url") ?? "";
      const valid = bundledImages.has(source)
        && [...url.searchParams.keys()].length === 3
        && /^\d+$/.test(url.searchParams.get("w") ?? "")
        && /^\d+$/.test(url.searchParams.get("q") ?? "");
      if (!valid) unexpectedRequests.push(url.pathname);
      return;
    }
    if (bundledImages.has(url.pathname) && !url.search) return;
    if (url.pathname.startsWith("/_next/static/") && !url.search) return;
    if (bundledAssets.has(url.pathname) && !url.search) return;
    if (url.pathname === "/icon.svg" && /^\?icon\.[a-z0-9]+\.svg$/.test(url.search)) return;
    if (["/", "/studio", "/studio/screenshotstudio", "/tools", "/tools/tweet", "/icon.svg"].includes(url.pathname)
      && (!url.search || (url.searchParams.size === 1 && url.searchParams.has("_rsc")))) return;
    unexpectedRequests.push(url.pathname);
  });

  await page.goto("/studio");
  const input = page.locator('input[type="file"]');
  const canvas = page.getByRole("main", { name: "Afterframe Studio" });
  const fixture = async (type: string, width: number, height: number) => Buffer.from(await page.evaluate(
    ({ type, width, height }) => {
      const image = document.createElement("canvas");
      image.width = width;
      image.height = height;
      return image.toDataURL(type).split(",")[1];
    },
    { type, width, height },
  ), "base64");

  const png = await fixture("image/png", 32, 24);
  await input.setInputFiles({ name: "original.png", mimeType: "image/png", buffer: png });
  const original = canvas.getByRole("img", { name: "original.png" });
  await expect(original).toBeVisible();
  await expect(canvas.getByText("32 × 24 px")).toBeVisible();
  const originalUrl = (await original.getAttribute("src"))!;
  expect(await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), originalUrl))
    .toEqual(Array.from(png));

  const badFiles = [
    { name: "empty.png", buffer: Buffer.alloc(0), message: "file is empty" },
    { name: "fake.png", buffer: Buffer.from("not an image"), message: "Choose a PNG, JPEG or WebP" },
    { name: "truncated.png", buffer: png.subarray(0, 20), message: "image couldn’t be opened" },
    { name: "large.png", buffer: Buffer.alloc(20 * 1024 * 1024 + 1), message: "20 MiB" },
    { name: "wide.png", buffer: await fixture("image/png", 8193, 1), message: "8,192 px" },
    { name: "many-pixels.png", buffer: await fixture("image/png", 4100, 4000), message: "16 megapixels" },
  ];
  for (const { name, buffer, message } of badFiles) {
    await input.setInputFiles({ name, mimeType: "image/png", buffer });
    await expect(canvas.getByRole("alert")).toContainText(message);
    await expect(original).toHaveAttribute("src", originalUrl);
  }

  const pickerPromise = page.waitForEvent("filechooser");
  await canvas.getByRole("button", { name: "Replace image" }).click();
  await (await pickerPromise).setFiles({
    name: "replacement.jpg",
    mimeType: "",
    buffer: await fixture("image/jpeg", 48, 36),
  });
  const jpeg = canvas.getByRole("img", { name: "replacement.jpg" });
  await expect(jpeg).toBeVisible();
  await expect(canvas.getByText("48 × 36 px")).toBeVisible();
  await expect(canvas.getByRole("alert")).toHaveCount(0);
  const replacementUrl = (await jpeg.getAttribute("src"))!;
  const canRead = (url: string) => page.evaluate((value) => fetch(value).then(() => true, () => false), url);
  expect(await canRead(originalUrl)).toBe(false);
  expect(await canRead(replacementUrl)).toBe(true);

  await page.getByRole("link", { name: "Back to Afterframe" }).click();
  await expect(page).toHaveURL("/");
  expect(await canRead(replacementUrl)).toBe(false);
  expect(unexpectedRequests).toEqual([]);
});

test("Studio renders live composition canvas, zoom controls, and theme-independent output", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();

  await expect.poll(async () => canvas.evaluate((el: HTMLCanvasElement) => el.width)).toBe(704);
  await expect.poll(async () => canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(450);

  const lightDataUrl = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByRole("button", { name: "Reset zoom" })).toHaveText("125%");
  await page.getByRole("button", { name: "Reset zoom" }).click();
  await expect(page.getByRole("button", { name: "Reset zoom" })).toHaveText("Fit");

  await page.getByRole("button", { name: /Switch to dark mode|Dark/i }).click();
  const darkDataUrl = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  expect(darkDataUrl).toBe(lightDataUrl);
});

test("Studio lands on Frame, switches window frame presets, and resets only the frame", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect.poll(async () => canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(450);
  const readPreview = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext("2d")!;
    return {
      height: el.height,
      background: Array.from(ctx.getImageData(2, 2, 1, 1).data),
      image: Array.from(ctx.getImageData(el.width / 2, el.height / 2, 1, 1).data),
    };
  });
  const { image } = await readPreview();

  await expect(page.getByRole("complementary", { name: "Frame" })).toBeVisible();
  const presets = page.getByRole("radiogroup", { name: "Window frame presets" });
  await expect(presets.getByRole("radio")).toHaveCount(7);

  await presets.getByRole("radio", { name: "Frameless" }).click();
  await expect(page.getByText("Output 704 × 414 px")).toBeVisible();
  await expect.poll(async () => canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(414);

  await presets.getByRole("radio", { name: "Browser" }).click();
  await expect(page.getByText("Output 704 × 456 px")).toBeVisible();
  await page.getByLabel("Address bar text").fill("docs.afterframe.app");
  await expect.poll(async () => canvas.evaluate((el: HTMLCanvasElement) => el.height)).toBe(456);

  await page.getByText("Advanced settings").click();
  await expect.poll(() => page.getByRole("complementary", { name: "Frame" }).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Custom title bar color" }).click();
  const colorDialog = page.getByRole("dialog", { name: "Custom title bar color" });
  await expect(colorDialog).toBeInViewport({ ratio: 1 });
  const box = (await colorDialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  await page.keyboard.press("Escape");
  await expect(colorDialog).toBeHidden();

  await selectTool(page, "Background");
  await page.getByRole("tab", { name: "Solid" }).click();
  await page.getByRole("radio", { name: "Sage" }).click();
  const sage = [202, 216, 204, 255];
  await expect.poll(readPreview).toMatchObject({ height: 456, background: sage });

  await selectTool(page, "Frame");
  await page.getByRole("button", { name: "Reset frame", exact: true }).click();
  await expect(presets.getByRole("radio", { name: "macOS Light" })).toBeChecked();
  await expect(canvas).toBeVisible();
  await expect.poll(readPreview).toEqual({ height: 450, background: sage, image });
});

test("Studio updates backgrounds, transparency checkerboard, and composition padding", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();

  await page.getByRole("navigation", { name: "Editing tools" }).getByRole("button", { name: "Background" }).click();
  await page.getByRole("tab", { name: "Solid" }).click();
  await page.getByRole("radio", { name: "Sage" }).click();
  const activeSolidColor = page.getByTestId("active-solid-color");
  await expect(activeSolidColor).toContainText("Sage");
  await page.getByLabel("Hexadecimal color").fill("#123456");
  await expect(activeSolidColor).toContainText("#123456");
  await expect(activeSolidColor).not.toContainText("Sage");
  await page.getByRole("radio", { name: "Sage" }).click();

  await expect.poll(async () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const pixel = el.getContext("2d")!.getImageData(2, 2, 1, 1).data;
      return `${pixel[0]},${pixel[1]},${pixel[2]}`;
    })
  ).toBe("202,216,204");

  await page.getByRole("tab", { name: "Transparent" }).click();
  await expect.poll(async () =>
    canvas.evaluate((el: HTMLCanvasElement) => el.getContext("2d")!.getImageData(2, 2, 1, 1).data[3])
  ).toBe(0);

  await page.getByRole("navigation", { name: "Editing tools" }).getByRole("button", { name: "Layout", exact: true }).click();
  const paddingSlider = page.getByRole("slider", { name: "Padding" });
  await paddingSlider.fill("64");
  await expect(page.getByText("Output 768 × 514 px")).toBeVisible();
});

test("Studio supports manual cropping with react-image-crop, aspect ratios, apply, and reset", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();

  await selectTool(page, "Crop image");
  await expect(page.locator(".ReactCrop")).toBeVisible();
  await expect(page.locator(".ReactCrop__crop-selection")).toBeVisible();
  await expect(page.locator(".ReactCrop__drag-handle.ord-se")).toBeVisible();

  const ratios = page.getByRole("radiogroup", { name: "Crop aspect ratio" });
  await expect(ratios.getByRole("radio")).toHaveCount(8);
  await ratios.getByRole("radio", { name: "1:1" }).click();

  const socialPresets = page.getByRole("radiogroup", { name: "Social media crop presets" });
  await expect(socialPresets.getByRole("radio")).toHaveCount(4);
  const youtube = socialPresets.getByRole("radio", { name: /YouTube/ });
  const xPreset = socialPresets.getByRole("radio", { name: /X/ });
  const instagram = socialPresets.getByRole("radio", { name: /Instagram/ });
  const linkedin = socialPresets.getByRole("radio", { name: /LinkedIn/ });

  await expect(youtube).toContainText("16:9");
  await expect(xPreset).toContainText("16:9");
  await expect(instagram).toContainText("4:5");
  await expect(linkedin).toContainText("1.91:1");

  await youtube.click();
  await expect(youtube).toHaveAttribute("aria-checked", "true");
  await expect(xPreset).toHaveAttribute("aria-checked", "false");
  await linkedin.click();
  await expect(linkedin).toHaveAttribute("aria-checked", "true");
  await expect(youtube).toHaveAttribute("aria-checked", "false");

  await page.getByRole("button", { name: "Apply" }).click();
  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByText("Output 704 × 450 px")).toHaveCount(0);

  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();
});

test("Studio switches platform canvas presets and custom dimensions", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  await selectTool(page, "Output size");
  const presets = page.getByRole("radiogroup", { name: "Canvas presets" });
  await expect(presets.getByRole("radio")).toHaveCount(7);

  await presets.getByRole("radio", { name: /X Post/ }).click();
  await expect(page.getByText("Output 1600 × 900 px")).toBeVisible();

  await presets.getByRole("radio", { name: /Instagram Square/ }).click();
  await expect(page.getByText("Output 1080 × 1080 px")).toBeVisible();

  await page.getByRole("button", { name: "Swap orientation" }).click();
  await expect(page.getByText("Output 1080 × 1080 px")).toBeVisible();

  await page.getByLabel("Canvas width").fill("1400");
  await expect(page.getByText("Output 1400 × 1400 px")).toBeVisible();

  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();
});

test("Studio applies isolated photo adjustments, compare toggle, rotation, and reset", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();

  const beforeBg = await canvas.evaluate((el: HTMLCanvasElement) =>
    Array.from(el.getContext("2d")!.getImageData(2, 2, 1, 1).data)
  );
  const beforeCenter = await canvas.evaluate((el: HTMLCanvasElement) =>
    Array.from(el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data)
  );

  await selectTool(page, "Adjust image");
  await page.getByRole("slider", { name: "Brightness" }).fill("60");

  await expect.poll(async () => {
    const center = await canvas.evaluate((el: HTMLCanvasElement) =>
      Array.from(el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data)
    );
    return center[0] > beforeCenter[0];
  }).toBe(true);

  // Frame/background pixel remains isolated
  const afterBg = await canvas.evaluate((el: HTMLCanvasElement) =>
    Array.from(el.getContext("2d")!.getImageData(2, 2, 1, 1).data)
  );
  expect(afterBg).toEqual(beforeBg);

  // Compare toggle shows original without mutating state
  await page.getByRole("button", { name: "Compare original" }).click();
  await expect.poll(async () =>
    canvas.evaluate((el: HTMLCanvasElement) =>
      Array.from(el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data)
    )
  ).toEqual(beforeCenter);
  await page.getByRole("button", { name: "Show edited" }).click();

  // Rotation swaps output dimensions cleanly
  await page.getByRole("button", { name: "Rotate +90°" }).click();
  await expect(page.getByText("Output 414 × 740 px")).toBeVisible();

  await page.getByRole("button", { name: "Reset all", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Brightness" })).toHaveValue("0");
});

test("Studio supports Ctrl+Z undo/redo and confirms reset all", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();

  const presets = page.getByRole("radiogroup", { name: "Window frame presets" });
  await expect(presets.getByRole("radio")).toHaveCount(7);

  await presets.getByRole("radio", { name: "Browser" }).click();
  await expect(page.getByText("Output 704 × 456 px")).toBeVisible();

  // Keyboard shortcut Ctrl+Z / Meta+Z undoes frame change
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();

  await page.keyboard.press(process.platform === "darwin" ? "Meta+Shift+z" : "Control+Shift+z");
  await expect(page.getByText("Output 704 × 456 px")).toBeVisible();

  const reset = page.getByRole("button", { name: "Reset all edits" });
  await reset.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Reset entire composition?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Output 704 × 456 px")).toBeVisible();
  await expect(reset).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Reset edits" }).click();
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();
});

test("Escape from reset on mobile returns focus to More without losing the edit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  await selectTool(page, "Background");
  await page.getByRole("tab", { name: "Solid" }).click();
  const sage = page.getByRole("radio", { name: "Sage" });
  await sage.click();

  const more = page.getByRole("button", { name: "More", exact: true });
  await more.press("Enter");
  await page.getByRole("button", { name: "Reset all edits" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Reset entire composition?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(more).toBeFocused();
  await expect(sage).toHaveAttribute("aria-checked", "true");
});

test("Studio adds solid, blur, and pixelate privacy masks aligned with content and deletes them", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();

  await selectTool(page, "Redact");
  await expect(page.getByLabel("Privacy redaction canvas overlay")).toBeVisible();

  // Add a Solid opaque redaction region in the center (#1c2026 -> 28,32,38)
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByText("Region 1 · solid")).toBeVisible();

  await expect.poll(async () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const p = el.getContext("2d")!.getImageData(Math.round(el.width / 2), Math.round(el.height / 2), 1, 1).data;
      return `${p[0]},${p[1]},${p[2]}`;
    })
  ).toBe("28,32,38");

  // Switch selected mask to Blur and Pixelate cleanly
  await page.getByRole("button", { name: "Blur" }).click();
  await expect(page.getByText("Region 1 · blur")).toBeVisible();
  await page.getByRole("button", { name: "Pixelate" }).click();
  await expect(page.getByText("Region 1 · pixelate")).toBeVisible();

  // Delete region removes mask
  await page.getByRole("button", { name: "Delete selected region" }).click();
  await expect(page.getByText("Region 1")).toHaveCount(0);
});

test("Studio exposes the selected privacy region with aria-pressed and deletes the named region by keyboard", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  await expect(page.getByTestId("studio-render-canvas")).toBeVisible();

  await selectTool(page, "Redact");
  await page.getByRole("button", { name: "Add region" }).click();
  await page.getByRole("button", { name: "Add region" }).click();

  const regionList = page.getByLabel("Redaction regions");
  const regionButtons = regionList.getByRole("button", { name: /^Region [12] · / });
  const region1 = page.getByRole("button", { name: "Region 1 · solid" });
  const region2 = page.getByRole("button", { name: "Region 2 · solid" });
  await expect(regionButtons).toHaveCount(2);
  await expect(region2).toHaveAttribute("aria-pressed", "true");
  await expect(region1).toHaveAttribute("aria-pressed", "false");

  // Switch regions: exactly one button reports pressed and its row is highlighted.
  await region1.click();
  await expect(region1).toHaveAttribute("aria-pressed", "true");
  await expect(region2).toHaveAttribute("aria-pressed", "false");
  await expect(regionList.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(regionList.locator('[data-selected="true"]')).toHaveCount(1);
  await expect(regionList.locator('[data-selected="true"]')).toContainText("Region 1 · solid");
  await expect(region1.locator("..")).toHaveAttribute("data-selected", "true");
  await expect(region2.locator("..")).toHaveAttribute("data-selected", "false");

  await region2.click();
  await expect(region2).toHaveAttribute("aria-pressed", "true");
  await expect(region1).toHaveAttribute("aria-pressed", "false");
  await expect(regionList.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(region2.locator("..")).toHaveAttribute("data-selected", "true");

  // Each delete button names its region and works with the keyboard.
  await region1.click();
  const deleteRegion1 = page.getByRole("button", { name: "Delete Region 1", exact: true });
  const deleteRegion2 = page.getByRole("button", { name: "Delete Region 2", exact: true });
  await expect(deleteRegion1).toHaveCount(1);
  await expect(deleteRegion2).toHaveCount(1);
  await deleteRegion2.focus();
  await expect(deleteRegion2).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Region 2 · solid")).toHaveCount(0);
  await expect(region1).toBeVisible();
  await expect(region1).toHaveAttribute("aria-pressed", "true");
  await expect(regionList.locator('[data-selected="true"]')).toHaveCount(1);

  await deleteRegion1.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(/^Region \d+ · /)).toHaveCount(0);
});

test("Studio exports PNG/JPEG/WebP locally at exact dimensions and preserves transparency", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  // Enable transparent background so PNG export checks alpha preservation
  await page.getByRole("navigation", { name: "Editing tools" }).getByRole("button", { name: "Background" }).click();
  await page.getByRole("tab", { name: "Transparent" }).click();

  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export image" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("704 × 450 px")).toBeVisible();

  const [pngDownload] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download PNG" }).click(),
  ]);
  expect(pngDownload.suggestedFilename()).toBe("afterframe-studio-sample-704x450.png");

  const { readFile } = await import("node:fs/promises");
  const pngBytes = Array.from(await readFile((await pngDownload.path())!));
  const decodedPng = await page.evaluate(async (bytes) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    const alpha = ctx.getImageData(2, 2, 1, 1).data[3];
    bmp.close();
    return { w: c.width, h: c.height, alpha };
  }, pngBytes);
  expect(decodedPng).toEqual({ w: 704, h: 450, alpha: 0 });

  // Switch to 2x JPEG and verify dimensions & white opaque corner
  await dialog.getByRole("button", { name: /2×/ }).click();
  await dialog.getByRole("button", { name: "JPEG" }).click();
  const [jpgDownload] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download JPEG" }).click(),
  ]);
  expect(jpgDownload.suggestedFilename()).toBe("afterframe-studio-sample-1408x900.jpeg");

  const jpgBytes = Array.from(await readFile((await jpgDownload.path())!));
  const decodedJpg = await page.evaluate(async (bytes) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
    const bmp = await createImageBitmap(blob);
    const w = bmp.width;
    const h = bmp.height;
    bmp.close();
    return { w, h };
  }, jpgBytes);
  expect(decodedJpg).toEqual({ w: 1408, h: 900 });

  await dialog.getByRole("button", { name: "WEBP", exact: true }).click();
  const [webpDownload] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download WEBP" }).click(),
  ]);
  const webp = await readFile((await webpDownload.path())!);
  expect(webp.subarray(8, 12).toString()).toBe("WEBP");
  const webpSize = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/webp" }));
    const dimensions = [bitmap.width, bitmap.height];
    bitmap.close();
    return dimensions;
  }, Array.from(webp));
  expect(webpSize).toEqual([1408, 900]);
});

test("Studio fits desktop, tablet, and mobile viewports without overflow and manages dialog focus", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();

  for (const width of [1920, 1440, 1280, 1024, 820, 768, 390, 375, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(canvas).toBeVisible();
    await expect(page.getByRole("button", { name: "Export" })).toBeVisible();
  }

  // Export dialog opens cleanly inside 360px mobile viewport, receives focus, and closes on Escape
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export image" });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  await expect(dialog.getByRole("button", { name: "Close export dialog" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("Smart Trim tolerance explains what a higher value does", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  await expect(page.getByTestId("studio-render-canvas")).toBeVisible();
  await selectTool(page, "Crop image");

  const hint = "Higher tolerance lets Smart Trim treat more shades similar to the border color as part of the margin.";
  await expect(page.getByText(hint)).toBeVisible();
  await expect(page.getByRole("slider", { name: "Smart Trim tolerance" })).toHaveAccessibleDescription(hint);
});

test("Studio completes the full release workflow: upload, edit across categories, redact, theme, export, and replace", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  // 1-2. Open Studio & upload a portrait fixture with outer whitespace
  await page.goto("/studio");
  const portraitPng = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 200;
      c.height = 300;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 200, 300);
      ctx.fillStyle = "#184e77";
      ctx.fillRect(40, 50, 120, 200);
      return c.toDataURL("image/png").split(",")[1];
    }),
    "base64"
  );
  await page.locator('input[type="file"]').setInputFiles({
    name: "portrait-shot.png",
    mimeType: "image/png",
    buffer: portraitPng,
  });

  const canvas = page.getByTestId("studio-render-canvas");
  await expect(canvas).toBeVisible();
  const rail = page.getByRole("navigation", { name: "Editing tools" });

  // 3. Apply Frame (user lands directly on Frame)
  await expect(page.getByRole("complementary", { name: "Frame" })).toBeVisible();
  await page.getByRole("radio", { name: "Terminal" }).click();

  // 4. Change Background
  await rail.getByRole("button", { name: "Background" }).click();
  await page.getByRole("tab", { name: "Solid" }).click();
  await page.getByRole("radio", { name: "Peach" }).click();

  // 5. Adjust Padding
  await rail.getByRole("button", { name: "Layout", exact: true }).click();
  await page.getByRole("slider", { name: "Padding" }).fill("48");

  // 6. Smart Trim removes outer white margin cleanly
  await selectTool(page, "Crop image");
  await page.getByRole("button", { name: "Auto-trim margins" }).click();
  await expect(page.getByText(/Trimmed to/)).toBeVisible();

  // 7. Platform preset (X Post 1600x900)
  await selectTool(page, "Output size");
  await page.getByRole("radio", { name: /X Post/ }).click();
  await expect(page.getByText("Output 1600 × 900 px")).toBeVisible();

  // 8. Adjustments
  await selectTool(page, "Adjust image");
  await page.getByRole("slider", { name: "Grayscale" }).fill("100");

  // 9. Privacy redaction
  await selectTool(page, "Redact");
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByText("Region 1 · solid")).toBeVisible();

  // 10-12. Undo, Redo, Theme switch
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Region 1 · solid")).toHaveCount(0);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByText("Region 1 · solid")).toBeVisible();
  await page.getByRole("button", { name: /Switch to dark mode|Dark/i }).click();

  // 13. Export and verify exact 1600x900 output
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export image" });
  const [dl1] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download PNG" }).click(),
  ]);
  expect(dl1.suggestedFilename()).toBe("afterframe-x-1600x900.png");
  await page.keyboard.press("Escape");

  // 14-15. Replace image and re-export
  const pickerPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace image" }).click();
  await (await pickerPromise).setFiles("public/images/studio-sample.webp");
  await expect(page.getByText("Output 704 × 450 px")).toBeVisible();

  await page.getByRole("button", { name: "Export" }).click();
  const [dl2] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("dialog", { name: "Export image" }).getByRole("button", { name: "Download PNG" }).click(),
  ]);
  expect(dl2.suggestedFilename()).toBe("afterframe-studio-sample-704x450.png");
  expect(consoleErrors).toEqual([]);
});

test("wide 2× exports use the effective dimensions in the options, filename, feedback and PNG bytes", async ({ page }) => {
  await page.goto("/studio");
  const pixels = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 5000;
    canvas.height = 128;
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "wide.png",
    mimeType: "image/png",
    buffer: Buffer.from(pixels, "base64"),
  });

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Export image" });
  await expect(dialog.getByRole("button", { name: "1× (5064 × 228)" })).toBeVisible();
  await dialog.getByRole("button", { name: "2× (8192 × 369)" }).click();
  await expect(dialog.getByText("8192 × 369 px", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Export filename" })).toHaveValue("afterframe-wide-8192x369.png");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download PNG" }).click(),
  ]);
  const { readFile } = await import("node:fs/promises");
  const png = await readFile((await download.path())!);
  expect(download.suggestedFilename()).toBe("afterframe-wide-8192x369.png");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([8192, 369]);
  await expect(dialog.getByRole("status")).toContainText("Download started: afterframe-wide-8192x369.png (8192 × 369 px).");
  await expect(dialog.getByRole("button", { name: "1× (5064 × 228)" })).toBeVisible();
});

test("direct Copy PNG uses 1× defaults and writes a decodable PNG to the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");

  const trigger = page.getByRole("button", { name: "Export", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "JPEG", exact: true }).click();
  await dialog.getByRole("button", { name: /^2×/ }).click();
  await page.keyboard.press("Escape");

  await expect(page.getByRole("main").getByRole("button", { name: "Download PNG" })).toHaveCount(0);

  await page.getByRole("button", { name: "Copy PNG" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toHaveText("Copied 704 × 450 px PNG to clipboard.");
  const clipboard = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const blob = await item.getType("image/png");
    const bitmap = await createImageBitmap(blob);
    const result = [blob.type, bitmap.width, bitmap.height];
    bitmap.close();
    return result;
  });
  expect(clipboard).toEqual(["image/png", 704, 450]);

  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "write", {
      value: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
    });
  });
  await page.getByRole("button", { name: "Copy PNG" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Couldn’t copy the image to the clipboard. Use Download instead.");
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toHaveCount(0);

  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null);
  });
  await trigger.click();
  await dialog.getByRole("button", { name: "PNG", exact: true }).click();
  await dialog.getByRole("button", { name: /^1×/ }).click();
  await dialog.getByRole("button", { name: "Download PNG" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Could not encode PNG image in this browser.");
  await expect(dialog.getByRole("status").filter({ hasText: "Download started" })).toHaveCount(0);
});

test("Export traps and restores focus and keeps actions reachable through landscape overflow", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  const trigger = page.getByRole("button", { name: "Export", exact: true });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Export image" });
    const close = dialog.getByRole("button", { name: "Close export dialog" });
    const copy = dialog.getByRole("button", { name: "Copy PNG" });

    await expect(close).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(copy).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await dialog.getByRole("button", { name: "JPEG", exact: true }).click();
    await expect(dialog.getByRole("slider", { name: "Export quality" })).toBeVisible();

    const bounds = (await dialog.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    const download = dialog.getByRole("button", { name: "Download JPEG" });
    await download.scrollIntoViewIfNeeded();
    await expect(download).toBeInViewport({ ratio: 1 });
    await expect(copy).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test("the workspace keeps the preview and selected inspector usable across baseline viewports", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  const canvas = page.getByTestId("studio-render-canvas");
  const stage = page.getByRole("region", { name: "Image preview" });
  const exportButton = page.getByRole("button", { name: "Export", exact: true });

  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [820, 1180], [768, 1024], [390, 844], [375, 812], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await selectTool(page, "Redact");
    const inspector = page.getByRole("complementary", { name: "Redact" });
    await expect(inspector.getByRole("button", { name: "Add region" })).toBeInViewport();
    await expect(canvas).toBeInViewport({ ratio: 1 });
    await expect(exportButton).toBeInViewport({ ratio: 1 });

    await selectTool(page, "Adjust image");
    const brightness = page.getByRole("slider", { name: "Brightness", exact: true });
    await brightness.focus();
    await expect(brightness).toBeInViewport();
    expect(await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([0, 0, width, height]);
    await expect(stage).toBeInViewport({ ratio: 1 });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await selectTool(page, "Background");
  await page.getByRole("tab", { name: "Solid" }).click();
  await page.getByRole("radio", { name: "Sage" }).click();
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();

  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  for (let step = 0; step < 4; step++) await zoomIn.click();
  await expect(page.getByRole("button", { name: "Reset zoom" })).toHaveText("200%");
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => stage.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  const pan = await stage.evaluate((node) => {
    node.scrollTo(node.scrollWidth, node.scrollHeight);
    return [node.scrollLeft, node.scrollTop];
  });
  expect(pan[0]).toBeGreaterThan(0);
  expect(pan[1]).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Reset zoom" }).click();
  await expect(canvas).toBeInViewport({ ratio: 1 });
  expect(await stage.evaluate((node) => [node.scrollLeft, node.scrollTop])).toEqual([0, 0]);

  await selectTool(page, "Crop image");
  await expect(page.locator(".ReactCrop__crop-selection")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(canvas).toBeInViewport({ ratio: 1 });
});

test("named tools distinguish cropping from output sizing and work through the expandable dock", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.locator('input[type="file"]').first().setInputFiles("public/images/studio-sample.webp");
  const nav = page.getByRole("navigation", { name: "Editing tools" });
  const more = nav.getByRole("button", { name: "More", exact: true });
  const picker = nav.getByRole("group", { name: "More editing tools" });

  await expect(nav.getByRole("button")).toHaveText(["More", "Frame", "Background", "Layout"]);

  await more.focus();
  await page.keyboard.press("Enter");
  await expect(picker).toBeVisible();
  await expect(picker.getByRole("button", { name: "Adjust image" })).toBeFocused();
  const cropBtn = picker.getByRole("button", { name: "Crop image" });
  await cropBtn.focus();
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(page.locator(".ReactCrop__crop-selection")).toBeVisible();

  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cropBtn).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(more).toBeFocused();
  await expect(page.locator(".ReactCrop__crop-selection")).toBeVisible();

  await page.keyboard.press("Enter");
  const output = picker.getByRole("button", { name: "Output size" });
  await output.focus();
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(more).toBeFocused();
  await expect(page.getByRole("complementary", { name: "Output size" })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Canvas presets" })).toBeVisible();
  await expect(page.locator(".ReactCrop__crop-selection")).toHaveCount(0);

  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(nav.getByRole("button")).toHaveText(["More", "Frame", "Background", "Layout", "Crop image"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(picker).toBeHidden();
  await more.click();
  await expect(picker).toBeVisible();
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(picker).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Export image" })).toBeVisible();
});

test("the import screen opens the sample as an editable local document", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to canvas" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Try a sample" })).toBeInViewport({ ratio: 1 });
  const sampleRoute = "**/images/studio-sample.webp";
  await page.route(sampleRoute, (route) => route.fulfill({ status: 503 }));
  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("The sample couldn’t be opened. Choose an image to continue.");
  await expect(page.getByRole("button", { name: "Choose image" })).toBeEnabled();
  await page.unroute(sampleRoute);
  await page.getByRole("button", { name: "Try a sample" }).click();

  await expect(page.getByTestId("studio-render-canvas")).toBeInViewport();
  await expect(page.getByRole("main", { name: "Afterframe Studio" })).toBeFocused();
  await expect(page.getByRole("img", { name: "studio-sample.webp" })).toHaveAttribute("src", /^blob:/);
  await expect(page.getByRole("navigation", { name: "Editing tools" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy PNG" })).toBeEnabled();
});
