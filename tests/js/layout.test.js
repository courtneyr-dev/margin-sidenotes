'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );

test( 'layout helpers measure margins, obstructions, RTL offsets, overlaps, and clearance', async () => {
	const {
		computeMarginAvailability,
		computeNoteOffset,
		hasAnchorAlignmentDrift,
		hasVerticalOverlap,
		rectsIntersect,
		computeExtraBlockEnd,
	} = await import( '../../src/frontend/layout.js' );

	// 1. Block theme centered prose column inside 1440px viewport.
	const wideAvail = computeMarginAvailability( {
		columnRect: { left: 398, right: 1042 },
		clipRect: { left: 0, right: 1440 },
		obstructions: [],
		direction: 'ltr',
	} );
	assert.equal( wideAvail.logical[ 'inline-end' ].fits, true );
	assert.equal( wideAvail.logical[ 'inline-end' ].width, 280 );
	assert.equal( wideAvail.logical[ 'inline-start' ].fits, true );
	assert.equal( wideAvail.logical[ 'inline-start' ].width, 280 );

	// 2. Classic theme with right sidebar blocking right margin.
	const sidebarAvail = computeMarginAvailability( {
		columnRect: { left: 260, right: 920 },
		clipRect: { left: 0, right: 1440 },
		obstructions: [ { left: 952, right: 1252 } ],
		direction: 'ltr',
	} );
	assert.equal( sidebarAvail.logical[ 'inline-end' ].fits, false );
	assert.equal( sidebarAvail.logical[ 'inline-start' ].fits, true );

	// 3. RTL reverses logical-to-physical mapping.
	const rtlAvail = computeMarginAvailability( {
		columnRect: { left: 400, right: 1040 },
		clipRect: { left: 0, right: 1440 },
		obstructions: [ { left: 1070, right: 1360 } ], // blocks physical right
		direction: 'rtl',
	} );
	assert.equal( rtlAvail.logical[ 'inline-end' ].physicalSide, 'left' );
	assert.equal( rtlAvail.logical[ 'inline-end' ].fits, true );
	assert.equal( rtlAvail.logical[ 'inline-start' ].physicalSide, 'right' );
	assert.equal( rtlAvail.logical[ 'inline-start' ].fits, false );

	// 4. All 4 LTR/RTL x inline-end/inline-start offset computations.
	assert.deepEqual(
		computeNoteOffset( {
			columnRect: { left: 400, right: 1040 },
			containingRect: { left: 0, right: 1440 },
			side: 'inline-end',
			direction: 'ltr',
			marginGap: 28,
		} ),
		{ cssProperty: 'inset-inline-start', offsetPx: 1068 }
	);
	assert.deepEqual(
		computeNoteOffset( {
			columnRect: { left: 400, right: 1040 },
			containingRect: { left: 0, right: 1440 },
			side: 'inline-start',
			direction: 'ltr',
			marginGap: 28,
		} ),
		{ cssProperty: 'inset-inline-end', offsetPx: 1068 }
	);
	assert.deepEqual(
		computeNoteOffset( {
			columnRect: { left: 400, right: 1040 },
			containingRect: { left: 0, right: 1440 },
			side: 'inline-end',
			direction: 'rtl',
			marginGap: 28,
		} ),
		{ cssProperty: 'inset-inline-start', offsetPx: 1068 }
	);
	assert.deepEqual(
		computeNoteOffset( {
			columnRect: { left: 400, right: 1040 },
			containingRect: { left: 0, right: 1440 },
			side: 'inline-start',
			direction: 'rtl',
			marginGap: 28,
		} ),
		{ cssProperty: 'inset-inline-end', offsetPx: 1068 }
	);

	// 5. Overlap detection and bottom clearance.
	assert.equal(
		hasVerticalOverlap( [
			{ top: 100, bottom: 180 },
			{ top: 140, bottom: 220 },
		] ),
		true
	);
	assert.equal(
		hasVerticalOverlap( [
			{ top: 100, bottom: 180 },
			{ top: 196, bottom: 260 },
		] ),
		false
	);
	assert.equal(
		rectsIntersect(
			{ left: 100, right: 300, top: 100, bottom: 200 },
			{ left: 250, right: 400, top: 150, bottom: 250 }
		),
		true
	);
	assert.equal( computeExtraBlockEnd( 1120, 1000, 16 ), 136 );
	assert.equal( computeExtraBlockEnd( 900, 1000, 16 ), 0 );

	// 6. Anchor vertical alignment drift detection.
	assert.equal(
		hasAnchorAlignmentDrift(
			{ top: 102, height: 48 },
			{ top: 102, height: 18 }
		),
		false
	);
	assert.equal(
		hasAnchorAlignmentDrift(
			{ top: 120, height: 48 },
			{ top: 102, height: 18 },
			24
		),
		false
	);
	assert.equal(
		hasAnchorAlignmentDrift(
			{ top: 606, height: 48 },
			{ top: 64, height: 18 },
			24
		),
		true
	);
	assert.equal(
		hasAnchorAlignmentDrift(
			{ top: 606, height: 0 },
			{ top: 64, height: 18 },
			24
		),
		false
	);
	assert.equal( hasAnchorAlignmentDrift( null, { top: 64, height: 18 } ), false );
} );
