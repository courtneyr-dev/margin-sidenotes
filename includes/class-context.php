<?php
/**
 * Context eligibility checks for Sidenotes for WordPress.
 *
 * @package SidenotesForWordPress
 */

namespace SidenotesForWordPress;

use WP_Block;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Determines when enhanced sidenotes presentation is safe to activate.
 */
class Context {

	/**
	 * Determines whether the current request and block instance are eligible for sidenotes.
	 *
	 * Restricts enhanced rendering to public singular views of the queried object,
	 * excluding feeds, embeds, admin, AJAX, cron, REST, and password-protected posts.
	 *
	 * @param WP_Block|null $block Optional block instance providing postId context.
	 * @return bool True when sidenote markup and assets should be enabled.
	 */
	public function is_eligible_context( ?WP_Block $block = null ): bool {
		$eligible = $this->is_singular_request_eligible();

		if ( $eligible && $block instanceof WP_Block ) {
			$block_post_id = ! empty( $block->context['postId'] ) ? absint( $block->context['postId'] ) : 0;

			if ( $block_post_id <= 0 ) {
				$eligible = false;
			} elseif ( post_password_required( $block_post_id ) ) {
				$eligible = false;
			} else {
				$queried_id = absint( get_queried_object_id() );
				if ( $queried_id > 0 && $block_post_id !== $queried_id ) {
					$eligible = false;
				}
			}
		}

		/**
		 * Filters whether Sidenotes for WordPress should enhance the current rendering context.
		 *
		 * @since 1.0.0
		 *
		 * @param bool          $eligible Whether the current context is eligible.
		 * @param WP_Block|null $block    Block instance when evaluated during block rendering.
		 */
		return (bool) apply_filters( 'sfwp_is_eligible_context', $eligible, $block );
	}

	/**
	 * Checks global request flags for singular frontend HTML rendering.
	 *
	 * @return bool True when the request is a non-feed, non-embed, unlocked singular view.
	 */
	public function is_singular_request_eligible(): bool {
		if (
			is_admin() ||
			is_feed() ||
			is_embed() ||
			wp_doing_ajax() ||
			wp_doing_cron() ||
			( defined( 'REST_REQUEST' ) && REST_REQUEST )
		) {
			return false;
		}

		if ( ! is_singular() ) {
			return false;
		}

		$queried_id = absint( get_queried_object_id() );
		if ( $queried_id > 0 && post_password_required( $queried_id ) ) {
			return false;
		}

		return true;
	}
}
