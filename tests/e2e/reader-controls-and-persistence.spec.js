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

		const control = page.locator( 'nav.sfwp-reader-control' );
		await expect( control ).toBeVisible();
		await expect( control ).toHaveAttribute( 'aria-label', 'Note placement' );

		// Control must appear before the first footnote reference.
		const positions = await page.evaluate( () => {
			const c = document.querySelector( '.sfwp-reader-control' ).getBoundingClientRect();
			const firstRef = document.querySelector( '[data-sfwp-ref]' ).getBoundingClientRect();
			return { controlBottom: c.bottom, firstRefTop: firstRef.top };
		} );
		expect( positions.controlBottom ).toBeLessThanOrEqual( positions.firstRefTop + 4 );

		// Author default is footnotes; radio "Author's default" is checked.
		await expect( page.getByRole( 'radio', { name: "Author's default" } ) ).toBeChecked();
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-sfwp-active',
			'false'
		);

		const scrollBefore = await page.evaluate( () => window.scrollY );

		// Switch live to Sidenotes without reload and keep focus on radio input.
		const sidenotesRadio = page.getByRole( 'radio', { name: 'Sidenotes' } );
		await sidenotesRadio.focus();
		await sidenotesRadio.check();
		await waitForLayoutSettle( page );

		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-sfwp-active',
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
			'data-sfwp-side',
			'inline-start'
		);
		await expect( page.getByRole( 'button', { name: 'Move to right margin' } ) ).toBeFocused();

		// Preference persists across another article on the same site.
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-sfwp-active',
			'true'
		);
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-sfwp-side',
			'inline-start'
		);

		// Switching to Author's default restores author's right-margin setting and clears storage.
		await page.getByRole( 'radio', { name: "Author's default" } ).check();
		await waitForLayoutSettle( page );
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
			'data-sfwp-side',
			'inline-end'
		);
		const storedAfterReset = await page.evaluate( () =>
			window.localStorage.getItem( 'sfwp_note_placement' )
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
			'data-sfwp-active',
			'true'
		);
		expect( pageErrors ).toEqual( [] );
	} );
} );
