// Single source of per-plugin parameters for the docs site.
// Everything else (astro.config.mjs, Head.astro, structured data) reads from here.
export default {
	name: 'Trail Margin Notes',
	slug: 'trail-margin-notes',
	site: 'https://courtneyr-dev.github.io',
	base: '/margin-sidenotes',
	description:
		'User and developer documentation for Trail Margin Notes: display responsive CSS Anchor Positioning sidenotes alongside WordPress native footnotes.',
	github: 'https://github.com/courtneyr-dev/margin-sidenotes',
	wporg: null,
	version: '1.0.1',
	requiresWP: '6.6',
	requiresPHP: '8.2',
	author: 'Courtney Robertson',
	authorUrl: 'https://courtneyr.dev/',
};
