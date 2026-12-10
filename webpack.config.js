const path = require( 'path' );
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

module.exports = {
	...defaultConfig,
	entry: {
		'editor/index': path.resolve( __dirname, 'src/editor/index.js' ),
		'frontend/view': path.resolve( __dirname, 'src/frontend/view.js' ),
	},
};
