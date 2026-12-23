# Third-party notices

The [MIT license](LICENSE) covers original Afterframe application code. Incorporated work, fonts, dependencies and media retain their respective terms.

## Incorporated source

Six motion and moment files under `public/assets/motion/` and `public/assets/moments/` derive from [Taste Skill 2.5.1](https://github.com/Leonxlnx/taste-skill). Copyright (c) 2026 Leonxlnx. The [complete MIT notice](public/licenses/taste-skill.txt) is retained with the source and served assets.

## Fonts

- Geist, SIL Open Font License 1.1. See [notice](public/licenses/geist.txt).
- Instrument Serif, SIL Open Font License 1.1. See [notice](public/licenses/instrument-serif.txt).

The OFL terms travel with redistributed font files. Preserve their copyright and license notices.

## Dependencies

Direct dependencies verified from installed package manifests:

| License | Packages |
| --- | --- |
| MIT | Next.js, React, React DOM, Vercel Analytics, border-beam, Framer Motion, Lenis, Three.js, Tailwind CSS, Tailwind PostCSS, ESLint, eslint-config-next, Vitest and TypeScript type packages |
| ISC | react-image-crop |
| Apache-2.0 | TypeScript, Playwright Test |
| OFL-1.1 | Fontsource Geist and Instrument Serif |

The frozen lockfile identifies the resolved packages. An inspection of installed transitive package manifests also found BSD-2-Clause, BSD-3-Clause, BlueOak-1.0.0, Python-2.0, CC0-1.0, CC-BY-4.0, MPL-2.0 and LGPL-3.0-or-later. Notable examples include caniuse-lite (CC-BY-4.0), axe-core and lightningcss (MPL-2.0) and sharp's platform-specific libvips binaries (LGPL-3.0-or-later). These are separately installed packages. Retain upstream attribution and applicable license files when redistributing dependencies or built distributions. MPL-covered modifications and redistribution of native libraries may carry additional source and notice obligations. Review the particular deployment or redistributed build before bundling these components.

See each dependency's installed license and upstream repository for its full terms. `node_modules` is excluded from source control.

## Visual assets

See [ASSETS.md](ASSETS.md) for the asset inventory and redistribution status.
