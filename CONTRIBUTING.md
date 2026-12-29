# Contributing

Afterframe welcomes focused improvements to Screenshot Studio, experimental Tweet Studio, accessibility, tests and documentation.

## Setup

Use Node.js 26.13.1 (see `.node-version`) and pnpm 10.19.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. See [.env.example](.env.example) for optional configuration.

Before opening a pull request, run:

```sh
pnpm lint
pnpm typecheck
pnpm test
NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL=false pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Browser tests start the production build on port 3100, with experimental retrieval disabled at build time. To use an existing production server, set `AFTERFRAME_TEST_URL`. To use a locally installed Chromium, set `AFTERFRAME_CHROMIUM_PATH`.

To run a single browser spec after building and installing Chromium, pass its path to Playwright:

```sh
pnpm test:e2e tests/browser/privacy.spec.ts
```

Add `--list` to check which tests will run without starting the browser. Use the same command with any spec in `tests/browser/`.


## Changes and review

- Open an issue for a reproducible bug or focused enhancement. Discuss major architecture changes before implementing them.
- Start a branch from the current default branch. Use descriptive commits and keep changes focused. Explain the motivation and significant decisions in the pull request.
- Preserve existing functionality, add regression coverage for bug fixes where practical, and avoid unrelated formatting or unnecessary dependencies.
- Check keyboard navigation, accessible names, focus, reduced motion and responsive layouts for UI changes.
- Keep screenshot processing local. Never include private screenshots or credentials in tests, reports or examples. Report vulnerabilities privately using [SECURITY.md](SECURITY.md).
- Document the source and redistribution terms for third-party code or assets. Preserve applicable license notices.
- AI-assisted contributions are welcome when the contributor understands, reviews and validates the submitted changes.

See [architecture](docs/architecture.md) for entry points and [roadmap](ROADMAP.md) for proposed priorities.
