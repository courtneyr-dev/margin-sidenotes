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
			style.id = 'stacked-notes';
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

		// The plugin remembers a collision the browser caused. The notes stay in
		// the list on the next layout check, even with the stacking gone.
		const recheck = () =>
			page.evaluate( () =>
				window.dispatchEvent( new Event( 'resize' ) )
			);
		await recheck();
		await waitForLayoutSettle( page );
		await page.evaluate( () =>
			document.querySelector( '#stacked-notes' ).remove()
		);
		await recheck();
		await waitForLayoutSettle( page );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'vertical-collision'
		);
		await expect( list.locator( 'li' ) ).toHaveCount( 8 );
		await expect( list.locator( 'li' ).first() ).not.toHaveCSS(
			'position',
			'absolute'
		);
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

	test( 'recovers each time a positioned wrapper arrives before the placed notes are checked', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		// Three rounds, because three collisions in a row switch sidenotes off.
		// A clean check between rounds has to start that count again.
		for ( let round = 0; round < 3; round++ ) {
			// The resize places the notes in the next frame and checks them in
			// the frame after. Wrapping the list in between hits that gap.
			await page.evaluate(
				() =>
					new Promise( ( resolve ) => {
						window.dispatchEvent( new Event( 'resize' ) );
						window.requestAnimationFrame( () => {
							const listEl = document.querySelector(
								'ol.wp-block-footnotes'
							);
							const wrapper = document.createElement( 'section' );
							wrapper.id = 'late-wrapper';
							wrapper.style.position = 'relative';
							listEl.parentElement.insertBefore(
								wrapper,
								listEl
							);
							wrapper.appendChild( listEl );
							resolve();
						} );
					} )
			);
			await waitForLayoutSettle( page );

			await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
			await expect( list ).toHaveAttribute(
				'data-msid-fallback-reason',
				'incompatible-containing-block'
			);

			// Taking the wrapper away brings the sidenotes back, no reload.
			await page.evaluate( () => {
				const wrapper = document.querySelector( '#late-wrapper' );
				wrapper.replaceWith( ...wrapper.childNodes );
			} );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
			await waitForLayoutSettle( page );
		}
	} );

	test( 'settles on footnotes when notes collide while the page changes on every frame', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		// Stack the notes for real, then ask for a new layout on every frame.
		const result = await page.evaluate( async () => {
			const listEl = document.querySelector( 'ol.wp-block-footnotes' );
			const style = document.createElement( 'style' );
			style.textContent =
				'ol.wp-block-footnotes[data-msid-active="true"] > li[data-msid-anchor] { top: 0px !important; }';
			document.head.appendChild( style );

			let switches = 0;
			let last = listEl.getAttribute( 'data-msid-active' );
			const observer = new MutationObserver( () => {
				const now = listEl.getAttribute( 'data-msid-active' );
				if ( now !== last ) {
					switches++;
					last = now;
				}
			} );
			observer.observe( listEl, {
				attributes: true,
				attributeFilter: [ 'data-msid-active' ],
			} );

			for ( let frame = 0; frame < 120; frame++ ) {
				window.dispatchEvent( new Event( 'resize' ) );
				await new Promise( ( resolve ) =>
					window.requestAnimationFrame( resolve )
				);
			}
			observer.disconnect();

			return {
				switches,
				active: listEl.getAttribute( 'data-msid-active' ),
				reason: listEl.getAttribute( 'data-msid-fallback-reason' ),
				position: window.getComputedStyle( listEl.children[ 0 ] )
					.position,
			};
		} );

		expect( result.switches ).toBeLessThanOrEqual( 6 );
		expect( result.active ).toBe( 'false' );
		expect( result.reason ).toBe( 'vertical-collision' );
		expect( result.position ).not.toBe( 'absolute' );
	} );

	test( 'settles on footnotes when overlaps keep coming and going on a busy page', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		// Overlap for two frames, then none for one, so a clean check ends each
		// run of collisions before it reaches three in a row.
		const switches = await page.evaluate( async () => {
			const listEl = document.querySelector( 'ol.wp-block-footnotes' );
			const style = document.createElement( 'style' );
			style.textContent =
				'ol.wp-block-footnotes[data-msid-active="true"] > li[data-msid-anchor] { top: 0px !important; }';
			document.head.appendChild( style );

			let count = 0;
			let last = listEl.getAttribute( 'data-msid-active' );
			const observer = new MutationObserver( () => {
				const now = listEl.getAttribute( 'data-msid-active' );
				if ( now !== last ) {
					count++;
					last = now;
				}
			} );
			observer.observe( listEl, {
				attributes: true,
				attributeFilter: [ 'data-msid-active' ],
			} );

			for ( let frame = 0; frame < 240; frame++ ) {
				style.disabled = frame % 3 === 2;
				window.dispatchEvent( new Event( 'resize' ) );
				await new Promise( ( resolve ) =>
					window.requestAnimationFrame( resolve )
				);
			}
			observer.disconnect();
			style.remove();
			window.dispatchEvent( new Event( 'resize' ) );
			return count;
		} );
		await waitForLayoutSettle( page );

		// Ten retries switch the notes off and on ten times, then off for good.
		expect( switches ).toBeLessThanOrEqual( 21 );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'vertical-collision'
		);
	} );

	for ( const [ damage, problem ] of [
		[ 'empty', 'has no ID' ],
		[ 'orphan', 'has no reference in the text' ],
	] ) {
		test( `keeps every note in the styled list when one ${ problem }`, async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto(
				`/sidenotes-demo/?msid_test_styled=1&msid_test_damage=${ damage }`
			);
			await waitForLayoutSettle( page );

			const list = page.locator( 'ol.wp-block-footnotes' );
			await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
			await expect( list ).toHaveAttribute(
				'data-msid-fallback-reason',
				'unpaired-note'
			);
			await expect( list ).toHaveCSS(
				'background-color',
				'rgb(238, 238, 238)'
			);
			const positions = await list
				.locator( '> li' )
				.evaluateAll( ( notes ) =>
					notes.map(
						( note ) => window.getComputedStyle( note ).position
					)
				);
			expect( positions ).toEqual( Array( 8 ).fill( 'static' ) );
		} );
	}

	test( 'leaves notes in the feed as one plain WordPress list', async ( {
		request,
	} ) => {
		// The second is the feed of one post, which WordPress also treats as a single view.
		for ( const path of [
			'/feed/',
			'/?name=sidenotes-left-demo&feed=rss2&withoutcomments=1',
		] ) {
			const response = await request.get( path );
			expect( response.ok() ).toBe( true );
			const feed = await response.text();
			const post = feed
				.split( '<item>' )
				.find( ( item ) => item.includes( 'fn-left-1' ) );

			expect( post.match( /<ol class="wp-block-footnotes">/g ) ).toHaveLength(
				1
			);
			expect( post.match( /<li id="fn-left-\d">/g ) ).toHaveLength( 2 );
			expect(
				post.match( /Second opposite-margin note aligned/g )
			).toHaveLength( 1 );
			expect( post ).not.toContain( 'msid' );
		}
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
		const printPosition = await page
			.locator( '#fn-demo-1' )
			.evaluate( ( el ) => window.getComputedStyle( el ).position );
		expect( printPosition ).toBe( 'static' );

		const feedResponse = await request.get( '/feed/' );
		expect( feedResponse.status() ).toBe( 200 );
		const xml = await feedResponse.text();
		expect( xml ).toContain( '<rss' );
		expect( xml ).toContain( 'Sidenotes' );
		expect( xml ).not.toContain( 'data-msid-anchor' );
		expect( xml ).not.toContain( 'data-msid-footnotes' );
		expect( xml ).not.toContain( '--msid-anchor' );
	} );

	test( 'loads zero frontend plugin assets on posts without footnotes', async ( {
		page,
	} ) => {
		const pluginAssets = [];
		page.on( 'request', ( req ) => {
			if ( req.url().includes( 'trail-margin-notes/build/' ) ) {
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
		await expect( page.locator( 'ol.wp-block-footnotes' ) ).toHaveCount(
			0
		);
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
		await expect( page.locator( '[data-msid-ref-duplicate]' ) ).toHaveCount(
			1
		);
		expect( pageErrors ).toEqual( [] );
	} );

	test( 'falls back with element-overlap when multi-column prose text occupies the sidenote area', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			const firstRef = scope?.querySelector( '[data-msid-ref]' );
			const firstParagraph = firstRef?.closest( 'p' );
			const noteRect = document
				.querySelector( '#fn-demo-1' )
				?.getBoundingClientRect();
			if ( ! scope || ! firstParagraph || ! noteRect ) {
				return;
			}
			const pRect = firstParagraph.getBoundingClientRect();
			const row = document.createElement( 'div' );
			row.style.cssText = `display: flex; align-items: flex-start; gap: 24px; max-width: none; width: ${ Math.round(
				noteRect.right - pRect.left + 40
			) }px; margin-left: ${ Math.round(
				pRect.left - scope.getBoundingClientRect().left
			) }px;`;
			const leftCol = document.createElement( 'div' );
			leftCol.style.cssText = `flex: 0 0 ${ Math.round( pRect.width ) }px;`;
			const rightCol = document.createElement( 'div' );
			rightCol.style.cssText = `flex: 0 0 ${ Math.round(
				noteRect.width + 60
			) }px;`;
			const overlapParagraph = document.createElement( 'p' );
			// Long enough to span note 1's full height beside its reference.
			overlapParagraph.textContent =
				'Right column prose content overlapping where note 1 renders. '.repeat(
					12
				);
			rightCol.appendChild( overlapParagraph );
			firstParagraph.parentNode.insertBefore( row, firstParagraph );
			leftCol.appendChild( firstParagraph );
			row.appendChild( leftCol );
			row.appendChild( rightCol );
		} );

		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'element-overlap'
		);
	} );

	test( 'does not flicker back to active on unrelated DOM attribute changes under element-overlap', async ( {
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
				120,
				Math.round( noteRect.width )
			) }px; height: ${ Math.max(
				48,
				Math.round( noteRect.height )
			) }px; background: rgba(200, 0, 0, 0.2); z-index: 9999;`;
			scope.appendChild( wideOverlap );
		} );

		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'element-overlap'
		);

		const flipsToTrue = await page.evaluate( async () => {
			const ol = document.querySelector( 'ol.wp-block-footnotes' );
			let flips = 0;
			const observer = new MutationObserver( () => {
				if ( ol.getAttribute( 'data-msid-active' ) === 'true' ) {
					flips++;
				}
			} );
			observer.observe( ol, {
				attributes: true,
				attributeFilter: [ 'data-msid-active' ],
			} );

			const unrelated = document.createElement( 'div' );
			unrelated.id = 'msid-unrelated-test';
			document.body.appendChild( unrelated );

			for ( let i = 1; i <= 6; i++ ) {
				unrelated.style.opacity = String( i * 0.1 );
				await new Promise( ( resolve ) =>
					requestAnimationFrame( resolve )
				);
			}
			await new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			);
			observer.disconnect();
			return flips;
		} );

		expect( flipsToTrue ).toBe( 0 );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'element-overlap'
		);
	} );

	test( 'falls back with hidden-reference for closed details and recovers on open without resize', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		await page.evaluate( () => {
			const firstRef = document.querySelector(
				'.msid-scope [data-msid-ref]'
			);
			const firstParagraph = firstRef?.closest( 'p' );
			if ( ! firstParagraph ) {
				return;
			}
			const details = document.createElement( 'details' );
			details.id = 'msid-test-details';
			const summary = document.createElement( 'summary' );
			summary.textContent = 'Expand closed reference section';
			details.appendChild( summary );
			firstParagraph.parentNode.insertBefore( details, firstParagraph );
			details.appendChild( firstParagraph );
		} );

		await expect( list ).toHaveAttribute( 'data-msid-active', 'false' );
		await expect( list ).toHaveAttribute(
			'data-msid-fallback-reason',
			'hidden-reference'
		);

		await page.locator( '#msid-test-details > summary' ).click();
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
	} );

	test( 'keeps external CSS anchor positioning isolated from msid scope', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		const alignment = await page.evaluate( async () => {
			const scope = document.querySelector( '.msid-scope' );
			if ( ! scope ) {
				return null;
			}
			const anchor = document.createElement( 'div' );
			anchor.id = 'msid-ext-anchor';
			anchor.textContent = 'External Anchor Target';
			anchor.style.cssText =
				'anchor-name: --ext-popover-anchor; height: 24px; margin-top: 24px;';
			scope.appendChild( anchor );

			const popover = document.createElement( 'div' );
			popover.id = 'msid-ext-popover';
			popover.textContent = 'External Anchored Popover';
			popover.style.cssText =
				'position: fixed; position-anchor: --ext-popover-anchor; top: anchor(top); left: 20px; margin: 0;';
			document.body.appendChild( popover );

			await new Promise( ( resolve ) =>
				requestAnimationFrame( () => requestAnimationFrame( resolve ) )
			);

			return {
				anchorTop: anchor.getBoundingClientRect().top,
				popoverTop: popover.getBoundingClientRect().top,
			};
		} );

		expect( alignment ).not.toBeNull();
		expect(
			Math.abs( alignment.popoverTop - alignment.anchorTop )
		).toBeLessThanOrEqual( 2 );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );
	} );

	test( 'respects theme CSS --msid-note-gap overrides between stacked sidenotes', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		await page.evaluate( () => {
			const style = document.createElement( 'style' );
			style.id = 'msid-gap-override';
			style.textContent = ':root { --msid-note-gap: 48px; }';
			document.head.appendChild( style );
		} );
		await waitForLayoutSettle( page );

		const gapPx = await page.evaluate( () => {
			const note3 = document.querySelector( '#fn-demo-3' );
			const note4 = document.querySelector( '#fn-demo-4' );
			if ( ! note3 || ! note4 ) {
				return 0;
			}
			return (
				note4.getBoundingClientRect().top -
				note3.getBoundingClientRect().bottom
			);
		} );

		expect( gapPx ).toBeGreaterThanOrEqual( 44 );
	} );

	test( 'recalculates article trailing clearance when a sidenote item grows dynamically', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1440, height: 900 } );
		await page.goto( '/sidenotes-demo/' );
		await waitForLayoutSettle( page );

		const list = page.locator( 'ol.wp-block-footnotes' );
		await expect( list ).toHaveAttribute( 'data-msid-active', 'true' );

		const initialExtraEnd = await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			return (
				parseFloat(
					window
						.getComputedStyle( scope )
						.getPropertyValue( '--msid-extra-block-end' )
				) || 0
			);
		} );

		await page.evaluate( () => {
			const lastNote = document.querySelector( '#fn-demo-8' );
			if ( ! lastNote ) {
				return;
			}
			const spacer = document.createElement( 'div' );
			spacer.style.cssText = 'height: 400px; width: 100%;';
			lastNote.appendChild( spacer );
		} );

		await expect
			.poll( async () =>
				page.evaluate( () => {
					const scope = document.querySelector( '.msid-scope' );
					const note8 = document.querySelector( '#fn-demo-8' );
					if ( ! scope || ! note8 ) {
						return null;
					}
					return {
						extraEnd:
							parseFloat(
								window
									.getComputedStyle( scope )
									.getPropertyValue(
										'--msid-extra-block-end'
									)
							) || 0,
						clearanceDelta:
							scope.getBoundingClientRect().bottom -
							note8.getBoundingClientRect().bottom,
					};
				} )
			)
			.toMatchObject( {
				extraEnd: expect.any( Number ),
			} );

		await expect
			.poll( async () =>
				page.evaluate(
					() =>
						parseFloat(
							window
								.getComputedStyle(
									document.querySelector( '.msid-scope' )
								)
								.getPropertyValue( '--msid-extra-block-end' )
						) || 0
				)
			)
			.toBeGreaterThan( initialExtraEnd );

		const finalMetrics = await page.evaluate( () => {
			const scope = document.querySelector( '.msid-scope' );
			const note8 = document.querySelector( '#fn-demo-8' );
			return {
				extraEnd:
					parseFloat(
						window
							.getComputedStyle( scope )
							.getPropertyValue( '--msid-extra-block-end' )
					) || 0,
				clearanceDelta:
					scope.getBoundingClientRect().bottom -
					note8.getBoundingClientRect().bottom,
			};
		} );

		expect( finalMetrics.extraEnd ).toBeGreaterThan( initialExtraEnd );
		expect( finalMetrics.clearanceDelta ).toBeGreaterThanOrEqual( -1 );
	} );
} );
