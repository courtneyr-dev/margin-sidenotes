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
	'sidenotes-for-wordpress/register-attribute',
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
				label: __( 'Footnotes', 'sidenotes-for-wordpress' ),
				value: 'footnotes',
				description: __(
					'Display notes together at the end of the article.',
					'sidenotes-for-wordpress'
				),
			},
			{
				label: rtl
					? __( 'Sidenotes — left margin', 'sidenotes-for-wordpress' )
					: __(
							'Sidenotes — right margin',
							'sidenotes-for-wordpress'
						),
				value: 'inline-end',
				description: __(
					'Display notes adjacent to their references.',
					'sidenotes-for-wordpress'
				),
			},
			{
				label: rtl
					? __(
							'Sidenotes — right margin',
							'sidenotes-for-wordpress'
						)
					: __(
							'Sidenotes — left margin',
							'sidenotes-for-wordpress'
						),
				value: 'inline-start',
				description: __(
					'Display notes in the opposite margin.',
					'sidenotes-for-wordpress'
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
								'sidenotes-for-wordpress'
							) }
							initialOpen={ true }
						>
							<RadioControl
								label={ __(
									'Author default placement',
									'sidenotes-for-wordpress'
								) }
								hideLabelFromVision
								selected={ placement }
								options={ options }
								help={ __(
									'Readers on larger screens can choose their preferred note placement. Smaller screens display traditional footnotes automatically.',
									'sidenotes-for-wordpress'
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
	'sidenotes-for-wordpress/inspector-controls',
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
						'Sidenotes preview — left margin on larger screens',
						'sidenotes-for-wordpress'
					)
				: __(
						'Sidenotes preview — right margin on larger screens',
						'sidenotes-for-wordpress'
					);
		} else if ( placement === 'inline-start' ) {
			desktopLabel = rtl
				? __(
						'Sidenotes preview — right margin on larger screens',
						'sidenotes-for-wordpress'
					)
				: __(
						'Sidenotes preview — left margin on larger screens',
						'sidenotes-for-wordpress'
					);
		}

		const mobileLabel =
			placement === 'footnotes'
				? ''
				: __(
						'Mobile preview — displays as traditional footnotes',
						'sidenotes-for-wordpress'
					);

		const wrapperProps = {
			...( props.wrapperProps || {} ),
			'data-sfwp-editor-placement': placement,
			'data-sfwp-editor-label': desktopLabel,
			'data-sfwp-editor-mobile-label': mobileLabel,
		};

		return <BlockListBlock { ...props } wrapperProps={ wrapperProps } />;
	};
}, 'withSidenotesPreview' );

addFilter(
	'editor.BlockListBlock',
	'sidenotes-for-wordpress/editor-preview',
	withSidenotesPreview
);
