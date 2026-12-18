---
title: Screenshots
description: "Visual gallery of Trail Margin Notes in the block editor, desktop right and left margins, dark mode, RTL layouts, tablet fallback, and mobile."
---

Screenshots captured from live WordPress runs of version `1.0.0`.

## Block editor controls and margin preview

![Block editor InspectorControls Note placement panel and right-margin preview](../../assets/screenshots/editor-inspector-and-preview.png)

Authors select **Footnotes**, **Sidenotes — right margin**, or **Sidenotes — left margin** in the **Note placement** panel while editing `core/footnotes` aligned cleanly with prose width.

## Desktop right margin (`1440px`)

![Desktop 1440px right-margin sidenotes with stacked notes, long URL wrap, inline SVG diagram, and comment clearance](../../assets/screenshots/desktop-right-margin.png)

Stacked citations chain downward with explicit vertical spacing, long URLs wrap inside the column, inline SVG diagrams stay bounded, and trailing clearance keeps notes above comments.

## Desktop left margin (`1440px`)

![Desktop 1440px left-margin sidenotes](../../assets/screenshots/desktop-left-margin.png)

Choosing **Sidenotes — left margin** places sidenotes in the logical `inline-start` margin.

## Dark mode palette inheritance

![Dark mode right-margin sidenotes](../../assets/screenshots/dark-mode.png)

Sidenotes inherit dark-scheme surface and text colors with `currentColor` rules.

## Right-to-left (RTL) layout

![Arabic RTL layout placing inline-end sidenotes in physical left margin](../../assets/screenshots/rtl-layout.png)

Logical placement automatically mirrors notes to the physical left margin on RTL pages.

## Tablet (`768px`) automatic fallback

![Tablet 768px automatic fallback on centered prose](../../assets/screenshots/tablet-768.png)

When centered theme prose leaves less than `228px` of unobstructed margin space, notes stay cleanly at the end of the article.

## Mobile (`390px`) end-of-article footnotes

![Mobile 390px end-of-article footnotes with zero horizontal overflow](../../assets/screenshots/mobile-390.png)

Viewports narrower than `768px` render standard WordPress footnotes with zero horizontal scroll.
