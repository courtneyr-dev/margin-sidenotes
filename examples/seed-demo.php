<?php
/**
 * Seeds representative demo posts and fixtures for Trail Margin Notes.
 *
 * Designed to run inside WordPress Playground blueprints or WP-CLI `eval-file`.
 *
 * @package MarginSidenotes
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'msid_seed_demo_posts' ) ) {
	/**
	 * Creates or updates demo posts covering complex footnote scenarios.
	 *
	 * @return array<string, int> Map of post slug to created/updated post ID.
	 */
	function msid_seed_demo_posts(): array {
		$diagram_url = plugins_url( 'examples/sidenote-diagram.svg', dirname( __DIR__ ) . '/trail-margin-notes.php' );

		$complex_footnotes = [
			[
				'id'      => 'fn-demo-1',
				'content' => 'Edward Tufte popularized modern web sidenotes, while <strong>CSS Anchor Positioning</strong> now aligns notes natively in the browser without cloning DOM nodes.',
			],
			[
				'id'      => 'fn-demo-2',
				'content' => 'Unlike inline-injected notes, WordPress keeps a single canonical <code>&lt;ol class="wp-block-footnotes"&gt;</code> at the end of the post.',
			],
			[
				'id'      => 'fn-demo-3',
				'content' => 'First of three consecutive notes triggered on the same sentence. This note is deliberately longer so that consecutive notes 4 and 5 must stack cleanly below it with an explicit vertical gap rather than colliding.',
			],
			[
				'id'      => 'fn-demo-4',
				'content' => 'Second consecutive note (<code>fn-demo-4</code>) pushed below note 3.',
			],
			[
				'id'      => 'fn-demo-5',
				'content' => 'Third consecutive note (<code>fn-demo-5</code>) preserving strict numerical ordering.',
			],
			[
				'id'      => 'fn-demo-6',
				'content' => 'Reference link with long unbreakable URL: <a href="https://developer.wordpress.org/block-editor/reference-guides/core-blocks/core-blocks-text/core-block-footnotes/">https://example.org/extremely/long/unbreakable/url/segment/for/testing/overflow/wrap/inside/narrow/sidenote/columns</a>.',
			],
			[
				'id'      => 'fn-demo-7',
				'content' => 'Sidenotes support inline images within theme margins: <img src="' . esc_url( $diagram_url ) . '" alt="Anchored Margin Note Diagram" width="220" height="64" />',
			],
			[
				'id'      => 'fn-demo-8',
				'content' => 'Final end-of-article sidenote with multi-sentence commentary. Because this note appears on the last paragraph and runs longer than the paragraph itself, the layout controller adds trailing block-end clearance so comments and post navigation are never obscured.',
			],
		];

		$complex_html = file_get_contents( __DIR__ . '/demo-content.html' );
		if ( ! is_string( $complex_html ) || '' === $complex_html ) {
			$complex_html = '';
		}

		$posts = [
			'sidenotes-demo'          => [
				'post_title'     => 'Sidenotes Demo — Complex Right Margin',
				'post_content'   => $complex_html,
				'comment_status' => 'open',
				'meta'           => [
					'footnotes' => wp_json_encode( $complex_footnotes ),
				],
			],
			'sidenotes-left-demo'     => [
				'post_title'   => 'Sidenotes Demo — Left Margin',
				'post_content' => '<!-- wp:paragraph --><p>Authors can place sidenotes in the opposite margin when the theme layout leaves space there.<sup data-fn="fn-left-1" class="fn"><a href="#fn-left-1" id="fn-left-1-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:paragraph --><p>A second left-margin note verifies alignment and logical inset offsets.<sup data-fn="fn-left-2" class="fn"><a href="#fn-left-2" id="fn-left-2-link">2</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes {"sidenotesPlacement":"inline-start"} /-->',
				'meta'         => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => 'fn-left-1',
								'content' => 'Placed in the logical inline-start margin (left in LTR, right in RTL).',
							],
							[
								'id'      => 'fn-left-2',
								'content' => 'Second opposite-margin note aligned with paragraph two.',
							],
						]
					),
				],
			],
			'footnotes-default-demo'  => [
				'post_title'   => 'Footnotes Default Demo',
				'post_content' => '<!-- wp:paragraph --><p>This article keeps traditional footnotes as the author placement setting.<sup data-fn="fn-def-1" class="fn"><a href="#fn-def-1" id="fn-def-1-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:paragraph --><p>Authors control whether a post stays at the bottom or renders in a wide margin, with zero frontend preference bar.<sup data-fn="fn-def-2" class="fn"><a href="#fn-def-2" id="fn-def-2-link">2</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes /-->',
				'meta'         => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => 'fn-def-1',
								'content' => 'Author placement setting is traditional footnotes at the bottom.',
							],
							[
								'id'      => 'fn-def-2',
								'content' => 'Automatic layout guards keep end-of-article footnotes clean across all viewports.',
							],
						]
					),
				],
			],
			'legacy-uuid-demo'        => [
				'post_title'   => 'Legacy Numeric UUID Footnotes Demo',
				'post_content' => '<!-- wp:paragraph --><p>Earlier WordPress versions emitted bare UUIDs beginning with digits.<sup data-fn="8a3f9c21-1234-4567-890a-bcdef1234567" class="fn"><a href="#8a3f9c21-1234-4567-890a-bcdef1234567" id="8a3f9c21-1234-4567-890a-bcdef1234567-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:paragraph --><p>Duplicate references to the same footnote ID highlight in tandem while preserving a unique CSS anchor.<sup data-fn="8a3f9c21-1234-4567-890a-bcdef1234567" class="fn"><a href="#8a3f9c21-1234-4567-890a-bcdef1234567" id="8a3f9c21-1234-4567-890a-bcdef1234567-link-2">1</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes {"sidenotesPlacement":"inline-end"} /-->',
				'meta'         => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => '8a3f9c21-1234-4567-890a-bcdef1234567',
								'content' => 'Legacy bare UUID note starting with digit 8 still anchors safely via --msid-r- prefix.',
							],
						]
					),
				],
			],
			'no-footnotes-demo'       => [
				'post_title'   => 'Plain Article Without Footnotes',
				'post_content' => '<!-- wp:paragraph --><p>This article contains no footnotes block and no footnote references. No plugin scripts or styles should load here.</p><!-- /wp:paragraph -->',
				'meta'         => [],
			],
			'protected-footnotes-demo' => [
				'post_title'    => 'Password-Protected Article With Footnotes',
				'post_content'  => '<!-- wp:paragraph --><p>Protected prose with a footnote.<sup data-fn="fn-secret-1" class="fn"><a href="#fn-secret-1" id="fn-secret-1-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes {"sidenotesPlacement":"inline-end"} /-->',
				'post_password' => 'secret',
				'meta'          => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => 'fn-secret-1',
								'content' => 'Confidential note that must never leak while password-gated.',
							],
						]
					),
				],
			],
			'rtl-sidenotes-demo'      => [
				'post_title'   => 'تجربة الهوامش الجانبية باللغة العربية',
				'post_content' => '<!-- wp:paragraph --><p>تُعرض الهوامش الجانبية في الاتجاه المنطقي المناسب للنصوص العربية.<sup data-fn="fn-rtl-1" class="fn"><a href="#fn-rtl-1" id="fn-rtl-1-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:paragraph --><p>فقرة ثانية لاختبار المحاذاة ومنع التداخل في تخطيط من اليمين إلى اليسار.<sup data-fn="fn-rtl-2" class="fn"><a href="#fn-rtl-2" id="fn-rtl-2-link">2</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes {"sidenotesPlacement":"inline-end"} /-->',
				'meta'         => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => 'fn-rtl-1',
								'content' => 'هامش جانبي أول يظهر في الهامش الأيسر في اللغة العربية.',
							],
							[
								'id'      => 'fn-rtl-2',
								'content' => 'هامش جانبي ثانٍ يلتزم بالمحاذاة المنطقية.',
							],
						]
					),
				],
			],
			'wide-block-demo'         => [
				'post_title'   => 'Wide Alignment Interaction Demo',
				'post_content' => '<!-- wp:paragraph --><p>Prose before a wide block with a sidenote.<sup data-fn="fn-wide-1" class="fn"><a href="#fn-wide-1" id="fn-wide-1-link">1</a></sup></p><!-- /wp:paragraph --><!-- wp:group {"align":"wide","style":{"spacing":{"padding":{"top":"24px","bottom":"24px","left":"24px","right":"24px"}}},"backgroundColor":"contrast","textColor":"base"} --><div class="wp-block-group alignwide has-base-color has-contrast-background-color has-text-color has-background" style="padding-top:24px;padding-right:24px;padding-bottom:24px;padding-left:24px"><!-- wp:paragraph --><p>Wide aligned banner spanning into the outer margins.</p><!-- /wp:paragraph --></div><!-- /wp:group --><!-- wp:paragraph --><p>Closing paragraph below the wide element.<sup data-fn="fn-wide-2" class="fn"><a href="#fn-wide-2" id="fn-wide-2-link">2</a></sup></p><!-- /wp:paragraph --><!-- wp:footnotes {"sidenotesPlacement":"inline-end"} /-->',
				'meta'         => [
					'footnotes' => wp_json_encode(
						[
							[
								'id'      => 'fn-wide-1',
								'content' => 'This note sits beside the opening paragraph, above the wide banner.',
							],
							[
								'id'      => 'fn-wide-2',
								'content' => 'This note sits below the wide banner.',
							],
						]
					),
				],
			],
		];

		$ids = [];
		foreach ( $posts as $slug => $data ) {
			$existing = get_page_by_path( $slug, OBJECT, 'post' );
			$postarr  = [
				'post_type'      => 'post',
				'post_status'    => 'publish',
				'post_name'      => $slug,
				'post_title'     => $data['post_title'],
				'post_content'   => $data['post_content'],
				'post_password'  => $data['post_password'] ?? '',
				'comment_status' => $data['comment_status'] ?? 'closed',
			];

			if ( $existing instanceof WP_Post ) {
				$postarr['ID'] = $existing->ID;
				$post_id       = wp_update_post( $postarr );
			} else {
				$post_id = wp_insert_post( $postarr );
			}

			if ( is_int( $post_id ) && $post_id > 0 ) {
				foreach ( $data['meta'] as $meta_key => $meta_val ) {
					update_post_meta( $post_id, $meta_key, wp_slash( (string) $meta_val ) );
				}
				$ids[ $slug ] = $post_id;
			}
		}

		// Ensure comments exist on the primary demo post so bottom clearance can be verified.
		if ( ! empty( $ids['sidenotes-demo'] ) ) {
			$existing_comments = get_comments( [ 'post_id' => $ids['sidenotes-demo'], 'count' => true ] );
			if ( 0 === (int) $existing_comments ) {
				wp_insert_comment(
					[
						'comment_post_ID'  => $ids['sidenotes-demo'],
						'comment_author'   => 'Demo Reader',
						'comment_content'  => 'Sample comment below the article to verify trailing sidenote bottom clearance.',
						'comment_approved' => 1,
					]
				);
			}
		}

		// Set pretty permalinks if needed so /sidenotes-demo/ works directly.
		global $wp_rewrite;
		if ( $wp_rewrite instanceof WP_Rewrite && '/%postname%/' !== get_option( 'permalink_structure' ) ) {
			$wp_rewrite->set_permalink_structure( '/%postname%/' );
			$wp_rewrite->flush_rules();
		}

		return $ids;
	}
}
