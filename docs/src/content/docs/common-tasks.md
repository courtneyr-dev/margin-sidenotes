---
title: Common tasks
description: "Handle left-margin notes, stacked citations, dark-mode palettes, RTL layouts, and safe plugin deactivation."
---

Everyday patterns when writing and styling articles with Trail Margin Notes.

## Keep one post as traditional footnotes

Leave **Note placement** set to `Footnotes` on any article that uses wide centered tables, tight split columns, or end-of-post bibliography lists. Sidenotes are always opt-in per Footnotes block.

## Stack multiple citations on one sentence

Insert two or three footnotes side by side inside the same paragraph. CSS Anchor Positioning chains consecutive `<li id="...">` items vertically using `anchor(--msid-sidenote bottom)` and separates them with `--msid-note-gap` (`16px` by default), so notes push downward rather than overlapping.

## Match dark mode and Global Styles palettes

Trail Margin Notes uses `inherit` text color and `currentColor` accents mixed via `color-mix()`. When your theme activates a dark color scheme or custom Global Styles palette, sidenote borders and focus highlights inherit those colors without extra CSS rules.

![Dark mode article showing light text right-margin sidenotes aligned beside prose](../../assets/screenshots/dark-mode.png)

## Publish right-to-left (RTL) articles

Because block attributes store logical `inline-end` and `inline-start` values and styles rely on logical `inset-inline-start` / `inset-inline-end` properties, Arabic and Hebrew articles with `inline-end` place notes cleanly in the physical left margin.

![Arabic right-to-left article placing inline-end sidenotes in the physical left margin](../../assets/screenshots/rtl-layout.png)

## Turn off the plugin safely

If you deactivate or delete Trail Margin Notes, your post content and WordPress `footnotes` post meta keep working untouched as standard WordPress bottom footnotes. Nothing needs migration or shortcode cleanup.
