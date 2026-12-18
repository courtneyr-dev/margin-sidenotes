# Accessibility (WCAG 2.2 AA)

Trail Margin Notes is built to meet WCAG 2.2 Level AA across both traditional footnotes and margin sidenotes.

## Single canonical DOM and reading order

The plugin never clones footnote `<ol>` or `<li>` items into aside wrappers or parallel containers, and never inserts extra frontend toggle controls:

- Screen readers, browser Reader views, print stylesheets, and RSS feeds encounter one canonical `<ol class="wp-block-footnotes">` element at the end of the article.
- Footnote reference IDs (`#fn-...`), back-link targets (`#fn-...-link`), and core `aria-label` attributes remain untouched.
- Switching between footnotes and sidenotes flips data attributes (`data-msid-active`, `data-msid-side`) and CSS positioning rules without moving DOM nodes, writing `localStorage`, or rewriting accessible names.

## How screen readers and keyboards navigate sidenotes

Because CSS Anchor Positioning changes visual layout without reordering HTML in the DOM, assistive technology encounters margin sidenotes in two predictable ways:

- **Linear reading:** A screen reader reading straight through the article speaks each paragraph normally, announces the inline footnote link (`1`), and moves on to the next sentence without interrupting the prose. Reaching the end of the article reads every note once inside the canonical `<ol class="wp-block-footnotes">` list, with zero duplicate nodes in the VoiceOver Rotor or NVDA Elements List.
- **Direct reference jumps:** Activating a footnote superscript link (`Enter` or click) navigates the browser fragment to `<li id="...">` and sets the sequential focus starting point so the next `Tab` lands on the `↩︎` return link (`Jump to footnote reference 1`), while activating `↩︎` navigates back to `#...-link` inside the paragraph.
- **Sequential keyboard `Tab` nuance:** If a sighted keyboard user tabs past all links in the prose without pressing `Enter` on a footnote number, tabbing into the bottom `<ol>` moves visual focus up into the side margin as they step through each note's `↩︎` return link.

## Keyboard navigation and visual indicators

- Reference superscript links (`sup.fn a`) and return links remain standard native `<a>` elements with visible `2px solid currentColor` `:focus-visible` outlines and `scroll-margin-top: 3.5rem` so `:target` jumps clear `#wpadminbar` (`32px`/`46px`).
- Hovering or focusing (`focusin`) any reference or sidenote adds `.msid-is-highlighted` (a `1px` `color-mix(in srgb, currentcolor 60%, transparent)` outline plus solid border accent on active sidenotes) without darkening text backgrounds or relying on color alone, and ignores internal child pointer/focus transitions to prevent hover flicker.

## Reflow, zoom, forced colors, and reduced motion

- **Reflow & zoom (1.4.10 Reflow):** Viewports below `768px` CSS width or high zoom levels that shrink unobstructed margins below `228px` automatically revert to end-of-article footnotes (`scrollWidth <= clientWidth + 1`).
- **Forced colors:** `@media (forced-colors: active)` maps sidenote borders to `CanvasText` and renders paired focus/hover highlights with `Highlight` outline and transparent backgrounds.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables the target highlight fade animation on `:target` jumps.
- **Print and feeds:** Print stylesheets keep baseline footnotes, and RSS feeds omit all sidenote annotations.

## Automated accessibility verification

- `@axe-core/playwright` scans in [tests/e2e/themes-rtl-dark-a11y.spec.js](../tests/e2e/themes-rtl-dark-a11y.spec.js) run against `.msid-scope` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa` in both light and dark modes for both **sidenotes** (`/sidenotes-demo/`) and **footnotes** (`/footnotes-default-demo/`) layouts.
- Observed results: `0` violations across Chromium (`159.0`), Firefox (`159.0`), and WebKit (`27.2`), with `forced-colors: active` verified on active sidenote highlights.
- End-to-end keyboard navigation tests verify reference focus highlighting, `Enter` fragment navigation from `#fn-demo-1-link` to `#fn-demo-1`, `Tab` focus movement to the `↩︎` return link, and return navigation to `#fn-demo-1-link`.
- Physical macOS and iPadOS Safari hardware and assistive-technology QA checklist rows were signed off as approved on `2026-12-10` in the [manual QA checklist](manual-qa-checklist.md).
