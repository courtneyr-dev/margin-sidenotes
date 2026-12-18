---
title: Theme integration
description: "How Trail Margin Notes measures prose columns, avoids classic sidebars and clipping containers, inherits theme styles, and exposes CSS custom properties."
---

Trail Margin Notes adapts to block themes, classic themes, and hybrid themes without custom templates or markup overrides.

## How layout measurement works

Block themes using `.is-layout-constrained` often set `.wp-block-post-content` to 100% viewport width while centering inner paragraphs at `contentSize` (for example `645px` in Twenty Twenty-Five). Classic themes commonly render `.entry-content` at a fixed column width next to a sidebar.

On initial load, resizes, dynamic DOM obstruction updates, and coalesced scroll checks when sticky elements are present, `src/frontend/layout.js` performs four checks before setting `data-msid-active="true"`:

1. **Prose column bounds:** Measures inner paragraphs containing footnote citations (excluding `.alignwide`, `.alignfull`, and `.wp-block-footnotes`) instead of outer full-width wrappers.
2. **Overflow and containment bounds:** Intersects `[0, document.documentElement.clientWidth]` with every ancestor whose computed `overflow-x` is `hidden`, `clip`, `auto`, or `scroll`, or whose `contain` includes `paint`, `strict`, or `content`.
3. **Sibling, sidebar, fixed, and sticky obstructions:** Scans visible sibling elements (such as classic sidebars), `position: fixed` corner widgets across the document, and external `position: sticky` controls to calculate unobstructed margin width, then checks internal wide blocks (`.alignwide`, `.alignfull`, `figure`, `table`, `pre`), internal sticky elements, and rendered text or media inside `.msid-scope` for `element-overlap` collisions against placed sidenotes.
4. **Minimum margin threshold:** Activates only when at least `228px` of unobstructed margin space exists (`minNoteWidth` `184px` + `marginGap` `28px` + `outerPadding` `16px`).

## Theme styling inheritance

- Accent borders and hover/focus highlights use `currentColor` mixed with transparency via `color-mix()`, keeping light, dark, and `forced-colors` themes legible without extra theme overrides.
- When `ol.wp-block-footnotes[data-msid-active="true"]` is active, outer `<ol>` borders, padding, backgrounds, and shadows are cleared so block wrappers around Core's Footnotes block do not leave an empty box at the bottom of the post.

## CSS custom properties

Override these custom properties on `.msid-scope` or `:root` in your theme CSS or Global Styles:

| Property | Default | Purpose |
| --- | --- | --- |
| `--msid-font-family` | `inherit` | Font family inside margin sidenotes |
| `--msid-font-size` | `0.875em` | Font size inside margin sidenotes |
| `--msid-line-height` | `1.5` | Line height inside margin sidenotes |
| `--msid-color` | `inherit` | Text color inside margin sidenotes |
| `--msid-note-padding-block` | `0.25rem` | Top and bottom padding per sidenote |
| `--msid-note-padding-inline` | `0.75rem` | Logical start padding next to the border |
| `--msid-note-gap` | `16px` | Minimum vertical gap between stacked sidenotes |

## Automatic bottom fallbacks

Sidenotes revert automatically to end-of-article footnotes whenever `overflow: hidden` clips the margin, a sidebar or sticky widget leaves less than `228px` clear, or post-layout collision checks detect an intersection with prose, multi-column text, media, or `.alignwide` elements.
