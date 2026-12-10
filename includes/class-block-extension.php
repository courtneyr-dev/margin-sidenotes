<?php
/**
 * Core block extension and developer configuration for Sidenotes for WordPress.
 *
 * @package SidenotesForWordPress
 */

namespace SidenotesForWordPress;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Extends `core/footnotes` metadata and manages plugin layout configuration.
 */
class Block_Extension {

	/**
	 * Placement value for traditional end-of-article footnotes.
	 */
	public const PLACEMENT_FOOTNOTES = 'footnotes';

	/**
	 * Placement value for sidenotes in the logical inline-end margin.
	 */
	public const PLACEMENT_INLINE_END = 'inline-end';

	/**
	 * Placement value for sidenotes in the logical inline-start margin.
	 */
	public const PLACEMENT_INLINE_START = 'inline-start';

	/**
	 * Registers block-level WordPress hooks.
	 */
	public function register(): void {
		add_filter( 'register_block_type_args', [ $this, 'filter_footnotes_block_args' ], 10, 2 );
	}

	/**
	 * Returns all allowed `sidenotesPlacement` attribute values.
	 *
	 * @return string[]
	 */
	public static function get_allowed_placements(): array {
		return [
			self::PLACEMENT_FOOTNOTES,
			self::PLACEMENT_INLINE_END,
			self::PLACEMENT_INLINE_START,
		];
	}

	/**
	 * Sanitizes a placement value against the allowed enum.
	 *
	 * @param mixed $value Candidate placement value.
	 * @return string Validated placement identifier.
	 */
	public static function sanitize_placement( mixed $value ): string {
		if ( is_string( $value ) && in_array( $value, self::get_allowed_placements(), true ) ) {
			return $value;
		}

		return self::PLACEMENT_FOOTNOTES;
	}

	/**
	 * Adds the `sidenotesPlacement` attribute to `core/footnotes`.
	 *
	 * @param array<string, mixed> $args       Block type registration arguments.
	 * @param string               $block_name Registered block name.
	 * @return array<string, mixed> Filtered registration arguments.
	 */
	public function filter_footnotes_block_args( array $args, string $block_name ): array {
		if ( 'core/footnotes' !== $block_name ) {
			return $args;
		}

		if ( ! isset( $args['attributes'] ) || ! is_array( $args['attributes'] ) ) {
			$args['attributes'] = [];
		}

		$args['attributes']['sidenotesPlacement'] = [
			'type'    => 'string',
			'enum'    => self::get_allowed_placements(),
			'default' => self::PLACEMENT_FOOTNOTES,
		];

		return $args;
	}

	/**
	 * Returns filterable layout and breakpoint configuration for the frontend controller.
	 *
	 * @param int $post_id Current post ID, or 0 if unavailable.
	 * @return array<string, mixed> Sanitized configuration array.
	 */
	public function get_config( int $post_id = 0 ): array {
		$defaults = [
			'breakpoints'           => [
				'tablet'  => 768,
				'desktop' => 1024,
			],
			'layout'                => [
				'minNoteWidth' => 184,
				'maxNoteWidth' => 280,
				'marginGap'    => 28,
				'outerPadding' => 16,
				'noteGap'      => 16,
			],
			'allowReaderSideChoice' => true,
			'storageKey'            => 'sfwp_note_placement',
		];

		/**
		 * Filters Sidenotes for WordPress responsive breakpoints and margin geometry thresholds.
		 *
		 * @since 1.0.0
		 *
		 * @param array<string, mixed> $defaults Default configuration array.
		 * @param int                  $post_id  Current post ID.
		 */
		$filtered = apply_filters( 'sfwp_config', $defaults, $post_id );

		if ( ! is_array( $filtered ) ) {
			$filtered = $defaults;
		}

		$breakpoints = is_array( $filtered['breakpoints'] ?? null ) ? $filtered['breakpoints'] : [];
		$layout      = is_array( $filtered['layout'] ?? null ) ? $filtered['layout'] : [];

		$tablet  = max( 320, absint( $breakpoints['tablet'] ?? $defaults['breakpoints']['tablet'] ) );
		$desktop = max( $tablet, absint( $breakpoints['desktop'] ?? $defaults['breakpoints']['desktop'] ) );

		$min_note_width = max( 120, absint( $layout['minNoteWidth'] ?? $defaults['layout']['minNoteWidth'] ) );
		$max_note_width = max( $min_note_width, absint( $layout['maxNoteWidth'] ?? $defaults['layout']['maxNoteWidth'] ) );

		$storage_key = is_string( $filtered['storageKey'] ?? null )
			? sanitize_key( $filtered['storageKey'] )
			: $defaults['storageKey'];

		if ( '' === $storage_key ) {
			$storage_key = $defaults['storageKey'];
		}

		return [
			'breakpoints'           => [
				'tablet'  => $tablet,
				'desktop' => $desktop,
			],
			'layout'                => [
				'minNoteWidth' => $min_note_width,
				'maxNoteWidth' => $max_note_width,
				'marginGap'    => max( 8, absint( $layout['marginGap'] ?? $defaults['layout']['marginGap'] ) ),
				'outerPadding' => max( 0, absint( $layout['outerPadding'] ?? $defaults['layout']['outerPadding'] ) ),
				'noteGap'      => max( 4, absint( $layout['noteGap'] ?? $defaults['layout']['noteGap'] ) ),
			],
			'allowReaderSideChoice' => (bool) ( $filtered['allowReaderSideChoice'] ?? $defaults['allowReaderSideChoice'] ),
			'storageKey'            => $storage_key,
		];
	}
}
