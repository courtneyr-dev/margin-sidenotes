import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls } from '@wordpress/block-editor';
import { PanelBody, RadioControl } from '@wordpress/components';
import { addFilter } from '@wordpress/hooks';
import { __, isRTL } from '@wordpress/i18n';
import './editor.css';

const TARGET_BLOCK = 'core/footnotes';
const ALLOWED_PLACEMENTS = [ 'footnotes', 'inline-end', 'inline-start' ];

/**
 * Normalizes a placement attribute value to a valid enum option.
 *
 * @param {string|undefined} value Attribute value.
 * @return {string} Validated placement value.
 */
function normalizePlacement( value ) {
	return typeof value === 'string' && ALLOWED_PLACEMENTS.includes( value )
		? value
		: 'footnotes';
}

/**
 * Registers the `sidenotesPlacement` attribute on `core/footnotes`.
 *
 * @param {Object} settings Block settings object.
 * @param {string} name     Block name.
 * @return {Object} Updated block settings.
 */
function addSidenotesAttribute( settings, name ) {
	if ( name !== TARGET_BLOCK ) {
		return settings;
	}

	return {
		...settings,
		attributes: {
			...( settings.attributes || {} ),
			sidenotesPlacement: {
				type: 'string',
				enum: ALLOWED_PLACEMENTS,
				default: 'footnotes',
			},
		},
	};
}

addFilter(
	'blocks.registerBlockType',
	'margin-sidenotes/register-attribute',
	addSidenotesAttribute
);

/**
 * Adds Note placement InspectorControls to the Footnotes block.
 */
const withSidenotesInspector = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		if ( props.name !== TARGET_BLOCK ) {
			return <BlockEdit { ...props } />;
		}

		const { attributes, setAttributes, isSelected } = props;
		const placement = normalizePlacement( attributes?.sidenotesPlacement );
		const rtl = isRTL();

		const options = [
			{
				label: __( 'Footnotes', 'margin-sidenotes' ),
				value: 'footnotes',
				description: __(
					'Display notes together at the end of the article.',
					'margin-sidenotes'
				),
			},
			{
				label: rtl
					? __( 'Sidenotes — left margin', 'margin-sidenotes' )
					: __( 'Sidenotes — right margin', 'margin-sidenotes' ),
				value: 'inline-end',
				description: __(
					'Display notes adjacent to their references.',
					'margin-sidenotes'
				),
			},
			{
				label: rtl
					? __( 'Sidenotes — right margin', 'margin-sidenotes' )
					: __( 'Sidenotes — left margin', 'margin-sidenotes' ),
				value: 'inline-start',
				description: __(
					'Display notes in the opposite margin.',
					'margin-sidenotes'
				),
			},
		];

		return (
			<>
				<BlockEdit { ...props } />
				{ isSelected && (
					<InspectorControls>
						<PanelBody
							title={ __( 'Note placement', 'margin-sidenotes' ) }
							initialOpen={ true }
						>
							<RadioControl
								label={ __(
									'Author default placement',
									'margin-sidenotes'
								) }
								hideLabelFromVision
								selected={ placement }
								options={ options }
								help={ __(
									'Readers on larger screens can choose their preferred note placement. Smaller screens display traditional footnotes automatically.',
									'margin-sidenotes'
								) }
								onChange={ ( nextPlacement ) =>
									setAttributes( {
										sidenotesPlacement:
											normalizePlacement( nextPlacement ),
									} )
								}
							/>
						</PanelBody>
					</InspectorControls>
				) }
			</>
		);
	};
}, 'withSidenotesInspector' );

addFilter(
	'editor.BlockEdit',
	'margin-sidenotes/inspector-controls',
	withSidenotesInspector
);

/**
 * Adds live desktop, tablet, and mobile preview metadata on the Footnotes wrapper.
 */
const withSidenotesPreview = createHigherOrderComponent( ( BlockListBlock ) => {
	return ( props ) => {
		if ( props.name !== TARGET_BLOCK ) {
			return <BlockListBlock { ...props } />;
		}

		const placement = normalizePlacement(
			props.attributes?.sidenotesPlacement
		);
		const rtl = isRTL();

		let desktopLabel = '';
		if ( placement === 'inline-end' ) {
			desktopLabel = rtl
				? __(
						'Left-margin sidenotes when published (edit notes here)',
						'margin-sidenotes'
					)
				: __(
						'Right-margin sidenotes when published (edit notes here)',
						'margin-sidenotes'
					);
		} else if ( placement === 'inline-start' ) {
			desktopLabel = rtl
				? __(
						'Right-margin sidenotes when published (edit notes here)',
						'margin-sidenotes'
					)
				: __(
						'Left-margin sidenotes when published (edit notes here)',
						'margin-sidenotes'
					);
		}

		const mobileLabel =
			placement === 'footnotes'
				? ''
				: __(
						'Mobile preview: displays as traditional footnotes',
						'margin-sidenotes'
					);

		const wrapperProps = {
			...( props.wrapperProps || {} ),
			'data-msid-editor-placement': placement,
			'data-msid-editor-label': desktopLabel,
			'data-msid-editor-mobile-label': mobileLabel,
		};

		return <BlockListBlock { ...props } wrapperProps={ wrapperProps } />;
	};
}, 'withSidenotesPreview' );

addFilter(
	'editor.BlockListBlock',
	'margin-sidenotes/editor-preview',
	withSidenotesPreview
);
