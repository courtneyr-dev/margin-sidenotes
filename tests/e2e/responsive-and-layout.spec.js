const { test, expect } = require( '@playwright/test' );

const VIEWPORTS = [
	320, 390, 430, 744, 768, 820, 834, 1024, 1280, 1440, 1920,
];

/**
 * Waits for the sidenotes layout controller to finish its post-layout RAF pass.
 *
 * @param {import('@playwright/test').Page} page Playwright page.
 */
async function waitForLayoutSettle( page ) {
	await page.evaluate(
		() =>
			new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			)
	);
}

/**
 * Reads the styles an author can set on the Footnotes block.
 *
 * @param {import('@playwright/test').Page} page Playwright page.
 */
async function readListBox( page ) {
	return page.locator( 'ol.wp-block-footnotes' ).evaluate( ( list ) => {
		const style = window.getComputedStyle( list );
		return {
			backgroundColor: style.backgroundColor,
			hasGradient: style.backgroundImage.includes( 'gradient' ),
			hasShadow: style.boxShadow !== 'none',
			borderTopWidth: style.borderTopWidth,
			marginTop: style.marginTop,
			paddingTop: style.paddingTop,
			minHeight: style.minHeight,
			minWidth: style.minWidth,
		};
	} );
}

const AUTHOR_BOX = {
	backgroundColor: 'rgb(238, 238, 238)',
	hasGradient: true,
	hasShadow: true,
	borderTopWidth: '3px',
	marginTop: '30px',
	paddingTop: '40px',
	minHeight: '300px',
	minWidth: '200px',
};

