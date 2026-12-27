const path = require( 'path' );
const fs = require( 'fs' );
const { test, expect } = require( '@playwright/test' );

const SCREENSHOT_DIR = path.resolve( __dirname, '../../docs/screenshots' );

function shouldCompareScreenshot( snapshotName, browserName, testInfo ) {
	if (
		testInfo.config.updateSnapshots === 'all' ||
		testInfo.config.updateSnapshots === 'changed' ||
		testInfo.config.updateSnapshots === 'missing'
	) {
		return true;
	}
	if ( Boolean( process.env.CI ) && process.platform === 'linux' ) {
		return true;
	}
	const snapshotPath = path.join(
		__dirname,
		'visual-regression.spec.js-snapshots',
		`${ snapshotName.replace( /\.png$/, '' ) }-${ browserName }-${ process.platform }.png`
	);
	return fs.existsSync( snapshotPath );
}

async function waitForLayoutSettle( page ) {
	await page.evaluate( async () => {
		if ( document.fonts && document.fonts.ready ) {
			await document.fonts.ready;
		}
		await Promise.all(
			Array.from( document.images ).map( ( img ) => {
				if ( img.complete ) {
					return img.decode().catch( () => {} );
				}
				return new Promise( ( resolve ) => {
					img.addEventListener( 'load', resolve, { once: true } );
					img.addEventListener( 'error', resolve, { once: true } );
				} );
			} )
		);
		await new Promise( ( resolve ) =>
			requestAnimationFrame( () => requestAnimationFrame( resolve ) )
		);
	} );
}

test.describe( 'Visual Regression & Documentation Screenshots', () => {
	test.beforeAll( () => {
		fs.mkdirSync( SCREENSHOT_DIR, { recursive: true } );
	} );

	test( 'captures and verifies visual layout across desktop, tablet, mobile, dark mode, and RTL', async ( {
		page,
		browserName,
	}, testInfo ) => {
		// Image checks are soft, so one mismatch doesn't hide the next.
		// 1. Desktop right-margin + collision stacking (1440px)
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'true'
		);

		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'desktop-right-margin.png' ),
				fullPage: true,
			} );
		}
		if (
			shouldCompareScreenshot(
				'desktop-right-margin.png',
				browserName,
				testInfo
			)
		) {
			await expect.soft( page.locator( '.msid-scope' ) ).toHaveScreenshot(
				'desktop-right-margin.png',
				{ maxDiffPixelRatio: 0.02 }
			);
		}

		// 2. Desktop left-margin (1440px)
		await page.goto( '/sidenotes-left-demo/' );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-side',
			'inline-start'
		);
		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'desktop-left-margin.png' ),
				fullPage: false,
			} );
		}

		// 3. Dark mode (1440px)
		await page.goto( '/sidenotes-demo/?msid_test_dark=1' );
		await waitForLayoutSettle( page );
		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'dark-mode.png' ),
				fullPage: false,
			} );
		}

		// 4. RTL layout (1440px)
		await page.goto( '/rtl-sidenotes-demo/?msid_test_rtl=1' );
		await waitForLayoutSettle( page );
		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'rtl-layout.png' ),
				fullPage: false,
			} );
		}

		// 5. Tablet (768px)
		await page.setViewportSize( { width: 768, height: 1024 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'tablet-768.png' ),
				fullPage: true,
			} );
		}

		// 6. Mobile (390px)
		await page.setViewportSize( { width: 390, height: 844 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'false'
		);
		if ( browserName === 'chromium' ) {
			await page.screenshot( {
				path: path.join( SCREENSHOT_DIR, 'mobile-390.png' ),
				fullPage: true,
			} );
		}
		if ( shouldCompareScreenshot( 'mobile-390.png', browserName, testInfo ) ) {
			await expect.soft( page.locator( '.msid-scope' ) ).toHaveScreenshot(
				'mobile-390.png',
				{ maxDiffPixelRatio: 0.02 }
			);
		}
	} );
} );
