# Changelog

All notable changes to Sidenotes for WordPress are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-09

### Added
- Author **Note placement** setting on WordPress Core's `core/footnotes` block (`Footnotes`, `Sidenotes — right margin`, `Sidenotes — left margin` with RTL-aware labels and responsive desktop/tablet/mobile editor preview).
- Progressive CSS Anchor Positioning layout (`--sfwp-anchor`, `anchor()`, `--sfwp-sidenote` collision stacking, logical inline offsets, and trailing article bottom clearance).
- Accessible reader **Note placement** preference selector on eligible viewports (`>= 1024px`) with live switching, scroll/focus preservation, optional opposite-margin toggle when both margins fit, and resilient `localStorage` persistence.
- Automatic responsive, obstruction, sidebar, overflow, and post-layout collision fallbacks preserving native end-of-article footnotes.
- Conditional asset loading (only loaded on eligible singular articles with rendered footnotes), PHPUnit + Node unit test suites, and cross-browser Playwright E2E + Axe + visual regression suites.
