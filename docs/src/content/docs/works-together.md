---
title: Works together
description: "How Trail Margin Notes coexists alongside Post Formats for Block Themes, Post Kinds for IndieWeb, Link Extension for XFN, and Outpost."
---

Trail Margin Notes works independently and shares WordPress Core conventions cleanly alongside companion plugins for block themes and IndieWeb publishing:

- [Post Formats for Block Themes](https://courtneyr-dev.github.io/post-formats-for-block-themes/): adds post formats, patterns, and a Chat Log block. Long-form Standard and Aside posts using `core/footnotes` can opt into margin sidenotes with zero conflicts.
- [Post Kinds for IndieWeb in Block Themes](https://courtneyr-dev.github.io/post-kinds-for-indieweb/): adds IndieWeb post kinds and microformats. Because Trail Margin Notes leaves footnote links and the `<ol class="wp-block-footnotes">` markup untouched, h-entry `e-content` parsing stays intact.
- [Link Extension for XFN](https://courtneyr-dev.github.io/link-extension-for-xfn/): manages standard HTML `rel` attributes on links, including links inside footnote copy.
- [Outpost](https://courtneyr-dev.github.io/outpost/): publishes posts via Micropub; any post carrying `core/footnotes` renders normally and can use author-selected sidenotes.

## Why themes and plugins stay conflict-free

Trail Margin Notes loads scripts and styles only on eligible singular posts that contain rendered footnotes, stores zero custom post types or shortcodes, and disables margin layout automatically whenever sibling sidebars or wide theme blocks share the chosen margin.
