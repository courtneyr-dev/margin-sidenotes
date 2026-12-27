import {
	computeExtraBlockEnd,
	computeMarginAvailability,
	computeNoteOffset,
	hasAnchorAlignmentDrift,
	hasVerticalOverlap,
	rectsIntersect,
} from './layout';
import { normalizeAuthorPlacement, resolvePlacement } from './placement';
import './style.css';

const DEFAULT_CONFIG = {
	breakpoints: {
		tablet: 768,
	},
	layout: {
		minNoteWidth: 184,
		maxNoteWidth: 280,
		marginGap: 28,
		outerPadding: 16,
		noteGap: 16,
	},
};

// How often a list may try again after an overlap, for as long as the page is open.
const MAX_COLLISION_RETRIES = 10;

const controllers = new WeakMap();
const activeControllers = new Set();
const knownObstructionElements = new Set();

/**
 * Checks browser support for CSS Anchor Positioning features used by this plugin.
 *
 * @return {boolean} True when CSS anchor positioning is supported natively.
 */
export function supportsAnchorPositioning() {
	if ( typeof CSS === 'undefined' || typeof CSS.supports !== 'function' ) {
		return false;
	}

	return (
		CSS.supports( 'anchor-name', '--msid-a' ) &&
		CSS.supports( 'position-anchor', '--msid-a' ) &&
		CSS.supports(
			'top',
			'max(anchor(top), anchor(--msid-a bottom, 0px) + 1px)'
		)
	);
}

/**
 * Reads runtime configuration emitted by PHP with safe defaults.
 *
 * @return {Object} Merged configuration object.
 */
function getConfig() {
	const raw =
		typeof window !== 'undefined' && window.msidConfig
			? window.msidConfig
			: {};

	return {
		breakpoints: {
			...DEFAULT_CONFIG.breakpoints,
			...( raw.breakpoints || {} ),
		},
		layout: {
			...DEFAULT_CONFIG.layout,
			...( raw.layout || {} ),
		},
	};
}

/**
 * Escapes arbitrary strings for CSS attribute selectors cleanly across environments.
 *
 * @param {string} value Raw identifier.
 * @return {string} Escaped selector value.
 */
function escapeSelectorValue( value ) {
	if ( typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ) {
		return CSS.escape( String( value ) );
	}
	return String( value ).replace( /([^\w-])/g, '\\$1' );
}

/**
 * Finds the lowest common ancestor of the footnotes block and its references.
 *
 * @param {HTMLOListElement} list Footnotes list element.
 * @return {HTMLElement} Scope root element.
 */
function findScopeRoot( list ) {
	const notes = Array.from( list.children ).filter(
		( el ) => el.tagName === 'LI' && el.id
	);

	// Prefer the closest article/entry-content container that also holds references.
	let candidate = list.parentElement;
	const fallback =
		list.closest(
			'article, main, .wp-block-post-content, .entry-content, .site-main'
		) ||
		list.parentElement ||
		document.body;

	const localContainer =
		list.closest(
			'article, .wp-block-post, .wp-block-post-content, .entry-content'
		) || document;

	let firstRef = null;
	for ( const note of notes ) {
		const selector = `[data-fn="${ escapeSelectorValue( note.id ) }"]`;
		const localMatch = localContainer.querySelector( selector );
		if ( localMatch ) {
			firstRef = localMatch;
			break;
		}

		const docMatches = Array.from( document.querySelectorAll( selector ) );
		const unclaimed = docMatches.find( ( ref ) => {
			const existingScope = ref.closest( '.msid-scope' );
			return ! existingScope || existingScope.contains( list );
		} );
		if ( unclaimed ) {
			firstRef = unclaimed;
			break;
		}
	}

	if ( firstRef ) {
		let walker = list.parentElement;
		while ( walker && walker !== document.body ) {
			if ( walker.contains( firstRef ) ) {
				candidate = walker;
				break;
			}
			walker = walker.parentElement;
		}
	}

	if ( ! candidate || candidate === document.body ) {
		candidate = fallback;
	}

	// Ensure references aren't outside the selected container while avoiding body chrome when main wraps both.
	if ( firstRef && ! candidate.contains( firstRef ) ) {
		const mainAncestor = list.closest( 'main, .wp-site-blocks' );
		candidate =
			mainAncestor && mainAncestor.contains( firstRef )
				? mainAncestor
				: document.body;
	}

	return candidate;
}

/**
 * Collects primary paired footnote references corresponding to the list's notes.
 *
 * @param {HTMLElement}      scope Scope root element.
 * @param {HTMLOListElement} list  Footnotes `<ol>` element.
 * @return {Array<Element>} Paired primary reference elements.
 */
function findPairedRefs( scope, list ) {
	const refs = [];
	const notes = Array.from( list.children ).filter(
		( el ) => el.tagName === 'LI' && el.hasAttribute( 'data-msid-anchor' )
	);

	notes.forEach( ( li ) => {
		const anchorName = li.getAttribute( 'data-msid-anchor' );
		if ( ! anchorName ) {
			return;
		}
		const ref = scope.querySelector(
			`[data-msid-ref][data-msid-anchor="${ escapeSelectorValue(
				anchorName
			) }"]`
		);
		if ( ref ) {
			refs.push( ref );
		}
	} );

	return refs;
}

/**
 * Pairs any unannotated footnote references and list items inside a scope.
 * Handles cases where core/footnotes resides outside `the_content` in FSE templates.
 *
 * @param {HTMLElement}      scope Scope root element.
 * @param {HTMLOListElement} list  Footnotes `<ol>` element.
 */
