=== Trail Margin Notes ===
Contributors: courane01
Tags: sidenotes, footnotes, marginalia, block-editor, typography
Requires at least: 6.6
Tested up to: 7.2
Stable tag: 1.0.2
Requires PHP: 8.2
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Show WordPress footnotes as sidenotes in the left or right margin on wide screens. On narrow screens, notes stay at the end of the post.

== Description ==

**Trail Margin Notes** lets readers see a note beside the sentence it explains. In the WordPress block editor, select the Footnotes block and open **Note placement**. Choose the left or right margin for that post, or keep the default footnotes at the end.

The plugin uses your existing footnote text, numbering, formatting, and return links. If a sidebar leaves too little room for sidenotes, readers see the same notes at the end of the post.

[Read the Trail Margin Notes guide](https://courtneyr-dev.github.io/margin-sidenotes/) or [see the editor, desktop, and mobile screenshots](https://courtneyr-dev.github.io/margin-sidenotes/screenshots/).

= Features =

* **Native `core/footnotes` integration** — Adds a **Note placement** panel directly to the Footnotes block settings (`Footnotes`, `Sidenotes — right margin`, or `Sidenotes — left margin`) with desktop, tablet, and mobile preview support.
* **Author-controlled placement** — Respects the author's chosen presentation on wide screens with zero extra toggles, banners, or browser storage cluttering the reading view.
* **CSS Anchor Positioning with collision protection** — Positions existing `<ol class="wp-block-footnotes">` items directly beside their references without cloning DOM nodes, and pushes consecutive notes downward so stacked notes never overlap.
* **Theme-aware responsive fallbacks** — Measures actual prose column widths, CSS `overflow-x` / `contain` bounds, classic theme sidebars, `.alignwide` blocks, and sticky corner buttons. When margin room drops below threshold, sidenotes automatically return to end-of-article footnotes with zero horizontal scrolling.
* **Keyboard and right-to-left language support** — Uses logical CSS properties, RTL-localized editor labels, inherited `theme.json` typography and colors, keyboard highlight pairing, `forced-colors` support, and `prefers-reduced-motion` rules.
* **Conditional loading** — Stores only a single `sidenotesPlacement` attribute on `core/footnotes` and loads frontend assets strictly on eligible singular articles that render footnotes.

= Responsive behavior by default =

* **Below 768px:** Traditional end-of-article footnotes only.
* **768px and above:** Applies the author's placement setting whenever unobstructed margin space (`>= 228px`) fits cleanly without collisions.

= Privacy =

Trail Margin Notes makes no external network requests, sets no analytics or tracking cookies, writes nothing to browser `localStorage`, and creates no custom REST endpoints.

== Installation ==

If you use Margin Sidenotes, deactivate it before activating Trail Margin Notes. WordPress treats them as separate plugins. Your footnotes and placement choices stay in the post. To switch back, deactivate Trail Margin Notes first.

= Installation from WordPress.org =

1. Log in to your WordPress dashboard, open the **Plugins** screen, and select **Add Plugin** (**Add New Plugin** in WordPress 6.6 and 6.7).
2. Search for **Trail Margin Notes**.
3. Click **Install Now**, then **Activate**.

= Manual installation =

1. Download the plugin ZIP archive.
2. In your WordPress dashboard, open **Plugins**, select **Add Plugin** (**Add New Plugin** in WordPress 6.6 and 6.7), and choose **Upload Plugin**.
3. Upload the ZIP file, click **Install Now**, and click **Activate Plugin**.

= After activation =

No global settings page is needed. Edit any post that uses footnotes, select the Footnotes block, and choose your preferred placement in the **Note placement** inspector panel. Existing posts continue using traditional footnotes until you change their setting.

== Frequently Asked Questions ==

= What happens if I deactivate Trail Margin Notes? =

Your footnotes remain intact in WordPress post metadata and render as standard end-of-article WordPress footnotes immediately. No shortcodes or broken blocks remain in your content. Note that re-saving a post while the plugin is deactivated drops the custom `sidenotesPlacement` block attribute, so reactivating restores default footnotes placement until you re-select a margin in the editor.

= Does this replace or duplicate the Footnotes block? =

No. The plugin extends WordPress Core's native `core/footnotes` block and keeps one canonical ordered list in the DOM.

= What happens on themes with sidebars or narrow content containers? =

On every load and resize, the frontend checks prose column bounds, overflow clipping ancestors, sibling sidebars, wide blocks, and sticky elements. If less than `228px` of unobstructed margin space exists, notes automatically render at the bottom of the article without overlapping theme elements.

= What happens in browsers without CSS Anchor Positioning or when JavaScript is disabled? =

Traditional WordPress footnotes remain active by default. If JavaScript is off, CSS anchor positioning fails feature detection, or post-layout geometry checks detect collisions, footnotes stay at the end of the article.

= Does it work in right-to-left (RTL) languages? =

Yes. Placement attributes store logical `inline-end` and `inline-start` values, CSS offsets use logical properties (`inset-inline-start`, `inset-inline-end`), and editor labels flip physically when `isRTL()` is active.

== Screenshots ==

1. Footnotes block InspectorControls showing **Note placement** options and live editor margin preview.
2. Desktop right-margin sidenotes with collision-stacked consecutive citations, long URL wrapping, inline SVG diagram, and trailing comment clearance.
3. Desktop left-margin sidenotes placed in the logical `inline-start` margin.
4. Dark mode sidenotes inheriting theme palette and color scheme.
5. Arabic right-to-left (RTL) layout placing `inline-end` sidenotes in the physical left margin.
6. Responsive 768px tablet layout falling back cleanly to end-of-article footnotes when centered theme prose lacks margin width.
7. Mobile 390px layout rendering traditional footnotes with zero horizontal overflow.

== Source Code ==

User documentation, unminified JavaScript and CSS source files (`src/editor/` and `src/frontend/`), build configuration (`package.json`, `webpack.config.js`), and automated tests are maintained publicly at:

* Documentation: https://courtneyr-dev.github.io/margin-sidenotes/
* Source code: https://github.com/courtneyr-dev/margin-sidenotes

Build compiled distribution bundles locally with `@wordpress/scripts`:

    npm install && npm run build

== Changelog ==

= 1.0.2 =
* Fix: A Footnotes block with a background, border, shadow, spacing, or minimum height no longer leaves an empty box under the post while its notes sit in the margin.
* Fix: Sidenotes come back after the page layout changes while they're being placed. Before, they stayed off until the next page load. If the notes keep overlapping, the plugin stops after 10 tries at most and leaves them at the end of the post.
* Fix: When a note has no matching reference on the page, all the notes stay at the end of the post. This includes posts split into pages, when a reference is on another page. Before, that note could push later sidenotes away from their sentences.

= 1.0.1 =
* Fix: Fixed-position widgets now trigger footnotes only when they overlap a note. Sidenotes return when you scroll clear of the widget.

= 1.0.0 =
* Feature: Added **Note placement** setting (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin`) with RTL labels and responsive editor previews on `core/footnotes`.
* Feature: Added CSS Anchor Positioning sidenote layout (`--msid-anchor`, collision stacking, trailing block-end clearance, and post-layout overlap detection).
* Feature: Added classic/block theme compatibility checks, conditional asset loading, paired keyboard/hover highlights, and WCAG 2.2 AA dark-mode, RTL, forced-colors, and reduced-motion styles.

== Upgrade Notice ==

= 1.0.2 =
Fixes an empty box under some posts, sidenotes that stayed off after a layout change, and sidenotes out of place when a note has no reference on the page. Your notes and placement choices stay as they are.
