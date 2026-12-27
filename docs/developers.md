# Developer hooks and configuration

Trail Margin Notes exposes two PHP filters for customizing the responsive tablet breakpoint, margin geometry thresholds, and context eligibility.

## `msid_config`

Filters the tablet breakpoint and layout geometry thresholds sent to the frontend script via `window.msidConfig`.

```php
add_filter(
	'msid_config',
	static function ( array $config, int $post_id ): array {
		$config['breakpoints']['tablet']  = 768;
		$config['layout']['minNoteWidth'] = 200;
		$config['layout']['maxNoteWidth'] = 300;
		$config['layout']['marginGap']    = 32;
		$config['layout']['outerPadding'] = 20;
		$config['layout']['noteGap']      = 18;

		return $config;
	},
	10,
	2
);
```

### Default configuration values

- `breakpoints.tablet`: `768` (minimum `320`)
- `layout.minNoteWidth`: `184` (minimum `120`)
- `layout.maxNoteWidth`: `280` (clamped `>= layout.minNoteWidth`)
- `layout.marginGap`: `28` (minimum `8`)
- `layout.outerPadding`: `16` (minimum `0`)
- `layout.noteGap`: `16` (minimum `4`)

## `msid_is_eligible_context`

Filters whether a given request or block instance receives sidenote HTML annotations (`data-msid-*` attributes and `--msid-anchor` custom properties). By default, eligibility is restricted to unlocked singular posts matching the queried object (`! is_admin()`, `! is_feed()`, `! is_embed()`, `! post_password_required()`).

```php
add_filter(
	'msid_is_eligible_context',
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

- `.msid-scope[data-msid-active="true"|"false"]`: Active sidenote state on the article scope container.
- `ol.wp-block-footnotes[data-msid-author-placement]`: Sanitized author setting (`footnotes`, `inline-end`, `inline-start`).
- `ol.wp-block-footnotes[data-msid-side]`: Active logical placement (`inline-end`, `inline-start`) when active.
- `ol.wp-block-footnotes[data-msid-fallback-reason]`: Diagnostic reason when falling back (`author-default-footnotes`, `viewport-below-tablet`, `insufficient-margin`, `unsupported-css`, `incompatible-containing-block`, `unpaired-note`, `hidden-reference`, `vertical-collision`, `anchor-not-resolved`, `horizontal-overflow`, `prose-overlap`, `element-overlap`, `css-not-applied`).