function ensureAnchorPairs( scope, list ) {
	const postId = list.getAttribute( 'data-msid-post-id' ) || '0';
	const instance = list.getAttribute( 'data-msid-instance' ) || '1';
	const notes = Array.from( list.children ).filter(
		( el ) => el.tagName === 'LI' && el.id
	);

	const seenRefs = new Set();

	notes.forEach( ( li, index ) => {
		let anchorName = li.getAttribute( 'data-msid-anchor' );
		if ( ! anchorName ) {
			anchorName = `--msid-r-${ postId }-${ instance }-js-${ index + 1 }`;
			li.setAttribute( 'data-msid-anchor', anchorName );
			li.style.setProperty( '--msid-anchor', anchorName );
		}

		const escapedId = escapeSelectorValue( li.id );
		const matchingRefs = Array.from(
			scope.querySelectorAll(
				`sup.fn[data-fn="${ escapedId }"], a.fn[data-fn="${ escapedId }"]`
			)
		);

		matchingRefs.forEach( ( ref ) => {
			ref.setAttribute( 'data-msid-anchor', anchorName );

			if ( ! seenRefs.has( li.id ) ) {
				seenRefs.add( li.id );
				ref.setAttribute( 'data-msid-ref', '1' );
				ref.removeAttribute( 'data-msid-ref-duplicate' );
				ref.style.setProperty( '--msid-anchor', anchorName );
			} else {
				ref.removeAttribute( 'data-msid-ref' );
				ref.setAttribute( 'data-msid-ref-duplicate', '1' );
				ref.style.removeProperty( '--msid-anchor' );
			}
		} );
	} );
}

/**
 * Measures the standard prose column bounds inside the scope container.
 *
 * @param {HTMLElement}      scope Scope element.
 * @param {HTMLOListElement} list  Footnotes list element.
 * @return {{ left: number, right: number } | null} Column bounds or null.
 */
function measureProseColumnBounds( scope, list ) {
	const proseBlocks = new Set();

	const isInsideWideChild = ( block ) => {
		const wideAncestor = block.closest( '.alignwide, .alignfull' );
		return (
			Boolean( wideAncestor ) &&
			wideAncestor !== scope &&
			scope.contains( wideAncestor )
		);
	};

	// 1. Blocks directly containing footnote references.
	const refs = scope.querySelectorAll(
		'[data-msid-ref], sup.fn[data-fn], a.fn[data-fn]'
	);
	refs.forEach( ( ref ) => {
		const block = ref.closest(
			'p, li, blockquote, dd, h1, h2, h3, h4, h5, h6, figcaption'
		);
		if (
			block &&
			scope.contains( block ) &&
			! list.contains( block ) &&
			! isInsideWideChild( block )
		) {
			proseBlocks.add( block );
		}
	} );

	// 2. Fallback to standard flow paragraphs/headings if refs are inline or sparse.
	if ( proseBlocks.size === 0 ) {
		scope
			.querySelectorAll( 'p, h1, h2, h3, h4, h5, h6, blockquote' )
			.forEach( ( el ) => {
				if ( ! list.contains( el ) && ! isInsideWideChild( el ) ) {
					proseBlocks.add( el );
				}
			} );
	}

	let left = Infinity;
	let right = -Infinity;

	proseBlocks.forEach( ( block ) => {
		const rect = block.getBoundingClientRect();
		if ( rect.width > 0 && rect.height > 0 ) {
			left = Math.min( left, rect.left );
			right = Math.max( right, rect.right );
		}
	} );

	if ( ! Number.isFinite( left ) || ! Number.isFinite( right ) ) {
		const scopeRect = scope.getBoundingClientRect();
		if ( scopeRect.width <= 0 ) {
			return null;
		}
		return { left: scopeRect.left, right: scopeRect.right };
	}

	return { left, right };
}

/**
 * Computes the horizontal clipping bounds imposed by the viewport and overflow ancestors.
 *
 * @param {HTMLElement} list Footnotes list element.
 * @return {{ left: number, right: number }} Clipping rectangle.
 */
function computeClippingBounds( list ) {
	let left = 0;
	let right = document.documentElement.clientWidth;

	let current = list.parentElement;
	while ( current && current !== document.documentElement ) {
		const style = window.getComputedStyle( current );
		const clipsOverflow =
			style.overflowX === 'hidden' ||
			style.overflowX === 'clip' ||
			style.overflowX === 'auto' ||
			style.overflowX === 'scroll';
		const clipsContain =
			style.contain.includes( 'paint' ) ||
			style.contain.includes( 'strict' ) ||
			style.contain.includes( 'content' );

		if ( clipsOverflow || clipsContain ) {
			const rect = current.getBoundingClientRect();
			left = Math.max( left, rect.left );
			right = Math.min( right, rect.right );
		}

		current = current.parentElement;
	}

	return { left, right };
}

/**
 * Collects sibling/sidebar and fixed/sticky elements that overlap the article or side margins.
 *
 * @param {HTMLElement}      scope      Scope root element.
 * @param {Object|null}      columnRect Measured prose column bounds.
 * @param {HTMLOListElement} list       Footnotes list element.
 * @return {{ obstructions: Array<Object>, fixed: Set<Element>, hasSticky: boolean }} Obstruction rects and sticky indicator.
 */
