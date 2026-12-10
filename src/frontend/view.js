import {
	computeExtraBlockEnd,
	computeMarginAvailability,
	computeNoteOffset,
	hasVerticalOverlap,
	rectsIntersect,
} from './layout';
import { normalizeAuthorPlacement, resolvePlacement } from './placement';
import { clearPreference, readPreference, writePreference } from './storage';
import './style.css';

const DEFAULT_CONFIG = {
	breakpoints: {
		tablet: 768,
		desktop: 1024,
	},
	layout: {
		minNoteWidth: 184,
		maxNoteWidth: 280,
		marginGap: 28,
		outerPadding: 16,
		noteGap: 16,
	},
	allowReaderSideChoice: true,
	storageKey: 'msid_note_placement',
	strings: {
		controlLabel: 'Note placement',
		optionDefault: "Author's default",
		optionFootnotes: 'Footnotes',
		optionSidenotes: 'Sidenotes',
		moveLeft: 'Move to left margin',
		moveRight: 'Move to right margin',
		announcedFootnotes:
			'Showing notes as footnotes at the end of the article.',
		announcedRight: 'Showing notes as sidenotes in the right margin.',
		announcedLeft: 'Showing notes as sidenotes in the left margin.',
		announcedDefault: "Restored author's default note placement.",
	},
};

