# Browser support and CSS anchor positioning

Sidenotes for WordPress treats traditional end-of-article footnotes (`<ol class="wp-block-footnotes">`) as the baseline experience and upgrades eligible layouts to margin sidenotes with CSS Anchor Positioning.

## CSS features and compatibility gates

Every active sidenote rule sits inside a strict feature query in [src/frontend/style.css](../src/frontend/style.css):

```css
@supports (
  (anchor-name: --sfwp-a) and
  (position-anchor: --sfwp-a) and
  (top: max(anchor(top), anchor(--sfwp-a bottom, 0px) + 1px))
)
```

Before activating margin layout, `supportsAnchorPositioning()` in [src/frontend/view.js](../src/frontend/view.js) runs the identical `CSS.supports()` checks in JavaScript. If any clause returns `false`, the plugin leaves footnotes at the end of the article (`data-sfwp-fallback-reason="unsupported-css"`) and hides the reader control.

### Why we emit inline `--sfwp-anchor` custom properties instead of typed `attr()`

Vincent Bernat's `2026-css-sidenotes` implementation pairs references and sidenotes using CSS Values Level 5 typed `attr(data-anchor type(<custom-ident>))`. Typed `attr()` works in Chromium 133+ (`Chrome` and `Edge`), but lacks shipping support in WebKit / Safari 26.x.

To support Chrome 125+, Safari 26.5+, and Firefox 147+ with a single mechanism, [includes/class-renderer.php](../includes/class-renderer.php) outputs a deterministic inline CSS custom property `--sfwp-anchor: --sfwp-r-{post_id}-{instance}-{md5_10};` on both the primary reference and the `<li id="...">` item. Using the `--sfwp-r-` prefix also fixes legacy bare WordPress UUID footnote IDs from WordPress 6.3–7.1 that start with digits (`0–9`), which would otherwise fail CSS `<dashed-ident>` or `#id` selector rules.

### Post-layout collision verification (WebKit bug #315704 protection)

In Safari releases prior to 26.5, WebKit exposed basic `anchor()` syntax while mishandling chained self-referential anchor names (`anchor(--sfwp-sidenote bottom)`) used to stack adjacent notes without overlap (WebKit bug #315704). Feature detection via `CSS.supports()` alone returns `true` on those builds even though stacked notes collide visually.

After applying `[data-sfwp-active="true"]`, `verifyPostLayout()` runs on the next animation frame and checks:

1. Computed `position` on the first `<li>` is `'absolute'` (`css-not-applied` otherwise).
2. `hasVerticalOverlap( noteRects, 2 )` finds zero vertically overlapping sidenotes (`vertical-collision` otherwise).
3. No sidenote extends past `[0, clientWidth]` or pushes `scrollWidth > clientWidth + 1` (`horizontal-overflow`).
4. No sidenote overlaps measured prose column bounds (`prose-overlap`) or wide/sidebar obstructions (`element-overlap`).

If any post-layout check fails, the controller records the diagnostic failure reason on `ol.wp-block-footnotes[data-sfwp-fallback-reason]`, restores end-of-article footnotes, and keeps that failure sticky across subsequent `ResizeObserver` callbacks.

## Verified browser matrix

| Browser engine | Playwright version tested | Observed E2E status | Visual & collision notes |
| --- | --- | --- | --- |
| Chromium | `151.0.7922.34` | 20 / 20 passed | Full Gutenberg editor flow, Axe WCAG 2.2 AA, collision chaining, RTL, dark mode, and visual snapshots verified. |
| WebKit | `26.5` | 19 / 19 passed (1 admin test Chromium-only) | Native `--sfwp-sidenote` collision chaining, long URL wrapping, inline SVG sizing, and visual snapshots verified cleanly. |
| Firefox | `153.0` (`firefox-1538`) | Blocked locally by macOS sandbox | Configured in [playwright.config.js](../playwright.config.js) and Ubuntu CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)). Local `browserType.launch` hit `sandbox_extension_issue_file_to_process` (`Operation not permitted`) inside the macOS Seatbelt sandbox, so Firefox runtime execution remains unverified locally. |

Real physical iPadOS and desktop Safari hardware outside Playwright's macOS WebKit `26.5` binary were not tested manually.

## Comparison with Vincent Bernat's approach

| Dimension | Vincent Bernat (`2026-css-sidenotes`) | Sidenotes for WordPress |
| --- | --- | --- |
| Content model | Static HTML generator inserting note wrappers inline or per section | WordPress `core/footnotes` single canonical `<ol class="wp-block-footnotes">` backed by post meta |
| Narrow-screen fallback | Places notes immediately after the paragraph containing the reference | Restores traditional WordPress footnotes at the end of the article (`footnotes` baseline) |
| Anchor binding | CSS typed `attr(... type(<custom-ident>))` | Deterministic `--sfwp-anchor` CSS custom properties with `--sfwp-r-` prefix |
| Collision safety net | CSS `anchor()` chaining (`luffy1.sidenotes.css`) | CSS `anchor()` chaining plus `verifyPostLayout()` geometry checks for older WebKit builds and tight themes |
| Reader & author control | Fixed site presentation | Author setting (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin`) plus desktop reader selector with `localStorage` |
| Theme layout protection | Authored for a known site stylesheet | Measures prose bounds, `overflow-x` clipping ancestors, classic sidebars, `.alignwide`/`.alignfull` blocks, and sticky elements at runtime |
| Trailing clearance | Handled in site CSS | Dynamically adjusts `--sfwp-extra-block-end` on `.sfwp-scope` so final sidenotes never cover comments or post navigation |
