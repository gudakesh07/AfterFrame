# Architecture

Afterframe is a Next.js App Router application. React client components handle editor interactions. The routes are `app/page.tsx` (landing), `app/studio/page.tsx` and `app/studio/screenshotstudio/page.tsx` (Screenshot Studio), `app/tools/page.tsx` (discovery), and `app/tools/tweet/page.tsx` (experimental Tweet Studio).

## Screenshot Studio

- `app/studio/workspace.tsx` coordinates import, preview, tool panels, history and export. `editor-state.ts` defines the document and undo/redo reducer.
- `image-source.ts` validates image signatures, file size, decoded dimensions and pixel count, then creates a local object URL and decoded image.
- `renderer.ts` calculates crop, orientation, composition and frame metrics, renders backgrounds and frame chrome, adjusts source pixels, and applies privacy masks. Solid masks replace their source pixels before resampling and are composited last. `privacy-utils.ts` maps regions between source and transformed overlay coordinates.
- `export-utils.ts` invokes the same renderer at the selected scale, creates an encoded Blob and handles download or clipboard copy. `export-dialog.tsx` and individual panels provide editing controls.
- `canvas-primitives.ts` provides shared canvas drawing and raster sizing.

## Tweet Studio

`app/tools/tweet/workspace.tsx` manages post and composition state from `editor-state.ts`. `card-layout.ts` measures the post and `renderer.ts` draws it using local or decoded media from `media.ts`. `export-utils.ts` handles PNG/JPEG export. `retrieval-provider.ts` abstracts optional retrieval, implemented in `fxembed-provider.ts`; `url-parser.ts` validates supported post URLs. Local sample posts live in `sample-posts.ts`.

Production retrieval is disabled unless `NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL=true` was set at build time. Development permits experimental retrieval. Tweet Studio is marked noindex and absent from the sitemap.

## Shared code and tests

`components/` includes the brand, shared controls and landing sections. `lib/theme.ts` manages theme persistence; `lib/brand.ts` defines identity and sponsorship links. CSS Modules and global styling define the interface. `public/` includes locally bundled images, fonts' notices and the motion system.

## Where to start

| Change | Entry point |
| --- | --- |
| Import validation or object URL lifetime | `app/studio/image-source.ts` and `workspace.tsx` |
| Screenshot framing, cropping or redaction | `app/studio/renderer.ts`, `privacy-utils.ts` and the relevant editor panel |
| Image formats and clipboard export | `app/studio/export-utils.ts` and `export-dialog.tsx` |
| Tweet card layout and media | `app/tools/tweet/card-layout.ts`, `renderer.ts` and `media.ts` |
| Experimental retrieval | `app/tools/tweet/retrieval-provider.ts`, `fxembed-provider.ts` and `url-parser.ts` |
| Landing and shared styling | `components/landing/`, `app/globals.css` and the relevant CSS Module |

Vitest tests under `tests/unit/` cover pure logic. Playwright tests under `tests/browser/` cover workflows and pixels in Chromium. Browser fixture modules are served through intercepted test routes only. See [contributing](../CONTRIBUTING.md) for test commands.
