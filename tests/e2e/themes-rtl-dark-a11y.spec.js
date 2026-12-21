const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

async function waitForLayoutSettle( page ) {
	await page.evaluate(
		() =>
			new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			)
	);
}

test.describe( 'Themes, RTL, Dark Mode & WCAG 2.2 AA Accessibility', () => {
	test( 'falls back cleanly when classic theme right sidebar obstructs right margin, while allowing unobstructed left margin', async ( {
		page,
	} ) => {
		// At 1440px in Classic Sidebar Fixture, right sidebar blocks right margin.
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/?msid_test_theme=classic-sidebar-theme' );
		await waitForLayoutSettle( page );

		const rightBlocked = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const sidebar = document.querySelector( '#secondary' ).getBoundingClientRect();
			return {
				active: list.getAttribute( 'data-msid-active' ),
				reason: list.getAttribute( 'data-msid-fallback-reason' ),
				sidebarWidth: sidebar.width,
			};
		} );
		expect( rightBlocked.sidebarWidth ).toBeGreaterThan( 200 );
		expect( rightBlocked.active ).toBe( 'false' );

		// At 1600px, left margin beside the classic theme is wide enough for left-margin sidenotes.
		await page.setViewportSize( { width: 1600, height: 900 } );
		await page.goto( '/sidenotes-left-demo/?msid_test_theme=classic-sidebar-theme' );
		await waitForLayoutSettle( page );

		const leftAllowed = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const firstNote = list.querySelector( 'li' ).getBoundingClientRect();
			const prose = document.querySelector( '.entry-content p' ).getBoundingClientRect();
			return {
				active: list.getAttribute( 'data-msid-active' ),
				side: list.getAttribute( 'data-msid-side' ),
				noteRight: firstNote.right,
				proseLeft: prose.left,
			};
		} );
		expect( leftAllowed.active ).toBe( 'true' );
		expect( leftAllowed.side ).toBe( 'inline-start' );
		expect( leftAllowed.noteRight ).toBeLessThanOrEqual( leftAllowed.proseLeft - 20 );
	} );

	test( 'places logical inline-end sidenotes in physical left margin under RTL', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/rtl-sidenotes-demo/?msid_test_rtl=1' );
		await waitForLayoutSettle( page );

		const rtlState = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const noteRect = list.querySelector( 'li' ).getBoundingClientRect();
			const proseRect = document
				.querySelector( '.wp-block-post-content p' )
				.getBoundingClientRect();
			return {
				dir: document.documentElement.getAttribute( 'dir' ),
				active: list.getAttribute( 'data-msid-active' ),
				side: list.getAttribute( 'data-msid-side' ),
				noteLeft: noteRect.left,
				noteRight: noteRect.right,
				proseLeft: proseRect.left,
			};
		} );

		expect( rtlState.dir ).toBe( 'rtl' );
		expect( rtlState.active ).toBe( 'true' );
		expect( rtlState.side ).toBe( 'inline-end' );
		expect( rtlState.noteLeft ).toBeGreaterThanOrEqual( 0 );
		expect( rtlState.noteRight ).toBeLessThanOrEqual( rtlState.proseLeft - 20 );
	} );

	test( 'passes Axe WCAG 2.2 AA scans in light and dark modes for both footnotes and sidenotes', async ( {
		page,
	} ) => {
		const axeTags = [
			'wcag2a',
			'wcag2aa',
			'wcag21a',
			'wcag21aa',
			'wcag22aa',
		];

		for ( const url of [ '/sidenotes-demo/', '/sidenotes-demo/?msid_test_dark=1' ] ) {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto( url );
			await waitForLayoutSettle( page );

			await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
				'data-msid-active',
				'true'
			);
			await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );

			const sidenotesResults = await new AxeBuilder( { page } )
				.include( '.msid-scope' )
				.withTags( axeTags )
				.analyze();
			expect( sidenotesResults.violations ).toEqual( [] );
		}

		for ( const url of [
			'/footnotes-default-demo/',
			'/footnotes-default-demo/?msid_test_dark=1',
		] ) {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto( url );
			await waitForLayoutSettle( page );

			await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
				'data-msid-active',
				'false'
			);
			await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
				'data-msid-fallback-reason',
				'author-default-footnotes'
			);
			await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );

			const footnotesResults = await new AxeBuilder( { page } )
				.include( '.msid-scope' )
				.withTags( axeTags )
				.analyze();
			expect( footnotesResults.violations ).toEqual( [] );
		}

		// Verify forced-colors applies high-contrast outline and transparent background on highlighted sidenote.
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		await page.emulateMedia( { forcedColors: 'active' } );
		await page.locator( '#fn-demo-1-link' ).focus();

		const highlightStyle = await page.evaluate( () => {
			const note = document.querySelector( '#fn-demo-1' );
			if ( ! note ) {
				return null;
			}
			const style = window.getComputedStyle( note );
			return {
				hasHighlightClass: note.classList.contains( 'msid-is-highlighted' ),
				outlineStyle: style.outlineStyle,
				backgroundColor: style.backgroundColor,
			};
		} );
		expect( highlightStyle ).not.toBeNull();
		expect( highlightStyle.hasHighlightClass ).toBe( true );
		expect( highlightStyle.outlineStyle ).not.toBe( 'none' );
		expect( highlightStyle.backgroundColor ).toMatch(
			/^(transparent|rgba\(\d+,\s*\d+,\s*\d+,\s*0\))$/
		);
		await page.emulateMedia( { forcedColors: 'none' } );
	} );

	for ( const width of [ 156, 400 ] ) {
		test( `checks a fixed ${ width }px widget only where it crosses the note`, async ( { page } ) => {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto( '/legacy-uuid-demo/' );
			await page.addStyleTag( { content: 'body { min-height: 2200px } html { scroll-behavior: auto !important }' } );
			await waitForLayoutSettle( page );
			const list = page.locator( 'ol.wp-block-footnotes' );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
			const note = await list.locator( 'li' ).boundingBox();
			const top = Math.round( note.y ) - 120;
			expect( top ).toBeGreaterThan( 0 );
			await page.evaluate( ( args ) => {
				const widget = document.createElement( 'button' );
				widget.textContent = 'Manage consent';
				widget.style.cssText = `position: fixed; right: 40px; top: ${ args.top }px; width: ${ args.width }px; height: 50px; z-index: 20;`;
				( document.querySelector( 'footer' ) || document.body ).appendChild( widget );
			}, { top, width } );
			await waitForLayoutSettle( page );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
			await page.evaluate( () => window.scrollTo( 0, 120 ) );
			await expect( list ).toHaveAttribute( 'data-msid-fallback-reason', 'element-overlap' );
			await page.evaluate( () => window.scrollTo( 0, 0 ) );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
			await waitForLayoutSettle( page );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
		} );
	}

	test( 'supports full keyboard navigation between reference links and sidenote return links', async ( {
		page,
		browserName,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const refLink = page.locator( '#fn-demo-1-link' );
		await refLink.focus();
		await expect( refLink ).toBeFocused();

		// Paired highlight must activate when reference gains focus.
		await expect( page.locator( '#fn-demo-1' ) ).toHaveClass( /msid-is-highlighted/ );

		await refLink.press( 'Enter' );
		await expect( page ).toHaveURL( /#fn-demo-1$/ );

		const returnLink = page.locator( '#fn-demo-1 a[href="#fn-demo-1-link"]' );
		const nextLinkKey =
			browserName === 'webkit' && process.platform === 'darwin'
				? 'Alt+Tab'
				: 'Tab';
		await page.keyboard.press( nextLinkKey );
		await expect( returnLink ).toBeFocused();
		await expect(
			page.locator( '[data-msid-ref][data-fn="fn-demo-1"]' )
		).toHaveClass( /msid-is-highlighted/ );

		await returnLink.press( 'Enter' );
		await expect( page ).toHaveURL( /#fn-demo-1-link$/ );
	} );

	test( 'maintains paired hover highlight when pointer moves onto nested child elements', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const firstNote = page.locator( '#fn-demo-1' );
		const firstRef = page.locator( '[data-msid-ref][data-fn="fn-demo-1"]' );
		const strongChild = page.locator( '#fn-demo-1 strong' );

		await firstNote.hover();
		await expect( firstNote ).toHaveClass( /msid-is-highlighted/ );
		await expect( firstRef ).toHaveClass( /msid-is-highlighted/ );

		await strongChild.hover();
		await expect( firstNote ).toHaveClass( /msid-is-highlighted/ );
		await expect( firstRef ).toHaveClass( /msid-is-highlighted/ );
	} );
} );
