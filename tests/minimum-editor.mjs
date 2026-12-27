// Uses the plugin's editor script in a real browser: adds a footnote and the Footnotes block,
// chooses a margin in the Note placement panel, publishes, reloads, and checks what came back.
//
// Usage: node tests/minimum-editor.mjs <site address>
// Run by tests/minimum-runtime.sh against the oldest supported WordPress.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const site = process.argv[ 2 ];
const noteText = 'Written on the oldest supported WordPress.';

// Runs in the page. Finds the Footnotes block and reports how it loaded.
const readFootnotes = () => {
	const { select } = window.wp.data;
	const blocks = select( 'core/block-editor' ).getBlocks();
	const block = blocks.find( ( { name } ) => name === 'core/footnotes' );
	return {
		invalid: blocks.filter( ( { isValid } ) => ! isValid ).map( ( { name } ) => name ),
		placement: block?.attributes.sidenotesPlacement,
		notes: select( 'core/editor' ).getEditedPostAttribute( 'meta' ).footnotes,
	};
};

const browser = await chromium.launch();
const errors = [];
try {
	const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
	page.setDefaultTimeout( 15_000 );
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );

	const openEditor = async ( path ) => {
		await page.goto( site + path );
		await page.waitForFunction( () => window.wp?.data?.select( 'core/editor' )?.getCurrentPostId() );
		await page.waitForFunction( () => window.wp.data.select( 'core/editor' ).__unstableIsEditorReady() );
	};
	const selectFootnotes = async () => {
		await page.waitForFunction( () =>
			window.wp.data.select( 'core/block-editor' ).getBlocks().some( ( { name } ) => name === 'core/footnotes' )
		);
		await page.evaluate( () => {
			const { dispatch, select } = window.wp.data;
			const block = select( 'core/block-editor' ).getBlocks().find( ( { name } ) => name === 'core/footnotes' );
			dispatch( 'core/block-editor' ).selectBlock( block.clientId );
			dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' );
		} );
	};
	const rightMargin = page.getByRole( 'radio', { name: 'Sidenotes — right margin' } );

	await openEditor( '/wp-admin/post-new.php' );
	await page.evaluate( ( content ) => {
		const { createBlock } = window.wp.blocks;
		const { dispatch } = window.wp.data;
		dispatch( 'core/editor' ).editPost( { title: 'Oldest WordPress' } );
		dispatch( 'core/block-editor' ).insertBlocks( [
			createBlock( 'core/paragraph', {
				content: 'A sentence.<sup data-fn="oldest-1" class="fn"><a href="#oldest-1" id="oldest-1-link">1</a></sup>',
			} ),
			createBlock( 'core/footnotes' ),
		] );
		// WordPress adds an empty note for the new reference. Fill it in.
		dispatch( 'core/editor' ).editPost( {
			meta: { footnotes: JSON.stringify( [ { id: 'oldest-1', content } ] ) },
		} );
	}, noteText );
	await selectFootnotes();
	await rightMargin.check();
	assert.equal( ( await page.evaluate( readFootnotes ) ).placement, 'inline-end' );

	const post = await page.evaluate( async () => {
		const { dispatch, select } = window.wp.data;
		dispatch( 'core/editor' ).editPost( { status: 'publish' } );
		await Promise.race( [
			dispatch( 'core/editor' ).savePost(),
			new Promise( ( resolve, reject ) =>
				setTimeout( () => reject( new Error( 'The post took over 30 seconds to save' ) ), 30_000 )
			),
		] );
		return {
			saved: select( 'core/editor' ).didPostSaveRequestSucceed(),
			id: select( 'core/editor' ).getCurrentPostId(),
			link: select( 'core/editor' ).getPermalink(),
		};
	} );
	assert.equal( post.saved, true, 'The post did not save' );

	await openEditor( `/wp-admin/post.php?post=${ post.id }&action=edit` );
	await selectFootnotes();
	const reloaded = await page.evaluate( readFootnotes );
	assert.deepEqual( reloaded.invalid, [], 'Blocks that came back invalid' );
	assert.equal( reloaded.placement, 'inline-end', 'The saved placement did not come back' );
	assert.match( reloaded.notes, new RegExp( noteText ) );
	await rightMargin.waitFor();
	assert.equal( await rightMargin.isChecked(), true, 'The panel does not show the saved placement' );
	assert.deepEqual( errors, [], 'JavaScript errors in the editor' );

	await page.goto( post.link );
	const list = page.locator( 'ol.wp-block-footnotes[data-msid-author-placement="inline-end"]' );
	assert.match( await list.innerText(), new RegExp( noteText ) );
} catch ( error ) {
	console.error( error.message, '\nJavaScript errors in the editor:', errors );
	process.exitCode = 1;
} finally {
	await browser.close();
}
