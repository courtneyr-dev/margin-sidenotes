const defaultConfig = require( '@wordpress/scripts/config/eslint.config.cjs' );

module.exports = [
	...defaultConfig,
	{
		languageOptions: {
			globals: {
				CSS: 'readonly',
				Element: 'readonly',
				MutationObserver: 'readonly',
				ResizeObserver: 'readonly',
			},
		},
		settings: {
			'import/core-modules': [
				'@wordpress/block-editor',
				'@wordpress/components',
				'@wordpress/compose',
				'@wordpress/hooks',
				'@wordpress/i18n',
			],
		},
	},
];
