const { test, expect } = require( '@playwright/test' );

async function waitForLayoutSettle( page ) {
	await page.evaluate(
		() =>
			new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			)
	);
}

test.describe( 'Fallbacks & WordPress Interoperability', () => {
	test( 'renders baseline footnotes cleanly with JavaScript disabled', async ( {
		browser,
		baseURL,
	} ) => {
		const context = await browser.newContext( {
			javaScriptEnabled: false,
			viewport: { width: 1440, height: 900 },
		} );
		const page = await context.newPage();
		await page.goto( `${ baseURL }/sidenotes-demo/` );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toBeVisible();
		expect( await list.getAttribute( 'data-msid-active' ) ).toBeNull();
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
		await expect( list.locator( 'li' ) ).toHaveCount( 8 );
		await context.close();
	} );

	test( 'falls back cleanly when CSS anchor positioning is unsupported', async ( {
		page,
	} ) => {
		await page.addInitScript( () => {
			window.CSS.supports = () => false;
		} );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'unsupported-css'
		);
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
	} );

	test( 'triggers automatic fallback when post-layout check detects overlapping sidenotes', async ( {
		page,
	} ) => {
		// Simulate pre-26.5 Safari dependency-chain collision bug by stacking sidenotes on top of each other.
		await page.addInitScript( () => {
			const style = document.createElement( 'style' );
			style.textContent =
				'ol.wp-block-footnotes[data-msid-active="true"] > li[data-msid-anchor] { top: 0px !important; }';
			document.addEventListener( 'DOMContentLoaded', () =>
				document.head.appendChild( style )
			);
		} );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'vertical-collision'
		);
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
	} );

	test( 'emits zero reader controls in print media and emits clean RSS feed without sidenote attributes', async ( {
		page,
		request,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		await page.emulateMedia( { media: 'print' } );
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );

		const feedResponse = await request.get( '/sidenotes-demo/feed/' );
		expect( feedResponse.status() ).toBe( 200 );
		const xml = await feedResponse.text();
		expect( xml ).toContain( '<rss' );
		expect( xml ).not.toContain( 'data-msid-anchor' );
		expect( xml ).not.toContain( '--msid-anchor' );
	} );

	test( 'loads zero frontend plugin assets on posts without footnotes', async ( {
		page,
	} ) => {
		const pluginAssets = [];
		page.on( 'request', ( req ) => {
			if ( req.url().includes( 'margin-sidenotes/build/' ) ) {
				pluginAssets.push( req.url() );
			}
		} );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/no-footnotes-demo/' );
		expect( pluginAssets ).toEqual( [] );
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
	} );

	test( 'restricts archives/Query Loops to baseline footnotes and protects password-gated posts', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );

		// Archive / home loop should not run sidenotes layout.
		await page.goto( '/' );
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
		await expect(
			page.locator( 'ol.wp-block-footnotes[data-msid-active="true"]' )
		).toHaveCount( 0 );

		// Password-protected post must not leak notes or controls before unlock.
		await page.goto( '/protected-footnotes-demo/' );
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveCount( 0 );
		await expect( page.locator( 'body' ) ).not.toContainText(
			'Confidential note that must never leak'
		);
	} );

	test( 'handles legacy digit-leading UUID footnote IDs and duplicate refs without selector errors', async ( {
		page,
	} ) => {
		const pageErrors = [];
		page.on( 'pageerror', ( err ) => pageErrors.push( err.message ) );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/legacy-uuid-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
		await expect( page.locator( '[data-msid-ref]' ) ).toHaveCount( 1 );
		await expect( page.locator( '[data-msid-ref-duplicate]' ) ).toHaveCount( 1 );
		expect( pageErrors ).toEqual( [] );
	} );
} );
