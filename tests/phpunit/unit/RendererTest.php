<?php
/**
 * Tests for Renderer HTML annotations.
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
use MarginSidenotes\Renderer;
use WP_Block;

final class RendererTest extends TestCase {

	private Renderer $renderer;
	private Assets $assets;

	protected function setUp(): void {
		parent::setUp();
		MSID_Test_State::reset();

		$extension      = new Block_Extension();
		$context        = new Context();
		$this->assets   = new Assets( $extension, $context );
		$this->renderer = new Renderer( $context, $this->assets );
	}

	public function test_build_anchor_name_always_starts_with_valid_dashed_ident_even_for_numeric_uuid(): void {
		$anchor = Renderer::build_anchor_name( 42, 1, '8a3f9c21-1234-4567-890a-bcdef1234567' );

		$this->assertStringStartsWith( '--msid-r-42-1-', $anchor );
		$this->assertMatchesRegularExpression( '/^--msid-r-42-1-[0-9a-f]{10}$/', $anchor );
	}

	public function test_filter_footnotes_block_annotates_ol_and_valid_list_items_only(): void {
		$fn_id  = '8a3f9c21-1234-4567-890a-bcdef1234567';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		MSID_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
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

		$this->assertStringContainsString( 'data-msid-footnotes="1"', $out );
		$this->assertStringContainsString( 'data-msid-author-placement="inline-end"', $out );
		$this->assertStringContainsString( 'data-msid-anchor="' . $anchor . '"', $out );
		$this->assertStringContainsString( 'color: inherit; --msid-anchor: ' . $anchor . ';', $out );
		// Nested <li> must not receive an anchor attribute.
		$this->assertSame( 1, substr_count( $out, 'data-msid-anchor=' ) );
	}

	public function test_filter_post_content_annotates_refs_and_deduplicates_duplicate_ids(): void {
		$fn_id  = 'fn-abc-123';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		MSID_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => $fn_id,
					'content' => 'Shared note',
				],
			]
		);

		$content = '<p>First<sup data-fn="' . $fn_id . '" class="fn"><a href="#' . $fn_id . '" id="' . $fn_id . '-link">1</a></sup> and second<sup data-fn="' . $fn_id . '" class="fn"><a href="#' . $fn_id . '" id="' . $fn_id . '-link-2">1</a></sup>.</p>';

		$out = $this->renderer->filter_post_content( $content );

		$this->assertStringContainsString( 'data-msid-ref="1"', $out );
		$this->assertStringContainsString( 'data-msid-ref-duplicate="1"', $out );
		$this->assertSame( 1, substr_count( $out, '--msid-anchor: ' . $anchor . ';' ) );
		$this->assertSame( 2, substr_count( $out, 'data-msid-anchor="' . $anchor . '"' ) );
	}

	public function test_filter_post_content_handles_legacy_anchor_fn_syntax(): void {
		$fn_id  = '91ab-legacy';
		$anchor = Renderer::build_anchor_name( 1, 1, $fn_id );

		MSID_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => $fn_id,
					'content' => 'Legacy',
				],
			]
		);

		$content = '<p>Legacy<a data-fn="' . $fn_id . '" class="fn" href="#' . $fn_id . '">*</a>.</p>';
		$out     = $this->renderer->filter_post_content( $content );

		$this->assertStringContainsString( 'data-msid-ref="1"', $out );
		$this->assertStringContainsString( 'data-msid-anchor="' . $anchor . '"', $out );
	}

	public function test_filter_post_content_respects_msid_is_eligible_context_filter_on_singular_view(): void {
		MSID_Test_State::$post_meta[1]['footnotes'] = wp_json_encode(
			[
				[
					'id'      => 'fn-filtered',
					'content' => 'Filtered note',
				],
			]
		);

		add_filter( 'msid_is_eligible_context', '__return_false' );

		$content = '<p>Text<sup data-fn="fn-filtered" class="fn"><a href="#fn-filtered" id="fn-filtered-link">1</a></sup>.</p>';
		$out     = $this->renderer->filter_post_content( $content );

		$this->assertStringNotContainsString( 'data-msid-ref', $out );
		$this->assertStringNotContainsString( '--msid-anchor', $out );
	}

	public function test_filter_footnotes_block_keeps_password_protected_post_inert_even_when_filtered(): void {
		MSID_Test_State::$globals['password_required_ids'] = [ 1 ];
		MSID_Test_State::$post_meta[1]['footnotes']          = wp_json_encode(
			[
				[
					'id'      => 'fn-secret',
					'content' => 'Secret',
				],
			]
		);

		add_filter( 'msid_is_eligible_context', '__return_true' );

		$html = '<ol class="wp-block-footnotes"><li id="fn-secret">Secret</li></ol>';
		$out  = $this->renderer->filter_footnotes_block(
			$html,
			[
				'blockName' => 'core/footnotes',
				'attrs'     => [ 'sidenotesPlacement' => 'inline-end' ],
			],
			new WP_Block( [], [ 'postId' => 1 ] )
		);

		$this->assertStringNotContainsString( 'data-msid-footnotes', $out );
	}

	public function test_filter_callbacks_return_null_unchanged_without_type_error(): void {
		$this->assertNull(
			$this->renderer->filter_footnotes_block(
				null,
				[ 'blockName' => 'core/footnotes' ],
				new WP_Block( [], [ 'postId' => 1 ] )
			)
		);
		$this->assertNull( $this->renderer->filter_post_content( null ) );
	}
}
