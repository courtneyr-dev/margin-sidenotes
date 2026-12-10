<?php
/**
 * Tests for Renderer HTML annotations.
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
use SidenotesForWordPress\Renderer;
use WP_Block;

final class RendererTest extends TestCase {

	private Renderer $renderer;
	private Assets $assets;

	protected function setUp(): void {
		parent::setUp();
		SFWP_Test_State::reset();

		$extension      = new Block_Extension();
		$context        = new Context();
		$this->assets   = new Assets( $extension, $context );
		$this->renderer = new Renderer( $context, $this->assets );
	}

	public function test_build_anchor_name_always_starts_with_valid_dashed_ident_even_for_numeric_uuid(): void {
		$anchor = Renderer::build_anchor_name( 42, 1, '8a3f9c21-1234-4567-890a-bcdef1234567' );

		$this->assertStringStartsWith( '--sfwp-r-42-1-', $anchor );
		$this->assertMatchesRegularExpression( '/^--sfwp-r-42-1-[0-9a-f]{10}$/', $anchor );
	}

	public function test_filter_footnotes_block_annotates_ol_and_valid_list_items_only(): void {
		$fn_id  = '8a3f9c21-1234-4567-890a-bcdef1234567';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		SFWP_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => $fn_id,
					'content' => 'Note with <ul><li>Nested item</li></ul>',
				],
			]
		);

		$html = '<ol class="wp-block-footnotes"><li id="' . $fn_id . '" style="color: inherit;">Note with <ul><li>Nested item</li></ul> <a href="#' . $fn_id . '-link">↩︎</a></li></ol>';

		$out = $this->renderer->filter_footnotes_block(
			$html,
			[
				'blockName' => 'core/footnotes',
				'attrs'     => [ 'sidenotesPlacement' => 'inline-end' ],
			],
			new WP_Block( [], [ 'postId' => 1 ] )
		);

		$this->assertStringContainsString( 'data-sfwp-footnotes="1"', $out );
		$this->assertStringContainsString( 'data-sfwp-author-placement="inline-end"', $out );
		$this->assertStringContainsString( 'data-sfwp-anchor="' . $anchor . '"', $out );
		$this->assertStringContainsString( 'color: inherit; --sfwp-anchor: ' . $anchor . ';', $out );
		// Nested <li> must not receive an anchor attribute.
		$this->assertSame( 1, substr_count( $out, 'data-sfwp-anchor=' ) );
	}

	public function test_filter_post_content_annotates_refs_and_deduplicates_duplicate_ids(): void {
		$fn_id  = 'fn-abc-123';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		SFWP_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => $fn_id,
					'content' => 'Shared note',
				],
			]
		);

		$content = '<p>First<sup data-fn="' . $fn_id . '" class="fn"><a href="#' . $fn_id . '" id="' . $fn_id . '-link">1</a></sup> and second<sup data-fn="' . $fn_id . '" class="fn"><a href="#' . $fn_id . '" id="' . $fn_id . '-link-2">1</a></sup>.</p>';

		$out = $this->renderer->filter_post_content( $content );

		$this->assertStringContainsString( 'data-sfwp-ref="1"', $out );
		$this->assertStringContainsString( 'data-sfwp-ref-duplicate="1"', $out );
		$this->assertSame( 1, substr_count( $out, '--sfwp-anchor: ' . $anchor . ';' ) );
		$this->assertSame( 2, substr_count( $out, 'data-sfwp-anchor="' . $anchor . '"' ) );
	}

	public function test_filter_post_content_handles_legacy_anchor_fn_syntax(): void {
		$fn_id  = '91ab-legacy';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		SFWP_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => $fn_id,
					'content' => 'Legacy',
				],
			]
		);

		$content = '<p>Legacy<a data-fn="' . $fn_id . '" class="fn" href="#' . $fn_id . '">*</a>.</p>';
		$out     = $this->renderer->filter_post_content( $content );

		$this->assertStringContainsString( 'data-sfwp-ref="1"', $out );
		$this->assertStringContainsString( 'data-sfwp-anchor="' . $anchor . '"', $out );
	}
}