function collectObstructions( scope, columnRect, list ) {
	for ( const trackedEl of knownObstructionElements ) {
		if ( ! trackedEl.isConnected ) {
			knownObstructionElements.delete( trackedEl );
		}
	}

	const scopeRect = scope.getBoundingClientRect();
	const obstructions = [];
	const fixed = new Set();
	const seenElements = new Set();
	let hasSticky = false;

	let child = scope;
	let parent = scope.parentElement;

	while ( parent && parent !== document.documentElement ) {
		Array.from( parent.children ).forEach( ( sibling ) => {
			if ( sibling === child ) {
				return;
			}
			const style = window.getComputedStyle( sibling );
			if ( style.display === 'none' || style.visibility === 'hidden' ) {
				return;
			}
			const rect = sibling.getBoundingClientRect();
			if ( rect.width <= 0 || rect.height <= 0 ) {
				return;
			}
			seenElements.add( sibling );
			if ( style.position === 'fixed' ) {
				fixed.add( sibling );
				knownObstructionElements.add( sibling );
				return;
			}
			// Check vertical overlap with the article scope.
			if ( rect.bottom > scopeRect.top && rect.top < scopeRect.bottom ) {
				knownObstructionElements.add( sibling );
				obstructions.push( { left: rect.left, right: rect.right } );
			}
		} );

		child = parent;
		parent = parent.parentElement;
	}

	// Also account for wide blocks inside the scope itself that could intersect a side margin.
	scope
		.querySelectorAll( '.alignwide, .alignfull, figure, table, pre' )
		.forEach( ( wideEl ) => {
			if ( window.getComputedStyle( wideEl ).position === 'fixed' ) {
				return;
			}
			seenElements.add( wideEl );
			const rect = wideEl.getBoundingClientRect();
			if ( rect.width > 0 && rect.height > 0 ) {
				knownObstructionElements.add( wideEl );
				obstructions.push( {
					left: rect.left,
					right: rect.right,
					top: rect.top,
					bottom: rect.bottom,
					isInternalWide: true,
				} );
			}
		} );

	// Detect fixed corner widgets (even nested under footer/header) and sticky side/content blocks.
	if ( columnRect && document.body ) {
		document.body
			.querySelectorAll(
				'aside, nav, div, section, header, figure, button, a, iframe, table, pre, .alignwide, .alignfull'
			)
			.forEach( ( el ) => {
				if (
					seenElements.has( el ) ||
					el === scope ||
					list.contains( el ) ||
					el.closest( '#wpadminbar' )
				) {
					return;
				}

				const style = window.getComputedStyle( el );
				if (
					style.display === 'none' ||
					style.visibility === 'hidden' ||
					( style.position !== 'fixed' &&
						style.position !== 'sticky' )
				) {
					return;
				}

				const rect = el.getBoundingClientRect();
				if ( rect.width <= 0 || rect.height <= 0 ) {
					return;
				}

				if ( style.position === 'fixed' ) {
					fixed.add( el );
					knownObstructionElements.add( el );
					return;
				}

				if (
					rect.left < columnRect.left - 2 &&
					rect.right > columnRect.right + 2
				) {
					return;
				}

				hasSticky = true;
				if (
					rect.bottom > scopeRect.top &&
					rect.top < scopeRect.bottom
				) {
					seenElements.add( el );
					if ( scope.contains( el ) ) {
						knownObstructionElements.add( el );
						obstructions.push( {
							left: rect.left,
							right: rect.right,
							top: rect.top,
							bottom: rect.bottom,
							isInternalWide: true,
						} );
					} else if (
						rect.left >= columnRect.right - 2 ||
						rect.right <= columnRect.left + 2
					) {
						knownObstructionElements.add( el );
						obstructions.push( {
							left: rect.left,
							right: rect.right,
						} );
					}
				}
			} );
	}

	return { obstructions, fixed, hasSticky };
}

/**
 * Finds the nearest containing block element when `scope` has `position: relative`.
 *
 * @param {HTMLOListElement} list  Footnotes list element.
 * @param {HTMLElement}      scope Scope root element.
 * @return {HTMLElement} Containing block element.
 */
function findContainingBlock( list, scope ) {
	let current = list.parentElement;
	while ( current && current !== scope && current !== document.body ) {
		const style = window.getComputedStyle( current );
		const isPositioned = style.position !== 'static';
		const isTransformed =
			style.transform !== 'none' ||
			style.filter !== 'none' ||
			style.perspective !== 'none' ||
			style.contain.includes( 'layout' ) ||
			style.contain.includes( 'paint' ) ||
			style.contain.includes( 'strict' );
		if ( isPositioned || isTransformed ) {
			return current;
		}
		current = current.parentElement;
	}

	return scope;
}

/**
 * Checks whether an element resides inside a closed `<details>` panel (excluding its `<summary>`).
 *
 * @param {Element} el Candidate element.
 * @return {boolean} True when hidden inside closed disclosure content.
 */
function isInsideClosedDetails( el ) {
	let current = el;
	while ( current && current !== document.documentElement ) {
		const closedDetails = current.closest( 'details:not([open])' );
		if ( ! closedDetails ) {
			return false;
		}
		const summary = Array.from( closedDetails.children ).find(
			( child ) => child.tagName === 'SUMMARY'
		);
		if (
			summary &&
			( current === summary || summary.contains( current ) )
		) {
			current = closedDetails.parentElement;
			continue;
		}
		return true;
	}
	return false;
}

/**
 * Checks whether a DOM element is currently visible in layout.
 *
 * @param {Element|null} el Candidate element.
 * @return {boolean} True when visible.
 */
function isElementVisible( el ) {
	if ( ! el || ! el.isConnected || isInsideClosedDetails( el ) ) {
		return false;
	}
	const style = window.getComputedStyle( el );
	if ( style.display === 'none' || style.visibility === 'hidden' ) {
		return false;
	}
	if ( style.display === 'contents' ) {
		return true;
	}
	if ( typeof el.checkVisibility === 'function' ) {
		if (
			! el.checkVisibility( {
				checkOpacity: false,
				checkVisibilityCSS: true,
			} )
		) {
			return false;
		}
	}
	const rect = el.getBoundingClientRect();
	return rect.width > 0 || rect.height > 0;
}

/**
 * Resolves the effective CSS `--msid-note-gap` value in pixels for trailing article clearance.
 *
 * @param {HTMLElement} scope      Scope root element.
 * @param {number}      fallbackPx Configured pixel fallback.
 * @return {number} Effective note gap in pixels.
 */
function resolveEffectiveNoteGap( scope, fallbackPx ) {
	const rawGap = window
		.getComputedStyle( scope )
		.getPropertyValue( '--msid-note-gap' )
		.trim();
	if ( ! rawGap ) {
		return fallbackPx;
	}
	const pxMatch = /^(-?\d+(?:\.\d+)?)px$/i.exec( rawGap );
	if ( pxMatch ) {
		return Math.max( 0, parseFloat( pxMatch[ 1 ] ) );
	}
	const remMatch = /^(-?\d+(?:\.\d+)?)rem$/i.exec( rawGap );
	if ( remMatch ) {
		const rootFontSize =
			parseFloat(
				window.getComputedStyle( document.documentElement ).fontSize
			) || 16;
		return Math.max( 0, parseFloat( remMatch[ 1 ] ) * rootFontSize );
	}
	return fallbackPx;
}

/**
 * Checks whether any active sidenote overlaps rendered text or media inside the scope outside the list.
 *
 * @param {HTMLElement}      scope     Scope root element.
 * @param {HTMLOListElement} list      Footnotes `<ol>` element.
 * @param {Array<Object>}    noteRects Placed sidenote bounding rects.
 * @return {boolean} True when any placed sidenote overlaps rendered content.
 */
