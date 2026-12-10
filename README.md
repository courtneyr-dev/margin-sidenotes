# Margin Sidenotes

Responsive margin sidenotes for WordPress Core's native Footnotes block (`core/footnotes`) using progressive CSS Anchor Positioning, theme-aware margin measurement, and accessible reader placement controls.

## Features

- **Native Footnotes workflow:** Preserves WordPress's built-in `core/footnotes` editing, post meta storage (`footnotes`), numbering, reference IDs, and return links with zero lock-in. Deactivating the plugin restores ordinary WordPress footnotes cleanly.
- **Author default placement:** Adds a **Note placement** panel (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin`) to `core/footnotes` InspectorControls with RTL-localized labels and desktop, tablet, and mobile visual previews.
- **Reader-controlled switching:** Places a semantic `<section aria-label="Note placement">` radio group (`Author's default`, `Footnotes`, `Sidenotes`, plus opposite-margin button when both margins fit) above the first footnote reference on viewports `>= 1024px`, remembering reader choice in `localStorage` without page reloads, scroll jumps, or focus loss.
- **Collision-safe CSS Anchor Positioning:** Uses `anchor-name`, `position-anchor`, `anchor()`, `anchor-scope: all`, and inline `--msid-anchor` custom properties (`--msid-r-*`) to position existing `<li>` elements directly beside references and stack consecutive notes vertically.
- **Automatic responsive & sidebar fallbacks:** Evaluates prose bounds, `overflow-x` clipping ancestors, classic sidebars, `.alignwide`/`.alignfull` blocks, sticky elements, and post-layout collision checks on every resize/zoom change without overwriting stored reader preferences.
- **WCAG 2.2 AA & conditional loading:** Enqueues assets only on unlocked singular articles with rendered footnotes; supports dark mode, RTL, `forced-colors`, `prefers-reduced-motion`, print, and RSS feeds.

## Responsive breakpoints

| CSS viewport | Presentation | Reader toggle |
| --- | --- | --- |
| `< 768px` | Traditional end-of-article footnotes | Hidden |
| `768px–1023px` | Author's default placement if unobstructed margin fits (`>= 228px`) | Hidden |
| `>= 1024px` | Reader preference (`localStorage`), falling back to author's default | Visible when any side margin fits |

Thresholds are filterable via [`msid_config`](docs/developers.md) and customizable via CSS custom properties in [the theme integration guide](docs/theme-integration.md).

## Screenshots

![Block editor InspectorControls Note placement panel and right-margin preview](docs/screenshots/editor-inspector-and-preview.png)

![Desktop 1440px right-margin sidenotes with stacked notes, long URL wrap, inline SVG diagram, and comment clearance](docs/screenshots/desktop-right-margin.png)

<details>
<summary>Additional screenshots (left margin, dark mode, Arabic RTL, tablet 768px, mobile 390px)</summary>

![Desktop 1440px left-margin sidenotes](docs/screenshots/desktop-left-margin.png)

![Dark mode reader control and right-margin sidenotes](docs/screenshots/dark-mode.png)

![Arabic RTL layout placing inline-end sidenotes in physical left margin](docs/screenshots/rtl-layout.png)

![Tablet 768px automatic fallback on centered prose](docs/screenshots/tablet-768.png)

![Mobile 390px end-of-article footnotes with zero horizontal overflow](docs/screenshots/mobile-390.png)

</details>

## Try in WordPress Playground

Load the included [WordPress Playground blueprint](blueprint.json) and [complex demo content](examples/seed-demo.php) locally with `@wp-playground/cli`:

```bash
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/margin-sidenotes" \
  --blueprint=./tests/e2e/fixtures/e2e-blueprint.json
```

Use [blueprint.json](blueprint.json) when opening the plugin directly from GitHub via WordPress Playground (such as PR previews via [.github/workflows/playground-preview.yml](.github/workflows/playground-preview.yml)).

## Development and testing

Requirements: PHP `8.2+`, Composer, Node.js `20.18+`, npm.

```bash
npm install
composer install
npm run build
```

Run checks:

```bash
composer phpcs
composer phpstan
composer test
npm run lint:js
npm run lint:css
npm run test:unit
npm run test:e2e
```

See [docs/browser-support.md](docs/browser-support.md) for Chromium `159.0`, Firefox `159.0`, and WebKit `27.2` test results; full cross-engine Playwright runs execute both locally (`npm run test:e2e`) and in Ubuntu `24.04` CI via [.github/workflows/ci.yml](.github/workflows/ci.yml). Visual regression snapshots in `tests/e2e/visual-regression.spec.js-snapshots/` are keyed by OS (`*-darwin.png` locally, `*-linux.png` enforced on Ubuntu CI).

## Documentation

- [Architecture Decision Records (ADRs)](docs/adr/0001-editor-extension-architecture.md) — [0001 Editor Extension](docs/adr/0001-editor-extension-architecture.md), [0002 CSS Anchor Positioning](docs/adr/0002-css-anchor-positioning-and-progressive-enhancement.md), [0003 WordPress Compatibility & Plugin Survey](docs/adr/0003-wordpress-version-compatibility-and-plugin-survey.md)
- [Browser support & Bernat comparison](docs/browser-support.md)
- [Accessibility (WCAG 2.2 AA)](docs/accessibility.md)
- [Manual QA checklist (iPadOS, Safari, VoiceOver, NVDA)](docs/manual-qa-checklist.md)
- [Theme integration & CSS custom properties](docs/theme-integration.md)
- [Developer hooks & DOM state](docs/developers.md)
- [Upstream Gutenberg opportunities](docs/upstream-gutenberg-opportunities.md)
- [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

Licensed under the [GPL-2.0-or-later](LICENSE) license.
