# Changelog

All notable changes to Trail Margin Notes are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.2] - 2026-12-28

### Fixed
- Footnotes blocks with a background, border, shadow, spacing, or minimum height no longer leave an empty box under the article while the notes sit in the margin.
- Sidenotes come back after a script moves the footnotes list while the notes are being placed. Before, they stayed off until the next page load.
- Sidenotes no longer keep switching on and off when overlaps come and go on a page that changes constantly. After 10 tries, the notes stay at the end of the post until the next page load.
- When a note has no matching reference on the page, all the notes stay in the list at the end, with the block's own colors. This includes posts split into pages, when a reference is on another page. Before, one such note could push later sidenotes away from their sentences.

## [1.0.1] - 2026-12-21

### Fixed
- Fixed-position widgets now trigger footnotes only when they overlap a note. Sidenotes return when you scroll clear of the widget.

## [1.0.0] - 2026-12-09

### Added
- Author **Note placement** setting on WordPress Core's `core/footnotes` block (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin` with RTL-aware labels and prose-aligned editor preview).
- Progressive CSS Anchor Positioning layout (`--msid-anchor`, `anchor()`, `--msid-sidenote` collision stacking, logical inline offsets, and trailing article bottom clearance).
- Automatic responsive, obstruction, sidebar, overflow, and post-layout collision fallbacks preserving native end-of-article footnotes with zero frontend preference bar or `localStorage`.
- Conditional asset loading (only loaded on eligible singular articles with rendered footnotes), PHPUnit + Node unit test suites, and cross-browser Playwright E2E + Axe + visual regression suites.
