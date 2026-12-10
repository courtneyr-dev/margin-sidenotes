# Accessibility (WCAG 2.2 AA)

Sidenotes for WordPress is built to meet WCAG 2.2 Level AA across both traditional footnotes and margin sidenotes.

## Single canonical DOM and reading order

The plugin never clones footnote `<ol>` or `<li>` items into aside wrappers or parallel containers:

- Screen readers, browser Reader views, print stylesheets, and RSS feeds encounter one canonical `<ol class="wp-block-footnotes">` element.
- Footnote reference IDs (`#fn-...`), back-link targets (`#fn-...-link`), and core `aria-label` attributes remain untouched.
- Switching between footnotes and sidenotes flips data attributes (`data-sfwp-active`, `data-sfwp-side`) and CSS positioning rules without moving DOM nodes or rewriting accessible names.

## Reader preference control

When the viewport is `1024px` or wider and at least one side margin has `>= 228px` unobstructed width, [src/frontend/view.js](../src/frontend/view.js) inserts `<nav class="sfwp-reader-control" aria-label="Note placement">` immediately before the first block containing a footnote reference:

- Uses a semantic `<fieldset>` and `<legend>` (`Note placement`) grouping real `<input type="radio">` options (`Author's default`, `Footnotes`, `Sidenotes`).
- When both `inline-start` and `inline-end` margins have sufficient room and `allowReaderSideChoice` is enabled, includes a secondary `<button type="button">` (`Move to left margin` / `Move to right margin`).
- Announces placement switches politely via an `.sfwp-sr-only` `aria-live="polite"` `aria-atomic="true"` status region.
- Preserves keyboard focus on the changed radio or side-toggle button and adjusts `window.scrollBy` (`behavior: 'instant'`) to keep the reader's approximate reading position steady without a page reload.
- Meets WCAG 2.2 Target Size (Minimum) (`24px` minimum height on radio labels and `28px` on the toggle button).

## Keyboard navigation and visual indicators

- Reference superscript links (`sup.fn a`) and return links remain standard native `<a>` elements with visible `2px solid currentColor` `:focus-visible` outlines.
- Hovering or focusing (`focusin`) any reference or sidenote adds `.sfwp-is-highlighted` to both paired elements so readers see which note corresponds to which marker.
- Paired highlighting never relies on color alone: active sidenotes add a `2px` logical border stripe (`border-inline-start` or `border-inline-end`), highlight backgrounds increase contrast cleanly, and `:target` jumps outline the destination note (`2px solid currentColor`).
- Interactive controls use explicit text labels (`Note placement`, `Move to left margin`, `Move to right margin`) rather than icon-only buttons.

## Reflow, zoom, forced colors, and reduced motion

- **Reflow & zoom (1.4.10 Reflow):** Viewports below `768px` CSS width or high zoom levels that shrink unobstructed margins below `228px` automatically revert to end-of-article footnotes (`scrollWidth <= clientWidth + 1`). Automatic fallbacks never erase the reader's saved `localStorage` preference.
- **Forced colors:** `@media (forced-colors: active)` maps control borders and sidenote borders to `CanvasText` and highlights to `Highlight` with transparent backgrounds.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables the target highlight fade animation on `:target` jumps.
- **Print and feeds:** `@media print` hides `.sfwp-reader-control`, and RSS feeds omit all sidenote annotations.

## Automated accessibility verification

- `@axe-core/playwright` scans in [tests/e2e/themes-rtl-dark-a11y.spec.js](../tests/e2e/themes-rtl-dark-a11y.spec.js) run against `.sfwp-scope` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa` in dark mode for both **sidenotes** and **footnotes** modes.
- Observed results: 0 violations on Chromium (`151.0.7922.34`) and 0 violations on WebKit (`26.5`).
- End-to-end keyboard navigation tests verify Tab/focus highlight pairing and `Enter` navigation from `#fn-demo-1-link` to `#fn-demo-1` and back.
- Manual testing with standalone screen readers (VoiceOver / NVDA) and physical iPadOS hardware has not yet been performed.
