import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import ts from "typescript";

test("Enter deletes only the first privacy region and renumbers the remaining mask", async ({ page }) => {
  await page.goto("/studio");
  await page.locator('input[type="file"]').setInputFiles("public/images/studio-sample.webp");
  const tools = page.getByRole("navigation", { name: "Editing tools" });
  await tools.getByRole("button", { name: "More", exact: true }).click();
  await tools.getByRole("button", { name: "Redact", exact: true }).click();
  await page.getByRole("button", { name: "Add region" }).click();

  // The first mask is centered. Draw the second in the upper left of the image.
  const overlay = page.getByLabel("Privacy redaction canvas overlay");
  const bounds = await overlay.boundingBox();
  expect(bounds).not.toBeNull();
  const { x, y, width, height } = bounds!;
  await page.mouse.move(x + width * 0.1, y + height * 0.1);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.25, y + height * 0.25, { steps: 5 });
  await page.mouse.up();

  const first = page.getByRole("button", { name: "Privacy region 1" });
  const second = page.getByRole("button", { name: "Privacy region 2" });
  await expect(second).toBeVisible();
  const position = await second.boundingBox();
  expect(position!.y + position!.height).toBeLessThan((await first.boundingBox())!.y);

  const removeFirst = page.getByRole("button", { name: "Delete Region 1" });
  await removeFirst.focus();
  await expect(removeFirst).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("button", { name: /^Privacy region / })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Delete Region / })).toHaveCount(1);
  await expect(removeFirst).toBeVisible();
  await expect(page.getByRole("button", { name: "Region 1 · solid" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Region 2 · solid" })).toHaveCount(0);
  expect(await first.boundingBox()).toEqual(position);
});

test("solid redaction protects preview and encoded pixels across overlapping effects and transforms", async ({ page }) => {
  const modules = new Set(["renderer", "adjustments", "canvas-primitives", "editor-state", "export-utils", "privacy-utils"]);
  await page.route("**/__privacy-fixture/**", async route => {
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    if (!modules.has(name)) return route.abort();
    const source = await readFile(`app/studio/${name}.ts`, "utf8");
    await route.fulfill({
      contentType: "text/javascript",
      body: ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).outputText,
    });
  });
  await page.goto("/studio");
  const failures = await page.evaluate(async () => {
    const base = location.origin + "/__privacy-fixture";
    const { renderComposition } = await import(base + "/renderer") as typeof import("../../app/studio/renderer");
    const { createDefaultDocument } = await import(base + "/editor-state") as typeof import("../../app/studio/editor-state");
    const { encodeCompositionBlob } = await import(base + "/export-utils") as typeof import("../../app/studio/export-utils");
    const { sourceRectToOverlayPercent } = await import(base + "/privacy-utils") as typeof import("../../app/studio/privacy-utils");
    const fixture = document.createElement("canvas");
    fixture.width = 200;
    fixture.height = 160;
    const ctx = fixture.getContext("2d")!;
    ctx.fillStyle = "#f5a300";
    ctx.fillRect(0, 0, 200, 160);
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(50, 40, 64, 64);
    const image = new Image();
    image.src = fixture.toDataURL();
    await image.decode();
    const doc = createDefaultDocument({ image, file: new File([], "fixture.png"), url: image.src });
    doc.frame.preset = "frameless";
    doc.frame.showBorder = false;
    doc.composition.padding = 0;
    doc.composition.cornerRadius = 0;
    doc.composition.shadowEnabled = false;
    doc.background.type = "transparent";
    const solid = { id: "solid", x: 50, y: 40, width: 64, height: 64, mode: "solid" as const, intensity: 14, color: "#1c2026" };
    const blur = { ...solid, id: "blur", x: 30, y: 24, width: 110, height: 100, mode: "blur" as const };
    const pixel = { ...blur, id: "pixel", mode: "pixelate" as const };
    const separate = { ...pixel, id: "separate", x: 150, y: 115, width: 25, height: 25 };
    const canvas = document.createElement("canvas");
    const failures: string[] = [];
    for (const masks of [[solid, blur], [solid, pixel], [blur, solid], [pixel, solid], [pixel, solid, blur], [solid, separate]]) {
      doc.privacyMasks = masks;
      for (const transform of [
        { rotation: 0, flipHorizontal: false, flipVertical: false },
        { rotation: 90, flipHorizontal: false, flipVertical: false },
        { rotation: 270, flipHorizontal: true, flipVertical: true },
      ] as const) {
        doc.transform = transform;
        for (const crop of [null, { x: 20, y: 15, width: 170, height: 130 }]) {
          doc.crop = crop;
          const box = sourceRectToOverlayPercent(solid, crop ?? { x: 0, y: 0, width: 200, height: 160 }, transform.rotation, transform.flipHorizontal, transform.flipVertical)!;
          const check = (target: HTMLCanvasElement, tolerance: number, label: string) => {
            const x = Math.floor(target.width * (box.left + box.width / 2) / 100);
            const y = Math.floor(target.height * (box.top + box.height / 2) / 100);
            const rgba = target.getContext("2d")!.getImageData(x, y, 1, 1).data;
            if (rgba[3] !== 255 || [28, 32, 38].some((value, i) => Math.abs(rgba[i] - value) > tolerance)) {
              failures.push(`${masks.map(m => m.id)} ${JSON.stringify(transform)} crop=${!!crop} ${label}: ${rgba}`);
            }
          };
          renderComposition(canvas, doc);
          check(canvas, 0, "preview");
          for (const scale of [1, 2] as const) {
            for (const format of ["png", "jpeg", "webp"] as const) {
              const blob = await encodeCompositionBlob(doc, format, scale, 0.92);
              const bitmap = await createImageBitmap(blob);
              canvas.width = bitmap.width;
              canvas.height = bitmap.height;
              canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
              bitmap.close();
              check(canvas, format === "png" ? 0 : 8, format + scale);
            }
          }
        }
      }
    }
    // Changing only protected source pixels must not change even the surrounding filtered pixels.
    doc.crop = null;
    doc.transform = { rotation: 0, flipHorizontal: false, flipVertical: false };
    doc.privacyMasks = [solid, blur, pixel];
    doc.adjustments.blur = 4;
    doc.adjustments.sharpness = 20;
    renderComposition(canvas, doc);
    const before = canvas.toDataURL();
    ctx.fillStyle = "#00ffff";
    ctx.fillRect(solid.x, solid.y, solid.width, solid.height);
    const alternate = new Image();
    alternate.src = fixture.toDataURL();
    await alternate.decode();
    doc.source = { ...doc.source, image: alternate };
    renderComposition(canvas, doc);
    if (canvas.toDataURL() !== before) failures.push("Protected pixels influenced surrounding output");
    return failures;
  });
  expect(failures).toEqual([]);
});
