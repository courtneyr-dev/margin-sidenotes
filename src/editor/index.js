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
	'trail-margin-notes/register-attribute',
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
				label: __( 'Footnotes', 'trail-margin-notes' ),
				value: 'footnotes',
				description: __(
					'Display notes together at the end of the article.',
					'trail-margin-notes'
				),
			},
			{
				label: rtl
					? __( 'Sidenotes — left margin', 'trail-margin-notes' )
					: __( 'Sidenotes — right margin', 'trail-margin-notes' ),
				value: 'inline-end',
				description: __(
					'Display notes adjacent to their references.',
					'trail-margin-notes'
				),
			},
			{
				label: rtl
					? __( 'Sidenotes — right margin', 'trail-margin-notes' )
					: __( 'Sidenotes — left margin', 'trail-margin-notes' ),
				value: 'inline-start',
				description: __(
					'Display notes in the opposite margin.',
					'trail-margin-notes'
				),
			},
		];

		return (
			<>
				<BlockEdit { ...props } />
				{ isSelected && (
					<InspectorControls>
						<PanelBody
							title={ __(
								'Note placement',
								'trail-margin-notes'
							) }
							initialOpen={ true }
						>
							<RadioControl
								label={ __(
									'Note placement',
									'trail-margin-notes'
								) }
								hideLabelFromVision
								selected={ placement }
								options={ options }
								help={ __(
									'Smaller screens and narrow themes display traditional footnotes automatically.',
									'trail-margin-notes'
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
	'trail-margin-notes/inspector-controls',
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
						'trail-margin-notes'
					)
				: __(
						'Right-margin sidenotes when published (edit notes here)',
						'trail-margin-notes'
					);
		} else if ( placement === 'inline-start' ) {
			desktopLabel = rtl
				? __(
						'Right-margin sidenotes when published (edit notes here)',
						'trail-margin-notes'
					)
				: __(
						'Left-margin sidenotes when published (edit notes here)',
						'trail-margin-notes'
					);
		}

		const mobileLabel =
			placement === 'footnotes'
				? ''
				: __(
						'Mobile preview: displays as traditional footnotes',
						'trail-margin-notes'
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
	'trail-margin-notes/editor-preview',
	withSidenotesPreview
);
