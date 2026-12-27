---
title: Developers
description: "PHP filter hooks (`msid_config`, `msid_is_eligible_context`), DOM state attributes, CSS anchor naming, and verified browser support."
---

Trail Margin Notes exposes two PHP filter hooks and deterministic DOM state attributes for developers extending themes or inspecting behavior.

## `msid_config`

Filters the responsive tablet breakpoint and margin geometry thresholds passed to the frontend script in `window.msidConfig`:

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

- `breakpoints.tablet`: `768` (clamped to minimum `320`)
- `layout.minNoteWidth`: `184` (clamped to minimum `120`)
- `layout.maxNoteWidth`: `280` (clamped `>= layout.minNoteWidth`)
- `layout.marginGap`: `28` (clamped to minimum `8`)
- `layout.outerPadding`: `16` (clamped to minimum `0`)
- `layout.noteGap`: `16` (clamped to minimum `4`)

## `msid_is_eligible_context`

Filters whether a post or Footnotes block instance receives sidenote HTML markup attributes (`data-msid-*` and `--msid-anchor`). Default checks require an unlocked singular view matching the queried post (`! is_admin()`, `! is_feed()`, `! is_embed()`, `! post_password_required()`):

```php
add_filter(
    'msid_is_eligible_context',
    static function ( bool $eligible, ?WP_Block $block ): bool {
        if ( is_singular( 'glossary' ) ) {
            return false;
        }
        return $eligible;
    },
    10,
    2
);
```

## CSS anchor binding and DOM state attributes

`MarginSidenotes\Renderer` uses `WP_HTML_Tag_Processor` to set an inline CSS custom property for each reference. The browser can read the anchor name without typed CSS `attr()`.

```text
--msid-anchor: --msid-r-{post_id}-{instance}-{md5_10};
```

Prefixing with `--msid-r-` keeps legacy numeric WordPress 6.3 through 7.1 footnote UUIDs valid inside CSS `<dashed-ident>` names and supports multiple Footnotes blocks on one page cleanly.

Inspect these runtime attributes on the frontend:

- `.msid-scope[data-msid-active="true"|"false"]`: Active sidenote presentation state on the post scope wrapper.
- `ol.wp-block-footnotes[data-msid-author-placement]`: Sanitized author placement (`footnotes`, `inline-end`, or `inline-start`).
- `ol.wp-block-footnotes[data-msid-side]`: Active logical side (`inline-end` or `inline-start`) when sidenotes are active.
- `ol.wp-block-footnotes[data-msid-fallback-reason]`: Fallback cause (`author-default-footnotes`, `viewport-below-tablet`, `insufficient-margin`, `unsupported-css`, `incompatible-containing-block`, `unpaired-note`, `hidden-reference`, `vertical-collision`, `anchor-not-resolved`, `horizontal-overflow`, `prose-overlap`, `element-overlap`, or `css-not-applied`).

## Browser support and compatibility gates

CSS rules sit inside `@supports ((anchor-name: --msid-a) and (position-anchor: --msid-a) and (top: max(anchor(top), anchor(--msid-a bottom, 0px) + 1px)))`, mirrored by `CSS.supports()` checks in JavaScript. Supported browsers: Chrome 125+, Firefox 147+, and Safari 26.5+ (earlier Safari 26 builds hit WebKit bug `#315704` on chained notes, which triggers post-layout collision checks and cleanly keeps bottom footnotes).

End-to-end Playwright `1.65.2` tests pass across Chromium `159.0` (`21 / 21`), Firefox `159.0` (`20 / 20`, 1 Chromium-only admin test skipped), and WebKit `27.2` (`20 / 20`).
