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
 * Resolves effective note placement and reader-control visibility across breakpoints.
 *
 * Breakpoint rules:
 * - Below `breakpoints.tablet` (768px): always footnotes; reader control hidden.
 * - `breakpoints.tablet` to `< breakpoints.desktop` (768-1023px): author's default if space fits; reader control hidden.
 * - `>= breakpoints.desktop` (1024px+): reader preference falling back to author's default; reader control shown when viable.
 *
 * Stored reader preferences are never mutated during automatic responsive fallbacks.
 *
 * @param {Object}  params                       Decision inputs.
 * @param {number}  params.viewportWidth         Current CSS viewport width in px.
 * @param {string}  params.authorPlacement       Author default placement.
 * @param {string}  params.readerPreference      Stored reader preference ('default', 'footnotes', 'sidenotes', 'inline-end', 'inline-start').
 * @param {Object}  params.breakpoints           Breakpoint thresholds ({ tablet, desktop }).
 * @param {boolean} params.canEnd                Whether logical inline-end margin fits.
 * @param {boolean} params.canStart              Whether logical inline-start margin fits.
 * @param {boolean} params.supportsAnchors       Whether required CSS anchor features are supported.
 * @param {boolean} params.allowReaderSideChoice Whether to expose the opposite-margin toggle when both margins fit.
 * @return {Object} Resolved placement state.
 */
export function resolvePlacement( {
	viewportWidth,
	authorPlacement,
	readerPreference = 'default',
	breakpoints = { tablet: 768, desktop: 1024 },
	canEnd = false,
	canStart = false,
	supportsAnchors = true,
	allowReaderSideChoice = true,
} ) {
	const tabletMin = Number( breakpoints?.tablet ) || 768;
	const desktopMin = Number( breakpoints?.desktop ) || 1024;

	if ( ! supportsAnchors ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			showControl: false,
			showSideSwitch: false,
			reason: 'unsupported-css',
		};
	}

	if ( viewportWidth < tabletMin ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			showControl: false,
			showSideSwitch: false,
			reason: 'viewport-below-tablet',
		};
	}

	const authorDefault = normalizeAuthorPlacement( authorPlacement );

	if ( viewportWidth < desktopMin ) {
		if ( authorDefault === 'footnotes' ) {
			return {
				active: false,
				side: null,
				mode: 'footnotes',
				showControl: false,
				showSideSwitch: false,
				reason: 'author-default-footnotes',
			};
		}

		const authorFits = authorDefault === 'inline-end' ? canEnd : canStart;
		if ( ! authorFits ) {
			return {
				active: false,
				side: null,
				mode: 'footnotes',
				showControl: false,
				showSideSwitch: false,
				reason: 'insufficient-margin',
			};
		}

		return {
			active: true,
			side: authorDefault,
			mode: 'sidenotes',
			showControl: false,
			showSideSwitch: false,
			reason: 'tablet-author-default',
		};
	}

	// Desktop (>= 1024px): reader preference overrides author default when sidenotes are viable.
	const anyMarginViable = Boolean( canEnd || canStart );
	let desiredTarget = authorDefault;

	if ( readerPreference === 'footnotes' ) {
		desiredTarget = 'footnotes';
	} else if ( readerPreference === 'inline-end' ) {
		desiredTarget = 'inline-end';
	} else if ( readerPreference === 'inline-start' ) {
		desiredTarget = 'inline-start';
	} else if ( readerPreference === 'sidenotes' ) {
		if ( authorDefault === 'inline-start' && canStart ) {
			desiredTarget = 'inline-start';
		} else if ( canEnd ) {
			desiredTarget = 'inline-end';
		} else if ( canStart ) {
			desiredTarget = 'inline-start';
		} else {
			desiredTarget = 'inline-end';
		}
	}

	if ( desiredTarget === 'footnotes' ) {
		return {
			active: false,
			side: null,
			mode: 'footnotes',
			showControl: anyMarginViable,
			showSideSwitch: false,
			reason:
				readerPreference === 'footnotes'
					? 'reader-footnotes'
					: 'author-default-footnotes',
		};
	}

	const desiredFits = desiredTarget === 'inline-end' ? canEnd : canStart;
	if ( ! desiredFits ) {
		// When a specific margin preference no longer fits this article, fall back to the
		// other viable margin without mutating stored preference so Sidenotes stays active.
		const fallbackSide =
			desiredTarget === 'inline-end' ? 'inline-start' : 'inline-end';
		const fallbackFits = fallbackSide === 'inline-end' ? canEnd : canStart;

		if (
			fallbackFits &&
			( readerPreference === 'inline-end' ||
				readerPreference === 'inline-start' )
		) {
			return {
				active: true,
				side: fallbackSide,
				mode: 'sidenotes',
				showControl: true,
				showSideSwitch: false,
				reason: 'active-sidenotes',
			};
		}

		return {
			active: false,
			side: null,
			mode: 'footnotes',
			showControl: anyMarginViable,
			showSideSwitch: false,
			reason: 'insufficient-margin',
		};
	}

	return {
		active: true,
		side: desiredTarget,
		mode: 'sidenotes',
		showControl: true,
		showSideSwitch: Boolean( allowReaderSideChoice && canEnd && canStart ),
		reason: 'active-sidenotes',
	};
}
