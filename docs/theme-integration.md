# Theme integration guide

Trail Margin Notes works across block themes, classic themes, and hybrid themes without requiring custom templates or markup overrides.

## How layout measurement adapts to themes

Block themes (`is-layout-constrained`) render `.wp-block-post-content` at 100% viewport width while centering inner paragraphs at `contentSize` (for example, `645px` in Twenty Twenty-Five). Classic themes typically set `.entry-content` to a fixed column width beside a `<aside>` sidebar.

On each layout pass (initial load, resizes, dynamic obstruction mutations, and coalesced scroll updates when sticky elements are present), `src/frontend/layout.js` performs four checks before activating sidenotes (`data-msid-active="true"`):

1. **Text column bounds:** Measures standard prose paragraphs containing footnote references (ignoring `.alignwide`, `.alignfull`, and `.wp-block-footnotes`), rather than measuring the outer `.wp-block-post-content` wrapper.
2. **Overflow and containment clipping:** Intersects `[0, document.documentElement.clientWidth]` with every ancestor whose computed `overflow-x` is `hidden`, `clip`, `auto`, or `scroll`, or whose `contain` includes `paint`, `strict`, or `content`.
3. **Sibling, sidebar, fixed, and sticky obstructions:** Scans visible sibling elements (such as classic sidebars), `position: fixed` side-margin corner widgets (even when nested in a header or footer), and external `position: sticky` widgets. External obstructions occupying a side margin shrink the available margin width, while internal wide blocks (`.alignwide`, `.alignfull`, `figure`, `table`, `pre`), sticky blocks, and rendered text or media inside `.msid-scope` trigger `element-overlap` fallback when they intersect a placed sidenote.
4. **Minimum margin threshold:** Activates only when unobstructed margin width is at least `minNoteWidth + marginGap + outerPadding` (`184px + 28px + 16px = 228px` by default).

## `theme.json` and visual inheritance

- Borders and highlight accents use `currentColor` mixed with transparency via CSS `color-mix()` so dark color schemes, Global Styles palettes, and `forced-colors` themes maintain readable contrast without custom overrides, and the plugin adds no frontend selector UI.
- When `ol.wp-block-footnotes[data-msid-active="true"]` is active, outer `<ol>` borders, padding, background, and box-shadow are cleared so theme-styled block wrappers do not render an empty box at the bottom of the post.

## CSS custom properties

Themes can tune sidenote geometry and typography by overriding these properties on `.msid-scope` or `:root`:

| Property | Default | Purpose |
| --- | --- | --- |
| `--msid-font-family` | `inherit` | Font family inside margin sidenotes |
| `--msid-font-size` | `0.875em` | Font size inside margin sidenotes |
| `--msid-line-height` | `1.5` | Line height inside margin sidenotes |
| `--msid-color` | `inherit` | Text color inside margin sidenotes |
| `--msid-note-padding-block` | `0.25rem` | Top and bottom padding per sidenote |
| `--msid-note-padding-inline` | `0.75rem` | Logical start padding adjacent to the accent border |
| `--msid-note-gap` | `16px` (from config) | Minimum vertical gap between stacked sidenotes |

## When themes safely fall back to footnotes

If a theme sets `overflow: hidden` on the article container, places a persistent sidebar in the selected margin, uses a narrow centered wrapper where `< 228px` remains beside prose, or renders wide blocks, columns, or media intersecting a sidenote bounding box, the plugin switches automatically to end-of-article footnotes.
