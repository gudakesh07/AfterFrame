# Afterframe’s 30 good first issues

Welcome! Pick one task below and check the issue tracker for existing work. If the task is open, leave a comment saying you’d like to take it. Questions are welcome, especially if you need help reproducing a behavior.

Start with [Contributing](CONTRIBUTING.md) for setup and pull request checks. Use synthetic images and bundled sample posts. For a unit test, run `pnpm test tests/unit/crop-utils.test.ts` with your chosen filename. For a browser test, follow the Chromium setup in the guide and run `pnpm test:e2e tests/browser/studio.spec.ts` with your chosen spec.

Maintainers can copy each numbered section into a separate GitHub issue and apply the `good first issue` label. Check for duplicates before publishing.

## 1. Correct the Tools link’s accessible name

**Start in** [app/studio/workspace.tsx](app/studio/workspace.tsx) and [app/tools/tweet/workspace.tsx](app/tools/tweet/workspace.tsx)

Update the two links to /tools so their accessible names match the visible Tools label and destination.

**Verify**

Find each link by role and name in the browser and confirm it opens /tools.

## 2. Explain Smart Trim tolerance

**Start in** [app/studio/crop-panel.tsx](app/studio/crop-panel.tsx)

Add a short hint beside the tolerance slider explaining how it affects the range of colors treated as a margin.

**Verify**

Try a synthetic image with a slightly uneven border at low and high tolerance. Check that the hint matches the result.

## 3. Show the selected solid color in text

**Start in** [app/studio/background-panel.tsx](app/studio/background-panel.tsx)

Display the selected preset’s name beside the solid swatches so users can identify it without relying on color.

**Verify**

Select two presets and then enter a custom hex value. Check that the label follows the selection and clears or shows the hex for a custom color.

## 4. Make the privacy region selection explicit

**Start in** [app/studio/privacy-panel.tsx](app/studio/privacy-panel.tsx)

Expose the selected region’s state to assistive technology on the region selector. Keep the delete action separate.

**Verify**

Create two regions and switch between them. Inspect the accessibility tree for the active state on exactly one selector.

## 5. Clarify the supported URL schemes

**Start in** [app/tools/tweet/url-parser.ts](app/tools/tweet/url-parser.ts)

The malformed URL message suggests HTTPS only. Update it to describe both accepted schemes and give a sample post path.

**Verify**

Check the message for invalid text and confirm both HTTP and HTTPS sample URLs still parse.

## 6. Test Smart Trim at the tolerance boundary

