<?php
/**
 * PHPUnit bootstrap and WordPress test stubs for unit tests.
 *
 * @package MarginSidenotes\Tests
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/../../' );
}

if ( ! defined( 'MSID_VERSION' ) ) {
	define( 'MSID_VERSION', '1.0.0' );
}

if ( ! defined( 'MSID_PLUGIN_FILE' ) ) {
	define( 'MSID_PLUGIN_FILE', dirname( __DIR__, 2 ) . '/trail-margin-notes.php' );
}

if ( ! defined( 'MSID_PLUGIN_DIR' ) ) {
	define( 'MSID_PLUGIN_DIR', dirname( __DIR__, 2 ) . '/' );
}

if ( ! defined( 'MSID_PLUGIN_URL' ) ) {
	define( 'MSID_PLUGIN_URL', 'https://example.org/wp-content/plugins/trail-margin-notes/' );
}

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

/**
 * Minimal WordPress runtime state store for unit tests.
 */
final class MSID_Test_State {
	/** @var array<string, mixed> */
	public static array $globals = [];
	/** @var array<string, array<int, array<int, array{callback: callable, accepted_args: int}>>> */
	public static array $filters = [];
	/** @var array<string, int> */
	public static array $did_actions = [];
	/** @var array<int, array<string, mixed>> */
	public static array $post_meta = [];
	/** @var array<int, WP_Post> */
	public static array $posts = [];
	/** @var array<string, array<string, mixed>> */
	public static array $registered_styles = [];
	/** @var array<string, array<string, mixed>> */
	public static array $registered_scripts = [];
	/** @var string[] */
	public static array $enqueued_styles = [];
	/** @var string[] */
	public static array $enqueued_scripts = [];
	/** @var array<string, array<int, string>> */
	public static array $inline_scripts = [];

	public static function reset(): void {
		self::$globals = [
			'is_admin'               => false,
			'is_feed'                => false,
			'is_embed'               => false,
			'wp_doing_ajax'          => false,
			'wp_doing_cron'          => false,
			'is_singular'            => true,
			'queried_object_id'      => 1,
			'the_id'                 => 1,
			'password_required_ids'  => [],
			'has_footnotes_block_ids'=> [],
		];
		self::$filters            = [];
		self::$did_actions        = [];
		self::$post_meta          = [];
		self::$posts              = [];
		self::$registered_styles  = [];
		self::$registered_scripts = [];
		self::$enqueued_styles    = [];
		self::$enqueued_scripts   = [];
		self::$inline_scripts     = [];
	}
}

MSID_Test_State::reset();

if ( ! class_exists( 'WP_Post' ) ) {
	class WP_Post {
		public int $ID = 0;
		public string $post_content = '';

		public function __construct( int $id = 0, string $post_content = '' ) {
			$this->ID           = $id;
			$this->post_content = $post_content;
		}
	}
}

if ( ! class_exists( 'WP_Block' ) ) {
	class WP_Block {
		/** @var array<string, mixed> */
		public array $context = [];

		/**
		 * @param array<string, mixed> $block
		 * @param array<string, mixed> $context
		 */
		public function __construct( array $block = [], array $context = [] ) {
			$this->context = $context;
		}
	}
}

