<?php
/**
 * E2E test-only MU helper allowing per-request theme, RTL, dark-mode, and footnotes style switches.
 * Never shipped in the distributable plugin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( isset( $_GET['msid_test_theme'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$theme = sanitize_key( wp_unslash( $_GET['msid_test_theme'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( 'classic-sidebar-theme' === $theme ) {
		add_filter( 'template', static fn() => 'classic-sidebar-theme' );
		add_filter( 'stylesheet', static fn() => 'classic-sidebar-theme' );
	}
}

if ( isset( $_GET['msid_test_rtl'] ) && '1' === $_GET['msid_test_rtl'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_filter(
		'language_attributes',
		static function (): string {
			return 'dir="rtl" lang="ar"';
		}
	);
	add_action(
		'init',
		static function (): void {
			global $wp_locale;
			if ( is_object( $wp_locale ) ) {
				$wp_locale->text_direction = 'rtl';
			}
		},
		1
	);
}

if ( isset( $_GET['msid_test_dark'] ) && '1' === $_GET['msid_test_dark'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_action(
		'wp_head',
		static function (): void {
			echo '<style id="msid-test-dark-mode">html { color-scheme: dark; } html, body, .wp-site-blocks { background: #141619 !important; color: #f0f3f6 !important; } a { color: #8ab4f8 !important; }</style>';
		},
		99
	);
}

if ( isset( $_GET['msid_test_styled'] ) && '1' === $_GET['msid_test_styled'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	// Styles an author can set on the Footnotes block, so core prints them inline on the list.
	add_filter(
		'render_block_data',
		static function ( array $block ): array {
			if ( 'core/footnotes' === $block['blockName'] ) {
				$block['attrs']['style'] = [
					'color'      => [ 'background' => '#eeeeee' ],
					'background' => [ 'gradient' => 'linear-gradient(135deg,rgb(6,147,227) 0%,rgb(155,81,224) 100%)' ],
					'border'     => [
						'width' => '3px',
						'style' => 'solid',
						'color' => '#cc0000',
					],
					'dimensions' => [
						'minHeight' => '300px',
						'minWidth'  => '200px',
					],
					'shadow'     => '6px 6px 9px #333333',
					'spacing'    => [
						'margin'  => [
							'top'    => '30px',
							'bottom' => '30px',
						],
						'padding' => [
							'top'    => '40px',
							'bottom' => '40px',
						],
					],
				];
			}
			return $block;
		}
	);
}

if ( isset( $_GET['msid_test_damage'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	// Damages the second stored footnote: an empty ID, or an ID the text never refers to.
	$damaged_id = 'orphan' === $_GET['msid_test_damage'] ? 'fn-test-orphan' : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_filter(
		'get_post_metadata',
		static function ( mixed $value, int $post_id, string $key ) use ( $damaged_id ): mixed {
			static $reading = false;
			if ( 'footnotes' !== $key || $reading ) {
				return $value;
			}
			$reading = true;
			$notes   = json_decode( (string) get_post_meta( $post_id, 'footnotes', true ), true );
			$reading = false;
			if ( isset( $notes[1]['id'] ) ) {
				$notes[1]['id'] = $damaged_id;
			}
			return [ wp_json_encode( $notes ) ];
		},
		10,
		3
	);
}
