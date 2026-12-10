# Upstream Gutenberg contribution opportunities

Inspecting `packages/block-library/src/footnotes/` and `wp-includes/blocks/footnotes.php` while building Sidenotes for WordPress revealed four upstream improvements that would benefit Core and third-party footnotes extensions:

## 1. Typed placement or layout hook on `core/footnotes`

`core/footnotes` restricts insertion (`"inserter": false`, `"multiple": false`) and has no block style or layout presentation variations in Core. Adding an extensible server/editor presentation hook or officially documenting `register_block_type_args` extension patterns for `core/footnotes` would allow editorial plugins to surface presentation choices cleanly in InspectorControls without custom wrapper workarounds.

## 2. Expose deterministic anchor-friendly attributes in `render_block_core_footnotes()`

`render_block_core_footnotes()` currently hardcodes the `<li>` markup via `sprintf( '<li id="%1$s">%2$s <a href="#%1$s-link" aria-label="%3$s">↩︎</a></li>', ... )` with no filter on individual footnote items or wrapper attributes beyond `get_block_wrapper_attributes()`. A filter on item attributes or a CSS custom property hook (or exposing `data-fn-id`) would eliminate post-render HTML reparsing via `WP_HTML_Tag_Processor`.

## 3. Clean up empty `footnotes` meta array on footnote deletion

When an author deletes all footnote references in a post, WordPress often retains an empty `'[]'` JSON string in `footnotes` post meta. Core already guards against empty arrays in `render_block_core_footnotes()`, and downstream consumers checking whether a post has footnotes must decode JSON rather than relying on `metadata_exists()` or non-empty string checks.

## 4. Document legacy bare UUID IDs in block developer notes

Gutenberg PR #82398 (September 2026) prefixed newly generated footnote IDs with `fn-` because bare UUIDs starting with digits break `querySelector( '#' + id )` and CSS `#id` rules. Existing posts published on WordPress 6.3–7.1 retain bare digit-leading UUIDs, so documenting this historical behavior in the `core/footnotes` reference prevents regressions in plugins that query footnote IDs via CSS selectors.
