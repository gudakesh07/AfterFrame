# Afterframe · 30 good first issues

Pick one issue and check the tracker for existing work. Each section is ready to copy into GitHub. Use the indicated form and add the `good first issue` label. Follow the [contribution guide](CONTRIBUTING.md) for setup and pull request checks. Use synthetic screenshots and bundled posts.

| Type | Issues | GitHub form |
| --- | --- | --- |
| Accessibility bug | 1, 4 | Bug report |
| Feature | 2, 3 | Feature request |
| Copy improvement | 5 | Contribution task |
| Unit test | 6–23 | Contribution task |
| Browser test | 24–27 | Contribution task |
| Documentation | 28–30 | Contribution task |

## 1. Correct the Tools link’s accessible name

**Type** · Accessibility bug  
**GitHub form** · Bug report  
**Relevant files** · [app/studio/workspace.tsx](app/studio/workspace.tsx), [app/tools/tweet/workspace.tsx](app/tools/tweet/workspace.tsx), [tests/browser/studio.spec.ts](tests/browser/studio.spec.ts), [tests/browser/tweet.spec.ts](tests/browser/tweet.spec.ts)

### Context

Both studio headers display **Tools** but announce “Back to Image Studio” because an explicit aria-label overrides the link text. A screen reader user hears the wrong destination.

### Proposed change

Remove the overriding label in both headers. Use the visible text as the accessible name.

### Acceptance criteria

- [ ] On /studio and /tools/tweet, locate exactly one link with `getByRole("link", { name: "Tools", exact: true })`.
- [ ] Activate it with Enter and verify the URL ends in /tools. Cover both routes in Playwright.

## 2. Explain Smart Trim tolerance

**Type** · Feature  
**GitHub form** · Feature request  
**Relevant files** · [app/studio/crop-panel.tsx](app/studio/crop-panel.tsx)

### Context

A user adjusting tolerance needs to know whether increasing the value includes more or fewer shades of the border. Smart Trim compares each channel against the reference color.

### Proposed change

Explain in one sentence that higher tolerance lets more similar shades count as margin.

### Acceptance criteria

- [ ] The hint is visible beside the slider and available to screen readers.
- [ ] A border that differs by 10 red-channel units from the reference falls outside a tolerance of 5 and within a tolerance of 12.

## 3. Show the selected solid color in text

**Type** · Feature  
**GitHub form** · Feature request  
**Relevant files** · [app/studio/background-panel.tsx](app/studio/background-panel.tsx)

### Context

The solid swatches have names in their tooltips and accessible labels. A user who selects a color on a touch screen needs a persistent way to identify it.

### Proposed change

Use the existing swatch names to display the active color beside the grid.

### Acceptance criteria

- [ ] Selecting a preset or a matching recent color shows the correct name.
- [ ] Entering a custom color shows its hex value and removes the previous preset name.

## 4. Make the privacy region selection explicit

**Type** · Accessibility bug  
**GitHub form** · Bug report  
**Relevant files** · [app/studio/privacy-panel.tsx](app/studio/privacy-panel.tsx)

### Context

The region list marks the active row with data-selected. The selection button itself exposes no state, so screen reader users may struggle to identify the region they are editing.

### Proposed change

Expose the selected state on the existing region button using aria-pressed.

### Acceptance criteria

- [ ] After switching between two regions, exactly one button reports pressed and its row is highlighted.
- [ ] The separate delete button still identifies the correct region and works with the keyboard.

## 5. Clarify the supported URL schemes

**Type** · Copy improvement  
**GitHub form** · Contribution task  
**Relevant files** · [app/tools/tweet/url-parser.ts](app/tools/tweet/url-parser.ts)

### Context

The parser accepts HTTP and HTTPS post links, but the message for malformed input suggests only HTTPS. This can send users looking for a different link when the problem is the URL format.

### Proposed change

Update the malformed-input message with both schemes and a sample path such as /user/status/123.

### Acceptance criteria

- [ ] Invalid text produces the revised guidance.
- [ ] Both schemes still resolve to the same canonical HTTPS post URL.

## 6. Test Smart Trim at the tolerance boundary

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

### Context

A change from an inclusive to an exclusive comparison would alter which border pixels Smart Trim removes at the slider’s exact threshold.

### Proposed change

Use a 20 × 20 opaque image with a uniform border and a centered 10 × 10 square. Vary only the red channel by 12 and then 13 at tolerance 12.

### Acceptance criteria