function hasRenderedContentOverlap( scope, list, noteRects ) {
	if ( noteRects.length === 0 ) {
		return false;
	}

	const mediaAndBlockElements = scope.querySelectorAll(
		'img, svg, video, canvas, iframe, table, pre, hr, input, select, textarea, button'
	);
	for ( const el of mediaAndBlockElements ) {
		if (
			el === list ||
			list.contains( el ) ||
			el.closest( '#wpadminbar' ) ||
			! isElementVisible( el )
		) {
			continue;
		}
		const rect = el.getBoundingClientRect();
		if ( rect.width <= 0 || rect.height <= 0 ) {
			continue;
		}
		if (
			noteRects.some( ( noteRect ) =>
				rectsIntersect( noteRect, rect, 2 )
			)
		) {
			return true;
		}
	}

	const envelope = noteRects.reduce(
		( acc, rect ) => ( {
			left: Math.min( acc.left, rect.left ),
			right: Math.max( acc.right, rect.right ),
			top: Math.min( acc.top, rect.top ),
			bottom: Math.max( acc.bottom, rect.bottom ),
		} ),
		{
			left: Infinity,
			right: -Infinity,
			top: Infinity,
			bottom: -Infinity,
		}
	);

	const walker = document.createTreeWalker(
		scope,
		window.NodeFilter.SHOW_TEXT
	);
	const range = document.createRange();
	let textNode = walker.nextNode();
	while ( textNode ) {
		const parent = textNode.parentElement;
		if (
			! parent ||
			! textNode.nodeValue ||
			! textNode.nodeValue.trim() ||
			parent === list ||
			list.contains( parent ) ||
			parent.closest( '#wpadminbar' ) ||
			parent.tagName === 'SCRIPT' ||
			parent.tagName === 'STYLE' ||
			parent.tagName === 'NOSCRIPT' ||
			parent.tagName === 'TEMPLATE' ||
			! isElementVisible( parent )
		) {
			textNode = walker.nextNode();
			continue;
		}

		const parentStyle = window.getComputedStyle( parent );
		if ( parentStyle.display !== 'contents' ) {
			const parentRect = parent.getBoundingClientRect();
			const isVisuallyClipped =
				parentStyle.overflow === 'hidden' &&
				( parentRect.width <= 2 || parentRect.height <= 2 );
			if (
				isVisuallyClipped ||
				parentRect.width <= 0 ||
				parentRect.height <= 0 ||
				! rectsIntersect( envelope, parentRect, 2 )
			) {
				textNode = walker.nextNode();
				continue;
			}
		}

		range.selectNodeContents( textNode );
		const clientRects = range.getClientRects();
		for ( let i = 0; i < clientRects.length; i++ ) {
			const rect = clientRects[ i ];
			if ( rect.width <= 0 || rect.height <= 0 ) {
				continue;
			}
			if (
				noteRects.some( ( noteRect ) =>
					rectsIntersect( noteRect, rect, 2 )
				)
			) {
				return true;
			}
		}

		textNode = walker.nextNode();
	}

	return false;
}

/**
 * Builds and manages a single footnotes instance's responsive sidenote state.
 */
class SidenotesController {
	/**
	 * @param {HTMLOListElement} list   Target `ol.wp-block-footnotes`.
	 * @param {Object}           config Plugin runtime configuration.
	 */
	constructor( list, config ) {
		this.list = list;
		this.config = config;
		this.scope = findScopeRoot( list );
		this.authorPlacement = normalizeAuthorPlacement(
			list.getAttribute( 'data-msid-author-placement' )
		);
		this.supportsAnchors = supportsAnchorPositioning();
		this.anchorFailureReason = null;
		this.collisionCount = 0;
		this.collisionRetries = 0;
		this.postLayoutFrame = 0;
		this.evalScheduled = false;
		this.fixedWidgets = new Set();
		this.blockedNotes = null;
		this.scrollScheduled = false;
		this.hasStickyCandidates = false;
		this.destroyed = false;
		this.appliedExtraBlockEnd = 0;
		this.ignoreNextInternalResize = false;
		this.baselineScrollWidth = document.documentElement.clientWidth;

		this.basePaddingBlockEnd =
			parseFloat(
				window.getComputedStyle( this.scope ).paddingBlockEnd
			) || 0;
		this.scope.style.setProperty(
			'--msid-base-padding-block-end',
			`${ this.basePaddingBlockEnd }px`
		);
		this.scope.classList.add( 'msid-scope' );
		ensureAnchorPairs( this.scope, this.list );

		this.bindEvents();
		this.evaluate();
	}

	/**
	 * Attaches resize, font-loading, mutation, and paired hover/focus listeners.
	 */
	bindEvents() {
		this.onResize = () => {
			this.ignoreNextInternalResize = false;
			this.scheduleEvaluate();
		};
		window.addEventListener( 'resize', this.onResize, { passive: true } );
		window.addEventListener( 'orientationchange', this.onResize, {
			passive: true,
		} );
		this.onScroll = () => {
			if (
				( ! this.hasStickyCandidates && ! this.fixedWidgets.size ) ||
				this.destroyed ||
				this.scrollScheduled
			) {
				return;
			}
			this.scrollScheduled = true;
			window.requestAnimationFrame( () => {
				this.scrollScheduled = false;
				this.checkScrollObstructions();
			} );
		};
		window.addEventListener( 'scroll', this.onScroll, { passive: true } );

		if ( typeof ResizeObserver === 'function' ) {
			this.resizeObserver = new ResizeObserver( ( entries ) => {
				if (
					this.ignoreNextInternalResize &&
					entries.length > 0 &&
					entries.every(
						( entry ) =>
							entry.target === this.scope ||
							entry.target === this.list ||
							entry.target === document.documentElement ||
							entry.target.parentElement === this.list
					)
				) {
					this.ignoreNextInternalResize = false;
					return;
				}
				this.ignoreNextInternalResize = false;
				this.scheduleEvaluate();
			} );
			this.resizeObserver.observe( this.scope );
			this.resizeObserver.observe( document.documentElement );
			this.resizeObserver.observe( this.list );
			Array.from( this.list.children ).forEach( ( child ) => {
				if (
					child.tagName === 'LI' &&
					child.hasAttribute( 'data-msid-anchor' )
				) {
					this.resizeObserver.observe( child );
				}
			} );
		}

		if ( document.fonts && document.fonts.ready ) {
			document.fonts.ready.then( () => {
				if ( ! this.destroyed ) {
					this.scheduleEvaluate();
				}
			} );
		}

		// Paired hover and keyboard focus highlighting between refs and sidenotes.
		this.onHighlightStart = ( event ) => {
			const target =
				event.target instanceof Element
					? event.target.closest( '[data-msid-anchor]' )
					: null;
			if ( ! target || ! this.scope.contains( target ) ) {
				return;
			}
			const anchor = target.getAttribute( 'data-msid-anchor' );
			if ( anchor ) {
				this.setHighlightedAnchor( anchor, true );
			}
		};

		this.onHighlightEnd = ( event ) => {
			const target =
				event.target instanceof Element
					? event.target.closest( '[data-msid-anchor]' )
					: null;
			if ( ! target || ! this.scope.contains( target ) ) {
				return;
			}
			if (
				event.relatedTarget instanceof Element &&
				target.contains( event.relatedTarget )
			) {
				return;
			}
			const anchor = target.getAttribute( 'data-msid-anchor' );
			if ( anchor ) {
				this.setHighlightedAnchor( anchor, false );
			}
		};

		this.onMediaLoad = () => {
			this.ignoreNextInternalResize = false;
			this.scheduleEvaluate();
		};
		this.list.addEventListener( 'load', this.onMediaLoad, true );

		this.onToggle = () => {
			this.ignoreNextInternalResize = false;
			this.scheduleEvaluate();
		};
		this.scope.addEventListener( 'toggle', this.onToggle, true );

		this.scope.addEventListener(
			'pointerenter',
			this.onHighlightStart,
			true
		);
		this.scope.addEventListener(
			'pointerleave',
			this.onHighlightEnd,
			true
		);
		this.scope.addEventListener( 'focusin', this.onHighlightStart );
		this.scope.addEventListener( 'focusout', this.onHighlightEnd );
	}