if ( ! class_exists( 'WP_HTML_Tag_Processor' ) ) {
	/**
	 * Deterministic attribute-editing HTML tag processor test double for PHPUnit unit tests.
	 */
	class WP_HTML_Tag_Processor {
		private string $html;
		/** @var array<int, array{start:int,end:int,tag:string,attrs:array<string,string>,self_closing:bool}> */
		private array $tags = [];
		private int $cursor = -1;

		public function __construct( string $html ) {
			$this->html = $html;
			$this->parse_tags();
		}

		private function parse_tags(): void {
			$this->tags = [];
			if ( ! preg_match_all( '/<([a-zA-Z][a-zA-Z0-9:-]*)(\s[^>]*?)?(\/?)>/', $this->html, $matches, PREG_OFFSET_CAPTURE ) ) {
				return;
			}
			foreach ( $matches[0] as $idx => $full_match ) {
				$raw_tag     = $full_match[0];
				$start       = (int) $full_match[1];
				$end         = $start + strlen( $raw_tag );
				$tag_name    = strtoupper( $matches[1][ $idx ][0] );
				$attr_string = $matches[2][ $idx ][0] ?? '';
				$self_close  = '/' === ( $matches[3][ $idx ][0] ?? '' );
				$attrs       = [];
				if ( '' !== $attr_string && preg_match_all( '/([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s"\'=<>`]+)))?/', $attr_string, $attr_matches, PREG_SET_ORDER ) ) {
					foreach ( $attr_matches as $am ) {
						$name           = strtolower( $am[1] );
						$val            = $am[2] ?? ( $am[3] ?? ( $am[4] ?? '' ) );
						$attrs[ $name ] = html_entity_decode( $val, ENT_QUOTES, 'UTF-8' );
					}
				}
				$this->tags[] = [
					'start'        => $start,
					'end'          => $end,
					'tag'          => $tag_name,
					'attrs'        => $attrs,
					'self_closing' => $self_close,
				];
			}
		}

		/**
		 * @param array<string, string>|string|null $query
		 */
		public function next_tag( $query = null ): bool {
			$target_tag   = null;
			$target_class = null;
			if ( is_string( $query ) ) {
				$target_tag = strtoupper( $query );
			} elseif ( is_array( $query ) ) {
				if ( isset( $query['tag_name'] ) ) {
					$target_tag = strtoupper( (string) $query['tag_name'] );
				}
				if ( isset( $query['class_name'] ) ) {
					$target_class = (string) $query['class_name'];
				}
			}

			$count = count( $this->tags );
			for ( $i = $this->cursor + 1; $i < $count; $i++ ) {
				$entry = $this->tags[ $i ];
				if ( null !== $target_tag && $entry['tag'] !== $target_tag ) {
					continue;
				}
				if ( null !== $target_class ) {
					$classes = preg_split( '/\s+/', trim( $entry['attrs']['class'] ?? '' ) ) ?: [];
					if ( ! in_array( $target_class, $classes, true ) ) {
						continue;
					}
				}
				$this->cursor = $i;
				return true;
			}
			return false;
		}

		public function get_tag(): ?string {
			return $this->tags[ $this->cursor ]['tag'] ?? null;
		}

		public function get_attribute( string $name ): ?string {
			$key = strtolower( $name );
			return $this->tags[ $this->cursor ]['attrs'][ $key ] ?? null;
		}

		public function set_attribute( string $name, string $value ): bool {
			if ( ! isset( $this->tags[ $this->cursor ] ) ) {
				return false;
			}
			$this->tags[ $this->cursor ]['attrs'][ strtolower( $name ) ] = $value;
			return true;
		}

		public function get_updated_html(): string {
			$result = $this->html;
			for ( $i = count( $this->tags ) - 1; $i >= 0; $i-- ) {
				$entry     = $this->tags[ $i ];
				$attr_html = '';
				foreach ( $entry['attrs'] as $k => $v ) {
					$attr_html .= ' ' . $k . '="' . htmlspecialchars( $v, ENT_QUOTES, 'UTF-8' ) . '"';
				}
				$replacement = '<' . strtolower( $entry['tag'] ) . $attr_html . ( $entry['self_closing'] ? ' /' : '' ) . '>';
				$result      = substr_replace( $result, $replacement, $entry['start'], $entry['end'] - $entry['start'] );
			}
			return $result;
		}
	}
}

function add_filter( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	MSID_Test_State::$filters[ $hook_name ][ $priority ][] = [
		'callback'      => $callback,
		'accepted_args' => $accepted_args,
	];
	return true;
}

function add_action( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	return add_filter( $hook_name, $callback, $priority, $accepted_args );
}

function apply_filters( string $hook_name, mixed $value, mixed ...$args ): mixed {
	if ( empty( MSID_Test_State::$filters[ $hook_name ] ) ) {
		return $value;
	}
	ksort( MSID_Test_State::$filters[ $hook_name ] );
	foreach ( MSID_Test_State::$filters[ $hook_name ] as $callbacks ) {
		foreach ( $callbacks as $entry ) {
			$pass = array_merge( [ $value ], $args );
			$pass = array_slice( $pass, 0, $entry['accepted_args'] );
			$value = call_user_func_array( $entry['callback'], $pass );
		}
	}
	return $value;
}

function did_action( string $hook_name ): int {
	return MSID_Test_State::$did_actions[ $hook_name ] ?? 0;
}