- [ ] A difference of 12 yields null because the whole image matches the margin.
- [ ] A difference of 13 yields bounds x=5, y=5, width=10, height=10.

**Run** · `pnpm test tests/unit/crop-utils.test.ts`

## 7. Test Smart Trim’s minimum crop size with a one-pixel subject

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

### Context

Smart Trim rejects candidate crops narrower or shorter than 20% of the image. A single contrasting pixel could otherwise cause a screenshot to collapse to a tiny crop.

### Proposed change

Use a uniform 20 × 20 image with one contrasting pixel at (7, 9).

### Acceptance criteria

- [ ] The single pixel produces null, leaving the original image intact.
- [ ] A contrasting 4 × 4 square at the same position produces a valid crop at the 20% threshold.

**Run** · `pnpm test tests/unit/crop-utils.test.ts`

## 8. Check crop coordinates after a half turn

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

### Context

A half turn reverses both axes. A round-trip test alone can miss an error shared by the forward and reverse conversions.

### Proposed change

Use a 200 × 100 source with a crop at (20, 10) measuring 60 × 30.

### Acceptance criteria

- [ ] At 180°, the oriented crop starts at 60% horizontally and 60% vertically and spans 30% on both axes.
- [ ] Converting back recovers the original coordinates and dimensions.

**Run** · `pnpm test tests/unit/crop-utils.test.ts`

## 9. Check crop coordinates after a left turn

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/crop-utils.test.ts](tests/unit/crop-utils.test.ts)

### Context

A left turn swaps the source axes. An edge-aligned crop makes a misplaced origin easy to detect.

### Proposed change

Use a 200 × 100 source with a 40 × 30 crop at (0, 10) and rotate 270°.

### Acceptance criteria

- [ ] The oriented rectangle starts at (10%, 80%) and measures 30% × 20%.
- [ ] The reverse conversion recovers the original edge and size.

**Run** · `pnpm test tests/unit/crop-utils.test.ts`

## 10. Test a mask touching the crop boundary

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

### Context

Two rectangles can share a boundary without sharing any pixels. A zero-width privacy overlay would leave a misleading selection handle.

### Proposed change

Use a crop beginning at x=40 and a mask ending at x=40 with overlapping vertical ranges.

### Acceptance criteria

- [ ] The conversion returns null for the touching edges.
- [ ] Moving the mask one pixel into the crop produces a visible one-pixel intersection.

**Run** · `pnpm test tests/unit/privacy-utils.test.ts`

## 11. Test a mask covering the entire crop

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

### Context

Users can crop a screenshot after applying a large privacy mask. The visible overlay should cover the entire new crop when the mask surrounds it.

### Proposed change

Use an inset crop and a source mask extending beyond all four crop edges.

### Acceptance criteria

- [ ] The overlay starts at (0%, 0%) and spans 100% in both directions.
- [ ] The conversion leaves the original source mask intact.

**Run** · `pnpm test tests/unit/privacy-utils.test.ts`

## 12. Check mask placement after a vertical flip

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/privacy-utils.test.ts](tests/unit/privacy-utils.test.ts)

### Context

A vertical flip changes where a redaction appears. An incorrect mapping could leave sensitive content exposed in the preview.

### Proposed change

Use a 100 × 100 source with a 20 × 10 mask at (15, 5) and enable vertical flip.

### Acceptance criteria

- [ ] The overlay begins at (15%, 85%) with the original size.
- [ ] Converting the overlay back recovers the original mask.

**Run** · `pnpm test tests/unit/privacy-utils.test.ts`

## 13. Check transparency during grayscale adjustment

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/adjustments.test.ts](tests/unit/adjustments.test.ts)

### Context

Grayscale should preserve the transparency of antialiased edges. A fully opaque fixture cannot detect a change to partial opacity.

### Proposed change

Apply full grayscale to a pixel with RGBA values (200, 100, 50, 128).

### Acceptance criteria

- [ ] The three output color channels are equal.
- [ ] The alpha channel remains exactly 128.

**Run** · `pnpm test tests/unit/adjustments.test.ts`

## 14. Test adjustment cache invalidation

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/adjustments.test.ts](tests/unit/adjustments.test.ts)

### Context

The adjustment cache saves work when unrelated settings change. A stale entry after an exposure edit could leave the preview showing the previous brightness.

### Proposed change

Reuse the existing canvas fixture with a midtone pixel and change exposure between renders.

### Acceptance criteria

- [ ] The second render produces different pixel values.
- [ ] Repeating the second settings reuses the cached canvas.