	/**
	 * Toggles visual pairing class on matching reference and footnote elements.
	 *
	 * @param {string}  anchorName CSS anchor identifier.
	 * @param {boolean} active     Whether highlight is active.
	 */
	setHighlightedAnchor( anchorName, active ) {
		const matches = this.scope.querySelectorAll(
			`[data-msid-anchor="${ escapeSelectorValue( anchorName ) }"]`
		);
		matches.forEach( ( el ) => {
			el.classList.toggle( 'msid-is-highlighted', active );
		} );
	}

	/**
	 * Ignores the resize our own layout write causes, then stops ignoring
	 * two frames later so later content growth still re-evaluates.
	 */
	markInternalResize() {
		this.ignoreNextInternalResize = true;
		window.requestAnimationFrame( () => {
			window.requestAnimationFrame( () => {
				this.ignoreNextInternalResize = false;
			} );
		} );
	}

	/**
	 * Coalesces rapid resize/observer callbacks to one animation frame.
	 */
	scheduleEvaluate() {
		if ( this.evalScheduled || this.destroyed ) {
			return;
		}
		this.evalScheduled = true;
		window.requestAnimationFrame( () => {
			this.evalScheduled = false;
			if ( ! this.destroyed ) {
				this.evaluate();
			}
		} );
	}

	/**
	 * Evaluates geometry, breakpoints, and author placement, then verifies rendered layout.
	 */
	evaluate() {
		if ( this.destroyed ) {
			return;
		}

		this.blockedNotes = null;
		if ( this.postLayoutFrame ) {
			window.cancelAnimationFrame( this.postLayoutFrame );
			this.postLayoutFrame = 0;
		}

		if ( this.authorPlacement === 'footnotes' ) {
			this.hasStickyCandidates = false;
			this.deactivate( 'author-default-footnotes' );
			return;
		}

		const viewportWidth = document.documentElement.clientWidth;
		if ( this.list.getAttribute( 'data-msid-active' ) !== 'true' ) {
			this.baselineScrollWidth = Math.max(
				viewportWidth,
				document.documentElement.scrollWidth
			);
		}
		const columnRect = measureProseColumnBounds( this.scope, this.list );
		const clipRect = computeClippingBounds( this.list );
		const {
			obstructions: rawObstructions,
			fixed,
			hasSticky,
		} = collectObstructions( this.scope, columnRect, this.list );
		this.fixedWidgets = fixed;
		this.hasStickyCandidates = hasSticky;
		const externalObstructions = rawObstructions.filter(
			( o ) => ! o.isInternalWide
		);
		const direction =
			window.getComputedStyle( this.scope ).direction || 'ltr';

		const availability = columnRect
			? computeMarginAvailability( {
					columnRect,
					clipRect,
					obstructions: externalObstructions,
					direction,
					layoutConfig: this.config.layout,
				} )
			: {
					logical: {
						'inline-end': { fits: false, width: 0 },
						'inline-start': { fits: false, width: 0 },
					},
				};

		const resolved = resolvePlacement( {
			viewportWidth,
			authorPlacement: this.authorPlacement,
			breakpoints: this.config.breakpoints,
			canEnd: availability.logical[ 'inline-end' ].fits,
			canStart: availability.logical[ 'inline-start' ].fits,
			supportsAnchors: this.supportsAnchors,
		} );

		if ( ! resolved.active || ! columnRect ) {
			this.deactivate( this.anchorFailureReason || resolved.reason );
			return;
		}

		const pairedRefs = findPairedRefs( this.scope, this.list );
		const noteCount = Array.from( this.list.children ).filter(
			( el ) => el.tagName === 'LI'
		).length;
		// A note with no reference has nothing to sit beside. It would stay in the
		// emptied list, or push every later note down, so keep them all together.
		if ( pairedRefs.length < noteCount ) {
			this.deactivate( 'unpaired-note' );
			return;
		}
		if ( pairedRefs.some( ( ref ) => ! isElementVisible( ref ) ) ) {
			this.deactivate( 'hidden-reference' );
			return;
		}

		const containingEl = findContainingBlock( this.list, this.scope );
		if ( containingEl !== this.scope ) {
			if (
				pairedRefs.some( ( ref ) => ! containingEl.contains( ref ) )
			) {
				this.deactivate( 'incompatible-containing-block' );
				return;
			}
		}
		const containingRect = containingEl.getBoundingClientRect();
		const targetMetrics = availability.logical[ resolved.side ];
		const offset = computeNoteOffset( {
			columnRect,
			containingRect,
			side: resolved.side,
			direction,
			marginGap: this.config.layout.marginGap,
		} );

		this.scope.style.setProperty(
			'--msid-note-computed-width',
			`${ targetMetrics.width }px`
		);
		this.scope.style.setProperty(
			'--msid-note-inline-offset',
			`${ offset.offsetPx }px`
		);
		this.scope.style.setProperty(
			'--msid-config-note-gap',
			`${ this.config.layout.noteGap }px`
		);

		const wasActive =
			this.list.getAttribute( 'data-msid-active' ) === 'true';
		if ( ! wasActive ) {
			this.markInternalResize();
		}
		this.scope.setAttribute( 'data-msid-active', 'true' );
		this.scope.setAttribute( 'data-msid-side', resolved.side );
		this.list.setAttribute( 'data-msid-active', 'true' );
		this.list.setAttribute( 'data-msid-side', resolved.side );
		this.list.removeAttribute( 'data-msid-fallback-reason' );

		this.postLayoutFrame = window.requestAnimationFrame( () => {
			this.postLayoutFrame = 0;
			if ( this.destroyed ) {
				return;
			}
			this.ignoreNextInternalResize = false;
			this.verifyPostLayout( columnRect, rawObstructions );
		} );
	}

