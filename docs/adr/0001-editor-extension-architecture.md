# ADR 0001: Extend `core/footnotes` via `InspectorControls` instead of a block variation or block style

- Status: Accepted
- Date: 2026-12-09
- Scope: WordPress block editor integration (`includes/class-block-extension.php`, `src/editor/index.js`)

## Context

WordPress 6.3 introduced `core/footnotes` together with the `core/footnote` RichText format (`packages/block-library/src/footnotes/`). Unlike ordinary blocks, `core/footnotes` declares three structural restrictions in `block.json`:

- `"inserter": false` — authors cannot insert it from the block inserter.
- `"multiple": false` — only one instance can exist in post content.
- `"reusable": false` — it cannot become a synced pattern.

When an author clicks the Footnote button in a RichText toolbar (`format.tsx`), WordPress inserts a `<sup data-fn="fn-...">` reference, generates a footnote entry inside the `footnotes` post meta JSON array, and creates a `core/footnotes` block automatically if one is not already present.

We evaluated three official Gutenberg extension APIs for exposing author-controlled default placement:

1. **Block Variations API (`registerBlockVariation`):** Designed to pre-fill attributes or inner blocks when inserting variants from the block inserter or switching via the transform menu. Because `core/footnotes` sets `inserter: false` and `multiple: false`, variations cannot appear in the inserter, and adding an `active` variation for `sidenotesPlacement` creates awkward "transform to variation" UX for an auto-managed block.
2. **Block Styles API (`registerBlockStyle`):** Appends `is-style-*` CSS classes to the block wrapper. Block styles work cleanly for purely visual themes, but they store presentation choices as CSS class names rather than structured semantic attributes, cannot render custom radio descriptions or localized LTR/RTL labels with contextual help text (`Readers on larger screens can choose their preferred note placement. Smaller screens display traditional footnotes automatically.`), and lack enum schema validation on `register_block_type_args`.
3. **Registered block attribute + `InspectorControls` (`register_block_type_args` + `editor.BlockEdit`):** Adds a single optional `sidenotesPlacement` string attribute (`"footnotes"` | `"inline-end"` | `"inline-start"`, default `"footnotes"`) on `core/footnotes` in PHP and JS, paired with an `InspectorControls` `RadioControl` and an `editor.BlockListBlock` preview wrapper.

## Decision

We extend `core/footnotes` using a registered `sidenotesPlacement` attribute plus `InspectorControls` and `editor.BlockListBlock`.

## Consequences

- **Native editing stays intact:** Authors add and edit footnotes using WordPress's built-in toolbar button and `<RichText>` list items.
- **Logical directionality:** Storing `"inline-end"` and `"inline-start"` instead of `"right"` and `"left"` prevents inverted behavior in RTL locales, while UI labels translate those values dynamically via `isRTL()`.
- **Zero lock-in on deactivation:** Because `core/footnotes` is dynamic (`save: null`) and rendered server-side by `render_block_core_footnotes()`, WordPress ignores an unknown `sidenotesPlacement` attribute inside `<!-- wp:footnotes {"sidenotesPlacement":"inline-end"} /-->` without block recovery warnings. Existing posts without the attribute default to `"footnotes"`.
- **Single-source validation:** PHP `Block_Extension::filter_footnotes_block_args()` declares the schema and sanitizes values on render, matching the JavaScript `blocks.registerBlockType` filter.
