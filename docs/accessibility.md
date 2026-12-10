# Accessibility (WCAG 2.2 AA)

Margin Sidenotes is built to meet WCAG 2.2 Level AA across both traditional footnotes and margin sidenotes.

## Single canonical DOM and reading order

The plugin never clones footnote `<ol>` or `<li>` items into aside wrappers or parallel containers:

- Screen readers, browser Reader views, print stylesheets, and RSS feeds encounter one canonical `<ol class="wp-block-footnotes">` element.
- Footnote reference IDs (`#fn-...`), back-link targets (`#fn-...-link`), and core `aria-label` attributes remain untouched.
- Switching between footnotes and sidenotes flips data attributes (`data-msid-active`, `data-msid-side`) and CSS positioning rules without moving DOM nodes or rewriting accessible names.

## Reader preference control

When the viewport is `1024px` or wider and at least one side margin has `>= 228px` unobstructed width, [src/frontend/view.js](../src/frontend/view.js) inserts `<section class="msid-reader-control" aria-label="Note placement">` immediately before the first block containing a footnote reference, paired with a sibling live status node in `.msid-scope`:

- Uses a semantic `<fieldset>` and `<legend>` (`Note placement`) grouping real `<input type="radio">` options (`Author's default`, `Footnotes`, `Sidenotes`).
- Uses high-contrast `appearance: none` radio styling (`75%` `currentColor` unchecked ring, solid `currentColor` center when checked) with native `appearance: auto` restored under `@media (forced-colors: active)`, and a `62%` `currentColor` boundary border on `.msid-reader-control__side-toggle` (`>= 3:1` WCAG 1.4.11 non-text contrast in light and dark themes).
- When both `inline-start` and `inline-end` margins have sufficient room and `allowReaderSideChoice` is enabled, includes a secondary `<button type="button">` (`Move to left margin` / `Move to right margin`).
- If a reader previously stored a specific margin side (`inline-start` or `inline-end`) that does not fit on the current article while the opposite margin fits, placement activates on the fitting margin cleanly without erasing the saved preference.
- Announces placement switches politely via `<span class="msid-sr-only" data-msid-live="1" aria-live="polite" aria-atomic="true">` placed outside `<section class="msid-reader-control">`, so fallback notices remain audible even if post-layout verification hides the selector.
- Preserves keyboard focus on the changed radio or side-toggle button (or moves focus to a visible focusable target inside `.msid-scope` and keeps the first block containing a footnote reference, or the footnote list when no reference precedes it, anchored if post-layout verification hides the selector) and adjusts `window.scrollBy` (`behavior: 'instant'`) without a page reload.
- Meets WCAG 2.2 Target Size (Minimum) (`24px` minimum height on radio labels and `28px` on the toggle button).

## Keyboard navigation and visual indicators

- Reference superscript links (`sup.fn a`) and return links remain standard native `<a>` elements with visible `2px solid currentColor` `:focus-visible` outlines and `scroll-margin-top: 3.5rem` so `:target` jumps clear `#wpadminbar` (`32px`/`46px`).
- Hovering or focusing (`focusin`) any reference or sidenote adds `.msid-is-highlighted` (a `1px` `color-mix(in srgb, currentcolor 60%, transparent)` outline plus solid border accent on active sidenotes) without darkening text backgrounds or relying on color alone, and ignores internal child pointer/focus transitions to prevent hover flicker.
- Because the single canonical `<ol class="wp-block-footnotes">` stays at the end of `.msid-scope` rather than cloning notes after paragraphs, sequential `Tab` reaches footnote return links after the article prose while direct `#fn-*` / `#fn-*-link` Enter navigation jumps straight between reference and sidenote.
- Interactive controls use explicit text labels (`Note placement`, `Move to left margin`, `Move to right margin`) rather than icon-only buttons.

## Reflow, zoom, forced colors, and reduced motion

- **Reflow & zoom (1.4.10 Reflow):** Viewports below `768px` CSS width or high zoom levels that shrink unobstructed margins below `228px` automatically revert to end-of-article footnotes (`scrollWidth <= clientWidth + 1`). Automatic fallbacks never erase the reader's saved `localStorage` preference.
- **Forced colors:** `@media (forced-colors: active)` restores native `appearance: auto` and `background: none` on `.msid-reader-control__radio` (including `:checked` radios), maps control and sidenote borders to `CanvasText`, and renders highlights with `Highlight` outline and transparent backgrounds.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables the target highlight fade animation on `:target` jumps.
- **Print and feeds:** `@media print` hides `.msid-reader-control`, and RSS feeds omit all sidenote annotations.

## Automated accessibility verification

- `@axe-core/playwright` scans in [tests/e2e/themes-rtl-dark-a11y.spec.js](../tests/e2e/themes-rtl-dark-a11y.spec.js) run against `.msid-scope` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa` in both light and dark modes for both **sidenotes** and **footnotes** modes.
- Observed results: `0` violations across Chromium (`159.0`), Firefox (`159.0`), and WebKit (`27.2`), with `forced-colors: active` verified on checked radios.
- End-to-end keyboard navigation tests verify Tab/focus highlight pairing, `Enter` navigation from `#fn-demo-1-link` to `#fn-demo-1` and back, and safe scroll/focus/live-region fallback when post-layout collision checks hide the control.
- Physical macOS and iPadOS Safari hardware checks passed on `2026-12-10` (device/OS versions not recorded separately); standalone screen-reader sign-off (VoiceOver / Windows NVDA) stays tracked in the [manual QA checklist](manual-qa-checklist.md).
