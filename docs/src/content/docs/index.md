---
title: Trail Margin Notes
description: "User and developer documentation for Trail Margin Notes: display responsive CSS Anchor Positioning sidenotes alongside WordPress native footnotes."
---

Trail Margin Notes turns WordPress Core's native Footnotes block (`core/footnotes`) into responsive margin sidenotes on wide screens while keeping your underlying WordPress footnote content untouched.

Deactivating the plugin restores standard end-of-article footnotes immediately with zero shortcodes or cleanup.

## Get started

1. [Installation](/margin-sidenotes/installation/): install and activate the plugin in WordPress 6.6 or later.
2. [Getting started](/margin-sidenotes/getting-started/): add footnotes to a post and choose margin placement in the Footnotes block sidebar.
3. [Theme integration](/margin-sidenotes/theme-integration/): see how Trail Margin Notes measures prose width, sidebars, and CSS variables.

## Compatibility highlights

- **Native block model:** Extends `core/footnotes` and keeps one canonical `<ol class="wp-block-footnotes">` list in the DOM backed by WordPress's `footnotes` post meta.
- **Author-controlled placement:** Sets `Footnotes`, `Sidenotes (right margin)`, or `Sidenotes (left margin)` per block inside the editor without adding frontend toggle bars or browser storage.
- **Progressive enhancement:** Uses CSS Anchor Positioning (`--msid-anchor`) across Chrome 125+, Firefox 147+, and Safari 26.5+, falling back cleanly to bottom footnotes below 768px or when less than 228px of unobstructed margin width fits.

## Try without installing

Open the interactive [WordPress Playground demo](/margin-sidenotes/playground/) directly from GitHub to test stacked citations, long URL wrapping, and theme compatibility in your browser.

## Get help

- [Troubleshooting](/margin-sidenotes/troubleshooting/): inspect fallback behavior and theme interactions.
- [FAQ](/margin-sidenotes/faq/): answers on deactivation survival, RTL languages, and WordPress.org Plugin Directory scope.
- [Report an issue](https://github.com/courtneyr-dev/margin-sidenotes/issues) on GitHub.

## Source code

Maintained publicly at [github.com/courtneyr-dev/margin-sidenotes](https://github.com/courtneyr-dev/margin-sidenotes) under GPL-2.0-or-later. Architecture Decision Records and maintainer checklists live alongside the source repository.