	/**
	 * Verifies that anchor positioning actually placed notes cleanly with no overlap,
	 * no horizontal overflow, and sufficient clearance at the end of the article.
	 *
	 * @param {Object} columnRect      Prose column horizontal bounds.
	 * @param {Array}  allObstructions Obstruction rects (including internal wide blocks).
	 */
	verifyPostLayout( columnRect, allObstructions ) {
		const notes = Array.from( this.list.children ).filter(
			( el ) =>
				el.tagName === 'LI' && el.hasAttribute( 'data-msid-anchor' )
		);

		if ( notes.length === 0 ) {
			return;
		}

		// 1. Confirm CSS Anchor Positioning actually applied absolute layout.
		const firstPosition = window.getComputedStyle( notes[ 0 ] ).position;
		if ( firstPosition !== 'absolute' ) {
			this.supportsAnchors = false;
			this.anchorFailureReason = 'css-not-applied';
			this.deactivate( 'css-not-applied' );
			return;
		}

		const clientWidth = document.documentElement.clientWidth;
		const noteRects = notes.map( ( n ) => n.getBoundingClientRect() );

		// 2. Detect vertical collisions (e.g., WebKit bug #315704 prior to Safari 26.5).
		if ( hasVerticalOverlap( noteRects, 2 ) ) {
			const allRefsVisible = findPairedRefs(
				this.scope,
				this.list
			).every( isElementVisible );
			if ( ! allRefsVisible ) {
				this.deactivate( 'hidden-reference' );
				return;
			}
			// A waiting evaluation means the page changed after the notes were
			// placed, so this overlap may not be the browser's fault. Try again,
			// but settle on the third in a row if the page never stops changing.
			// The total has a limit too, or overlaps that come and go would switch
			// the notes on and off for as long as the page is open.
			this.collisionCount++;
			const canRetry =
				this.evalScheduled &&
				this.collisionCount < 3 &&
				this.collisionRetries < MAX_COLLISION_RETRIES;
			if ( canRetry ) {
				this.collisionRetries++;
			} else {
				this.supportsAnchors = false;
				this.anchorFailureReason = 'vertical-collision';
			}
			this.deactivate( 'vertical-collision' );
			return;
		}
		this.collisionCount = 0;

		// 3. Confirm CSS Anchor Positioning resolved the first note near its citation anchor.
		const firstAnchor = notes[ 0 ].getAttribute( 'data-msid-anchor' );
		if ( firstAnchor ) {
			const firstRef = this.scope.querySelector(
				`[data-msid-ref][data-msid-anchor="${ escapeSelectorValue(
					firstAnchor
				) }"]`
			);
			if (
				firstRef &&
				hasAnchorAlignmentDrift(
					noteRects[ 0 ],
					firstRef.getBoundingClientRect(),
					24
				)
			) {
				this.deactivate( 'anchor-not-resolved' );
				return;
			}
		}

		// 3. Ensure no sidenote pushes beyond viewport or expands document scrollWidth past pre-sidenote baseline.
		const outOfViewport = noteRects.some(
			( r ) => r.left < -1 || r.right > clientWidth + 1
		);
		const maxAllowedScrollWidth = Math.max(
			clientWidth + 1,
			this.baselineScrollWidth + 1
		);
		if (
			outOfViewport ||
			document.documentElement.scrollWidth > maxAllowedScrollWidth
		) {
			this.deactivate( 'horizontal-overflow' );
			return;
		}

		if ( this.hasFixedOverlap( noteRects ) ) {
			this.blockForWidget( noteRects );
			return;
		}

		// 4. Ensure no sidenote overlaps the prose column or wide/obstruction blocks.
		const intersectsProse = noteRects.some(
			( r ) =>
				r.left < columnRect.right - 2 && r.right > columnRect.left + 2
		);
		if ( intersectsProse ) {
			this.deactivate( 'prose-overlap' );
			return;
		}

		const intersectsObstruction = noteRects.some( ( noteRect ) =>
			allObstructions.some(
				( box ) =>
					typeof box.top === 'number' &&
					typeof box.bottom === 'number' &&
					rectsIntersect( noteRect, box, 2 )
			)
		);
		if ( intersectsObstruction ) {
			this.deactivate( 'element-overlap' );
			return;
		}

		if ( hasRenderedContentOverlap( this.scope, this.list, noteRects ) ) {
			this.deactivate( 'element-overlap' );
			return;
		}

		// 5. Add bottom clearance if end-of-article sidenotes extend past article height.
		const baseScopeBottom =
			this.scope.getBoundingClientRect().bottom -
			this.appliedExtraBlockEnd;
		const maxNoteBottom = Math.max( ...noteRects.map( ( r ) => r.bottom ) );
		const extraBlockEnd = computeExtraBlockEnd(
			maxNoteBottom,
			baseScopeBottom,
			resolveEffectiveNoteGap( this.scope, this.config.layout.noteGap )
		);

		if ( extraBlockEnd !== this.appliedExtraBlockEnd ) {
			this.appliedExtraBlockEnd = extraBlockEnd;
			this.markInternalResize();
			this.scope.style.setProperty(
				'--msid-extra-block-end',
				`${ extraBlockEnd }px`
			);
		}
	}

