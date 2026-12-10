=== Margin Sidenotes ===
Contributors: courtneyr-dev
Tags: sidenotes, footnotes, marginalia, block-editor, typography
Requires at least: 6.5
Tested up to: 7.2
Stable tag: 1.0.0
Requires PHP: 8.2
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Display responsive margin sidenotes alongside your native WordPress footnotes while letting desktop readers switch note placement live

== Description ==

Long-form readers lose their place every time they jump to the bottom of an article to read a footnote. **Margin Sidenotes** turns WordPress's native Footnotes block into responsive margin sidenotes on wide screens while keeping your underlying WordPress footnote content untouched.

Authors continue adding and editing footnotes directly inside the block editor. Nothing changes about your post metadata, reference numbering, return links, or rich-text formatting—and if you deactivate the plugin, ordinary WordPress footnotes keep working without content cleanup.

== Features ==

* **Native `core/footnotes` integration** — Adds a **Note placement** panel directly to the Footnotes block settings (`Footnotes`, `Sidenotes — right margin`, or `Sidenotes — left margin`) with desktop, tablet, and mobile preview support.
* **Reader-controlled placement** — Displays an accessible **Note placement** control before the first footnote on eligible desktop viewports (`1024px+`) so readers can switch between `Author's default`, `Footnotes`, and `Sidenotes` live without reloading, preserving focus and scroll position.
* **CSS Anchor Positioning with collision protection** — Positions existing `<ol class="wp-block-footnotes">` items directly beside their references without cloning DOM nodes, and pushes consecutive notes downward so stacked notes never overlap.
* **Theme-aware responsive fallbacks** — Measures actual prose column widths, CSS `overflow-x` / `contain` bounds, classic theme sidebars, `.alignwide` blocks, and sticky corner buttons. When margin room drops below threshold, sidenotes automatically return to end-of-article footnotes with zero horizontal scrolling.
* **WCAG 2.2 AA and RTL support** — Uses logical CSS properties, RTL-localized labels, inherited `theme.json` typography and colors, keyboard highlight pairing, polite ARIA status announcements, `forced-colors` support, and `prefers-reduced-motion` rules.
* **Zero lock-in and conditional loading** — Stores only a single `sidenotesPlacement` attribute on `core/footnotes` and loads frontend assets strictly on eligible singular articles that render footnotes.

== Responsive behavior ==

* **Below 768px:** Traditional end-of-article footnotes only; reader control hidden.
* **768px to 1023px:** Applies the author's default placement when unobstructed margin space fits; reader control hidden.
* **1024px and above:** Applies reader preference falling back to the author's default, and shows the **Note placement** selector whenever at least one margin has room.

== Privacy ==

Margin Sidenotes makes no external network requests, sets no analytics or tracking cookies, and does not create custom REST endpoints. Reader preferences persist strictly in first-party browser `localStorage` under `msid_note_placement`, and unavailable browser storage is handled without errors.

== Installation ==

= Automatic installation =

1. Log in to your WordPress dashboard and navigate to **Plugins > Add New**.
2. Search for **Margin Sidenotes**.
3. Click **Install Now**, then **Activate**.

= Manual installation =

1. Download the plugin ZIP archive.
2. Go to **Plugins > Add New > Upload Plugin** in your WordPress dashboard.
3. Upload the ZIP file, click **Install Now**, and click **Activate Plugin**.

= After activation =

No global settings page is needed. Edit any post that uses footnotes, select the Footnotes block, and choose your default option in the **Note placement** inspector panel. Existing posts continue using traditional footnotes until you change their setting.

== Frequently Asked Questions ==

= What happens if I deactivate Margin Sidenotes? =

Your footnotes remain intact in WordPress post metadata and render as standard end-of-article WordPress footnotes immediately. No shortcodes or broken blocks remain in your content.

= Does this replace or duplicate the Footnotes block? =

No. The plugin extends WordPress Core's native `core/footnotes` block and keeps one canonical ordered list in the DOM.

= What happens on themes with sidebars or narrow content containers? =

On every load and resize, the frontend checks prose column bounds, overflow clipping ancestors, sibling sidebars, wide blocks, and sticky elements. If less than `228px` of unobstructed margin space exists, notes automatically render at the bottom of the article without overlapping theme elements.

= What happens in browsers without CSS Anchor Positioning or when JavaScript is disabled? =

Traditional WordPress footnotes remain active by default. If JavaScript is off, CSS anchor positioning fails feature detection, or post-layout geometry checks detect collisions, footnotes stay at the end of the article.

= Does it work in right-to-left (RTL) languages? =

Yes. Placement attributes store logical `inline-end` and `inline-start` values, CSS offsets use logical properties (`inset-inline-start`, `inset-inline-end`), and editor/reader labels flip physically when `isRTL()` is active.

== Screenshots ==

1. Footnotes block InspectorControls showing **Note placement** options and live editor margin preview.
2. Desktop right-margin sidenotes with collision-stacked consecutive citations, long URL wrapping, inline SVG diagram, and trailing comment clearance.
3. Desktop left-margin sidenotes placed in the logical `inline-start` margin with opposite-margin reader toggle.
4. Dark mode reader control and sidenotes inheriting theme palette and color scheme.
5. Arabic right-to-left (RTL) layout placing `inline-end` sidenotes in the physical left margin.
6. Responsive 768px tablet layout falling back cleanly to end-of-article footnotes when centered theme prose lacks margin width.
7. Mobile 390px layout rendering traditional footnotes with no reader toggle and zero horizontal overflow.

== Source Code ==

Unminified JavaScript and CSS source files (`src/editor/` and `src/frontend/`), build configuration (`package.json`, `webpack.config.js`), and automated tests are maintained publicly at:

* https://github.com/courtneyr-dev/margin-sidenotes

Build compiled distribution bundles locally with `@wordpress/scripts`:

    npm install && npm run build

== Changelog ==

= 1.0.0 =
* Feature: Added **Note placement** setting (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin`) with RTL labels and responsive editor previews on `core/footnotes`.
* Feature: Added CSS Anchor Positioning sidenote layout (`--msid-anchor`, collision stacking, trailing block-end clearance, and post-layout overlap detection).
* Feature: Added accessible desktop reader **Note placement** selector with live switching, scroll/focus retention, optional opposite-margin toggle, and resilient `localStorage` persistence.
* Feature: Added classic/block theme compatibility checks, conditional asset loading, and WCAG 2.2 AA dark-mode, RTL, forced-colors, and reduced-motion styles.