const controllers = new WeakMap();
const activeControllers = new Set();
let controlSequence = 0;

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
		allowReaderSideChoice:
			raw.allowReaderSideChoice !== undefined
				? Boolean( raw.allowReaderSideChoice )
				: DEFAULT_CONFIG.allowReaderSideChoice,
		storageKey:
			typeof raw.storageKey === 'string' && raw.storageKey
				? raw.storageKey
				: DEFAULT_CONFIG.storageKey,
		strings: {
			...DEFAULT_CONFIG.strings,
			...( raw.strings || {} ),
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
		const wideAncestor = block.closest(
			'.alignwide, .alignfull, .msid-reader-control'
		);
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
 * @return {Array<Object>} Obstruction bounding rectangles.
 */
function collectObstructions( scope, columnRect, list ) {
	const scopeRect = scope.getBoundingClientRect();
	const obstructions = [];
	const seenElements = new Set();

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
			// Check vertical overlap with the article scope.
			if ( rect.bottom > scopeRect.top && rect.top < scopeRect.bottom ) {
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
			seenElements.add( wideEl );
			const rect = wideEl.getBoundingClientRect();
			if ( rect.width > 0 && rect.height > 0 ) {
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
		const viewportWidth = document.documentElement.clientWidth;
		document.body
			.querySelectorAll( 'aside, nav, div, section, button, a' )
			.forEach( ( el ) => {
				if (
					seenElements.has( el ) ||
					el === scope ||
					list.contains( el ) ||
					el.closest( '#wpadminbar, .msid-reader-control' )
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

				// Exclude full-width sticky/fixed headers spanning across the prose column.
				if (
					rect.left < columnRect.left - 2 &&
					rect.right > columnRect.right + 2
				) {
					return;
				}

				const isInSideMargin =
					rect.left >= columnRect.right - 2 ||
					rect.right <= columnRect.left + 2;

				if (
					style.position === 'fixed' &&
					isInSideMargin &&
					rect.width < viewportWidth * 0.45
				) {
					seenElements.add( el );
					obstructions.push( { left: rect.left, right: rect.right } );
					return;
				}

				if (
					style.position === 'sticky' &&
					rect.bottom > scopeRect.top &&
					rect.top < scopeRect.bottom
				) {
					seenElements.add( el );
					if ( scope.contains( el ) ) {
						obstructions.push( {
							left: rect.left,
							right: rect.right,
							top: rect.top,
							bottom: rect.bottom,
							isInternalWide: true,
						} );
					} else if ( isInSideMargin ) {
						obstructions.push( {
							left: rect.left,
							right: rect.right,
						} );
					}
				}
			} );
	}

	return obstructions;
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
 * Builds and manages a single footnotes instance's responsive sidenote state and reader control.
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
		this.postLayoutFrame = 0;
		this.evalScheduled = false;
		this.destroyed = false;
		this.appliedExtraBlockEnd = 0;
		this.ignoreNextInternalResize = false;
		this.baselineScrollWidth = document.documentElement.clientWidth;
		this.controlEl = null;
		this.liveEl = null;
		this.scrollAnchorEl = null;
		this.sideButton = null;
		this.radioInputs = new Map();
		this.currentState = null;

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

		this.buildControl();
		this.bindEvents();
		this.evaluate();
	}

	/**
	 * Creates the accessible reader control near the top of the article before the first reference.
	 */
	buildControl() {
		// Reuse or avoid duplicates if re-initialized on client-side navigation.
		const existing = this.scope.querySelector(
			':scope > .msid-reader-control'
		);
		if ( existing ) {
			existing.remove();
		}
		const existingLive = this.scope.querySelector(
			':scope > .msid-sr-only[data-msid-live]'
		);
		if ( existingLive ) {
			existingLive.remove();
		}

		const { strings } = this.config;
		const control = document.createElement( 'section' );
		control.className = 'msid-reader-control';
		control.setAttribute( 'aria-label', strings.controlLabel );
		control.hidden = true;

		const fieldset = document.createElement( 'fieldset' );
		fieldset.className = 'msid-reader-control__group';

		const legend = document.createElement( 'legend' );
		legend.className = 'msid-reader-control__legend';
		legend.textContent = strings.controlLabel;
		fieldset.appendChild( legend );

		const optionsWrap = document.createElement( 'div' );
		optionsWrap.className = 'msid-reader-control__options';

		controlSequence += 1;
		const groupName = `msid-placement-${ controlSequence }`;

		const options = [
			{ value: 'default', label: strings.optionDefault },
			{ value: 'footnotes', label: strings.optionFootnotes },
			{ value: 'sidenotes', label: strings.optionSidenotes },
		];

		options.forEach( ( opt ) => {
			const inputId = `${ groupName }-${ opt.value }`;
			const item = document.createElement( 'label' );
			item.className = 'msid-reader-control__option';
			item.setAttribute( 'for', inputId );

			const input = document.createElement( 'input' );
			input.type = 'radio';
			input.name = groupName;
			input.id = inputId;
			input.value = opt.value;
			input.className = 'msid-reader-control__radio';
			input.addEventListener( 'change', () => {
				if ( input.checked ) {
					this.handleReaderChoice( opt.value, input );
				}
			} );

			const text = document.createElement( 'span' );
			text.className = 'msid-reader-control__text';
			text.textContent = opt.label;

			item.appendChild( input );
			item.appendChild( text );
			optionsWrap.appendChild( item );
			this.radioInputs.set( opt.value, input );
		} );

		fieldset.appendChild( optionsWrap );

		const sideBtn = document.createElement( 'button' );
		sideBtn.type = 'button';
		sideBtn.className = 'msid-reader-control__side-toggle';
		sideBtn.hidden = true;
		sideBtn.addEventListener( 'click', () =>
			this.handleSideToggle( sideBtn )
		);
		this.sideButton = sideBtn;
		fieldset.appendChild( sideBtn );

		// Keep live status outside the hideable control container so fallback notices remain audible.
		const live = document.createElement( 'span' );
		live.className = 'msid-sr-only';
		live.setAttribute( 'data-msid-live', '1' );
		live.setAttribute( 'aria-live', 'polite' );
		live.setAttribute( 'aria-atomic', 'true' );
		this.liveEl = live;

		control.appendChild( fieldset );
		this.controlEl = control;

		// Place the control before the first top-level block containing a footnote reference,
		// or at the beginning of the scope container.
		const firstRef = this.scope.querySelector(
			'[data-msid-ref], sup.fn[data-fn], a.fn[data-fn]'
		);
		let insertTarget = this.scope.firstElementChild;
		if ( firstRef ) {
			let block = firstRef;
			while (
				block.parentElement &&
				block.parentElement !== this.scope
			) {
				block = block.parentElement;
			}
			if ( block.parentElement === this.scope ) {
				insertTarget = block;
			}
		}

		const targetNode =
			insertTarget && insertTarget !== this.list
				? insertTarget
				: this.scope.firstChild;
		this.scrollAnchorEl =
			insertTarget && insertTarget !== this.list
				? insertTarget
				: this.list;

		this.scope.insertBefore( live, targetNode );
		this.scope.insertBefore( control, targetNode );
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

		if ( typeof ResizeObserver === 'function' ) {
			this.resizeObserver = new ResizeObserver( ( entries ) => {
				if (
					this.ignoreNextInternalResize &&
					entries.length > 0 &&
					entries.every(
						( entry ) =>
							entry.target === this.scope ||
							entry.target === this.list ||
							entry.target === document.documentElement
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
	 * Executes a reader control action while preserving scroll offset, focus, and ARIA announcement.
	 *
	 * @param {string}      choice      Selected placement option or margin side.
	 * @param {HTMLElement} focusTarget Activated control element.
	 * @param {() => void}  action      State update callback.
	 */
	runReaderControlTransition( choice, focusTarget, action ) {
		const beforeTop = focusTarget.getBoundingClientRect().top;
		const anchorEl =
			this.scrollAnchorEl && this.scrollAnchorEl.isConnected
				? this.scrollAnchorEl
				: this.list;
		const anchorBeforeTop = anchorEl.getBoundingClientRect().top;

		action();

		this.evaluate( () => {
			const controlVisible =
				Boolean( this.controlEl ) &&
				! this.controlEl.hidden &&
				focusTarget.isConnected &&
				! focusTarget.closest( '[hidden]' );

			if ( controlVisible ) {
				const afterTop = focusTarget.getBoundingClientRect().top;
				const delta = afterTop - beforeTop;
				if ( Math.abs( delta ) > 1 ) {
					window.scrollBy( { top: delta, behavior: 'instant' } );
				}
				if ( focusTarget.ownerDocument.activeElement !== focusTarget ) {
					focusTarget.focus( { preventScroll: true } );
				}
			} else {
				const anchorAfterTop = anchorEl.getBoundingClientRect().top;
				const delta = anchorAfterTop - anchorBeforeTop;
				if ( Math.abs( delta ) > 1 ) {
					window.scrollBy( { top: delta, behavior: 'instant' } );
				}
				const fallbackFocus =
					anchorEl.querySelector(
						'a[href], button, [tabindex="0"]'
					) ||
					this.list.querySelector( 'a[href]' ) ||
					this.scope;
				if (
					fallbackFocus === this.scope &&
					! this.scope.hasAttribute( 'tabindex' )
				) {
					this.scope.setAttribute( 'tabindex', '-1' );
				}
				if (
					fallbackFocus &&
					typeof fallbackFocus.focus === 'function' &&
					fallbackFocus.ownerDocument.activeElement !== fallbackFocus
				) {
					fallbackFocus.focus( { preventScroll: true } );
				}
			}

			this.announceCurrentState( choice );
		} );
	}

	/**
	 * Handles a reader placement radio change while preserving reading position and focus.
	 *
	 * @param {string}      choice      Selected radio value (`default`, `footnotes`, `sidenotes`).
	 * @param {HTMLElement} focusTarget Element whose focus and position should stay anchored.
	 */
	handleReaderChoice( choice, focusTarget ) {
		this.runReaderControlTransition( choice, focusTarget, () => {
			if ( choice === 'default' ) {
				clearPreference( this.config.storageKey );
			} else {
				writePreference( this.config.storageKey, choice );
			}
		} );
	}

	/**
	 * Toggles between opposite margins when both sides are viable.
	 *
	 * @param {HTMLButtonElement} button Toggle button element.
	 */
	handleSideToggle( button ) {
		const currentSide = this.currentState?.side || 'inline-end';
		const nextSide =
			currentSide === 'inline-end' ? 'inline-start' : 'inline-end';

		this.runReaderControlTransition( nextSide, button, () => {
			writePreference( this.config.storageKey, nextSide );
		} );
	}

	/**
	 * Updates polite ARIA live status after explicit reader changes.
	 *
	 * @param {string} choice Choice identifier.
	 */
	announceCurrentState( choice ) {
		if ( ! this.liveEl || ! this.currentState ) {
			return;
		}

		const { strings } = this.config;
		let modeMessage = strings.announcedFootnotes;

		if ( this.currentState.active ) {
			const direction =
				window.getComputedStyle( this.scope ).direction || 'ltr';
			const isPhysicalRight =
				( direction === 'ltr' &&
					this.currentState.side === 'inline-end' ) ||
				( direction === 'rtl' &&
					this.currentState.side === 'inline-start' );

			modeMessage = isPhysicalRight
				? strings.announcedRight
				: strings.announcedLeft;
		}

		if ( choice === 'default' ) {
			this.liveEl.textContent = `${ strings.announcedDefault } ${ modeMessage }`;
			return;
		}

		this.liveEl.textContent = modeMessage;
	}

	/**
	 * Evaluates geometry, breakpoints, and preferences, then verifies rendered layout.
	 *
	 * @param {() => void} [afterVerify] Optional callback invoked after post-layout verification.
	 */
	evaluate( afterVerify ) {
		if ( this.destroyed ) {
			return;
		}

		if ( this.postLayoutFrame ) {
			window.cancelAnimationFrame( this.postLayoutFrame );
			this.postLayoutFrame = 0;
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
		const rawObstructions = collectObstructions(
			this.scope,
			columnRect,
			this.list
		);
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

		const readerPref = readPreference( this.config.storageKey );

		const resolved = resolvePlacement( {
			viewportWidth,
			authorPlacement: this.authorPlacement,
			readerPreference: readerPref,
			breakpoints: this.config.breakpoints,
			canEnd: availability.logical[ 'inline-end' ].fits,
			canStart: availability.logical[ 'inline-start' ].fits,
			supportsAnchors: this.supportsAnchors,
			allowReaderSideChoice: this.config.allowReaderSideChoice,
		} );

		this.currentState = resolved;
		this.syncControlUI( resolved, readerPref, direction );

		if ( ! resolved.active || ! columnRect ) {
			this.deactivate( this.anchorFailureReason || resolved.reason );
			if ( typeof afterVerify === 'function' ) {
				afterVerify();
			}
			return;
		}

		const containingEl = findContainingBlock( this.list, this.scope );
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
			'--msid-note-gap',
			`${ this.config.layout.noteGap }px`
		);

		const wasActive =
			this.list.getAttribute( 'data-msid-active' ) === 'true';
		if ( ! wasActive ) {
			this.ignoreNextInternalResize = true;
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
			if ( typeof afterVerify === 'function' ) {
				afterVerify();
			}
		} );
	}

	/**
	 * Hides the reader control on layout failure without triggering a spurious ResizeObserver loop.
	 *
	 * @param {string} reason Fallback reason identifier.
	 */
	hideControlAndDeactivate( reason ) {
		if ( this.controlEl && ! this.controlEl.hidden ) {
			this.controlEl.hidden = true;
			this.ignoreNextInternalResize = true;
		}
		this.deactivate( reason );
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
			this.hideControlAndDeactivate( 'css-not-applied' );
			return;
		}

		const clientWidth = document.documentElement.clientWidth;
		const noteRects = notes.map( ( n ) => n.getBoundingClientRect() );

		// 2. Detect vertical collisions (e.g., WebKit bug #315704 prior to Safari 26.5).
		if ( hasVerticalOverlap( noteRects, 2 ) ) {
			this.supportsAnchors = false;
			this.anchorFailureReason = 'vertical-collision';
			this.hideControlAndDeactivate( 'vertical-collision' );
			return;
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
			this.hideControlAndDeactivate( 'horizontal-overflow' );
			return;
		}

		// 4. Ensure no sidenote overlaps the prose column or wide/obstruction blocks.
		const intersectsProse = noteRects.some(
			( r ) =>
				r.left < columnRect.right - 2 && r.right > columnRect.left + 2
		);
		if ( intersectsProse ) {
			this.hideControlAndDeactivate( 'prose-overlap' );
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
			this.hideControlAndDeactivate( 'element-overlap' );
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
			this.config.layout.noteGap
		);

		if ( extraBlockEnd !== this.appliedExtraBlockEnd ) {
			this.appliedExtraBlockEnd = extraBlockEnd;
			this.ignoreNextInternalResize = true;
			this.scope.style.setProperty(
				'--msid-extra-block-end',
				`${ extraBlockEnd }px`
			);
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
			this.ignoreNextInternalResize = true;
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

		if ( this.currentState ) {
			this.currentState.active = false;
			this.currentState.side = null;
			this.currentState.showSideSwitch = false;
			if ( this.sideButton ) {
				this.sideButton.hidden = true;
			}
		}
	}

	/**
	 * Updates the visibility, checked radio state, and opposite-margin button label.
	 *
	 * @param {Object} resolved         Output of `resolvePlacement`.
	 * @param {string} readerPreference Raw stored reader preference.
	 * @param {string} direction        Computed writing direction (`'ltr'` or `'rtl'`).
	 */
	syncControlUI( resolved, readerPreference, direction ) {
		if ( ! this.controlEl ) {
			return;
		}

		this.controlEl.hidden = ! resolved.showControl;

		let selectedRadio = 'default';
		if ( readerPreference === 'footnotes' ) {
			selectedRadio = 'footnotes';
		} else if (
			readerPreference === 'sidenotes' ||
			readerPreference === 'inline-end' ||
			readerPreference === 'inline-start'
		) {
			selectedRadio = 'sidenotes';
		}

		this.radioInputs.forEach( ( input, key ) => {
			input.checked = key === selectedRadio;
		} );

		if ( this.sideButton ) {
			this.sideButton.hidden = ! resolved.showSideSwitch;
			if ( resolved.showSideSwitch ) {
				const isPhysicalRight =
					( direction === 'ltr' && resolved.side === 'inline-end' ) ||
					( direction === 'rtl' && resolved.side === 'inline-start' );

				this.sideButton.textContent = isPhysicalRight
					? this.config.strings.moveLeft
					: this.config.strings.moveRight;
			}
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
		this.list.removeEventListener( 'load', this.onMediaLoad, true );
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

if ( typeof document !== 'undefined' ) {
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', initSidenotes );
	} else {
		initSidenotes();
	}

	// Re-initialize after Interactivity API / client-side navigation DOM swaps.
	if ( typeof MutationObserver === 'function' && document.body ) {
		const navObserver = new MutationObserver( ( mutations ) => {
			for ( const mutation of mutations ) {
				for ( const node of mutation.addedNodes ) {
					if (
						node.nodeType === 1 &&
						( node.matches?.(
							'ol.wp-block-footnotes[data-msid-footnotes]'
						) ||
							node.querySelector?.(
								'ol.wp-block-footnotes[data-msid-footnotes]'
							) )
					) {
						initSidenotes();
						return;
					}
				}
			}
		} );
		navObserver.observe( document.body, {
			childList: true,
			subtree: true,
		} );
	}
}
