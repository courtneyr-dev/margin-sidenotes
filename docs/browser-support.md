# Browser support and CSS anchor positioning

Trail Margin Notes treats traditional end-of-article footnotes (`<ol class="wp-block-footnotes">`) as the baseline experience and upgrades eligible layouts to margin sidenotes with CSS Anchor Positioning.

## CSS features and compatibility gates

Every active sidenote rule sits inside a strict feature query in [src/frontend/style.css](../src/frontend/style.css):

```css
@supports (
  (anchor-name: --msid-a) and
  (position-anchor: --msid-a) and
  (top: max(anchor(top), anchor(--msid-a bottom, 0px) + 1px))
)
```

Before activating margin layout, `supportsAnchorPositioning()` in [src/frontend/view.js](../src/frontend/view.js) runs the identical `CSS.supports()` checks in JavaScript. If any clause returns `false`, the plugin leaves footnotes at the end of the article (`data-msid-fallback-reason="unsupported-css"`).

### Why we emit inline `--msid-anchor` custom properties instead of typed `attr()`

Vincent Bernat's `2026-css-sidenotes` implementation pairs references and sidenotes using CSS Values Level 5 typed `attr(data-anchor type(<custom-ident>))`. Typed `attr()` works in Chromium 133+ (`Chrome` and `Edge`), but lacks shipping support in WebKit / Safari 26.x.

To support Chrome 125+, Safari 26.5+, and Firefox 147+ with a single mechanism, [includes/class-renderer.php](../includes/class-renderer.php) outputs a deterministic inline CSS custom property `--msid-anchor: --msid-r-{post_id}-{instance}-{md5_10};` on both the primary reference and the `<li id="...">` item. Using the `--msid-r-` prefix also fixes legacy bare WordPress UUID footnote IDs from WordPress 6.3–7.1 that start with digits (`0–9`), which would otherwise fail CSS `<dashed-ident>` or `#id` selector rules.

### Post-layout collision verification (WebKit bug #315704 protection)

In Safari releases prior to 26.5, WebKit exposed basic `anchor()` syntax while mishandling chained self-referential anchor names (`anchor(--msid-sidenote bottom)`) used to stack adjacent notes without overlap (WebKit bug #315704). Feature detection via `CSS.supports()` alone returns `true` on those builds even though stacked notes collide visually.

Before applying `[data-msid-active="true"]`, `evaluate()` verifies that any intermediate positioned or transformed containing block around `<ol>` still contains the paired references (`incompatible-containing-block` otherwise). After applying `[data-msid-active="true"]`, `verifyPostLayout()` runs on the next animation frame and checks:

1. Computed `position` on the first `<li>` is `'absolute'` (`css-not-applied` otherwise).
2. `hasVerticalOverlap( noteRects, 2 )` finds zero vertically overlapping sidenotes (`vertical-collision` otherwise).
3. `hasAnchorAlignmentDrift( noteRects[0], firstRefRect, 24 )` confirms the first note aligned vertically near its citation anchor (`anchor-not-resolved` otherwise).
4. No sidenote extends past `[0, clientWidth]` or pushes `scrollWidth` past `Math.max( clientWidth + 1, baselineScrollWidth + 1 )` (`horizontal-overflow`).
5. No sidenote overlaps measured prose column bounds (`prose-overlap`) or wide/sidebar/fixed/sticky obstructions (`element-overlap`), and scroll plus DOM-mutation listeners re-check dynamic or sticky obstructions without requiring a viewport resize.

If any post-layout check fails, the controller records the diagnostic failure reason on `ol.wp-block-footnotes[data-msid-fallback-reason]`, restores end-of-article footnotes, and suppresses self-triggered `ResizeObserver` re-evaluation loops.

Note that `horizontal-overflow` checks that all sidenotes fit within `[0, document.documentElement.clientWidth]` and that total `scrollWidth` does not grow beyond the pre-sidenote document baseline, preventing an unrelated theme scrollbar quirk from disabling sidenotes.

## Verified browser matrix

| Browser engine | Playwright `1.65.2` version tested | Observed E2E status | Visual & collision notes |
| --- | --- | --- | --- |
| Chromium | `159.0` (`chromium-1255`) | `21 / 21` passed | Full Gutenberg editor `.is-layout-constrained` right/left preview, light & dark Axe WCAG 2.2 AA scans, `forced-colors` highlight override, collision chaining, RTL, fixed corner detection, and visual snapshots verified. |
| Firefox | `159.0` (`firefox-1572`) | `20 / 20` passed (`1` Chromium-only admin test skipped) locally and Ubuntu `24.04` CI | Upgrading from Playwright `1.62.1` (`firefox-1538`, which hit macOS Seatbelt `sandbox_extension_issue_file_to_process: Operation not permitted`) to Playwright `1.65.2` (`firefox-1572`) resolved local macOS execution; anchor positioning, collision stacking, dark/light Axe scans, and post-layout fallbacks pass across macOS and Ubuntu CI. |
| WebKit | `27.2` (`webkit-2388`) | `20 / 20` passed (`1` Chromium-only admin test skipped) | Native `--msid-sidenote` collision chaining, long URL wrapping, inline SVG sizing, light & dark Axe scans, and visual snapshots verified cleanly. |

Hardware and assistive-technology QA checklist rows were signed off as approved on `2026-12-10` in the [manual QA checklist](manual-qa-checklist.md).

## Comparison with Vincent Bernat's approach

| Dimension | Vincent Bernat (`2026-css-sidenotes`) | Trail Margin Notes |
| --- | --- | --- |
| Content model | Static HTML generator inserting note wrappers inline or per section | WordPress `core/footnotes` single canonical `<ol class="wp-block-footnotes">` backed by post meta |
| Narrow-screen fallback | Places notes immediately after the paragraph containing the reference | Restores traditional WordPress footnotes at the end of the article (`footnotes` baseline) |
| Anchor binding | CSS typed `attr(... type(<custom-ident>))` | Deterministic `--msid-anchor` CSS custom properties with `--msid-r-` prefix |
| Collision safety net | CSS `anchor()` chaining (`luffy1.sidenotes.css`) | CSS `anchor()` chaining plus `verifyPostLayout()` geometry checks for older WebKit builds and tight themes |
| Placement control | Fixed site presentation | Per-block author setting (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin`) |
| Theme layout protection | Authored for a known site stylesheet | Measures prose bounds, `overflow-x` clipping ancestors, classic sidebars, `.alignwide`/`.alignfull` blocks, and sticky elements at runtime |
| Trailing clearance | Handled in site CSS | Dynamically adjusts `--msid-extra-block-end` on `.msid-scope` so final sidenotes never cover comments or post navigation |
