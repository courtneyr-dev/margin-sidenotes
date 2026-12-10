<?php
/**
 * Conditional frontend and editor asset loading for Sidenotes for WordPress.
 *
 * @package SidenotesForWordPress
 */

namespace SidenotesForWordPress;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers and conditionally enqueues frontend and block editor assets.
 */
class Assets {

	/**
	 * Handle for frontend script and stylesheet.
	 */
	public const FRONTEND_HANDLE = 'sfwp-frontend';

	/**
	 * Handle for block editor script and stylesheet.
	 */
	public const EDITOR_HANDLE = 'sfwp-editor';

	/**
	 * Block extension dependency.
	 *
	 * @var Block_Extension
	 */
	private Block_Extension $block_extension;

	/**
	 * Context checker dependency.
	 *
	 * @var Context
	 */
	private Context $context;

	/**
	 * Tracks whether rendered content on this request contains footnotes.
	 *
	 * @var bool
	 */
	private bool $has_footnotes = false;

	/**
	 * Tracks whether frontend inline config has already been attached.
	 *
	 * @var bool
	 */
	private bool $config_attached = false;

	/**
	 * Post ID associated with detected footnotes on this request.
	 *
	 * @var int
	 */
	private int $detected_post_id = 0;

	/**
	 * Constructor.
	 *
	 * @param Block_Extension $block_extension Block extension instance.
	 * @param Context         $context         Context checker instance.
	 */
	public function __construct( Block_Extension $block_extension, Context $context ) {
		$this->block_extension = $block_extension;
		$this->context         = $context;
	}

	/**
	 * Registers asset hooks.
	 */
	public function register(): void {
		add_action( 'init', [ $this, 'register_assets' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'maybe_enqueue_frontend_assets' ], 20 );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_editor_script' ] );
		add_action( 'enqueue_block_assets', [ $this, 'enqueue_editor_canvas_style' ] );
	}

	/**
	 * Registers compiled script and style assets from webpack asset manifests.
	 */
	public function register_assets(): void {
		$frontend_asset = $this->read_asset_file( SFWP_PLUGIN_DIR . 'build/frontend/view.asset.php' );
		$editor_asset   = $this->read_asset_file( SFWP_PLUGIN_DIR . 'build/editor/index.asset.php' );

		wp_register_style(
			self::FRONTEND_HANDLE,
			SFWP_PLUGIN_URL . 'build/frontend/style-view.css',
			[],
			$frontend_asset['version']
		);
		wp_style_add_data( self::FRONTEND_HANDLE, 'rtl', 'replace' );

		wp_register_script(
			self::FRONTEND_HANDLE,
			SFWP_PLUGIN_URL . 'build/frontend/view.js',
			$frontend_asset['dependencies'],
			$frontend_asset['version'],
			[
				'strategy'  => 'defer',
				'in_footer' => true,
			]
		);

		wp_register_style(
			self::EDITOR_HANDLE,
			SFWP_PLUGIN_URL . 'build/editor/index.css',
			[],
			$editor_asset['version']
		);
		wp_style_add_data( self::EDITOR_HANDLE, 'rtl', 'replace' );

		wp_register_script(
			self::EDITOR_HANDLE,
			SFWP_PLUGIN_URL . 'build/editor/index.js',
			$editor_asset['dependencies'],
			$editor_asset['version'],
			true
		);
	}

	/**
	 * Marks that the current request rendered at least one eligible footnotes block.
	 *
	 * Ensures assets are also enqueued late if a classic theme rendered footnotes
	 * inside `the_content()` after `wp_head()` ran.
	 *
	 * @param int $post_id Post ID containing the footnotes block.
	 */
	public function mark_has_footnotes( int $post_id ): void {
		$this->has_footnotes = true;
		if ( 0 === $this->detected_post_id && $post_id > 0 ) {
			$this->detected_post_id = $post_id;
		}

		if ( did_action( 'wp_enqueue_scripts' ) ) {
			$this->enqueue_frontend_bundle( $this->detected_post_id );
		}
	}