**Run** · `pnpm test tests/unit/adjustments.test.ts`

## 15. Check redo after a new edit

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

### Context

After undoing an edit, a new choice creates a different history branch. Redo should never bring back the abandoned background.

### Proposed change

Start with background A, select B, undo, then select C.

### Acceptance criteria

- [ ] Redo is unavailable or leaves C active.
- [ ] Undo returns to A and redo now restores C.

**Run** · `pnpm test tests/unit/editor-state.test.ts`

## 16. Check undo for a grouped slider edit

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

### Context

Dragging a slider emits many updates. Users expect a single undo to reverse the entire drag.

### Proposed change

Extend the existing transaction fixture with at least three distinct values before committing.

### Acceptance criteria

- [ ] One undo restores the value from before the drag.
- [ ] One redo restores the final value without visiting intermediate values.

**Run** · `pnpm test tests/unit/editor-state.test.ts`

## 17. Test custom canvas height limits

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/editor-state.test.ts](tests/unit/editor-state.test.ts)

### Context

Custom canvas dimensions must stay within the editor’s supported range. Height needs independent coverage because width and height can be edited separately.

### Proposed change

Use the existing limits and keep width at a valid interior value.

### Acceptance criteria

- [ ] A height one unit below the minimum clamps to the minimum.
- [ ] A height one unit above the maximum clamps to the maximum. Width stays fixed in both cases.

**Run** · `pnpm test tests/unit/editor-state.test.ts`

## 18. Test blank export filenames

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/export-utils.test.ts](tests/unit/export-utils.test.ts)

### Context

A user can clear the filename field or paste spaces. The resulting download should still have a recognizable name and the selected extension.

### Proposed change

Pass whitespace to normalizeExportFilename with each supported format.

### Acceptance criteria

- [ ] PNG and JPEG yield `afterframe-export.png` and `afterframe-export.jpeg`.
- [ ] WebP yields `afterframe-export.webp` with no surrounding whitespace.

**Run** · `pnpm test tests/unit/export-utils.test.ts`

## 19. Test filenames with multiple dots

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/export-utils.test.ts](tests/unit/export-utils.test.ts)

### Context

Versioned screenshots often have dots in the basename. Changing the export format should preserve the version identifier.

### Proposed change

Use `release.v2.png` as input and select JPEG.

### Acceptance criteria

- [ ] The output is exactly `release.v2.jpeg`.
- [ ] An uppercase source extension produces the same result.

**Run** · `pnpm test tests/unit/export-utils.test.ts`

## 20. Check mobile Twitter post links

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/tweet-retrieval.test.ts](tests/unit/tweet-retrieval.test.ts)

### Context

Copied mobile links can include a photo path and surrounding spaces. The post parser needs to extract the post ID independently of the attachment.

### Proposed change

Use a padded string containing `https://mobile.twitter.com/user/status/123/photo/1`.

### Acceptance criteria

- [ ] The parser returns the string ID `123`.
- [ ] The canonical URL is exactly `https://x.com/i/status/123` without a network request.

**Run** · `pnpm test tests/unit/tweet-retrieval.test.ts`

## 21. Check the maximum supported post ID length

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/tweet-retrieval.test.ts](tests/unit/tweet-retrieval.test.ts)

### Context

Post IDs are strings so long identifiers retain their precision. The parser accepts at most 25 digits.

### Proposed change

Use a nonzero 25-digit string and append one digit for the second case.

### Acceptance criteria

- [ ] The first result preserves every digit in both the ID and canonical URL.
- [ ] The 26-digit URL returns a failed parse.

**Run** · `pnpm test tests/unit/tweet-retrieval.test.ts`

## 22. Test the exact Tweet Studio pixel budget

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/tweet-export.test.ts](tests/unit/tweet-export.test.ts)

### Context

Tweet Studio limits exports to 24 million pixels. An off-by-one check could reject a valid export at the limit.

### Proposed change

Test 6000 × 4000 and 6000 × 4001 at 1×. Both dimensions stay under the side limit.

### Acceptance criteria

- [ ] The first output passes at exactly 24,000,000 pixels.
- [ ] The second fails the pixel budget check without resizing.

**Run** · `pnpm test tests/unit/tweet-export.test.ts`

## 23. Check wrapping for emoji with skin tones

**Type** · Unit test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/unit/tweet-layout.test.ts](tests/unit/tweet-layout.test.ts)

### Context

