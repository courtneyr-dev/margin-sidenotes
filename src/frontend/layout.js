/**
 * Computes physical left/right unobstructed space for sidenotes given text column,
 * viewport/clipping bounds, and obstructing elements (such as theme sidebars).
 *
 * @param {Object} params              Layout inputs.
 * @param {Object} params.columnRect   Text column bounds `{ left, right }`.
 * @param {Object} params.clipRect     Viewport and overflow-clip bounds `{ left, right }`.
 * @param {Array}  params.obstructions Array of `{ left, right }` rects overlapping the article vertically.
 * @param {string} params.direction    Computed CSS writing direction (`'ltr'` or `'rtl'`).
 * @param {Object} params.layoutConfig Spacing config `{ minNoteWidth, maxNoteWidth, marginGap, outerPadding }`.
 * @return {Object} Availability and dimensions for both logical sides.
 */
export function computeMarginAvailability( {
	columnRect,
	clipRect,
	obstructions = [],
	direction = 'ltr',
	layoutConfig = {
		minNoteWidth: 184,
		maxNoteWidth: 280,
		marginGap: 28,
		outerPadding: 16,
	},
} ) {
	const minNoteWidth = Number( layoutConfig.minNoteWidth ) || 184;
	const maxNoteWidth = Number( layoutConfig.maxNoteWidth ) || 280;
	const marginGap = Number( layoutConfig.marginGap ) || 28;
	const outerPadding =
		layoutConfig.outerPadding !== undefined
			? Number( layoutConfig.outerPadding )
			: 16;

	let effectiveLeft = clipRect.left;
	let effectiveRight = clipRect.right;

	for ( const box of obstructions ) {
		if (
			! box ||
			typeof box.left !== 'number' ||
			typeof box.right !== 'number'
		) {
			continue;
		}
		// Ignore boxes that have zero width.
		if ( box.right <= box.left ) {
			continue;
		}
		// Obstruction sits strictly or predominantly to the right of the prose column.
		if ( box.left >= columnRect.right - 2 ) {
			effectiveRight = Math.min( effectiveRight, box.left );
		}
		// Obstruction sits strictly or predominantly to the left of the prose column.
		if ( box.right <= columnRect.left + 2 ) {
			effectiveLeft = Math.max( effectiveLeft, box.right );
		}
	}

	const rightAvailable = Math.max( 0, effectiveRight - columnRect.right );
	const leftAvailable = Math.max( 0, columnRect.left - effectiveLeft );
	const requiredSpace = minNoteWidth + marginGap + outerPadding;

	const calcWidth = ( available ) => {
		if ( available < requiredSpace ) {
			return 0;
		}
		return Math.min(
			maxNoteWidth,
			Math.floor( available - marginGap - outerPadding )
		);
	};

	const rightWidth = calcWidth( rightAvailable );
	const leftWidth = calcWidth( leftAvailable );

	const isRtl = direction === 'rtl';

	return {
		physical: {
			right: {
				available: rightAvailable,
				fits: rightWidth >= minNoteWidth,
				width: rightWidth,
			},
			left: {
				available: leftAvailable,
				fits: leftWidth >= minNoteWidth,
				width: leftWidth,
			},
		},
		logical: {
			'inline-end': isRtl
				? {
						physicalSide: 'left',
						available: leftAvailable,
						fits: leftWidth >= minNoteWidth,
						width: leftWidth,
					}
				: {
						physicalSide: 'right',
						available: rightAvailable,
						fits: rightWidth >= minNoteWidth,
						width: rightWidth,
					},
			'inline-start': isRtl
				? {
						physicalSide: 'right',
						available: rightAvailable,
						fits: rightWidth >= minNoteWidth,
						width: rightWidth,
					}
				: {
						physicalSide: 'left',
						available: leftAvailable,
						fits: leftWidth >= minNoteWidth,
						width: leftWidth,
					},
		},
	};
}

/**
 * Computes the logical inline offset (`--msid-note-inline-offset`) relative to
 * the sidenote's containing block so the note sits cleanly outside the prose column.
 *
 * @param {Object} params                Inputs.
 * @param {Object} params.columnRect     Prose column `{ left, right }`.
 * @param {Object} params.containingRect Containing block `{ left, right }`.
 * @param {string} params.side           Logical placement (`'inline-end'` or `'inline-start'`).
 * @param {string} params.direction      Computed direction (`'ltr'` or `'rtl'`).
 * @param {number} params.marginGap      Gap between text column and sidenote box.
 * @return {Object} `{ cssProperty, offsetPx }`.
 */
