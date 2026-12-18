<?php
/**
 * Deterministic WordPress.org compliance and security guard tests.
 *
 * @package MarginSidenotes\Tests
 */

declare(strict_types=1);

namespace MarginSidenotes\Tests;

use PHPUnit\Framework\TestCase;

final class WporgReviewGuardsTest extends TestCase {

	/**
	 * @return string[]
	 */
	private function get_shipped_php_files(): array {
		$root  = dirname( __DIR__, 3 );
		$files = [ $root . '/trail-margin-notes.php' ];
		foreach ( glob( $root . '/includes/*.php' ) ?: [] as $file ) {
			$files[] = $file;
		}
		return $files;
	}

	public function test_every_shipped_php_file_has_abspath_guard(): void {
		foreach ( $this->get_shipped_php_files() as $file ) {
			$src = file_get_contents( $file );
			$this->assertIsString( $src );
			$this->assertMatchesRegularExpression(
				"/defined\(\s*'ABSPATH'\s*\)/",
				$src,
				"Missing ABSPATH guard in {$file}"
			);
		}
	}

	public function test_shipped_php_has_no_forbidden_calls_or_security_suppressions(): void {
		$forbidden_patterns = [
			'/\beval\s*\(/i'                         => 'eval()',
			'/\bcreate_function\s*\(/i'              => 'create_function()',
			'/\bwp_set_current_user\s*\(/i'          => 'wp_set_current_user()',
			'/\bextract\s*\(/i'                      => 'extract()',
			'/phpcs:(?:ignore|disable).*EscapeOutput/' => 'EscapeOutput suppression',
			'/phpcs:(?:ignore|disable).*NonceVerification/' => 'NonceVerification suppression',
			'/phpcs:(?:ignore|disable).*ValidatedSanitizedInput/' => 'ValidatedSanitizedInput suppression',
			'/phpcs:(?:ignore|disable).*PreparedSQL/' => 'PreparedSQL suppression',
		];

		foreach ( $this->get_shipped_php_files() as $file ) {
			$src = file_get_contents( $file );
			$this->assertIsString( $src );

			foreach ( $forbidden_patterns as $regex => $label ) {
				$this->assertDoesNotMatchRegularExpression(
					$regex,
					$src,
					"Forbidden {$label} found in {$file}"
				);
			}
		}
	}

	public function test_no_raw_superglobal_reads_exist_in_shipped_php(): void {
		foreach ( $this->get_shipped_php_files() as $file ) {
			$src    = file_get_contents( $file );
			$tokens = token_get_all( (string) $src );
			foreach ( $tokens as $token ) {
				if ( is_array( $token ) && T_VARIABLE === $token[0] ) {
					$this->assertNotContains(
						$token[1],
						[ '$_GET', '$_POST', '$_REQUEST', '$_COOKIE', '$_SERVER', '$_FILES' ],
						"Unexpected superglobal {$token[1]} in {$file}"
					);
				}
			}
		}
	}

	public function test_all_compiled_assets_exist_on_disk(): void {
		$root     = dirname( __DIR__, 3 );
		$expected = [
			'build/editor/index.js',
			'build/editor/index.css',
			'build/editor/index-rtl.css',
			'build/editor/index.asset.php',
			'build/frontend/view.js',
			'build/frontend/style-view.css',
			'build/frontend/style-view-rtl.css',
			'build/frontend/view.asset.php',
		];

		foreach ( $expected as $relative ) {
			$this->assertFileExists( $root . '/' . $relative );
		}
	}

	public function test_readme_declares_source_code_repository_and_build_steps(): void {
		$root   = dirname( __DIR__, 3 );
		$readme = file_get_contents( $root . '/readme.txt' );

		$this->assertIsString( $readme );
		$this->assertMatchesRegularExpression( '/^== Source [Cc]ode ==$/m', $readme );
		$this->assertStringContainsString( 'https://github.com/courtneyr-dev/margin-sidenotes', $readme );
		$this->assertStringContainsString( 'npm run build', $readme );
	}

	public function test_blueprint_sets_target_folder_name_matching_seed_path(): void {
		$root      = dirname( __DIR__, 3 );
		$raw       = file_get_contents( $root . '/blueprint.json' );
		$blueprint = json_decode( (string) $raw, true );

		$this->assertIsArray( $blueprint );
		$steps         = $blueprint['steps'] ?? [];
		$install_step  = $steps[0] ?? [];
		$target_folder = $install_step['options']['targetFolderName'] ?? null;

		$this->assertSame( 'trail-margin-notes', $target_folder );
	}
}
