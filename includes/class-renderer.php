<?php
/**
 * HTML annotation for native footnotes blocks and inline references.
 *
 * @package MarginSidenotes
 */

namespace MarginSidenotes;

use WP_Block;
use WP_HTML_Tag_Processor;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Adds deterministic CSS anchor identifiers and metadata attributes to `core/footnotes` markup.
 */
class Renderer {

	/**
	 * Context checker dependency.
	 *
	 * @var Context
	 */
	private Context $context;

	/**
	 * Assets controller dependency.
	 *
	 * @var Assets
	 */
	private Assets $assets;

	/**
	 * Render counter for `core/footnotes` instances per post ID.
	 *
	 * @var array<int, int>
	 */
	private array $footnote_instances = [];

	/**
	 * Render counter for post-content reference passes per post ID.
	 *
	 * @var array<int, int>
	 */
	private array $content_instances = [];

	/**
	 * Constructor.
	 *
	 * @param Context $context Context checker instance.
	 * @param Assets  $assets  Assets controller instance.
	 */
	public function __construct( Context $context, Assets $assets ) {
		$this->context = $context;
		$this->assets  = $assets;
	}

	/**
	 * Registers rendering filters.
	 */
	public function register(): void {
		add_filter( 'render_block', [ $this, 'filter_footnotes_block' ], 10, 3 );
		add_filter( 'the_content', [ $this, 'filter_post_content' ], 20 );
	}

	/**
	 * Builds a valid CSS `<dashed-ident>` anchor name from a post, instance, and footnote ID.
	 *
	 * Always begins with `--msid-r-` so legacy WordPress bare UUIDs starting with digits
	 * remain valid CSS anchor identifiers.
	 *
	 * @param int    $post_id     Post ID.
	 * @param int    $instance    1-based instance counter within the request.
	 * @param string $footnote_id Footnote identifier from post meta / `data-fn`.
	 * @return string Valid CSS dashed identifier.
	 */
	public static function build_anchor_name( int $post_id, int $instance, string $footnote_id ): string {
		$hash = substr( md5( $footnote_id ), 0, 10 );
		return sprintf( '--msid-r-%d-%d-%s', absint( $post_id ), max( 1, absint( $instance ) ), $hash );
	}

	/**
	 * Checks whether a post has at least one valid stored footnote item.
	 *
	 * @param int $post_id Post ID.
	 * @return bool True when non-empty footnote items exist in post meta.
	 */
	public static function post_has_footnotes( int $post_id ): bool {
		return count( self::get_valid_footnote_ids( $post_id ) ) > 0;
	}

	/**
	 * Returns a map of valid footnote IDs stored on a post.
	 *
	 * @param int $post_id Post ID.
	 * @return array<string, bool> Map keyed by footnote ID.
	 */
	public static function get_valid_footnote_ids( int $post_id ): array {
		if ( $post_id <= 0 ) {
			return [];
		}

		$raw = get_post_meta( $post_id, 'footnotes', true );
		if ( ! is_string( $raw ) || '' === $raw ) {
			return [];
		}

		$decoded = json_decode( $raw, true );
		if ( ! is_array( $decoded ) ) {
			return [];
		}

		$ids = [];
		foreach ( $decoded as $item ) {
			if ( is_array( $item ) && is_string( $item['id'] ?? null ) && '' !== $item['id'] ) {
				$ids[ $item['id'] ] = true;
			}
		}

		return $ids;
	}

	/**
	 * Annotates rendered `core/footnotes` `<ol>` and `<li>` elements.
	 *
	 * @param mixed         $block_content Rendered block HTML.
	 * @param mixed         $block         Parsed block array.
	 * @param WP_Block|null $instance      Block instance.
	 * @return mixed Annotated HTML, or original value if ineligible.
	 */
	public function filter_footnotes_block( mixed $block_content, mixed $block, ?WP_Block $instance = null ): mixed {
		if ( ! is_string( $block_content ) || ! is_array( $block ) ) {
			return $block_content;
		}

		if ( 'core/footnotes' !== ( $block['blockName'] ?? '' ) ) {
			return $block_content;
		}

		if ( '' === trim( $block_content ) ) {
			return $block_content;
		}

		if ( ! $this->context->is_eligible_context( $instance ) ) {
			return $block_content;
		}

		$post_id = ( $instance instanceof WP_Block && ! empty( $instance->context['postId'] ) )
			? absint( $instance->context['postId'] )
			: absint( get_queried_object_id() );

		if ( $post_id <= 0 || post_password_required( $post_id ) ) {
			return $block_content;
		}

		$valid_ids = self::get_valid_footnote_ids( $post_id );
		if ( [] === $valid_ids ) {
			return $block_content;
		}

		$this->footnote_instances[ $post_id ] = ( $this->footnote_instances[ $post_id ] ?? 0 ) + 1;
		$instance_num                         = $this->footnote_instances[ $post_id ];

		$attrs            = is_array( $block['attrs'] ?? null ) ? $block['attrs'] : [];
		$author_placement = Block_Extension::sanitize_placement( $attrs['sidenotesPlacement'] ?? null );

		$processor = new WP_HTML_Tag_Processor( $block_content );
		if ( ! $processor->next_tag( [ 'tag_name' => 'ol' ] ) ) {
			return $block_content;
		}

		$processor->set_attribute( 'data-msid-footnotes', '1' );
		$processor->set_attribute( 'data-msid-post-id', (string) $post_id );
		$processor->set_attribute( 'data-msid-instance', (string) $instance_num );
		$processor->set_attribute( 'data-msid-author-placement', $author_placement );

		while ( $processor->next_tag( [ 'tag_name' => 'li' ] ) ) {
			$fn_id = $processor->get_attribute( 'id' );
			if ( ! is_string( $fn_id ) || '' === $fn_id || ! isset( $valid_ids[ $fn_id ] ) ) {
				continue;
			}

			$anchor_name = self::build_anchor_name( $post_id, $instance_num, $fn_id );
			$processor->set_attribute( 'data-msid-anchor', $anchor_name );
			self::append_inline_style( $processor, '--msid-anchor: ' . $anchor_name . ';' );
		}

		$this->assets->mark_has_footnotes( $post_id );

		return $processor->get_updated_html();
	}