**Start in** [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

Build a small image with a uniform border and a center pixel exactly at the color tolerance. Compare it with a pixel one step beyond.

**Verify**

Assert the resulting bounds for both cases using computeSmartTrimBounds.

## 7. Test Smart Trim’s minimum crop size with a one-pixel subject

**Start in** [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

Place one contrasting pixel off center in a uniform synthetic image.

**Verify**

On a 20 × 20 image, assert that Smart Trim returns `null` for a single contrasting pixel and accepts a 4 × 4 subject at the 20% threshold.

## 8. Check crop coordinates after a half turn

**Start in** [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

Extend the rotation example with an asymmetric crop on a rectangular source rotated 180 degrees.

**Verify**

Assert the expected opposite corner and round-trip the crop back to source coordinates.

## 9. Check crop coordinates after a left turn

**Start in** [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

Add a 270-degree case using a non-square source and a crop touching one edge.

**Verify**

Assert the oriented edge and swapped dimensions, then convert back to the original crop.

## 10. Test a mask touching the crop boundary

**Start in** [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

Place a mask just outside the crop with one edge touching it.

**Verify**

Assert that the overlay conversion returns null for the zero-area intersection.

## 11. Test a mask covering the entire crop

**Start in** [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

Use a source mask larger than the active crop on all four sides.

**Verify**

Assert that the visible mask spans 100% of the overlay in both directions.

## 12. Check mask placement after a vertical flip

**Start in** [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

Use a small mask near the top edge and flip the image vertically.

**Verify**

Assert that the mask moves to the corresponding bottom position and converts back to the original source rectangle.

## 13. Check transparency during grayscale adjustment

**Start in** [tests/unit/adjustments.test.ts](tests/unit/adjustments.test.ts)

Apply grayscale to a synthetic pixel with partial transparency.

**Verify**

Assert that the RGB channels become equal and the alpha byte stays unchanged.

## 14. Test adjustment cache invalidation

**Start in** [tests/unit/adjustments.test.ts](tests/unit/adjustments.test.ts)

Reuse the existing cache fixture and change only exposure between renders.

**Verify**

Assert that the adjusted pixels change and repeating the new settings reuses the result.

## 15. Check redo after a new edit

**Start in** [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

Undo a background change, then choose a different background.

**Verify**

Assert that redo cannot restore the discarded choice and undo restores the previous background.

## 16. Check undo for a grouped slider edit

**Start in** [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

Extend the slider transaction test with several intermediate values and a final commit.

**Verify**

Assert that one undo restores the starting value and one redo restores the final value.

## 17. Test custom canvas height limits

**Start in** [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

Use the existing dimension limits to test heights just below and above the supported range.

**Verify**

Assert that each height clamps to the corresponding limit while a valid width stays intact.

## 18. Test blank export filenames

**Start in** [tests/unit/export-utils.test.ts](tests/unit/export-utils.test.ts)

Pass whitespace to normalizeExportFilename for PNG and JPEG.

**Verify**

Assert the fallback basename and the correct extension for each format.

## 19. Test filenames with multiple dots

**Start in** [tests/unit/export-utils.test.ts](tests/unit/export-utils.test.ts)

Normalize a filename such as release.v2.png for JPEG export.

**Verify**

Assert that the version suffix survives and the output has one JPEG extension.

## 20. Check mobile Twitter post links

**Start in** [tests/unit/tweet-retrieval.test.ts](tests/unit/tweet-retrieval.test.ts)

Add a parser case for a mobile.twitter.com link with a photo suffix and surrounding whitespace.

**Verify**

Assert that the result contains the original ID and the canonical x.com/i/status URL.

## 21. Check the maximum supported post ID length

**Start in** [tests/unit/tweet-retrieval.test.ts](tests/unit/tweet-retrieval.test.ts)

Exercise the URL parser with 25 and 26 digits using string fixtures.

**Verify**

Assert that the first ID survives exactly and the second is rejected.

## 22. Test the exact Tweet Studio pixel budget

**Start in** [tests/unit/tweet-export.test.ts](tests/unit/tweet-export.test.ts)

Use a 6000 × 4000 output at 1× and increase the height by one pixel for a second case.

**Verify**

Assert that the first fits the budget and the second exceeds it.

## 23. Check wrapping for emoji with skin tones

**Start in** [tests/unit/tweet-layout.test.ts](tests/unit/tweet-layout.test.ts)

Extend the long-word wrapping fixture with repeated emoji that include skin-tone modifiers.

**Verify**

Force a line break and verify that every modifier stays with its emoji and joining the lines restores the input.

## 24. Check frame reset in Screenshot Studio

**Start in** [tests/browser/studio.spec.ts](tests/browser/studio.spec.ts)

Load the existing screenshot fixture, change the frame preset and use Reset frame.

**Verify**

Assert that the macOS light preset returns and the screenshot remains visible.

## 25. Check Escape in the reset confirmation

**Start in** [tests/browser/studio.spec.ts](tests/browser/studio.spec.ts)

Make an edit, open the reset confirmation and press Escape.

**Verify**

Assert that the dialog closes and the edited value remains visible.

## 26. Check keyboard deletion of a privacy region

**Start in** [tests/browser/privacy.spec.ts](tests/browser/privacy.spec.ts)

Create two regions with the existing fixture and activate the first delete button using the keyboard.

**Verify**

Assert that only the intended region disappears and the remaining region is labeled Region 1.

## 27. Check keyboard navigation from Tools

**Start in** [tests/browser/tools.spec.ts](tests/browser/tools.spec.ts)

Use Tab and Enter to open Screenshot Studio from the tools directory.

**Verify**

Assert that the focused link has a visible focus indicator and the destination is /studio.

## 28. Document a first screenshot export

**Start in** [README.md](README.md)

Add a short walkthrough from opening /studio to downloading a PNG using a synthetic image.

**Verify**

Follow the steps in a fresh session and verify the downloaded file opens.

## 29. Document offline Tweet Studio testing

**Start in** [CONTRIBUTING.md](CONTRIBUTING.md)

Explain how to exercise the bundled sample posts with experimental retrieval disabled. Link to the existing browser spec.

**Verify**

Follow the instructions with retrieval disabled and export a sample post without fetching a live post.

## 30. Explain how to run one browser spec

**Start in** [CONTRIBUTING.md](CONTRIBUTING.md)

Add a focused Playwright command for the privacy spec beside the existing full-suite instructions. Mention the production build prerequisite.

**Verify**

Run the documented command after setup and confirm Playwright selects only privacy.spec.ts.
