<?php
/**
 * Tests for conditional asset enqueuing.
 *
 * @package SidenotesForWordPress\Tests
 */

declare(strict_types=1);

namespace SidenotesForWordPress\Tests;

use PHPUnit\Framework\TestCase;
use SFWP_Test_State;
use SidenotesForWordPress\Assets;
use SidenotesForWordPress\Block_Extension;
use SidenotesForWordPress\Context;
use WP_Post;

final class AssetsTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		SFWP_Test_State::reset();
	}

	public function test_skips_frontend_assets_on_posts_without_footnotes(): void {
		SFWP_Test_State::$posts[1] = new WP_Post( 1, '<p>Plain post</p>' );

		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();
		$assets->maybe_enqueue_frontend_assets();

		$this->assertSame( [], SFWP_Test_State::$enqueued_styles );
		$this->assertSame( [], SFWP_Test_State::$enqueued_scripts );
	}

	public function test_enqueues_frontend_assets_when_post_has_footnotes_block_and_meta(): void {
		SFWP_Test_State::$posts[1]                              = new WP_Post( 1, '<!-- wp:footnotes /-->' );
		SFWP_Test_State::$globals['has_footnotes_block_ids']    = [ 1 ];
		SFWP_Test_State::$post_meta[1]['footnotes']             = wp_json_encode(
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

		$this->assertContains( Assets::FRONTEND_HANDLE, SFWP_Test_State::$enqueued_styles );
		$this->assertContains( Assets::FRONTEND_HANDLE, SFWP_Test_State::$enqueued_scripts );
		$this->assertNotEmpty( SFWP_Test_State::$inline_scripts[ Assets::FRONTEND_HANDLE ] );
	}

	public function test_registers_actual_compiled_style_view_css_path(): void {
		$assets = new Assets( new Block_Extension(), new Context() );
		$assets->register_assets();

		$style = SFWP_Test_State::$registered_styles[ Assets::FRONTEND_HANDLE ] ?? [];
		$this->assertStringEndsWith( 'build/frontend/style-view.css', (string) ( $style['src'] ?? '' ) );
	}
}
