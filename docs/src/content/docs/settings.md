---
title: Settings
description: "Configure Trail Margin Notes per post in the Footnotes block inspector or globally via the msid_config PHP filter."
---

Trail Margin Notes keeps configuration directly on each Footnotes block (`core/footnotes`) with no dedicated wp-admin settings screen.

## Block inspector options (`sidenotesPlacement`)

Select the Footnotes block in the editor and choose one option in **Note placement**:

| UI option | Stored attribute | Published behavior |
| --- | --- | --- |
| `Footnotes` (default) | `footnotes` | Keeps end-of-article footnotes on every viewport width |
| `Sidenotes — right margin` (`inline-end`) | `inline-end` | Places notes in the logical trailing margin when width fits (physical right in LTR, left in RTL) |
| `Sidenotes — left margin` (`inline-start`) | `inline-start` | Places notes in the logical leading margin when width fits (physical left in LTR, right in RTL) |

No frontend toggle bar or reader control is rendered.

## Responsive thresholds

- **Viewport breakpoint:** `768px` minimum width before sidenotes activate (`breakpoints.tablet`).
- **Minimum clear margin:** `228px` default (`minNoteWidth` `184px` + `marginGap` `28px` + `outerPadding` `16px`).
- **Maximum sidenote width:** `280px` default (`maxNoteWidth`), expanding cleanly where margin space allows.

## Global PHP filter overrides

Themes and site plugins can adjust these defaults across all posts with [`msid_config`](/margin-sidenotes/developers/#msid_config) and restrict post types or archives with [`msid_is_eligible_context`](/margin-sidenotes/developers/#msid_is_eligible_context).
