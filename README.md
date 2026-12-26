# Afterframe

**Beyond the screenshot.** Afterframe is an open-source visual toolkit for developers, designers and creators. Turn screenshots and social media content into polished, shareable visuals in your browser.

[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[afterframe.live](https://afterframe.live) · [Screenshot Studio](https://afterframe.live/studio) · [Roadmap](ROADMAP.md)

![Screenshot Studio sample illustration](public/images/screenshot-studio-preview.webp)

## Tools

| Tool | Status | What you can do |
| --- | --- | --- |
| Screenshot Studio | Available | Style screenshots with window frames, backgrounds and layouts. Crop, rotate, adjust, redact and export. |
| Tweet Studio | Experimental | Customize local post samples, preview cards with media and export PNG or JPEG. Live post retrieval remains experimental and is disabled by default in production. |

### Screenshot Studio features

- Upload, drop or paste PNG, JPEG and WebP images.
- Choose window frames, gradients, solid colors or artwork backgrounds.
- Adjust spacing, shadows, corner radius, position, image colors and orientation.
- Crop to custom or platform-specific aspect ratios.
- Redact sensitive regions using solid, blur or pixelation effects.
- Undo and redo edits, switch themes, and export PNG, JPEG or WebP at up to 2×.

The public source package uses original geometric background artwork and fictional sample images. See [asset provenance](ASSETS.md).

## First screenshot export

1. Open **Screenshot Studio** from the link at the top of this page.
2. In the empty workspace, choose **Try a sample** to load the bundled terminal image.
3. Choose **Export** in the toolbar, select **PNG**, then choose **Download PNG**.
4. Open the downloaded `.png` from your browser's Downloads list. If your browser asks where to save it, note the selected folder.

## Privacy

Screenshot files are decoded, edited and rendered locally using browser APIs. Exports and clipboard copies are generated from the canvas. Use solid redaction for confidential information and inspect the exported image before sharing. The official Vercel deployment uses analytics, and optional experimental Tweet Studio retrieval contacts an external provider. See [privacy engineering](docs/privacy.md).

## Getting started

Requires Node.js 26.13.1 and pnpm 10.19.0.

```sh
git clone https://github.com/gudakesh07/AfterFrame.git
cd AfterFrame
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. Screenshot Studio requires no database, authentication or external API credentials. Optional settings are documented in [.env.example](.env.example).

## Development

Afterframe uses Next.js, React, TypeScript, Tailwind CSS, CSS Modules and Canvas 2D, with Framer Motion and Three.js for interface and visual effects.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Generate route types and check TypeScript |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright browser tests against an existing production build |

Install Chromium and build with experimental retrieval disabled before running browser tests.

```sh
pnpm exec playwright install chromium
NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL=false pnpm build
pnpm test:e2e
```

On Linux, use `pnpm exec playwright install --with-deps chromium` if browser system dependencies are missing.

```text
app/
  studio/        Screenshot Studio
  tools/tweet/   Experimental Tweet Studio
components/     Shared UI and landing page
lib/            Brand and theme utilities
public/         Local assets and license notices
tests/          Unit and browser tests
docs/           Architecture and privacy documentation
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), the [architecture guide](docs/architecture.md) and [GitHub issues](https://github.com/gudakesh07/AfterFrame/issues). The [roadmap](ROADMAP.md) describes proposed milestones for Tweet Studio, editor improvements and future creative tools.

For security concerns, follow the private reporting process in [SECURITY.md](SECURITY.md).

## License

Original application code is licensed under [MIT](LICENSE), copyright 2026 Ritu Raj. Separate terms apply to incorporated third-party source, fonts and media. See [third-party notices](THIRD_PARTY_NOTICES.md) and [asset provenance](ASSETS.md).

Afterframe incorporates the Taste Skill motion system by Leonxlnx and uses Geist and Instrument Serif fonts. Thanks to the maintainers of its open-source dependencies.
