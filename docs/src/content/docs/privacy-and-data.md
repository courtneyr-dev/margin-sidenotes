---
title: Privacy and data
description: "What Trail Margin Notes stores, what frontend HTML it modifies, and why it uses zero cookies, localStorage, REST endpoints, or network calls."
---

What Trail Margin Notes stores and outputs, verified directly against version `1.0.0`.

## Stored data

- **Block attribute (`sidenotesPlacement`):** Stored inside the post's `core/footnotes` block markup (`footnotes`, `inline-end`, or `inline-start`). Removing the plugin leaves clean WordPress footnotes without stray shortcodes or broken blocks.
- **Post metadata (`footnotes`):** Handled completely by WordPress Core. Trail Margin Notes adds no custom post meta keys, no WordPress options, no transients, no user meta, and no custom database tables.

## Browser storage and network activity

Trail Margin Notes writes nothing to `localStorage`, sets no cookies, registers no custom REST API routes, and makes zero outbound HTTP requests.

## Public HTML output

On unlocked singular posts that render footnotes (`! is_admin()`, `! is_feed()`, `! is_embed()`, `! post_password_required()`):

- `.msid-scope` wraps the post scope or footnotes region and carries `data-msid-active`.
- `WP_HTML_Tag_Processor` adds `--msid-anchor: --msid-r-...;` inline CSS custom properties and `data-msid-ref` / `data-msid-author-placement` attributes to coordinate citations and list items.
- No frontend preference bars, forms, or tracking assets are injected.
