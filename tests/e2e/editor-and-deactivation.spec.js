const { test, expect } = require( '@playwright/test' );

async function loginToAdmin( page ) {
	await page.goto( '/wp-admin/' );
	if ( page.url().includes( 'wp-login.php' ) ) {
		const userInput = page.locator( '#user_login' );
		const passInput = page.locator( '#user_pass' );
		await userInput.waitFor( { state: 'visible' } );
		// Wait briefly for wp_attempt_focus() to finish so focus isn't stolen back into #user_login.
		await page.waitForTimeout( 300 );
		await userInput.fill( 'admin' );
		await passInput.fill( 'password' );
		await expect( userInput ).toHaveValue( 'admin' );
		await expect( passInput ).toHaveValue( 'password' );
		await page.locator( '#wp-submit' ).click();
		await page.waitForURL( /\/wp-admin\// );
	}
}

test.describe( 'Block Editor Experience & Safe Plugin Deactivation', () => {
	test.skip(
		( { browserName } ) =>
			browserName !== 'chromium' &&
			process.env.ISOLATED_PLAYGROUND_BROWSER !== browserName,
		'Admin post creation and plugin deactivation mutate shared DB state; run each browser with its own Playground.'
	);

	test( 'supports native footnote editing, Note placement setting, editor preview, and deactivation survival', async ( {
		page,
	} ) => {
		test.setTimeout( 90 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );
		await loginToAdmin( page );

		let publishedUrl = '';

		try {
			await page.goto( '/wp-admin/post-new.php' );

			const editorCanvas = page.locator( 'iframe[name="editor-canvas"]' );
			await editorCanvas.waitFor( { state: 'visible', timeout: 20000 } );

			// Wait briefly for Gutenberg Welcome Guide dialog to mount, then dismiss it.
			const welcomeDialog = page.getByRole( 'dialog', {
				name: 'Welcome to the editor',
			} );
			await welcomeDialog
				.waitFor( { state: 'visible', timeout: 8000 } )
				.catch( () => {} );
			if ( await welcomeDialog.isVisible().catch( () => false ) ) {
				await welcomeDialog.getByRole( 'button', { name: 'Close' } ).click();
				await welcomeDialog.waitFor( { state: 'hidden', timeout: 5000 } );
			}

			const editorFrame = page.frameLocator( 'iframe[name="editor-canvas"]' );
			const titleBox = editorFrame.getByRole( 'textbox', {
				name: 'Add title',
			} );
			await titleBox.click();
			await titleBox.fill( 'Editor E2E Footnotes Test' );
			await titleBox.press( 'Enter' );

			// Type paragraph text into the newly created first Paragraph block.
			await page.keyboard.type( 'Editor-authored prose needing a sidenote.' );

			// Reveal Block tools toolbar via Gutenberg's keyboard shortcut and trigger Footnote format.
			await page.keyboard.press( 'Alt+F10' );
			const blockToolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
			await blockToolbar.waitFor( { state: 'visible', timeout: 10000 } );
			const moreMenu = blockToolbar.getByRole( 'button', { name: /^More/i } );
			await moreMenu.click();
			await page.getByRole( 'menuitem', { name: 'Footnote' } ).click();

			// Type footnote text directly inside the auto-created core/footnotes block.
			await page.keyboard.type( 'Written natively inside the Footnotes block.' );

			// Ensure the Block Inspector tab is active before inspecting Note placement.
			const blockTab = page.getByRole( 'tab', { name: 'Block' } );
			if ( await blockTab.isVisible().catch( () => false ) ) {
				await blockTab.click();
			}

			// Verify InspectorControls Note placement panel and contextual help.
			await expect(
				page.getByRole( 'button', { name: 'Note placement' } )
			).toBeVisible();
			await expect(
				page.getByText(
					'Smaller screens and narrow themes display traditional footnotes automatically.'
				)
			).toBeVisible();

			await page.getByRole( 'radio', { name: 'Sidenotes — right margin' } ).check();

			// Verify desktop preview label via computed pseudo-element inside the editor iframe.
			const editorFootnotes = editorFrame.locator( 'ol.wp-block-footnotes' );
			await expect( editorFootnotes ).toHaveAttribute(
				'data-msid-editor-placement',
				'inline-end'
			);
			await expect
				.poll( () =>
					editorFootnotes.evaluate(
						( el ) =>
							el.ownerDocument.defaultView.getComputedStyle(
								el,
								'::before'
							).content
					)
				)
				.toContain( 'Right-margin sidenotes when published' );

			// Verify core/footnotes remains aligned with the prose column instead of shifting narrow/side-only.
			const proseParagraph = editorFrame
				.locator( 'p' )
				.filter( { hasText: 'Editor-authored prose needing a sidenote.' } )
				.first();
			const paraBox = await proseParagraph.boundingBox();
			const footnotesBox = await editorFootnotes.boundingBox();
			expect( paraBox ).not.toBeNull();
			expect( footnotesBox ).not.toBeNull();
			expect( Math.abs( footnotesBox.x - paraBox.x ) ).toBeLessThanOrEqual( 24 );
			expect( footnotesBox.width ).toBeGreaterThanOrEqual( paraBox.width - 24 );

			await page.screenshot( {
				path: require( 'path' ).resolve(
					__dirname,
					'../../docs/screenshots/editor-inspector-and-preview.png'
				),
				fullPage: false,
			} );

			// Verify Tablet preview keeps sidenotes preview indicator cleanly within 780px frame.
			await page.evaluate( () => {
				window.wp?.data?.dispatch( 'core/editor' )?.setDeviceType?.( 'Tablet' );
			} );
			await expect( editorFootnotes ).toBeVisible();
			await expect
				.poll( () =>
					editorFootnotes.evaluate(
						( el ) =>
							el.ownerDocument.defaultView.getComputedStyle(
								el,
								'::before'
							).content
					)
				)
				.toContain( 'Right-margin sidenotes when published' );

			// Verify Mobile preview collapses visually via View menu while keeping block editable.
			const previewToggle = page.getByRole( 'button', { name: 'View', exact: true } );
			await previewToggle.click();
			await page.getByRole( 'menuitemradio', { name: 'Mobile' } ).click();
			await expect( editorFootnotes ).toBeVisible();
			await expect( page.getByText( /Mobile \(/ ) ).toBeVisible();
			await expect
				.poll( () =>
					editorFootnotes.evaluate(
						( el ) =>
							el.ownerDocument.defaultView.getComputedStyle(
								el,
								'::before'
							).content
					)
				)
				.toContain( 'Mobile preview: displays as traditional footnotes' );

			// Switch back to Desktop before publishing.
			await page.evaluate( () => {
				window.wp?.data?.dispatch( 'core/editor' )?.setDeviceType?.( 'Desktop' );
			} );
			await expect( page.getByText( /Mobile \(/ ) ).toBeHidden();

			// Publish the post.
			await page.getByRole( 'button', { name: 'Publish', exact: true } ).click();
			const confirmPublish = page
				.locator( '.editor-post-publish-panel' )
				.getByRole( 'button', { name: 'Publish', exact: true } );
			await confirmPublish.click();

			const viewPostLink = page
				.locator( '.editor-post-publish-panel' )
				.getByRole( 'link', { name: 'View Post' } );
			await expect( viewPostLink ).toBeVisible();
			publishedUrl = await viewPostLink.getAttribute( 'href' );

			await page.goto( publishedUrl );
			await page.evaluate(
				() =>
					new Promise( ( resolve ) =>
						requestAnimationFrame( () => requestAnimationFrame( resolve ) )
					)
			);
			await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveAttribute(
				'data-msid-active',
				'true'
			);
			await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
			await expect( page.locator( 'ol.wp-block-footnotes' ) ).toContainText(
				'Written natively inside the Footnotes block.'
			);

			// Deactivate plugin via WordPress Plugins screen and verify intact ordinary footnotes!
			await page.goto( '/wp-admin/plugins.php' );
			await page
				.locator( 'tr[data-plugin="trail-margin-notes/trail-margin-notes.php"] span.deactivate a' )
				.click();
			await expect(
				page.locator( 'tr[data-plugin="trail-margin-notes/trail-margin-notes.php"] span.activate a' )
			).toBeVisible();

			await page.goto( publishedUrl );
			const deactivatedList = page.locator( 'ol.wp-block-footnotes' );
			await expect( deactivatedList ).toBeVisible();
			await expect( deactivatedList ).toContainText(
				'Written natively inside the Footnotes block.'
			);
			expect( await deactivatedList.getAttribute( 'data-msid-active' ) ).toBeNull();
			await expect( page.locator( '.msid-reader-control' ) ).toHaveCount( 0 );
		} finally {
			// Always re-activate Trail Margin Notes so subsequent specs stay valid.
			if ( ! page.isClosed() ) {
				await page.goto( '/wp-admin/plugins.php' );
				const activateLink = page.locator(
					'tr[data-plugin="trail-margin-notes/trail-margin-notes.php"] span.activate a'
				);
				if ( ( await activateLink.count() ) > 0 ) {
					await activateLink.click();
				}
			}
		}
	} );
} );
