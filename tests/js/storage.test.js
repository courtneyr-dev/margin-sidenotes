'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );

test( 'storage module reads, writes, clears, and handles blocked storage gracefully', async () => {
	const {
		normalizePreference,
		readPreference,
		writePreference,
		clearPreference,
	} = await import( '../../src/frontend/storage.js' );

	const map = new Map();
	const mockStorage = {
		getItem: ( k ) => ( map.has( k ) ? map.get( k ) : null ),
		setItem: ( k, v ) => map.set( k, v ),
		removeItem: ( k ) => map.delete( k ),
	};

	assert.equal( normalizePreference( 'sidenotes' ), 'sidenotes' );
	assert.equal( normalizePreference( 'unexpected' ), 'default' );

	assert.equal( readPreference( 'msid_test', mockStorage ), 'default' );
	assert.equal( writePreference( 'msid_test', 'footnotes', mockStorage ), true );
	assert.equal( readPreference( 'msid_test', mockStorage ), 'footnotes' );

	clearPreference( 'msid_test', mockStorage );
	assert.equal( readPreference( 'msid_test', mockStorage ), 'default' );

	// Selecting 'default' clears storage cleanly.
	writePreference( 'msid_test', 'sidenotes', mockStorage );
	writePreference( 'msid_test', 'default', mockStorage );
	assert.equal( readPreference( 'msid_test', mockStorage ), 'default' );

	// Throwing storage falls back to in-memory without throwing.
	const blockedStorage = {
		getItem: () => {
			throw new Error( 'SecurityError' );
		},
		setItem: () => {
			throw new Error( 'SecurityError' );
		},
		removeItem: () => {
			throw new Error( 'SecurityError' );
		},
	};

	assert.equal( writePreference( 'msid_blocked', 'sidenotes', blockedStorage ), false );
	assert.equal( readPreference( 'msid_blocked', blockedStorage ), 'sidenotes' );
	clearPreference( 'msid_blocked', blockedStorage );
	assert.equal( readPreference( 'msid_blocked', blockedStorage ), 'default' );
} );
