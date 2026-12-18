# AGENTS.md — Trail Margin Notes

## Project

- Name: Trail Margin Notes
- Slug: `trail-margin-notes`
- Text Domain: `trail-margin-notes`
- Prefix: `msid_` (functions, hooks, JS config), `MSID_` (constants), `--msid-` (CSS custom properties), `msid-` (CSS classes and `data-msid-*` attributes)
- Namespace: `MarginSidenotes`
- Min WP: `6.6` | Tested up to: `7.2` | Min PHP: `8.2`
- License: `GPL-2.0-or-later`
- Planning notes: `~/no-icloud/2nd Brain/1. Projects/Margin Sidenotes/Project Overview.md`

## Core Architecture

- Sidenotes are a progressive-enhancement presentation layer over WordPress Core's `core/footnotes` block and `footnotes` post meta.
- Never register a duplicate footnote block, custom post type, or shortcode, and never duplicate footnote content in the DOM or accessibility tree.
- `build/` artifacts are committed in git so direct Git installs and WordPress Playground blueprints work without a local build step.

## Standards

- WordPress Coding Standards (`composer phpcs`), PHPStan level 6 (`composer phpstan`), `@wordpress/scripts` JS and CSS lint (`npm run lint:js`, `npm run lint:css`).
- WCAG 2.2 AA compliance for all editor and frontend UI.
- Security Trinity: sanitize input, validate against allowlists, escape output contextually.
- Commit convention: Emoji-Log (`📦 NEW:`, `👌 IMPROVE:`, `🐛 FIX:`, `📖 DOC:`, `🚀 RELEASE:`, `🤖 TEST:`, `‼️ BREAKING:`).
- Release gate: never tag, push, or publish to WordPress.org without explicit user authorization.