test.describe( 'Responsive Breakpoints & Anchor Layout', () => {
	test( 'enforces all 11 matrix viewports with zero horizontal overflow', async ( {
		page,
	} ) => {
		await page.goto( '/sidenotes-demo/' );

		for ( const width of VIEWPORTS ) {
			await page.setViewportSize( { width, height: 900 } );
			await waitForLayoutSettle( page );

			const metrics = await page.evaluate( () => {
				const list = document.querySelector( 'ol.wp-block-footnotes' );
				return {
					active: list?.getAttribute( 'data-msid-active' ),
					reason: list?.getAttribute( 'data-msid-fallback-reason' ),
					controlCount: document.querySelectorAll( '.msid-reader-control' ).length,
					scrollWidth: document.documentElement.scrollWidth,
					clientWidth: document.documentElement.clientWidth,
				};
			} );

			expect(
				metrics.scrollWidth,
				`Horizontal overflow at ${ width }px`
			).toBeLessThanOrEqual( metrics.clientWidth + 1 );
			expect(
				metrics.controlCount,
				`Expected no reader control at ${ width }px`
			).toBe( 0 );

			if ( width < 768 ) {
				expect( metrics.active ).toBe( 'false' );
				expect( metrics.reason ).toBe( 'viewport-below-tablet' );
			} else if ( width < 1024 ) {
				// Twenty Twenty-Five centered 645px prose lacks 228px margin at 768-834px,
				// so insufficient-margin fallback must keep notes at bottom.
				expect( metrics.active ).toBe( 'false' );
				expect( metrics.reason ).toBe( 'insufficient-margin' );
			} else if ( width === 1024 ) {
				// 1024px centered 640px leaves ~192px < 228px on each side -> safe fallback.
				expect( metrics.active ).toBe( 'false' );
				expect( metrics.reason ).toBe( 'insufficient-margin' );
			} else if ( width === 1280 ) {
				// In WordPress 7.2's `ipsum` theme, the 131px bottom-right sticky search button narrows
				// the unobstructed right margin below 228px at 1280px, so right-margin sidenotes fall back.
				expect( metrics.active ).toBe( 'false' );
				expect( metrics.reason ).toBe( 'insufficient-margin' );
			} else {
				// 1440 and 1920 have >= 269px clear right margin beside sticky elements -> active sidenotes.
				expect( metrics.active ).toBe( 'true' );
			}
		}

		// Verify 1280px activates directly when the author targets the unobstructed left margin.
		await page.goto( '/sidenotes-left-demo/' );
		await page.setViewportSize( { width: 1280, height: 900 } );
		await waitForLayoutSettle( page );
		const leftAt1280 = await page.evaluate( () => ( {
			active: document.querySelector( 'ol.wp-block-footnotes' )?.getAttribute( 'data-msid-active' ),
			side: document.querySelector( 'ol.wp-block-footnotes' )?.getAttribute( 'data-msid-side' ),
		} ) );
		expect( leftAt1280.active ).toBe( 'true' );
		expect( leftAt1280.side ).toBe( 'inline-start' );
	} );

	test( 'activates author-controlled sidenotes across 768px and 1024px+ when margin fits', async ( {
		page,
	} ) => {
		await page.goto( '/sidenotes-demo/' );
		// Simulate an editorial theme with a narrower left-aligned 440px measure and no sticky corner widgets so >=240px right margin exists.
		await page.addStyleTag( {
			content:
				'.wp-block-post-content > :not(.alignwide):not(.alignfull):not(.wp-block-footnotes) { max-width: 440px !important; margin-inline-start: 32px !important; margin-inline-end: auto !important; } .is-style-sticky-bottom { display: none !important; }',
		} );

		for ( const width of [ 768, 820, 834, 1024 ] ) {
			await page.setViewportSize( { width, height: 900 } );
			await waitForLayoutSettle( page );

			const state = await page.evaluate( () => ( {
				active: document
					.querySelector( 'ol.wp-block-footnotes' )
					?.getAttribute( 'data-msid-active' ),
				controlCount: document.querySelectorAll( '.msid-reader-control' ).length,
			} ) );

			expect( state.active ).toBe( 'true' );
			expect( state.controlCount ).toBe( 0 );
		}
	} );

	test( 'aligns sidenotes with references, prevents collisions, wraps URLs, fits images, and clears comments', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const geometry = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const notes = Array.from( list.children ).map( ( li ) => {
				const rect = li.getBoundingClientRect();
				const ref = document.querySelector(
					`[data-msid-ref][data-fn="${ CSS.escape( li.id ) }"]`
				);
				const refRect = ref.getBoundingClientRect();
				const img = li.querySelector( 'img' );
				const imgRect = img ? img.getBoundingClientRect() : null;
				return {
					id: li.id,
					top: rect.top,
					docTop: rect.top + window.scrollY,
					bottom: rect.bottom,
					left: rect.left,
					right: rect.right,
					refTop: refRect.top,
					imgRight: imgRect ? imgRect.right : null,
					imgComplete: img ? img.complete : null,
					imgNaturalWidth: img ? img.naturalWidth : null,
				};
			} );

			const proseP = document.querySelector( '.wp-block-post-content p' );
			const proseRect = proseP.getBoundingClientRect();
			const comments = document.querySelector( '#comments, .wp-block-comments' );
			const commentsRect = comments ? comments.getBoundingClientRect() : null;

			return {
				active: list.getAttribute( 'data-msid-active' ),
				side: list.getAttribute( 'data-msid-side' ),
				notes,
				proseRight: proseRect.right,
				commentsTop: commentsRect ? commentsRect.top : null,
				viewportWidth: document.documentElement.clientWidth,
				scrollWidth: document.documentElement.scrollWidth,
			};
		} );

		expect( geometry.active ).toBe( 'true' );
		expect( geometry.side ).toBe( 'inline-end' );
		expect( geometry.scrollWidth ).toBeLessThanOrEqual( geometry.viewportWidth + 1 );

		// First note aligns horizontally right of prose and vertically near ref 1.
		expect( geometry.notes[ 0 ].left ).toBeGreaterThan( geometry.proseRight + 20 );
		expect( Math.abs( geometry.notes[ 0 ].top - geometry.notes[ 0 ].refTop ) ).toBeLessThanOrEqual( 24 );

		// Zero vertical collisions and strict ascending order across all 8 notes (including consecutive 3,4,5).
		for ( let i = 1; i < geometry.notes.length; i++ ) {
			expect( geometry.notes[ i ].top ).toBeGreaterThanOrEqual(
				geometry.notes[ i - 1 ].bottom + 12
			);
		}

		// Long URL note & image note stay cleanly within viewport & note bounds, and diagram actually loaded.
		for ( const note of geometry.notes ) {
			expect( note.right ).toBeLessThanOrEqual( geometry.viewportWidth );
			if ( note.imgRight !== null ) {
				expect( note.imgComplete ).toBe( true );
				expect( note.imgNaturalWidth ).toBeGreaterThan( 0 );
				expect( note.imgRight ).toBeLessThanOrEqual( note.right + 1 );
			}
		}

		// End-of-article note does not overlap comments below.
		if ( geometry.commentsTop !== null ) {
			const lastNote = geometry.notes[ geometry.notes.length - 1 ];
			expect( lastNote.bottom ).toBeLessThanOrEqual( geometry.commentsTop );
		}

		// Dynamic height change: opening <details> moves subsequent note 7 downward cleanly.
		const note7TopBefore = geometry.notes[ 6 ].docTop;
		await page.locator( 'details.wp-block-details summary' ).click();
		await waitForLayoutSettle( page );

		const note7TopAfter = await page.evaluate( () => {
			const li = document.getElementById( 'fn-demo-7' );
			return li.getBoundingClientRect().top + window.scrollY;
		} );
		expect( note7TopAfter ).toBeGreaterThan( note7TopBefore + 20 );
	} );

	test( 'positions left-margin sidenotes in the opposite margin without overlapping prose', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-left-demo/' );
		await waitForLayoutSettle( page );

		const data = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const firstNote = list.querySelector( 'li' ).getBoundingClientRect();
			const prose = document.querySelector( '.wp-block-post-content p' ).getBoundingClientRect();
			return {
				active: list.getAttribute( 'data-msid-active' ),
				side: list.getAttribute( 'data-msid-side' ),
				noteLeft: firstNote.left,
				noteRight: firstNote.right,
				proseLeft: prose.left,
			};
		} );

		expect( data.active ).toBe( 'true' );
		expect( data.side ).toBe( 'inline-start' );
		expect( data.noteLeft ).toBeGreaterThanOrEqual( 0 );
		expect( data.noteRight ).toBeLessThanOrEqual( data.proseLeft - 20 );
	} );

	test( 'hides the styled footnotes box only while its notes sit in the margin', async ( {
		page,
	} ) => {
		const list = page.locator( 'ol.wp-block-footnotes' );

		await page.setViewportSize( { width: 390, height: 900 } );
		await page.goto( '/sidenotes-left-demo/?msid_test_styled=1' );
		await waitForLayoutSettle( page );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		expect( await readListBox( page ) ).toEqual( AUTHOR_BOX );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
		expect( await readListBox( page ) ).toEqual( {
			backgroundColor: 'rgba(0, 0, 0, 0)',
			hasGradient: false,
			hasShadow: false,
			borderTopWidth: '0px',
			marginTop: '0px',
			paddingTop: '0px',
			minHeight: '0px',
			minWidth: '0px',
		} );
		expect( await list.evaluate( ( el ) => el.getBoundingClientRect().height ) ).toBe( 0 );

		await page.emulateMedia( { media: 'print' } );
		expect( await readListBox( page ) ).toEqual( AUTHOR_BOX );
	} );

	test( 'keeps the styled footnotes box with JavaScript disabled', async ( {
		browser,
		baseURL,
	} ) => {
		const context = await browser.newContext( {
			javaScriptEnabled: false,
			viewport: { width: 1440, height: 900 },
		} );
		const page = await context.newPage();
		await page.goto( `${ baseURL }/sidenotes-left-demo/?msid_test_styled=1` );
		expect( await readListBox( page ) ).toEqual( AUTHOR_BOX );
		await context.close();
	} );

	test( 'handles browser zoom/resize fallback cleanly without writing localStorage', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		expect(
			await page
				.locator( 'ol.wp-block-footnotes' )
				.getAttribute( 'data-msid-active' )
		).toBe( 'true' );

		// Simulate high zoom / narrow viewport (500px CSS viewport).
		await page.setViewportSize( { width: 500, height: 900 } );
		await waitForLayoutSettle( page );
		expect(
			await page
				.locator( 'ol.wp-block-footnotes' )
				.getAttribute( 'data-msid-active' )
		).toBe( 'false' );

		// Plugin must never write reader state to browser localStorage.
		expect(
			await page.evaluate( () => window.localStorage.length )
		).toBe( 0 );
		await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );

		// Restore desktop viewport: Sidenotes must automatically return.
		await page.setViewportSize( { width: 1440, height: 900 } );
		await waitForLayoutSettle( page );
		expect(
			await page
				.locator( 'ol.wp-block-footnotes' )
				.getAttribute( 'data-msid-active' )
		).toBe( 'true' );
		expect(
			await page.evaluate( () => window.localStorage.length )
		).toBe( 0 );
	} );
} );
