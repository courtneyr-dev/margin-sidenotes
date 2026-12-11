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

	test( 'triggers element-overlap fallback when a wide block intersects a placed sidenote', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			const noteRect = document
				.querySelector( '#fn-demo-1' )
				?.getBoundingClientRect();
			if ( ! scope || ! noteRect ) {
				return;
			}
			const wideOverlap = document.createElement( 'div' );
			wideOverlap.className = 'alignwide';
			wideOverlap.style.cssText = `position: fixed; left: ${ Math.round(
				noteRect.left
			) }px; top: ${ Math.round( noteRect.top ) }px; width: ${ Math.max(
				80,
				Math.round( noteRect.width )
			) }px; height: ${ Math.max(
				40,
				Math.round( noteRect.height )
			) }px; background: #ccc;`;
			scope.appendChild( wideOverlap );
		} );

		await waitForLayoutSettle( page );

		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'element-overlap'
		);
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
	} );

	test( 'falls back cleanly when a positioned wrapper separates footnotes from references', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const baseline = await page.evaluate( () => {
			const note = document.querySelector( '#fn-demo-1' );
			const ref = document.querySelector(
				'[data-msid-ref][data-fn="fn-demo-1"]'
			);
			return {
				active: document
					.querySelector( 'ol.wp-block-footnotes' )
					?.getAttribute( 'data-msid-active' ),
				drift:
					note && ref
						? Math.abs(
								note.getBoundingClientRect().top -
									ref.getBoundingClientRect().top
						  )
						: Infinity,
			};
		} );
		expect( baseline.active ).toBe( 'true' );
		expect( baseline.drift ).toBeLessThanOrEqual( 24 );

		// Re-parent the list inside a positioned wrapper inserted into the DOM.
		await page.evaluate( () => {
			const listEl = document.querySelector( 'ol.wp-block-footnotes' );
			if ( ! listEl || ! listEl.parentElement ) {
				return;
			}
			const wrapper = document.createElement( 'section' );
			wrapper.style.position = 'relative';
			listEl.parentElement.insertBefore( wrapper, listEl );
			wrapper.appendChild( listEl );
		} );

		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'incompatible-containing-block'
		);
	} );

	test( 'falls back without resizing when scrolling brings a sticky box over a sidenote', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			const notes = Array.from(
				document.querySelectorAll( 'ol.wp-block-footnotes > li' )
			);
			const firstRect = notes[ 0 ]?.getBoundingClientRect();
			if ( ! scope || ! firstRect ) {
				return;
			}
			const marginLeft = Math.round(
				firstRect.left - scope.getBoundingClientRect().left
			);
			const width = Math.max( 120, Math.round( firstRect.width ) );
			const sticky = document.createElement( 'div' );
			sticky.id = 'msid-test-sticky-box';
			sticky.textContent = 'Sticky margin note card';
			sticky.style.cssText = `position: sticky; top: 0; width: ${ width }px; max-width: none !important; height: 100px; margin-left: ${ marginLeft }px !important; margin-right: 0 !important; background: #eee; z-index: 2;`;
			scope.insertBefore( sticky, scope.firstChild );
		} );

		await waitForLayoutSettle( page );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		const initialGeometry = await page.evaluate( () => {
			const stickyRect = document
				.querySelector( '#msid-test-sticky-box' )
				?.getBoundingClientRect();
			const firstNote = document
				.querySelector( '#fn-demo-1' )
				?.getBoundingClientRect();
			const middleNote = document
				.querySelectorAll( 'ol.wp-block-footnotes > li' )[ 5 ]
				?.getBoundingClientRect();
			return {
				stickyLeft: stickyRect?.left ?? -1,
				stickyBottom: stickyRect?.bottom ?? Infinity,
				firstNoteLeft: firstNote?.left ?? Infinity,
				firstNoteTop: firstNote?.top ?? 0,
				scrollTargetY: middleNote
					? Math.max(
							0,
							Math.round( middleNote.top + window.scrollY - 20 )
					  )
					: 0,
			};
		} );
		expect( initialGeometry.stickyLeft ).toBeGreaterThanOrEqual(
			initialGeometry.firstNoteLeft - 4
		);
		expect( initialGeometry.stickyBottom ).toBeLessThanOrEqual(
			initialGeometry.firstNoteTop
		);

		await page.evaluate( ( y ) => {
			window.scrollTo( 0, y );
		}, initialGeometry.scrollTargetY );
		await waitForLayoutSettle( page );

		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'element-overlap'
		);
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
