<?php
/**
 * Main plugin coordinator for Sidenotes for WordPress.
 *
 * @package SidenotesForWordPress
 */

namespace SidenotesForWordPress;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Coordinates plugin components via a singleton lifecycle.
 */
final class Plugin {

	/**
	 * Singleton instance.
	 *
	 * @var self|null
	 */
	private static ?self $instance = null;

	/**
	 * Block extension service.
	 *
	 * @var Block_Extension
	 */
	private Block_Extension $block_extension;

	/**
	 * Context service.
	 *
	 * @var Context
	 */
	private Context $context;

	/**
	 * Assets service.
	 *
	 * @var Assets
	 */
	private Assets $assets;

	/**
	 * Renderer service.
	 *
	 * @var Renderer
	 */
	private Renderer $renderer;

	/**
	 * Initializes the plugin on `plugins_loaded`.
	 */
	public static function init(): void {
		self::get_instance();
	}

	/**
	 * Returns or initializes the singleton plugin instance.
	 *
	 * @return self
	 */
	public static function get_instance(): self {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	/**
	 * Wires plugin services and registers WordPress hooks.
	 */
	private function __construct() {
		$this->block_extension = new Block_Extension();
		$this->context         = new Context();
		$this->assets          = new Assets( $this->block_extension, $this->context );
		$this->renderer        = new Renderer( $this->context, $this->assets );

		$this->block_extension->register();
		$this->assets->register();
		$this->renderer->register();
	}
}
