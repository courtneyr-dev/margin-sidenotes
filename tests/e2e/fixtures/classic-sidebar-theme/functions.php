<?php
/**
 * Theme setup for Classic Sidebar Fixture.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'after_setup_theme',
	static function (): void {
		add_theme_support( 'title-tag' );
		add_theme_support( 'html5', [ 'comment-list', 'comment-form' ] );
	}
);

add_action(
	'wp_enqueue_scripts',
	static function (): void {
		wp_enqueue_style( 'classic-sidebar-fixture', get_stylesheet_uri(), [], '1.0.0' );
	}
);