	/**
	 * Annotates inline footnote references (`sup.fn[data-fn]` or legacy `a.fn[data-fn]`).
	 *
	 * @param mixed $content Post content HTML.
	 * @return mixed Annotated post content HTML, or original value unchanged.
	 */
	public function filter_post_content( mixed $content ): mixed {
		if ( ! is_string( $content ) || '' === $content || ! str_contains( $content, 'data-fn=' ) ) {
			return $content;
		}

		$post_id = absint( get_the_ID() );
		if ( $post_id <= 0 ) {
			$post_id = absint( get_queried_object_id() );
		}

		if ( $post_id <= 0 || post_password_required( $post_id ) ) {
			return $content;
		}

		$queried_id       = absint( get_queried_object_id() );
		$default_eligible = $this->context->is_singular_request_eligible() && ( 0 === $queried_id || $post_id === $queried_id );
		if ( ! (bool) apply_filters( 'msid_is_eligible_context', $default_eligible, null ) ) {
			return $content;
		}

		$valid_ids = self::get_valid_footnote_ids( $post_id );
		if ( [] === $valid_ids ) {
			return $content;
		}

		$this->content_instances[ $post_id ] = ( $this->content_instances[ $post_id ] ?? 0 ) + 1;
		$instance_num                        = $this->content_instances[ $post_id ];

		$processor = new WP_HTML_Tag_Processor( $content );
		$seen_refs = [];

		while ( $processor->next_tag( [ 'class_name' => 'fn' ] ) ) {
			$tag_name = $processor->get_tag();
			if ( 'SUP' !== $tag_name && 'A' !== $tag_name ) {
				continue;
			}

			$fn_id = $processor->get_attribute( 'data-fn' );
			if ( ! is_string( $fn_id ) || '' === $fn_id || ! isset( $valid_ids[ $fn_id ] ) ) {
				continue;
			}

			$anchor_name = self::build_anchor_name( $post_id, $instance_num, $fn_id );
			$processor->set_attribute( 'data-msid-anchor', $anchor_name );

			// CSS anchor-name must remain unique per reference ID inside a scope.
			if ( ! isset( $seen_refs[ $fn_id ] ) ) {
				$seen_refs[ $fn_id ] = true;
				$processor->set_attribute( 'data-msid-ref', '1' );
				self::append_inline_style( $processor, '--msid-anchor: ' . $anchor_name . ';' );
			} else {
				$processor->set_attribute( 'data-msid-ref-duplicate', '1' );
			}
		}

		return $processor->get_updated_html();
	}

	/**
	 * Safely appends a CSS declaration to the current HTML tag's `style` attribute.
	 *
	 * @param WP_HTML_Tag_Processor $processor   Active tag processor positioned on a tag.
	 * @param string                $declaration CSS declaration ending with a semicolon.
	 */
	private static function append_inline_style( WP_HTML_Tag_Processor $processor, string $declaration ): void {
		$existing = $processor->get_attribute( 'style' );

		if ( is_string( $existing ) && '' !== trim( $existing ) ) {
			if ( str_contains( $existing, '--msid-anchor:' ) ) {
				return;
			}
			$trimmed = rtrim( $existing );
			if ( ! str_ends_with( $trimmed, ';' ) ) {
				$trimmed .= ';';
			}
			$processor->set_attribute( 'style', $trimmed . ' ' . $declaration );
			return;
		}

		$processor->set_attribute( 'style', $declaration );
	}
}
