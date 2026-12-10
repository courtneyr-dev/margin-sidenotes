'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );

test( 'resolvePlacement enforces responsive breakpoints across all 11 matrix widths', async () => {
	const { resolvePlacement } = await import( '../../src/frontend/placement.js' );

	const mobileWidths = [ 320, 390, 430, 744 ];
	for ( const viewportWidth of mobileWidths ) {
		const res = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			readerPreference: 'sidenotes',
			canEnd: true,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( res.active, false, `Expected footnotes at ${ viewportWidth }px` );
		assert.equal( res.showControl, false, `Expected no toggle at ${ viewportWidth }px` );
		assert.equal( res.reason, 'viewport-below-tablet' );
	}

	const tabletWidths = [ 768, 820, 834 ];
	for ( const viewportWidth of tabletWidths ) {
		const res = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			readerPreference: 'footnotes', // Must not expose reader control on 768-1023px
			canEnd: true,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( res.active, true, `Expected author sidenotes at ${ viewportWidth }px` );
		assert.equal( res.side, 'inline-end' );
		assert.equal( res.showControl, false, `Expected no toggle at ${ viewportWidth }px` );

		const narrowMargin = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'inline-end',
			readerPreference: 'default',
			canEnd: false,
			canStart: true,
			supportsAnchors: true,
		} );
		assert.equal( narrowMargin.active, false );
		assert.equal( narrowMargin.reason, 'insufficient-margin' );
	}

	const desktopWidths = [ 1024, 1280, 1440, 1920 ];
	for ( const viewportWidth of desktopWidths ) {
		const res = resolvePlacement( {
			viewportWidth,
			authorPlacement: 'footnotes',
			readerPreference: 'sidenotes',
			canEnd: true,
			canStart: true,
			supportsAnchors: true,
			allowReaderSideChoice: true,
		} );
		assert.equal( res.active, true );
		assert.equal( res.side, 'inline-end' );
		assert.equal( res.showControl, true );
		assert.equal( res.showSideSwitch, true );
	}

	const unsupported = resolvePlacement( {
		viewportWidth: 1440,
		authorPlacement: 'inline-end',
		readerPreference: 'sidenotes',
		canEnd: true,
		canStart: true,
		supportsAnchors: false,
	} );
	assert.equal( unsupported.active, false );
	assert.equal( unsupported.showControl, false );
	assert.equal( unsupported.reason, 'unsupported-css' );

	// Persisted side preference falls back to the opposite viable margin instead of getting stuck.
	const leftStoredRightOnly = resolvePlacement( {
		viewportWidth: 1440,
		authorPlacement: 'footnotes',
		readerPreference: 'inline-start',
		canEnd: true,
		canStart: false,
		supportsAnchors: true,
		allowReaderSideChoice: true,
	} );
	assert.equal( leftStoredRightOnly.active, true );
	assert.equal( leftStoredRightOnly.side, 'inline-end' );
	assert.equal( leftStoredRightOnly.showControl, true );
	assert.equal( leftStoredRightOnly.showSideSwitch, false );

	const rightStoredLeftOnly = resolvePlacement( {
		viewportWidth: 1440,
		authorPlacement: 'footnotes',
		readerPreference: 'inline-end',
		canEnd: false,
		canStart: true,
		supportsAnchors: true,
		allowReaderSideChoice: true,
	} );
	assert.equal( rightStoredLeftOnly.active, true );
	assert.equal( rightStoredLeftOnly.side, 'inline-start' );
	assert.equal( rightStoredLeftOnly.showControl, true );
	assert.equal( rightStoredLeftOnly.showSideSwitch, false );
} );
