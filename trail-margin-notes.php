<?php
/**
 * Plugin Name:       Trail Margin Notes
 * Plugin URI:        https://github.com/courtneyr-dev/margin-sidenotes
 * Description:       Extends the native WordPress Footnotes block with responsive CSS anchor-positioned sidenotes and author-controlled placement.
 * Version:           1.0.2
 * Requires at least: 6.6
 * Requires PHP:      8.2
 * Author:            Courtney Robertson
 * Author URI:        https://courtneyr.dev
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       trail-margin-notes
 * GitHub Plugin URI: courtneyr-dev/margin-sidenotes
 * Primary Branch:    main
 *
 * @package MarginSidenotes
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// The original plugin owns the same hooks and classes during a transition.
if ( defined( 'MSID_PLUGIN_FILE' ) ) {
	return;
}

define( 'MSID_VERSION', '1.0.2' );
define( 'MSID_PLUGIN_FILE', __FILE__ );
define( 'MSID_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'MSID_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

require_once MSID_PLUGIN_DIR . 'includes/class-block-extension.php';
require_once MSID_PLUGIN_DIR . 'includes/class-context.php';
require_once MSID_PLUGIN_DIR . 'includes/class-assets.php';
require_once MSID_PLUGIN_DIR . 'includes/class-renderer.php';
require_once MSID_PLUGIN_DIR . 'includes/class-plugin.php';

add_action( 'plugins_loaded', [ \MarginSidenotes\Plugin::class, 'init' ] );