export function computeNoteOffset( {
	columnRect,
	containingRect,
	side,
	direction = 'ltr',
	marginGap = 28,
} ) {
	const isRtl = direction === 'rtl';
	const useEndInset = side === 'inline-start';

	// Determine distance from the containing block's matching inline edge.
	if ( ! isRtl && side === 'inline-end' ) {
		return {
			cssProperty: 'inset-inline-start',
			offsetPx: Math.round(
				columnRect.right - containingRect.left + marginGap
			),
		};
	}

	if ( ! isRtl && side === 'inline-start' ) {
		return {
			cssProperty: 'inset-inline-end',
			offsetPx: Math.round(
				containingRect.right - columnRect.left + marginGap
			),
		};
	}

	if ( isRtl && side === 'inline-end' ) {
		return {
			cssProperty: 'inset-inline-start',
			offsetPx: Math.round(
				containingRect.right - columnRect.left + marginGap
			),
		};
	}

	return {
		cssProperty: useEndInset ? 'inset-inline-end' : 'inset-inline-start',
		offsetPx: Math.round(
			columnRect.right - containingRect.left + marginGap
		),
	};
}

/**
 * Checks whether any consecutive sidenotes overlap vertically (for example due to
 * pre-26.5 WebKit anchor chaining bugs or unresolvable constraints).
 *
 * @param {Array<{top:number, bottom:number}>} rects     Client bounding rects in DOM order.
 * @param {number}                             tolerance Overlap tolerance in px.
 * @return {boolean} True when any two notes overlap vertically.
 */
export function hasVerticalOverlap( rects, tolerance = 1 ) {
	if ( ! Array.isArray( rects ) || rects.length < 2 ) {
		return false;
	}

	const sorted = [ ...rects ].sort( ( a, b ) => a.top - b.top );
	for ( let i = 1; i < sorted.length; i++ ) {
		if ( sorted[ i ].top < sorted[ i - 1 ].bottom - tolerance ) {
			return true;
		}
	}

	return false;
}

/**
 * Checks whether an anchored sidenote diverged vertically from its citation anchor,
 * indicating an unresolved CSS anchor (for example across containing blocks).
 *
 * @param {Object|null} noteRect  First sidenote bounding rect (`top`, `height`).
 * @param {Object|null} refRect   Paired citation reference bounding rect (`top`, `height`).
 * @param {number}      tolerance Allowed vertical delta in px (accounts for sub-line height).
 * @return {boolean} True when the note failed to align near its citation anchor.
 */
export function hasAnchorAlignmentDrift( noteRect, refRect, tolerance = 24 ) {
	if (
		! noteRect ||
		! refRect ||
		typeof noteRect.top !== 'number' ||
		typeof refRect.top !== 'number' ||
		typeof noteRect.height !== 'number' ||
		typeof refRect.height !== 'number' ||
		noteRect.height <= 0 ||
		refRect.height <= 0
	) {
		return false;
	}

	return Math.abs( noteRect.top - refRect.top ) > tolerance;
}

/**
 * Checks whether two 2D rectangles intersect past a small tolerance.
 *
 * @param {Object} a         First rectangle (`left`, `right`, `top`, `bottom`).
 * @param {Object} b         Second rectangle (`left`, `right`, `top`, `bottom`).
 * @param {number} tolerance Edge tolerance in px.
 * @return {boolean} True if rectangles intersect.
 */
export function rectsIntersect( a, b, tolerance = 1 ) {
	return (
		a.left < b.right - tolerance &&
		a.right > b.left + tolerance &&
		a.top < b.bottom - tolerance &&
		a.bottom > b.top + tolerance
	);
}

/**
 * Computes extra block-end padding required so end-of-article sidenotes do not
 * extend into comments, post navigation, or theme footers.
 *
 * @param {number} maxNoteBottom       Greatest `bottom` coordinate across active sidenotes.
 * @param {number} baseContainerBottom Natural `bottom` of the scope container without extra padding.
 * @param {number} noteGap             Minimum breathing space below the final note.
 * @return {number} Non-negative pixel padding for `--msid-extra-block-end`.
 */
export function computeExtraBlockEnd(
	maxNoteBottom,
	baseContainerBottom,
	noteGap = 16
) {
	if (
		typeof maxNoteBottom !== 'number' ||
		typeof baseContainerBottom !== 'number' ||
		Number.isNaN( maxNoteBottom ) ||
		Number.isNaN( baseContainerBottom )
	) {
		return 0;
	}

	return Math.max(
		0,
		Math.ceil( maxNoteBottom - baseContainerBottom + noteGap )
	);
}
