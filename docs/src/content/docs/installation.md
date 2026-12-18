---
title: Installation
description: "Install Trail Margin Notes in WordPress 6.6 or later from GitHub or a release ZIP, verify PHP 8.2 requirements, and confirm activation."
---

Install and activate Trail Margin Notes on WordPress 6.6 or newer, and verify the Footnotes inspector controls appear in the block editor.

## Requirements

- WordPress 6.6 or newer (tested up to WordPress 7.2)
- PHP 8.2 or newer
- Any classic, block, or hybrid WordPress theme supporting `core/footnotes`

No companion plugin is required.

## Directory availability

Trail Margin Notes is built for the standard WordPress.org Plugin Directory rather than the Block Directory because it extends Core's existing `core/footnotes` block instead of registering a standalone block type. WordPress.org Plugin Directory approval is pending for version `1.0.0`. Until the directory listing goes live, install from a release ZIP or GitHub checkout.

## Switching from Margin Sidenotes

If you use Margin Sidenotes, deactivate it before activating Trail Margin Notes. WordPress treats them as separate plugins. Your footnotes and placement choices stay in the post. To switch back, deactivate Trail Margin Notes first.

## Install from a ZIP file

1. Download the plugin ZIP archive from the [Trail Margin Notes repository](https://github.com/courtneyr-dev/margin-sidenotes/releases) or build one locally with `npm run plugin-zip`.
2. In your WordPress dashboard, go to **Plugins** > **Add New Plugin** > **Upload Plugin**.
3. Choose the ZIP file and select **Install Now**.
4. Select **Activate Plugin**.

Compiled editor and frontend scripts inside `build/` ship ready to run with no build step needed on your server.

## Install from GitHub

1. Clone the repository into `wp-content/plugins/trail-margin-notes`:

   ```bash
   cd wp-content/plugins
   git clone https://github.com/courtneyr-dev/margin-sidenotes.git trail-margin-notes
   ```

2. Open **Plugins** in your WordPress dashboard and activate **Trail Margin Notes**.

Because `build/` is committed to `main`, a fresh clone runs immediately without running `npm install` or `npm run build`.

## Confirm it works

1. Open or create a post in the WordPress block editor.
2. Select a word in a Paragraph block and choose **Footnote** from the block toolbar rich-text menu.
3. Select the Footnotes block added at the bottom of the post.
4. Open the block settings sidebar and verify the **Note placement** panel displays `Footnotes`, `Sidenotes — right margin`, and `Sidenotes — left margin` (labels adjust when the admin language is RTL).

## Next step

Follow [Getting started](/margin-sidenotes/getting-started/) to add footnotes and preview right or left margin placement in the editor.
