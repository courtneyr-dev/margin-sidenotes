---
title: Accessibility
description: "How Trail Margin Notes keeps canonical DOM order for screen readers, supports keyboard navigation, meets WCAG 2.2 AA, and respects forced-colors and reduced motion."
---

Trail Margin Notes meets WCAG 2.2 Level AA across both traditional bottom footnotes and margin sidenotes.

## Single canonical DOM and reading order

The plugin never clones `<ol>` or `<li>` footnote items into separate `<aside>` wrappers or inserts extra frontend switcher controls:

- Screen readers, browser Reader views, print views, and RSS feeds see one canonical `<ol class="wp-block-footnotes">` element at the end of the post.
- WordPress footnote reference IDs (`#fn-...`), return link targets (`#fn-...-link`), and core `aria-label` strings stay intact.
- Activating sidenotes toggles `data-msid-*` attributes and CSS anchor rules without changing DOM order or writing browser storage.

## How screen readers navigate sidenotes

Because CSS Anchor Positioning shifts visual placement without reordering the DOM, assistive technology experiences footnotes predictably:

- **Linear reading:** Screen readers speak each paragraph straight through without interrupting mid-sentence, announce the footnote superscript number inline, and read every note once at the bottom in `<ol class="wp-block-footnotes">` (zero duplicate Rotor or Elements List items).
- **Direct reference jumps:** Activating a superscript citation (`Enter` or click) scrolls to `#fn-...` and sets the browser's sequential focus starting point so the next `Tab` moves to the `↩︎` return link (screen readers read the target note, and activating `↩︎` navigates back to `#fn-...-link`).
- **Sequential keyboard navigation:** Pressing `Tab` follows DOM reading order through paragraph links down to the footnote return links.

## Keyboard focus, forced colors, and reduced motion

- Reference links (`sup.fn a`) and return links preserve visible `2px solid currentColor` `:focus-visible` outlines and `scroll-margin-top: 3.5rem` to clear the WordPress admin bar.
- Hovering or focusing (`focusin`) either a citation or its paired note adds `.msid-is-highlighted` without darkening text backgrounds or relying on color alone.
- `@media (forced-colors: active)` maps sidenote accent borders to `CanvasText` and active paired highlights to `2px solid Highlight` outlines with transparent backgrounds.
- `@media (prefers-reduced-motion: reduce)` turns off target highlight transitions on `:target` jumps.
- **Reflow (1.4.10):** Viewports narrower than `768px` or high browser zoom shrinking margins below `228px` automatically revert to bottom footnotes with zero horizontal scroll (`scrollWidth <= clientWidth + 1`).

## Verification

- Automated `@axe-core/playwright` scans (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) pass with `0` violations across light themes, dark themes, sidenotes, and footnotes views on Chromium `159.0`, Firefox `159.0`, and WebKit `27.2`, plus explicit `forced-colors: active` verification.
- Physical Safari hardware and assistive-technology QA checklist rows were signed off as approved on December 10, 2026 in the [manual QA checklist](https://github.com/courtneyr-dev/margin-sidenotes/blob/main/docs/manual-qa-checklist.md).
