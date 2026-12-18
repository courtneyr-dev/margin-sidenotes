# ADR 0003: WordPress footnotes version matrix and existing plugin survey

- Status: Accepted
- Date: 2026-12-09
- Scope: Core version compatibility and ecosystem reuse evaluation

## WordPress and Gutenberg `core/footnotes` differences (6.3–7.2)

We inspected `wp-includes/blocks/footnotes.php` in `WordPress/WordPress` (latest tag `7.2`) and `packages/block-library/src/footnotes/*` in `WordPress/gutenberg`:

| Release / Milestone | Relevant behavior & change | Impact on Trail Margin Notes |
| --- | --- | --- |
| WordPress 6.3 | Introduced `core/footnotes` (`apiVersion: 2/3`), `footnotes` post meta, and `<ol class="wp-block-footnotes">` server render. | Establishes canonical markup (`<li id="...">...<a href="#...-link">↩︎</a></li>`). |
| WordPress 6.5 (`6.5.0`) | `register_block_core_footnotes_post_meta()` registers `footnotes` meta automatically across REST-enabled post types supporting `editor`, `custom-fields`, and `revisions`. Also stabilizes `WP_HTML_Tag_Processor` attribute APIs used here. | Provides the `footnotes` post meta and `WP_HTML_Tag_Processor` APIs required at runtime. |
| WordPress 6.6 (`6.6.0`) | Registers the `react-jsx-runtime` script handle compiled into `@wordpress/scripts` editor bundles (`build/editor/index.asset.php`). | Minimum supported WordPress version set to **6.6**. |
| Gutenberg PR #81201 / #86715 (WP 7.1–7.2) | Hardens server and client rendering against malformed/non-array `footnotes` meta entries. | `Renderer::get_valid_footnote_ids()` mirrors this defensive array/string check. |
| Gutenberg PR #82398 (Sep 2026, WP 7.2) | Prefixes new footnote IDs with `fn-` (`fn-{uuid}`) so CSS `#id` selectors and `querySelector()` do not break on digit-leading UUIDs; existing posts keep legacy bare UUIDs. | `Renderer::build_anchor_name()` hashes every ID into `--msid-r-{post}-{instance}-{hash}`, and JS always uses `CSS.escape()` / `document.getElementById()`. |
| Gutenberg PR #83044 / #83224 / #83579 (Sep 2026) | Adds shadow, background image/gradient, and min-width/min-height supports to `core/footnotes`. | When sidenotes activate (`[data-msid-active="true"]`), the `<ol>` resets box shadow/padding/min-dimensions so theme-applied container decorations do not leave an empty box at the bottom of the post. |
| Gutenberg `style.scss` legacy compatibility | Still styles `a[data-fn].fn` alongside `<sup data-fn class="fn">`. | `Renderer::filter_post_content()` and `view.js` support both `sup.fn[data-fn]` and `a.fn[data-fn]`. |

## Existing WordPress plugin survey

We queried the WordPress.org Plugin Directory API (`api.wordpress.org/plugins/info/1.2/`) on 2026-12-09 for `sidenotes`, `marginalia`, and `footnotes block`:

| Plugin (`slug`) | Version / Tested Up To | Architecture & storage | License | Why not reused / compatibility note |
| --- | --- | --- | --- | --- |
| Side Matter (`side-matter`) | 1.4 / WP 3.7.41 | Classic widget + custom `[ref]` shortcodes + jQuery JS positioning in sidebar. | GPL-2.0-or-later | Shortcode-based custom storage; unmaintained since WP 3.7; relies on sidebar widget rather than `core/footnotes` and CSS Anchor Positioning. |
| Inkaside (`inkaside`) | 1.1.0 / WP 7.1.5 | Custom inline annotation block/format with separate storage/UI. | GPL-2.0-or-later | Separate content model rather than extending native `core/footnotes`. |
| Inline Context (`inline-context`) | 2.12.0 / WP 7.2 | Custom block-editor term annotations / inline reveal popups. | GPL-2.0-or-later | Interactive click-to-reveal inline tooltips; separate storage from `core/footnotes`. |
| Modern Footnotes (`modern-footnotes`) | 1.5.1 / WP 7.2 | `[mfn]` shortcodes or custom format rendering desktop tooltips / mobile expanders. | GPL-2.0-or-later | Custom storage/shortcode and popup interaction rather than responsive margin sidenotes for `core/footnotes`. |

No existing WordPress.org plugin extends `core/footnotes` with CSS Anchor Positioning. Slug verification against the WordPress.org Plugin Directory and SVN recorded three facts:

- `sidenotes` (`plugins.svn.wordpress.org/sidenotes/` -> HTTP 200) is closed permanently as of May 24, 2019 for a Guideline Violation and unavailable for registration.
- The original working name **Sidenotes for WordPress** (`sidenotes-for-wordpress`) returned HTTP 404 on SVN, while WordPress Plugin Check (`2.2.0`) raised a `trademarked_term` warning (`severity 5`) because `"wordpress"` is a restricted trademark term under WordPress.org Guideline 17.
- The final plugin name **Trail Margin Notes** and slug `trail-margin-notes` returned HTTP 404 on SVN (unregistered) and pass Plugin Check cleanly without trademark warnings.

No third-party plugin code was copied or adapted.
