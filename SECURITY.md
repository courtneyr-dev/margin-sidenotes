# Security policy

## Reporting a vulnerability

If you discover a security issue in Sidenotes for WordPress, please do not open a public GitHub issue. Contact the maintainer privately through the repository's GitHub Security Advisory tab or via [courtneyr.dev](https://courtneyr.dev).

Include:

- Affected WordPress, PHP, and plugin versions
- Clear reproduction steps or a minimal proof of concept
- Observed behavior versus expected behavior

## Security posture

- Sidenotes for WordPress stores no sensitive user data and makes zero external network requests.
- Reader placement preferences remain strictly first-party in browser `localStorage`.
- All rendered HTML annotations use WordPress's `WP_HTML_Tag_Processor`, enum allowlist validation, and deterministic CSS `<dashed-ident>` hashes (`--sfwp-r-*`).
- Password-protected posts, feeds, embeds, REST responses, and non-singular archives are excluded from enhanced annotation by default.