	/**
	 * Conditionally enqueues frontend assets during `wp_enqueue_scripts`.
	 */
	public function maybe_enqueue_frontend_assets(): void {
		if ( ! $this->context->is_eligible_context() ) {
			return;
		}

		$queried_id = absint( get_queried_object_id() );

		// In block themes, template blocks have already rendered so $this->has_footnotes
		// is true when a footnotes block produced output. In classic themes, wp_head
		// runs before the_content(), so check block presence + non-empty footnotes meta.
		if ( ! $this->has_footnotes && $queried_id > 0 ) {
			$post = get_post( $queried_id );
			if (
				$post instanceof \WP_Post &&
				has_block( 'core/footnotes', $post ) &&
				Renderer::post_has_footnotes( $queried_id )
			) {
				$this->has_footnotes    = true;
				$this->detected_post_id = $queried_id;
			}
		}

		if ( ! $this->has_footnotes ) {
			return;
		}

		$post_id = $this->detected_post_id > 0 ? $this->detected_post_id : $queried_id;
		$this->enqueue_frontend_bundle( $post_id );
	}

	/**
	 * Enqueues editor script and script translations in the block editor.
	 */
	public function enqueue_editor_script(): void {
		wp_enqueue_script( self::EDITOR_HANDLE );
		wp_set_script_translations(
			self::EDITOR_HANDLE,
			'sidenotes-for-wordpress',
			SFWP_PLUGIN_DIR . 'languages'
		);
	}

	/**
	 * Enqueues editor preview styles inside the iframed block editor canvas.
	 */
	public function enqueue_editor_canvas_style(): void {
		if ( ! is_admin() ) {
			return;
		}

		wp_enqueue_style( self::EDITOR_HANDLE );
	}

	/**
	 * Returns localized UI strings passed to the frontend script.
	 *
	 * @return array<string, string> Translatable labels and status announcements.
	 */
	public function get_frontend_strings(): array {
		return [
			'controlLabel'       => __( 'Note placement', 'sidenotes-for-wordpress' ),
			'optionDefault'      => __( "Author's default", 'sidenotes-for-wordpress' ),
			'optionFootnotes'    => __( 'Footnotes', 'sidenotes-for-wordpress' ),
			'optionSidenotes'    => __( 'Sidenotes', 'sidenotes-for-wordpress' ),
			'moveLeft'           => __( 'Move to left margin', 'sidenotes-for-wordpress' ),
			'moveRight'          => __( 'Move to right margin', 'sidenotes-for-wordpress' ),
			'announcedFootnotes' => __( 'Showing notes as footnotes at the end of the article.', 'sidenotes-for-wordpress' ),
			'announcedRight'     => __( 'Showing notes as sidenotes in the right margin.', 'sidenotes-for-wordpress' ),
			'announcedLeft'      => __( 'Showing notes as sidenotes in the left margin.', 'sidenotes-for-wordpress' ),
			'announcedDefault'   => __( "Restored author's default note placement.", 'sidenotes-for-wordpress' ),
		];
	}

	/**
	 * Enqueues frontend style, script, and localized inline configuration once.
	 *
	 * @param int $post_id Current post ID.
	 */
	private function enqueue_frontend_bundle( int $post_id ): void {
		wp_enqueue_style( self::FRONTEND_HANDLE );
		wp_enqueue_script( self::FRONTEND_HANDLE );

		if ( ! $this->config_attached ) {
			$this->config_attached = true;
			$payload               = $this->block_extension->get_config( $post_id );
			$payload['strings']    = $this->get_frontend_strings();

			wp_add_inline_script(
				self::FRONTEND_HANDLE,
				'window.sfwpConfig = ' . wp_json_encode( $payload ) . ';',
				'before'
			);
		}
	}

	/**
	 * Reads a generated webpack asset manifest safely.
	 *
	 * @param string $path Absolute path to `.asset.php`.
	 * @return array{dependencies: string[], version: string}
	 */
	private function read_asset_file( string $path ): array {
		$fallback = [
			'dependencies' => [],
			'version'      => SFWP_VERSION,
		];

		if ( ! file_exists( $path ) ) {
			return $fallback;
		}

		$data = require $path;
		if ( ! is_array( $data ) ) {
			return $fallback;
		}

		return [
			'dependencies' => is_array( $data['dependencies'] ?? null ) ? $data['dependencies'] : [],
			'version'      => is_string( $data['version'] ?? null ) ? $data['version'] : SFWP_VERSION,
		];
	}
}
