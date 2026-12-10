<?php
/**
 * Tests for Context eligibility rules.
 *
 * @package MarginSidenotes\Tests
 */

declare(strict_types=1);

namespace MarginSidenotes\Tests;

use PHPUnit\Framework\TestCase;
use MSID_Test_State;
use MarginSidenotes\Context;
use WP_Block;

final class ContextTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		MSID_Test_State::reset();
	}

	public function test_allows_unlocked_singular_matching_queried_object(): void {
		$context = new Context();
		$block   = new WP_Block( [], [ 'postId' => 1 ] );

		$this->assertTrue( $context->is_eligible_context( $block ) );
	}

	public function test_blocks_non_singular_feeds_embeds_admin_and_password_protected(): void {
		$context = new Context();
		$block   = new WP_Block( [], [ 'postId' => 1 ] );

		MSID_Test_State::$globals['is_singular'] = false;
		$this->assertFalse( $context->is_eligible_context( $block ) );

		MSID_Test_State::reset();
		MSID_Test_State::$globals['is_feed'] = true;
		$this->assertFalse( $context->is_eligible_context( $block ) );

		MSID_Test_State::reset();
		MSID_Test_State::$globals['is_embed'] = true;
		$this->assertFalse( $context->is_eligible_context( $block ) );

		MSID_Test_State::reset();
		MSID_Test_State::$globals['is_admin'] = true;
		$this->assertFalse( $context->is_eligible_context( $block ) );

		MSID_Test_State::reset();
		MSID_Test_State::$globals['password_required_ids'] = [ 1 ];
		$this->assertFalse( $context->is_eligible_context( $block ) );
	}

	public function test_blocks_query_loop_post_mismatch_and_respects_filter(): void {
		$context = new Context();
		$block   = new WP_Block( [], [ 'postId' => 99 ] );

		$this->assertFalse( $context->is_eligible_context( $block ) );

		add_filter( 'msid_is_eligible_context', '__return_true' );
		$this->assertTrue( $context->is_eligible_context( $block ) );
	}
}