	/**
	 * Check fixed widgets against active or scroll-adjusted note rectangles.
	 *
	 * @param {DOMRect[]} rects Note rectangles at measurement time.
	 * @param {number}    delta Vertical displacement since measurement.
	 * @return {boolean} Whether a fixed widget covers a note.
	 */
	hasFixedOverlap( rects, delta = 0 ) {
		for ( const widget of this.fixedWidgets ) {
			const box = widget.getBoundingClientRect();
			if ( ! box.width || ! box.height ) {
				continue;
			}
			box.y -= delta;
			if ( rects.some( ( rect ) => rectsIntersect( rect, box, 2 ) ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Preserve the projected note positions while the list is back in flow.
	 *
	 * @param {DOMRect[]} rects Active note rectangles.
	 */
	blockForWidget( rects ) {
		this.blockedNotes = rects;
		this.blockedAt = window.scrollY;
		this.deactivate( 'element-overlap' );
	}

	/**
	 * Re-checks sticky and fixed obstructions on scroll without resizing.
	 */
	checkScrollObstructions() {
		if ( this.destroyed ) {
			return;
		}
		if ( this.blockedNotes ) {
			if (
				this.hasFixedOverlap(
					this.blockedNotes,
					this.blockedAt - window.scrollY
				)
			) {
				return;
			}
			this.scheduleEvaluate();
			return;
		}
		if ( this.list.getAttribute( 'data-msid-active' ) !== 'true' ) {
			return;
		}

		const notes = Array.from( this.list.children ).filter(
			( el ) =>
				el.tagName === 'LI' && el.hasAttribute( 'data-msid-anchor' )
		);
		const noteRects = notes.map( ( n ) => n.getBoundingClientRect() );
		if ( this.hasFixedOverlap( noteRects ) ) {
			this.blockForWidget( noteRects );
			return;
		}
		if ( ! this.hasStickyCandidates ) {
			return;
		}
		const columnRect = measureProseColumnBounds( this.scope, this.list );
		if ( ! columnRect ) {
			return;
		}

		const clipRect = computeClippingBounds( this.list );
		const {
			obstructions: rawObstructions,
			fixed,
			hasSticky,
		} = collectObstructions( this.scope, columnRect, this.list );
		this.fixedWidgets = fixed;
		this.hasStickyCandidates = hasSticky;

		const externalObstructions = rawObstructions.filter(
			( o ) => ! o.isInternalWide
		);
		const direction =
			window.getComputedStyle( this.scope ).direction || 'ltr';
		const activeSide =
			this.list.getAttribute( 'data-msid-side' ) || this.authorPlacement;
		if ( activeSide === 'inline-end' || activeSide === 'inline-start' ) {
			const availability = computeMarginAvailability( {
				columnRect,
				clipRect,
				obstructions: externalObstructions,
				direction,
				layoutConfig: this.config.layout,
			} );
			if ( ! availability.logical[ activeSide ].fits ) {
				this.deactivate( 'insufficient-margin' );
				return;
			}
		}

		const intersectsObstruction = noteRects.some( ( noteRect ) =>
			rawObstructions.some(
				( box ) =>
					typeof box.top === 'number' &&
					typeof box.bottom === 'number' &&
					rectsIntersect( noteRect, box, 2 )
			)
		);
		if (
			intersectsObstruction ||
			hasRenderedContentOverlap( this.scope, this.list, noteRects )
		) {
			this.deactivate( 'element-overlap' );
		}
	}

	/**
	 * Deactivates sidenotes cleanly, restoring native end-of-article footnotes.
	 *
	 * @param {string} reason Diagnostic fallback reason attribute.
	 */
	deactivate( reason ) {
		const wasActive =
			this.list.getAttribute( 'data-msid-active' ) === 'true';
		if ( wasActive || this.appliedExtraBlockEnd !== 0 ) {
			this.markInternalResize();
		}
		this.scope.setAttribute( 'data-msid-active', 'false' );
		this.scope.removeAttribute( 'data-msid-side' );
		if ( this.appliedExtraBlockEnd !== 0 ) {
			this.appliedExtraBlockEnd = 0;
		}
		this.scope.style.setProperty( '--msid-extra-block-end', '0px' );
		this.list.setAttribute( 'data-msid-active', 'false' );
		this.list.removeAttribute( 'data-msid-side' );
		if ( reason ) {
			this.list.setAttribute( 'data-msid-fallback-reason', reason );
		}
	}

	/**
	 * Disconnects observers and event listeners.
	 */
	destroy() {
		this.destroyed = true;
		if ( this.postLayoutFrame ) {
			window.cancelAnimationFrame( this.postLayoutFrame );
		}
		if ( this.resizeObserver ) {
			this.resizeObserver.disconnect();
		}
		window.removeEventListener( 'resize', this.onResize );
		window.removeEventListener( 'orientationchange', this.onResize );
		window.removeEventListener( 'scroll', this.onScroll );
		this.list.removeEventListener( 'load', this.onMediaLoad, true );
		this.scope.removeEventListener( 'toggle', this.onToggle, true );
		this.scope.removeEventListener(
			'pointerenter',
			this.onHighlightStart,
			true
		);
		this.scope.removeEventListener(
			'pointerleave',
			this.onHighlightEnd,
			true
		);
		this.scope.removeEventListener( 'focusin', this.onHighlightStart );
		this.scope.removeEventListener( 'focusout', this.onHighlightEnd );
	}
}

/**
 * Initializes controllers for all eligible `ol.wp-block-footnotes[data-msid-footnotes]` elements.
 */
export function initSidenotes() {
	if ( typeof document === 'undefined' ) {
		return;
	}

	activeControllers.forEach( ( controller ) => {
		if ( ! controller.list.isConnected ) {
			controller.destroy();
			activeControllers.delete( controller );
			controllers.delete( controller.list );
		}
	} );

	const config = getConfig();
	const lists = document.querySelectorAll(
		'ol.wp-block-footnotes[data-msid-footnotes]'
	);

	lists.forEach( ( list ) => {
		if ( ! controllers.has( list ) ) {
			const controller = new SidenotesController( list, config );
			controllers.set( list, controller );
			activeControllers.add( controller );
		}
	} );
}

const OBSTRUCTION_SELECTOR =
	'aside, [role="complementary"], .sidebar, .widget-area, .alignwide, .alignfull';

/**
 * Checks whether a node resides inside an observed footnotes list.
 *
 * @param {Node} node DOM node to inspect.
 * @return {boolean} True when inside an annotated footnotes list.
 */
function isInsideFootnotesList( node ) {
	return Boolean(
		node instanceof Element &&
		node.closest( 'ol.wp-block-footnotes[data-msid-footnotes]' )
	);
}

/**
 * Skips attributes touched by SidenotesController itself to avoid observer loops.
 *
 * @param {Node} node Mutation target node.
 * @return {boolean} True when the element belongs to internal sidenote state or WP admin bar.
 */
function isMsidInternalMutationTarget( node ) {
	return Boolean(
		node instanceof Element &&
		( node.classList.contains( 'msid-scope' ) ||
			node.hasAttribute( 'data-msid-footnotes' ) ||
			node.hasAttribute( 'data-msid-anchor' ) ||
			node.hasAttribute( 'data-msid-ref' ) ||
			isInsideFootnotesList( node ) ||
			node.closest( '#wpadminbar' ) )
	);
}

/**
 * Detects a child-list change in article content of a connected controller.
 *
 * @param {Node} node Mutation target.
 * @return {boolean} True when the node is scope content outside the footnotes list.
 */
function isInsideActiveScopeContent( node ) {
	if ( ! ( node instanceof Element ) || isInsideFootnotesList( node ) ) {
		return false;
	}
	return Array.from( activeControllers ).some(
		( controller ) =>
			! controller.destroyed &&
			controller.list.isConnected &&
			controller.scope.contains( node ) &&
			! controller.list.contains( node )
	);
}

/**
 * Detects whether a DOM element represents a potential margin/prose obstruction.
 *
 * @param {Node} node Candidate element.
 * @return {boolean} True when the element could obstruct a margin or prose area.
 */
function isPotentialObstructionElement( node ) {
	if (
		! ( node instanceof Element ) ||
		isMsidInternalMutationTarget( node )
	) {
		return false;
	}
	if ( node.matches( OBSTRUCTION_SELECTOR ) ) {
		return true;
	}
	const pos = window.getComputedStyle( node ).position;
	return pos === 'fixed' || pos === 'sticky';
}

/**
 * Detects whether an inserted subtree adds or wraps a potential obstruction.
 *
 * @param {Node} node Added DOM node.
 * @return {boolean} True when the subtree contains a likely obstruction.
 */
function containsPotentialObstruction( node ) {
	if ( isPotentialObstructionElement( node ) ) {
		return true;
	}
	if ( ! ( node instanceof Element ) || isInsideFootnotesList( node ) ) {
		return false;
	}
	if ( node.querySelector( OBSTRUCTION_SELECTOR ) ) {
		return true;
	}
	const candidates = node.querySelectorAll(
		'aside, nav, div, section, header, figure, button, a, iframe, table, pre, .alignwide, .alignfull'
	);
	const limit = Math.min( candidates.length, 40 );
	for ( let i = 0; i < limit; i++ ) {
		const pos = window.getComputedStyle( candidates[ i ] ).position;
		if ( pos === 'fixed' || pos === 'sticky' ) {
			return true;
		}
	}
	return false;
}

/**
 * Schedules re-evaluation on all active, connected sidenote controllers.
 */
function scheduleConnectedEvaluations() {
	activeControllers.forEach( ( controller ) => {
		if ( ! controller.destroyed && controller.list.isConnected ) {
			controller.ignoreNextInternalResize = false;
			controller.scheduleEvaluate();
		}
	} );
}

if ( typeof document !== 'undefined' ) {
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', initSidenotes );
	} else {
		initSidenotes();
	}

	// Re-initialize on client-side DOM swaps and re-evaluate when obstructions change.
	if ( typeof MutationObserver === 'function' && document.body ) {
		const navObserver = new MutationObserver( ( mutations ) => {
			let shouldInit = false;
			let shouldReevaluate = false;
			const hasObstructionFallback = Array.from( activeControllers ).some(
				( controller ) => {
					const reason = controller.list.getAttribute(
						'data-msid-fallback-reason'
					);
					return (
						controller.list.isConnected &&
						( reason === 'insufficient-margin' ||
							reason === 'element-overlap' )
					);
				}
			);

			for ( const mutation of mutations ) {
				if ( mutation.type === 'childList' ) {
					for ( const node of mutation.addedNodes ) {
						if ( node.nodeType !== 1 ) {
							continue;
						}
						if (
							node.matches?.(
								'ol.wp-block-footnotes[data-msid-footnotes]'
							) ||
							node.querySelector?.(
								'ol.wp-block-footnotes[data-msid-footnotes]'
							)
						) {
							if (
								node.matches?.(
									'ol.wp-block-footnotes[data-msid-footnotes]'
								) &&
								controllers.has( node )
							) {
								shouldReevaluate = true;
							} else {
								shouldInit = true;
							}
						} else if ( containsPotentialObstruction( node ) ) {
							shouldReevaluate = true;
						}
					}

					if (
						! shouldReevaluate &&
						isInsideActiveScopeContent( mutation.target )
					) {
						shouldReevaluate = true;
					}

					if ( ! shouldReevaluate && hasObstructionFallback ) {
						for ( const trackedEl of knownObstructionElements ) {
							if ( ! trackedEl.isConnected ) {
								knownObstructionElements.delete( trackedEl );
								shouldReevaluate = true;
							}
						}
						if ( ! shouldReevaluate ) {
							for ( const removed of mutation.removedNodes ) {
								if (
									removed.nodeType === 1 &&
									! isMsidInternalMutationTarget( removed ) &&
									( removed.matches?.(
										OBSTRUCTION_SELECTOR
									) ||
										removed.querySelector?.(
											OBSTRUCTION_SELECTOR
										) )
								) {
									shouldReevaluate = true;
									break;
								}
							}
						}
					}
				} else if (
					mutation.type === 'attributes' &&
					! isMsidInternalMutationTarget( mutation.target )
				) {
					if (
						isPotentialObstructionElement( mutation.target ) ||
						knownObstructionElements.has( mutation.target )
					) {
						shouldReevaluate = true;
					}
				}

				if ( shouldInit && shouldReevaluate ) {
					break;
				}
			}

			if ( shouldInit ) {
				initSidenotes();
			}
			if ( shouldReevaluate ) {
				scheduleConnectedEvaluations();
			}
		} );
		navObserver.observe( document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: [ 'style', 'class', 'hidden' ],
		} );
	}
}