function absint( mixed $maybeint ): int {
	return abs( (int) $maybeint );
}

function sanitize_key( string $key ): string {
	$key = strtolower( $key );
	return (string) preg_replace( '/[^a-z0-9_\-]/', '', $key );
}

function __( string $text, string $domain = 'default' ): string {
	return (string) apply_filters( 'gettext', $text, $text, $domain );
}

function __return_true(): bool {
	return true;
}

function __return_false(): bool {
	return false;
}

function wp_json_encode( mixed $data, int $flags = 0, int $depth = 512 ): string|false {
	return json_encode( $data, $flags, $depth );
}

function is_admin(): bool {
	return (bool) ( MSID_Test_State::$globals['is_admin'] ?? false );
}

function is_feed(): bool {
	return (bool) ( MSID_Test_State::$globals['is_feed'] ?? false );
}

function is_embed(): bool {
	return (bool) ( MSID_Test_State::$globals['is_embed'] ?? false );
}

function wp_doing_ajax(): bool {
	return (bool) ( MSID_Test_State::$globals['wp_doing_ajax'] ?? false );
}

function wp_doing_cron(): bool {
	return (bool) ( MSID_Test_State::$globals['wp_doing_cron'] ?? false );
}

function is_singular(): bool {
	return (bool) ( MSID_Test_State::$globals['is_singular'] ?? false );
}

function get_queried_object_id(): int {
	return (int) ( MSID_Test_State::$globals['queried_object_id'] ?? 0 );
}

function get_the_ID(): int|false {
	return (int) ( MSID_Test_State::$globals['the_id'] ?? 0 );
}

function post_password_required( int|WP_Post|null $post = null ): bool {
	$id = $post instanceof WP_Post ? $post->ID : (int) $post;
	return in_array( $id, MSID_Test_State::$globals['password_required_ids'] ?? [], true );
}

function get_post_meta( int $post_id, string $key = '', bool $single = false ): mixed {
	return MSID_Test_State::$post_meta[ $post_id ][ $key ] ?? ( $single ? '' : [] );
}

function get_post( int $post_id ): ?WP_Post {
	return MSID_Test_State::$posts[ $post_id ] ?? null;
}

function has_block( string $block_name, WP_Post|int|string|null $post = null ): bool {
	$id = $post instanceof WP_Post ? $post->ID : (int) $post;
	return 'core/footnotes' === $block_name && in_array( $id, MSID_Test_State::$globals['has_footnotes_block_ids'] ?? [], true );
}

function wp_register_style( string $handle, string $src, array $deps = [], string|bool|null $ver = false ): bool {
	MSID_Test_State::$registered_styles[ $handle ] = compact( 'src', 'deps', 'ver' );
	return true;
}

function wp_register_script( string $handle, string $src, array $deps = [], string|bool|null $ver = false, array|bool $args = false ): bool {
	MSID_Test_State::$registered_scripts[ $handle ] = compact( 'src', 'deps', 'ver', 'args' );
	return true;
}

function wp_style_add_data( string $handle, string $key, mixed $value ): bool {
	return true;
}

function wp_enqueue_style( string $handle ): void {
	if ( ! in_array( $handle, MSID_Test_State::$enqueued_styles, true ) ) {
		MSID_Test_State::$enqueued_styles[] = $handle;
	}
}

function wp_enqueue_script( string $handle ): void {
	if ( ! in_array( $handle, MSID_Test_State::$enqueued_scripts, true ) ) {
		MSID_Test_State::$enqueued_scripts[] = $handle;
	}
}

function wp_add_inline_script( string $handle, string $data, string $position = 'after' ): bool {
	MSID_Test_State::$inline_scripts[ $handle ][] = $data;
	return true;
}

function wp_set_script_translations( string $handle, string $domain = 'default', string $path = '' ): bool {
	return true;
}

require_once dirname( __DIR__, 2 ) . '/includes/class-block-extension.php';
require_once dirname( __DIR__, 2 ) . '/includes/class-context.php';
require_once dirname( __DIR__, 2 ) . '/includes/class-assets.php';
require_once dirname( __DIR__, 2 ) . '/includes/class-renderer.php';
require_once dirname( __DIR__, 2 ) . '/includes/class-plugin.php';