A skin-tone modifier belongs to the emoji before it. Wrapping between the two would change the appearance of the rendered post.

### Proposed change

Use repeated 👍🏽 characters in the existing narrow text fixture.

### Acceptance criteria

- [ ] The fixture wraps onto multiple lines and each line contains only complete emoji clusters.
- [ ] Joining the lines reproduces the input exactly.

**Run** · `pnpm test tests/unit/tweet-layout.test.ts`

## 24. Check frame reset in Screenshot Studio

**Type** · Browser test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/browser/studio.spec.ts](tests/browser/studio.spec.ts)

### Context

The canvas has a dedicated Reset frame action. Its scope matters when users have already customized the rest of the composition.

### Proposed change

Extend the frame preset browser test after choosing a different frame and a distinct background.

### Acceptance criteria

- [ ] Reset frame restores the macOS light preset.
- [ ] The image and chosen background remain visible.

**Run** · `pnpm test:e2e tests/browser/studio.spec.ts`

## 25. Check Escape in the reset confirmation

**Type** · Browser test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/browser/studio.spec.ts](tests/browser/studio.spec.ts)

### Context

The reset confirmation protects edits from accidental deletion. Keyboard users need a reliable way to cancel it.

### Proposed change

Extend the reset-all browser test with a cancellation case after changing a visible setting.

### Acceptance criteria

- [ ] Escape closes the confirmation dialog.
- [ ] The edit remains visible and focus returns to a usable control.

**Run** · `pnpm test:e2e tests/browser/studio.spec.ts`

## 26. Check keyboard deletion of a privacy region

**Type** · Browser test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/browser/privacy.spec.ts](tests/browser/privacy.spec.ts)

### Context

Each region has a separate delete button. After deletion, the remaining region should keep its own coverage and receive the correct number.

### Proposed change

Create two separated masks with distinguishable positions and focus the first delete button.

### Acceptance criteria

- [ ] Pressing Enter removes only the first mask.
- [ ] The surviving mask stays in place and its row and delete button now use Region 1.

**Run** · `pnpm test:e2e tests/browser/privacy.spec.ts`

## 27. Check keyboard navigation from Tools

**Type** · Browser test  
**GitHub form** · Contribution task  
**Relevant files** · [tests/browser/tools.spec.ts](tests/browser/tools.spec.ts)

### Context

The tools directory is an entry point for keyboard users. The existing filter test covers searching, leaving navigation into the editor as a separate task.

### Proposed change

Reach the Screenshot Studio action using Tab from the directory and activate it with Enter.

### Acceptance criteria

- [ ] The action has a visible focus indicator before activation.
- [ ] The browser reaches /studio and displays the editor.

**Run** · `pnpm test:e2e tests/browser/tools.spec.ts`

## 28. Document a first screenshot export

**Type** · Documentation  
**GitHub form** · Contribution task  
**Relevant files** · [README.md](README.md)

### Context

A first-time user needs a short path from opening the editor to checking a finished file.

### Proposed change

Add a short README walkthrough using the built-in sample and the PNG export controls.

### Acceptance criteria

- [ ] The guide names the visible controls and explains where the downloaded file appears.
- [ ] A new reader can follow it in a fresh session and open the PNG.

## 29. Document offline Tweet Studio testing

**Type** · Documentation  
**GitHub form** · Contribution task  
**Relevant files** · [CONTRIBUTING.md](CONTRIBUTING.md), [tests/browser/tweet.spec.ts](tests/browser/tweet.spec.ts)

### Context

Contributors can exercise Tweet Studio without relying on a live post. The setup guide already gives the build flag but needs a concrete sample workflow.

### Proposed change

Describe how to open /tools/tweet with retrieval disabled, select a bundled post and export it. Link to the Tweet Studio browser spec.

### Acceptance criteria

- [ ] The instructions identify the build-time flag and the sample controls.
- [ ] A reader can export a sample without submitting a URL or fetching a live post.

## 30. Explain how to run one browser spec

**Type** · Documentation  
**GitHub form** · Contribution task  
**Relevant files** · [CONTRIBUTING.md](CONTRIBUTING.md)

### Context

Running the full browser suite for a small privacy change takes extra time. A focused example helps contributors check one change during development.

### Proposed change

Add `pnpm test:e2e tests/browser/privacy.spec.ts` beside the existing setup commands.

### Acceptance criteria

- [ ] The example links the command to the production build and Chromium prerequisites.
- [ ] After setup, the command selects only the privacy spec.
