<?php
/**
 * Plugin Name:       Sidenotes for WordPress
 * Plugin URI:        https://github.com/courtneyr-dev/sidenotes-for-wordpress
 * Description:       Extends the native WordPress Footnotes block with responsive CSS anchor-positioned sidenotes and reader-controlled placement.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      8.2
 * Author:            Courtney Robertson
 * Author URI:        https://courtneyr.dev
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       sidenotes-for-wordpress
 *
 * @package SidenotesForWordPress
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'SFWP_VERSION', '1.0.0' );
define( 'SFWP_PLUGIN_FILE', __FILE__ );
define( 'SFWP_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'SFWP_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

require_once SFWP_PLUGIN_DIR . 'includes/class-block-extension.php';
require_once SFWP_PLUGIN_DIR . 'includes/class-context.php';
require_once SFWP_PLUGIN_DIR . 'includes/class-assets.php';
require_once SFWP_PLUGIN_DIR . 'includes/class-renderer.php';
require_once SFWP_PLUGIN_DIR . 'includes/class-plugin.php';

add_action( 'plugins_loaded', [ \SidenotesForWordPress\Plugin::class, 'init' ] );
