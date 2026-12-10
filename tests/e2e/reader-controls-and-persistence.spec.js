const { test, expect } = require( '@playwright/test' );

async function waitForLayoutSettle( page ) {
	await page.evaluate(
		() =>
			new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			)
	);
}

test.describe( 'Reader Controls & Preference Persistence', () => {
	test( 'places reader control near top before first reference, updates live, preserves focus/scroll, and persists across articles', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/footnotes-default-demo/' );
		await waitForLayoutSettle( page );

		const control = page.locator( 'section.msid-reader-control' );
		await expect( control ).toBeVisible();
		await expect( control ).toHaveAttribute( 'aria-label', 'Note placement' );
		await expect(
			page.locator( '.msid-scope > .msid-sr-only[data-msid-live="1"]' )
		).toHaveCount( 1 );

		// Control must appear before the first footnote reference.
		const positions = await page.evaluate( () => {
			const c = document.querySelector( '.msid-reader-control' ).getBoundingClientRect();
			const firstRef = document.querySelector( '[data-msid-ref]' ).getBoundingClientRect();
			return { controlBottom: c.bottom, firstRefTop: firstRef.top };
		} );
		expect( positions.controlBottom ).toBeLessThanOrEqual( positions.firstRefTop + 4 );

		// Author default is footnotes; radio "Author's default" is checked.
		await expect( page.getByRole( 'radio', { name: "Author's default" } ) ).toBeChecked();
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'false'
		);

		const scrollBefore = await page.evaluate( () => window.scrollY );

		// Switch live to Sidenotes without reload and keep focus on radio input.
		const sidenotesRadio = page.getByRole( 'radio', { name: 'Sidenotes' } );
		await sidenotesRadio.focus();
		await sidenotesRadio.check();
		await waitForLayoutSettle( page );

		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'true'
		);
		await expect( sidenotesRadio ).toBeFocused();

		const navCount = await page.evaluate(
			() => performance.getEntriesByType( 'navigation' ).length
		);
		expect( navCount ).toBe( 1 );

		const scrollAfter = await page.evaluate( () => window.scrollY );
		expect( Math.abs( scrollAfter - scrollBefore ) ).toBeLessThanOrEqual( 40 );

		// Optional opposite-margin toggle works when both sides fit.
		const sideToggle = page.getByRole( 'button', { name: 'Move to left margin' } );
		await expect( sideToggle ).toBeVisible();
		await sideToggle.click();
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-side',
			'inline-start'
		);
		await expect( page.getByRole( 'button', { name: 'Move to right margin' } ) ).toBeFocused();

		// Preference persists across another article on the same site.
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'true'
		);
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-side',
			'inline-start'
		);

		// Switching to Author's default restores author's right-margin setting and clears storage.
		await page.getByRole( 'radio', { name: "Author's default" } ).check();
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-side',
			'inline-end'
		);
		const storedAfterReset = await page.evaluate( () =>
			window.localStorage.getItem( 'msid_note_placement' )
		);
		expect( storedAfterReset ).toBeNull();
	} );

	test( 'handles blocked localStorage gracefully without errors', async ( {
		page,
	} ) => {
		const pageErrors = [];
		page.on( 'pageerror', ( err ) => pageErrors.push( err.message ) );

		await page.addInitScript( () => {
			Object.defineProperty( window, 'localStorage', {
				get() {
					throw new DOMException( 'Blocked', 'SecurityError' );
				},
			} );
		} );

		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/footnotes-default-demo/' );
		await waitForLayoutSettle( page );

		await page.getByRole( 'radio', { name: 'Sidenotes' } ).check();
		await waitForLayoutSettle( page );

		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'true'
		);
		expect( pageErrors ).toEqual( [] );
	} );

	test( 'keeps highlight steady across inline children, falls back to opposite fitting margin, and preserves scroll/focus/live announcement on post-layout fallback', async ( {
		page,
	} ) => {
		// 1. Capture hover flicker guard inside nested inline children.
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const strongChild = page.locator( '#fn-demo-1 strong' );
		const firstNote = page.locator( '#fn-demo-1' );
		const firstRef = page.locator( '[data-msid-ref][data-fn="fn-demo-1"]' );
		await firstNote.hover();
		await expect( firstNote ).toHaveClass( /msid-is-highlighted/ );
		await expect( firstRef ).toHaveClass( /msid-is-highlighted/ );
		await strongChild.hover();
		await expect( firstNote ).toHaveClass( /msid-is-highlighted/ );
		await expect( firstRef ).toHaveClass( /msid-is-highlighted/ );

		// 2. Stored inline-start preference adapts to fitting inline-end margin without mutating localStorage.
		await page.addInitScript( () => {
			window.localStorage.setItem( 'msid_note_placement', 'inline-start' );
		} );
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		// Simulate an article whose left side is narrow while right side has plenty of room.
		await page.addStyleTag( {
			content:
				'.wp-block-post-content > :not(.alignwide):not(.alignfull):not(.wp-block-footnotes) { max-width: 520px !important; margin-inline-start: 40px !important; margin-inline-end: auto !important; } .is-style-sticky-bottom { display: none !important; }',
		} );
		await page.setViewportSize( { width: 1279, height: 900 } );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'true'
		);
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-side',
			'inline-end'
		);
		await expect( page.getByRole( 'radio', { name: 'Sidenotes' } ) ).toBeChecked();
		const storedAfterAdaptation = await page.evaluate( () =>
			window.localStorage.getItem( 'msid_note_placement' )
		);
		expect( storedAfterAdaptation ).toBe( 'inline-start' );

		// 3. Post-layout fallback hides control without jumping scroll, dropping focus to body, or muting aria-live.
		await page.addInitScript( () => {
			window.localStorage.removeItem( 'msid_note_placement' );
		} );
		await page.setViewportSize( { width: 1440, height: 600 } );
		await page.goto( '/footnotes-default-demo/' );
		await waitForLayoutSettle( page );

		// Inject a wide banner inside scope aligned next to the first reference so post-layout overlap fires.
		await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			const banner = document.createElement( 'div' );
			banner.className = 'alignwide';
			banner.style.cssText =
				'position: fixed; right: 120px; top: 320px; width: 220px; height: 220px; background: #ccc;';
			scope.appendChild( banner );
			window.scrollTo( 0, 120 );
		} );
		await waitForLayoutSettle( page );

		const beforeState = await page.evaluate( () => ( {
			scrollY: window.scrollY,
			anchorTop: document
				.querySelector( '.msid-scope p' )
				?.getBoundingClientRect().top,
		} ) );
		const sidenotesRadio = page.getByRole( 'radio', { name: 'Sidenotes' } );
		await sidenotesRadio.focus();
		await sidenotesRadio.check();
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-msid-active',
			'false'
		);
		await waitForLayoutSettle( page );

		const fallbackCheck = await page.evaluate( () => {
			const list = document.querySelector( 'ol.wp-block-footnotes' );
			const control = document.querySelector( 'section.msid-reader-control' );
			const live = document.querySelector( '.msid-scope > .msid-sr-only[data-msid-live="1"]' );
			return {
				active: list?.getAttribute( 'data-msid-active' ),
				reason: list?.getAttribute( 'data-msid-fallback-reason' ),
				controlHidden: control?.hasAttribute( 'hidden' ),
				activeTag: document.activeElement?.tagName,
				insideScope: Boolean(
					document.querySelector( '.msid-scope' )?.contains( document.activeElement )
				),
				liveText: live?.textContent,
				liveVisibleInDom: Boolean( live && ! live.closest( '[hidden]' ) ),
				anchorTop: document
					.querySelector( '.msid-scope p' )
					?.getBoundingClientRect().top,
				scrollY: window.scrollY,
			};
		} );

		expect( fallbackCheck.active ).toBe( 'false' );
		expect( fallbackCheck.reason ).toBe( 'element-overlap' );
		expect( fallbackCheck.controlHidden ).toBe( true );
		expect( fallbackCheck.activeTag ).not.toBe( 'BODY' );
		expect( fallbackCheck.insideScope ).toBe( true );
		expect( fallbackCheck.liveVisibleInDom ).toBe( true );
		expect( fallbackCheck.liveText ).toContain( 'footnotes at the end' );
		expect(
			Math.abs( fallbackCheck.anchorTop - beforeState.anchorTop )
		).toBeLessThanOrEqual( 4 );
		expect( Math.abs( fallbackCheck.scrollY - beforeState.scrollY ) ).toBeLessThanOrEqual( 80 );
	} );
} );
