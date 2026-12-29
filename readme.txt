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

Put a source beside the sentence it supports. Add a WordPress footnote to a quotation, then select the **Footnotes** block at the end of your draft. Under **Note placement**, choose the right or left margin (screenshot 1). Preview the post on a wide screen to see the note beside the quotation (screenshots 2 and 3).

On a narrow screen, the same note returns to the end of the post (screenshots 6 and 7). The text, numbering, formatting and return link stay intact. Choose **Footnotes** to keep all notes at the end on every screen.

[Read the Trail Margin Notes guide](https://courtneyr-dev.github.io/margin-sidenotes/) or [see the editor, desktop, and mobile screenshots](https://courtneyr-dev.github.io/margin-sidenotes/screenshots/).

### When notes fit in the margin

* **Width.** Below 768 pixels, readers see footnotes. At wider widths, sidenotes need at least 228 pixels of clear margin space. A sidebar, wide block or fixed button can reduce that space.
* **Overlapping notes.** CSS Anchor Positioning lines up each note with its reference. The plugin stacks nearby notes and falls back to footnotes if the layout still overlaps.
* **Reading direction.** The settings follow the text direction. In Arabic, the end margin is on the left (screenshot 5).
* **Keyboard and display.** Focus or hover highlights the reference and its note. The notes inherit theme colors and text styles (screenshot 4) and support forced colors and reduced motion.
* **Page loading.** The block saves your choice in the `sidenotesPlacement` attribute on `core/footnotes`. The plugin loads its display assets on eligible single posts with footnotes.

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

1. The right margin is selected under Note placement. A label above the editable list confirms the choice.
2. Consecutive notes stack on the right with room for a long link and a diagram.
3. Notes appear in the left margin on a wide screen.
4. Sidenotes use the theme’s dark colors.
5. On an Arabic page, the end margin is on the left.
6. At 768 pixels, this layout leaves the notes below the article because the margins are too narrow.
7. At 390 pixels, readers see the footnotes at the end without horizontal scrolling.

== Source Code ==

User documentation, unminified JavaScript and CSS source files (`src/editor/` and `src/frontend/`), build configuration (`package.json`, `webpack.config.js`), and automated tests are maintained publicly at:

* Documentation: https://courtneyr-dev.github.io/margin-sidenotes/
* Source code: https://github.com/courtneyr-dev/margin-sidenotes

Build compiled distribution bundles locally with `@wordpress/scripts`:

    npm install && npm run build

== Changelog ==

### 1.0.2

* **No empty box below the post.** When notes move into the margin, the Footnotes block no longer leaves its background, border, shadow, spacing or minimum height behind.
* **Notes return after a layout change.** If the page shifts during placement, the plugin retries up to ten times per list. If notes still overlap, they stay below the post. [Check why notes stayed below the text](https://courtneyr-dev.github.io/margin-sidenotes/troubleshooting/#check-data-msid-fallback-reason).
* **Posts split across pages.** If a reference is missing from the current page, all notes stay at the end. A note from another page can no longer move later notes away from their sentences.

### 1.0.1

* **Fixed widgets.** A widget only moves notes below the post when it overlaps one. Scroll clear of the widget and the notes return to the margin.

### 1.0.0

* **Note placement.** [Choose the left or right margin](https://courtneyr-dev.github.io/margin-sidenotes/getting-started/#step-2-choose-note-placement-in-the-sidebar) on the WordPress Footnotes block, or keep footnotes below the post. The editor labels your choice above the full-width list. Preview the post to see the notes in the margin.
* **Sidenote layout.** CSS Anchor Positioning places each note beside its reference and stacks notes that would collide. The plugin checks for overlap and leaves room for the last note.
* **Reading and navigation.** Keyboard focus and pointer hover connect each note to its reference. Styles account for dark mode, right-to-left text, forced colors and reduced motion. The plugin checks classic and block themes and loads assets when needed.

== Upgrade Notice ==

= 1.0.2 =
Fixes an empty box under some posts, sidenotes that stayed off after a layout change, and sidenotes out of place when a note has no reference on the page. Your notes and placement choices stay as they are.
