---
title: Troubleshooting
description: "Diagnose why sidenotes render at the bottom of a post by checking data-msid-fallback-reason, theme overflow rules, wide blocks, and browser support."
---

When Trail Margin Notes leaves footnotes at the bottom of an article instead of moving them into the margin, it records the exact reason in HTML so you can diagnose it in browser developer tools.

## Check `data-msid-fallback-reason`

Open browser DevTools, inspect `<ol class="wp-block-footnotes">`, and read its `data-msid-fallback-reason` attribute:

| Reason value | Cause | How to address |
| --- | --- | --- |
| `author-default-footnotes` | Block **Note placement** is set to `Footnotes` | Select `Sidenotes — right margin` or `Sidenotes — left margin` in the editor sidebar |
| `viewport-below-tablet` | Window is narrower than `768px` (default `breakpoints.tablet`) | View on a wider viewport or adjust `breakpoints.tablet` via [`msid_config`](/margin-sidenotes/developers/#msid_config) |
| `insufficient-margin` | Less than `228px` of unobstructed room fits next to prose | Check prose column max-width, sibling sidebars, sticky corner widgets, or `overflow: hidden` ancestors |
| `unsupported-css` | Browser lacks chained CSS Anchor Positioning (`@supports` / `CSS.supports`) | Expected on older browsers; traditional footnotes keep articles readable |
| `incompatible-containing-block` | A positioned or transformed wrapper separates `<ol class="wp-block-footnotes">` from its citations | Automatic safety fallback when theme templates isolate footnotes inside a separate containing block |
| `unpaired-note` | A note has no ID, or its reference isn't in the text on this page | All the notes stay in the list at the end. Check for a damaged note, or for a post split into pages with some references on another page |
| `hidden-reference` | A paired citation sits inside a closed `<details>` disclosure or hidden container | Opens automatically when readers expand the hidden section, restoring sidenotes without resizing |
| `vertical-collision` | Post-layout check caught stacked notes colliding (such as Safari prior to `26.5`, WebKit bug `#315704`) | Automatic safety fallback to keep notes legible |
| `anchor-not-resolved` | First note drifted vertically away from its citation anchor after layout | Automatic safety fallback when CSS anchor scoping cannot pair citation and note |
| `horizontal-overflow` | Sidenotes would widen `scrollWidth` past viewport bounds | Automatic safety fallback; reduce `maxNoteWidth` or theme margins if tight |
| `prose-overlap` | Positioned note overlapped measured paragraph text | Automatic fallback; increase theme outer margins or lower `minNoteWidth` cautiously |
| `element-overlap` | Positioned note overlapped an `.alignwide` block, figure, table, sidebar, or sticky/fixed widget (on load, scroll, or DOM updates) | Move the wide block away from anchored paragraphs or switch to the opposite margin |
| `css-not-applied` | Stylesheet was blocked, cached, or overridden so notes stayed non-positioned | Purge theme/CDN CSS caches and check CSP style rules |

## Editor preview looks full-width

That behavior is intentional (`PR #4`). Inside Gutenberg, the Footnotes block stays aligned with the prose column so you have room to type long notes while previewing your margin selection badge above the list.

## Notes overlap comments at the bottom of the page

By default, `view.js` sets `--msid-extra-block-end` on `.msid-scope` whenever the final sidenote extends past the last paragraph. Check whether custom theme wrappers sit inside `.msid-scope` or carry negative top margins overriding block-end padding.
