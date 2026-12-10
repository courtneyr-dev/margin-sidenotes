<?php
/**
 * Tests for Block_Extension.
 *
 * @package MarginSidenotes\Tests
 */

declare(strict_types=1);

namespace MarginSidenotes\Tests;

use PHPUnit\Framework\TestCase;
use MSID_Test_State;
use MarginSidenotes\Block_Extension;

final class BlockExtensionTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		MSID_Test_State::reset();
	}

	public function test_adds_sidenotes_placement_attribute_only_to_core_footnotes(): void {
		$extension = new Block_Extension();

		$paragraph_args = $extension->filter_footnotes_block_args( [ 'attributes' => [] ], 'core/paragraph' );
		$this->assertArrayNotHasKey( 'sidenotesPlacement', $paragraph_args['attributes'] );

		$footnotes_args = $extension->filter_footnotes_block_args( [], 'core/footnotes' );
		$this->assertArrayHasKey( 'sidenotesPlacement', $footnotes_args['attributes'] );
		$this->assertSame(
			[
				'type'    => 'string',
				'enum'    => [ 'footnotes', 'inline-end', 'inline-start' ],
				'default' => 'footnotes',
			],
			$footnotes_args['attributes']['sidenotesPlacement']
		);
	}

	public function test_sanitize_placement_rejects_invalid_values(): void {
		$this->assertSame( 'footnotes', Block_Extension::sanitize_placement( 'footnotes' ) );
		$this->assertSame( 'inline-end', Block_Extension::sanitize_placement( 'inline-end' ) );
		$this->assertSame( 'inline-start', Block_Extension::sanitize_placement( 'inline-start' ) );
		$this->assertSame( 'footnotes', Block_Extension::sanitize_placement( 'right' ) );
		$this->assertSame( 'footnotes', Block_Extension::sanitize_placement( null ) );
		$this->assertSame( 'footnotes', Block_Extension::sanitize_placement( 123 ) );
	}

	public function test_get_config_clamps_and_sanitizes_filtered_values(): void {
		add_filter(
			'msid_config',
			static function ( array $config ): array {
				$config['breakpoints']['tablet']  = 100;
				$config['breakpoints']['desktop'] = 1024;
				$config['layout']['minNoteWidth'] = 10;
				$config['layout']['maxNoteWidth'] = 50;
				$config['allowReaderSideChoice']  = true;
				$config['storageKey']             = 'Bad Key!!';
				return $config;
			}
		);

		$extension = new Block_Extension();
		$config    = $extension->get_config( 42 );

		$this->assertSame( [ 'tablet' => 320 ], $config['breakpoints'] );
		$this->assertSame( 120, $config['layout']['minNoteWidth'] );
		$this->assertSame( 120, $config['layout']['maxNoteWidth'] );
		$this->assertArrayNotHasKey( 'allowReaderSideChoice', $config );
		$this->assertArrayNotHasKey( 'storageKey', $config );
	}
}
