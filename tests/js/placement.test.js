'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );

test( 'resolvePlacement enforces author-only rules across all 11 matrix widths', async () => {
	const { resolvePlacement } = await import( '../../src/frontend/placement.js' );

	const mobileWidths = [ 320, 390, 430, 744 ];
	for ( const viewportWidth of mobileWidths ) {
		const res = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			canEnd: true,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( res.active, false, `Expected footnotes at ${ viewportWidth }px` );
		assert.equal( res.side, null );
		assert.equal( res.mode, 'footnotes' );
		assert.equal( res.reason, 'viewport-below-tablet' );
		assert.equal( 'showControl' in res, false );
		assert.equal( 'showSideSwitch' in res, false );
	}

	const wideWidths = [ 768, 820, 834, 1024, 1280, 1440, 1920 ];
	for ( const viewportWidth of wideWidths ) {
		const rightActive = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			canEnd: true,
			canStart: false,
			supportsAnchors: true,
		} );
		assert.equal( rightActive.active, true, `Expected right sidenotes at ${ viewportWidth }px` );
		assert.equal( rightActive.side, 'inline-end' );
		assert.equal( rightActive.mode, 'sidenotes' );
		assert.equal( rightActive.reason, 'active-sidenotes' );

		const leftActive = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-start',
			canEnd: false,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( leftActive.active, true, `Expected left sidenotes at ${ viewportWidth }px` );
		assert.equal( leftActive.side, 'inline-start' );
		assert.equal( leftActive.mode, 'sidenotes' );
		assert.equal( leftActive.reason, 'active-sidenotes' );

		const authorFootnotes = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'footnotes',
			canEnd: true,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( authorFootnotes.active, false );
		assert.equal( authorFootnotes.side, null );
		assert.equal( authorFootnotes.mode, 'footnotes' );
		assert.equal( authorFootnotes.reason, 'author-default-footnotes' );

		// Insufficient margin on the author's chosen side must fall back to footnotes,
		// rather than switching sides automatically.
		const narrowChosenMargin = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			canEnd: false,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( narrowChosenMargin.active, false );
		assert.equal( narrowChosenMargin.side, null );
		assert.equal( narrowChosenMargin.mode, 'footnotes' );
		assert.equal( narrowChosenMargin.reason, 'insufficient-margin' );
	}

	const unsupported = resolvePlacement( {
		viewportWidth: 1440,
		authorPlacement: 'inline-end',
		canEnd: true,
		canStart: true,
		supportsAnchors: false,
	} );
	assert.equal( unsupported.active, false );
	assert.equal( unsupported.side, null );
	assert.equal( unsupported.mode, 'footnotes' );
	assert.equal( unsupported.reason, 'unsupported-css' );
} );
