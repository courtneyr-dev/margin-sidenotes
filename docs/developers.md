# Developer hooks and configuration

Sidenotes for WordPress exposes two PHP filters for customizing breakpoints, margin geometry, and context eligibility.

## `sfwp_config`

Filters the responsive breakpoints, layout geometry thresholds, storage key, and reader side-choice toggle sent to the frontend script via `window.sfwpConfig`.

```php
add_filter(
	'sfwp_config',
	static function ( array $config, int $post_id ): array {
		$config['breakpoints']['tablet']  = 768;
		$config['breakpoints']['desktop'] = 1024;
		$config['layout']['minNoteWidth'] = 200;
		$config['layout']['maxNoteWidth'] = 300;
		$config['layout']['marginGap']    = 32;
		$config['layout']['outerPadding'] = 20;
		$config['layout']['noteGap']      = 18;
		$config['allowReaderSideChoice']  = true;

		return $config;
	},
	10,
	2
);
```

### Default configuration values

- `breakpoints.tablet`: `768` (minimum `320`)
- `breakpoints.desktop`: `1024` (clamped `>= breakpoints.tablet`)
- `layout.minNoteWidth`: `184` (minimum `120`)
- `layout.maxNoteWidth`: `280` (clamped `>= layout.minNoteWidth`)
- `layout.marginGap`: `28` (minimum `8`)
- `layout.outerPadding`: `16` (minimum `0`)
- `layout.noteGap`: `16` (minimum `4`)
- `allowReaderSideChoice`: `true` (renders a margin-side toggle button only when both margins fit)
- `storageKey`: `'sfwp_note_placement'` (sanitized with `sanitize_key()`)

## `sfwp_is_eligible_context`

Filters whether a given request or block instance receives sidenote HTML annotations (`data-sfwp-*` attributes and `--sfwp-anchor` custom properties). By default, eligibility is restricted to unlocked singular posts matching the queried object (`! is_admin()`, `! is_feed()`, `! is_embed()`, `! post_password_required()`).

```php
add_filter(
	'sfwp_is_eligible_context',
	static function ( bool $eligible, ?WP_Block $block ): bool {
		if ( is_post_type_archive( 'essay' ) ) {
			return false;
		}
		return $eligible;
	},
	10,
	2
);
```

## DOM state attributes

Developers inspecting or styling rendered states can rely on the following attributes managed by `src/frontend/view.js`:

- `.sfwp-scope[data-sfwp-active="true"|"false"]`: Active sidenote state on the article scope container.
- `ol.wp-block-footnotes[data-sfwp-author-placement]`: Sanitized author setting (`footnotes`, `inline-end`, `inline-start`).
- `ol.wp-block-footnotes[data-sfwp-side]`: Active logical placement (`inline-end`, `inline-start`) when active.
- `ol.wp-block-footnotes[data-sfwp-fallback-reason]`: Diagnostic reason when falling back (`viewport-below-tablet`, `insufficient-margin`, `unsupported-css`, `vertical-collision`, `horizontal-overflow`, `prose-overlap`, `element-overlap`, `css-not-applied`).
