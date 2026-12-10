const VALID_AUTHOR_PLACEMENTS = [ 'footnotes', 'inline-end', 'inline-start' ];

/**
 * Normalizes the author-defined default placement attribute.
 *
 * @param {unknown} value Raw author placement value.
 * @return {'footnotes'|'inline-end'|'inline-start'} Normalized placement.
 */
export function normalizeAuthorPlacement( value ) {
	if (
		typeof value === 'string' &&
		VALID_AUTHOR_PLACEMENTS.includes( value )
	) {
		return value;
	}
	return 'footnotes';
}

/**
 * Resolves effective note placement from the author's setting, viewport width,
 * browser support, and unobstructed margin availability.
 *
 * Breakpoint rules:
 * - Below `breakpoints.tablet` (768px): always end-of-article footnotes.
 * - `>= breakpoints.tablet` (768px+): applies author's setting if CSS Anchor Positioning
 *   is supported and unobstructed space fits the configured margin side.
 *
 * @param {Object}  params                 Decision inputs.
 * @param {number}  params.viewportWidth   Current CSS viewport width in px.
 * @param {string}  params.authorPlacement Author placement setting.
 * @param {Object}  params.breakpoints     Breakpoint thresholds ({ tablet }).
 * @param {boolean} params.canEnd          Whether logical inline-end margin fits.
 * @param {boolean} params.canStart        Whether logical inline-start margin fits.
 * @param {boolean} params.supportsAnchors Whether required CSS anchor features are supported.
 * @return {Object} Resolved placement state.
 */
export function resolvePlacement( {
	viewportWidth,
	authorPlacement,
	breakpoints = { tablet: 768 },
	canEnd = false,
	canStart = false,
	supportsAnchors = true,
} ) {
	const tabletMin = Number( breakpoints?.tablet ) || 768;

	if ( ! supportsAnchors ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			reason: 'unsupported-css',
		};
	}

	if ( viewportWidth < tabletMin ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			reason: 'viewport-below-tablet',
		};
	}

	const authorDefault = normalizeAuthorPlacement( authorPlacement );

	if ( authorDefault === 'footnotes' ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			reason: 'author-default-footnotes',
		};
	}

	const authorFits = authorDefault === 'inline-end' ? canEnd : canStart;
	if ( ! authorFits ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			reason: 'insufficient-margin',
		};
	}

	return {
		active: true,
		side: authorDefault,
		mode: 'sidenotes',
		reason: 'active-sidenotes',
	};
}
