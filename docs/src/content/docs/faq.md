---
title: Frequently asked questions
description: "Answers on plugin deactivation, native WordPress footnotes compatibility, narrow themes, RTL support, and older browsers."
---

## What happens if I turn off Trail Margin Notes?

Your footnotes stay intact inside WordPress's native `footnotes` post meta and render immediately as standard end-of-article footnotes. No shortcodes remain in post content and zero cleanup is needed.

## Does this replace WordPress's Footnotes block?

No. Trail Margin Notes extends Core's existing `core/footnotes` block by adding a single `sidenotesPlacement` attribute while keeping one `<ol class="wp-block-footnotes">` list in the HTML DOM.

## Why is there no frontend toggle bar for readers?

Placement is an editorial layout choice controlled by the post author in the Footnotes inspector. Keeping frontend pages free of extra switchers avoids storing browser preferences (`localStorage` or cookies) and removes visual clutter.

## What happens on themes with classic sidebars or narrow widths?

On load and on every resize, the layout engine measures the prose column, checks sibling sidebars, wide blocks (`.alignwide` / `.alignfull`), clipping containers, and fixed corner widgets. Whenever fewer than `228px` of clear space fits on the selected side, notes stay cleanly at the bottom of the post.

## What happens if JavaScript is disabled or the browser is older?

Traditional bottom WordPress footnotes render by default. Margin layout activates only when both CSS `@supports` anchor positioning rules and JavaScript `CSS.supports()` plus post-layout collision checks succeed (`Chrome 125+`, `Firefox 147+`, `Safari 26.5+`).

## Does Trail Margin Notes work in RTL languages?

Yes. Placement attributes store logical `inline-end` and `inline-start` values, styles use logical inset offsets, and editor labels flip automatically when the site language is right-to-left.

## Why does Trail Margin Notes target the WordPress Plugin Directory instead of the Block Directory?

WordPress.org Block Directory Guideline 1 requires plugins submitted there to register a standalone JavaScript block in `block.json`. Because Trail Margin Notes extends Core's `core/footnotes` block instead of adding another block type, it belongs in the standard Plugin Directory.
