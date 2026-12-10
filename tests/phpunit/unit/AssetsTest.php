<?php
/**
 * Tests for conditional asset enqueuing.
 *
 * @package MarginSidenotes\Tests
 */

declare(strict_types=1);

namespace MarginSidenotes\Tests;

use PHPUnit\Framework\TestCase;
use MSID_Test_State;
use MarginSidenotes\Assets;
use MarginSidenotes\Block_Extension;
use MarginSidenotes\Context;
use WP_Post;

final class AssetsTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		MSID_Test_State::reset();
	}

	public function test_skips_frontend_assets_on_posts_without_footnotes(): void {
		MSID_Test_State::$posts[1] = new WP_Post( 1, '<p>Plain post</p>' );

		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();
		$assets->maybe_enqueue_frontend_assets();

		$this->assertSame( [], MSID_Test_State::$enqueued_styles );
		$this->assertSame( [], MSID_Test_State::$enqueued_scripts );
	}

	public function test_enqueues_frontend_assets_when_post_has_footnotes_block_and_meta(): void {
		MSID_Test_State::$posts[1]                              = new WP_Post( 1, '<!-- wp:footnotes /-->' );
		MSID_Test_State::$globals['has_footnotes_block_ids']    = [ 1 ];
		MSID_Test_State::$post_meta[1]['footnotes']             = wp_json_encode(
			[
				[
					'id'      => 'fn-1',
					'content' => 'Note',
				],
			]
		);

		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();
		$assets->maybe_enqueue_frontend_assets();

		$this->assertContains( Assets::FRONTEND_HANDLE, MSID_Test_State::$enqueued_styles );
		$this->assertContains( Assets::FRONTEND_HANDLE, MSID_Test_State::$enqueued_scripts );
		$this->assertNotEmpty( MSID_Test_State::$inline_scripts[ Assets::FRONTEND_HANDLE ] );
	}

	public function test_registers_actual_compiled_style_view_css_path(): void {
		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();

		$style = MSID_Test_State::$registered_styles[ Assets::FRONTEND_HANDLE ] ?? [];
		$this->assertStringEndsWith( 'build/frontend/style-view.css', (string) ( $style['src'] ?? '' ) );
	}

	public function test_inline_config_escapes_script_breakout_sequences(): void {
		MSID_Test_State::$posts[1]                           = new WP_Post( 1, '<!-- wp:footnotes /-->' );
		MSID_Test_State::$globals['has_footnotes_block_ids'] = [ 1 ];
		MSID_Test_State::$post_meta[1]['footnotes']          = wp_json_encode(
			[
				[
					'id'      => 'fn-1',
					'content' => 'Note',
				],
			]
		);

		add_filter(
			'gettext',
			static function ( string $translated ): string {
				if ( 'Note placement' === $translated ) {
					return '</script><script>alert(1)&';
				}
				return $translated;
			}
		);

		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();
		$assets->maybe_enqueue_frontend_assets();

		$inline = implode( "\n", MSID_Test_State::$inline_scripts[ Assets::FRONTEND_HANDLE ] ?? [] );
		$this->assertStringContainsString( '\u003C', $inline );
		$this->assertStringContainsString( '\u003E', $inline );
		$this->assertStringContainsString( '\u0026', $inline );
		$this->assertStringNotContainsString( '</script>', $inline );
	}
}
