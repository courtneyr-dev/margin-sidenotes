# ADR 0002: CSS Anchor Positioning with scoped `--sfwp-anchor` custom properties and responsive verification

- Status: Accepted
- Date: 2026-12-09
- Scope: Frontend CSS and layout controller (`src/frontend/style.css`, `src/frontend/view.js`, `src/frontend/layout.js`, `includes/class-renderer.php`)

## Context

Rendering native WordPress footnotes as aligned margin sidenotes without cloning DOM content requires solving four constraints across diverse themes and browsers:

1. WordPress outputs `<ol class="wp-block-footnotes">` at the end of post content, separate from the `<sup data-fn="...">` reference marks inline in paragraphs.
2. Stable Safari 26.x supports core CSS Anchor Positioning (`anchor-name`, `position-anchor`, `anchor()`), which shipped across Chrome 125 (May 2024), Safari 26 (September 2025, collision chain fix WebKit #315704 in Safari 26.5 in May 2026), and Firefox 147 (January 2026). However, typed `attr(data-anchor type(<custom-ident>))` (Chrome 133+, Firefox 155+) is not yet supported in stable Safari 26.x.
3. WordPress 6.3–7.0 generated bare UUIDs for footnote IDs that frequently start with a digit (fixed in Gutenberg PR #82398 with a `fn-` prefix). Bare digit-leading IDs are invalid CSS `<dashed-ident>` or unescaped ID selectors.
4. WordPress block themes (such as Twenty Twenty-Five) wrap post content inside full-viewport-width `.is-layout-constrained` containers where prose `<p>` blocks center inside `contentSize`, while classic themes place `.entry-content` inside a column next to sidebars.

## Decision

1. **Use `--sfwp-anchor` inline custom properties instead of typed `attr()`:** PHP `WP_HTML_Tag_Processor` stamps `style="--sfwp-anchor: --sfwp-r-{post_id}-{instance}-{md5_10};"` and `data-sfwp-anchor` on each `<li id="...">` and the first matching reference mark (`sup.fn[data-fn]` or legacy `a.fn[data-fn]`). Active CSS enables `anchor-name: var(--sfwp-anchor)` and `position-anchor: var(--sfwp-anchor)` only inside `[data-sfwp-active="true"]`. This works in Chrome 125+, Firefox 147+, and Safari 26.5+ while remaining inert when inactive.
2. **Prevent collisions via CSS `anchor()` chaining plus post-layout runtime verification:** Each positioned `<li>` sets `anchor-name: --sfwp-sidenote` and `top: max(anchor(top), anchor(--sfwp-sidenote bottom, calc(-1 * var(--sfwp-note-gap, 1rem))) + var(--sfwp-note-gap, 1rem))`, keeping horizontal placement logical via `inset-inline-start` / `inset-inline-end`. In the next animation frame, `view.js` measures bounding rects to catch pre-26.5 WebKit chain bugs, viewport overflow, or wide-block collisions and immediately falls back to bottom footnotes if any collision occurs.
3. **Measure prose bounds and unobstructed space in JS:** `layout.js` measures inner prose paragraphs (not `.is-layout-constrained` full-width wrappers), intersects overflow/contain clipping ancestors and vertical sidebar siblings, and enforces `minNoteWidth (184) + marginGap (28) + outerPadding (16) = 228px` before activating. It also adds trailing `--sfwp-extra-block-end` padding when final-paragraph sidenotes extend past the article container.

## Comparison with architectural references

| Aspect | Vincent Bernat (`2026-css-sidenotes`) | Eric Meyer (`nuclear-anchored-sidenotes`) | Gwern (`gwern.net/sidenote`) / Tufte CSS | Sidenotes for WordPress |
| --- | --- | --- | --- | --- |
| DOM placement | `<aside role="note">` inserted after each paragraph | Endnotes in single bottom container | Tufte inline spans; Gwern JS-positioned `sidenotes.js` | Native WordPress `<ol class="wp-block-footnotes">` at article end |
| Anchor binding | Typed `attr(data-anchor type(<custom-ident>))` | Custom `--anchor-*` identifiers per note | Inline floats (Tufte) or JS `top` coordinates (Gwern) | Scoped `--sfwp-anchor` custom property (`--sfwp-r-*`) |
| Browser baseline | Chrome 133+, Firefox 155+, Safari 27+ | Prototype Chrome Canary | All browsers (Tufte clips/overlaps; Gwern uses JS layout) | Chrome 125+, Firefox 147+, Safari 26.5+; clean fallback elsewhere |
| Fallback layout | Inline note cards below each paragraph | Unpositioned endnotes | Tufte toggle checkbox; Gwern popups on narrow viewports | Native WordPress footnotes at end of article |
| Reader control | None (CSS media query only) | None | None | Accessible `Note placement` selector (`>= 1024px` when viable) |
| Collision handling | CSS `max(anchor(top), anchor(--lf-sidenote bottom) + 1rlh)` | Conceptual exploration | Tufte manual; Gwern JS greedy shift | CSS `max(anchor(top), anchor(--sfwp-sidenote bottom) + gap)` + JS overlap guard |

## Consequences

- Zero footnote content duplication in DOM or accessibility tree.
- Zero JavaScript positioning polyfill; unsupported engines or disabled JS receive native WordPress footnotes.
- Pre-26.5 WebKit anchor chain collisions are automatically caught and downgraded to bottom footnotes rather than stacking notes invisibly.
