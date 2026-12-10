## Summary

<!-- What changed and why. -->

## Documentation checklist

Skip for purely internal refactors with no user-facing effect.

- [ ] User-facing behavior changes are documented in `docs/src/content/docs/`
- [ ] Block editor labels and defaults in the docs match `src/`
- [ ] Screenshots remain current across `docs/screenshots/`, `.wordpress-org/`, and `docs/src/assets/screenshots/`
- [ ] Accessibility implications were reviewed (WCAG 2.2 AA and screen-reader DOM order)
- [ ] `README.md` remains accurate
- [ ] `readme.txt` remains accurate (description, versions, changelog)
- [ ] Docs links and accessibility pass (`cd docs && npm run build && SKIP_EXTERNAL=1 npm run check:links && npm run check:a11y`)
- [ ] Release notes describe the user impact
