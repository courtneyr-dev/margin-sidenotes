# Manual QA checklist (physical Safari & assistive technology)

Complete these human-only hardware and screen-reader checks before tagging a release or submitting Margin Sidenotes to WordPress.org. Automated Playwright and Axe WCAG 2.2 AA checks establish baseline layout and DOM behavior, not real device input or live speech output.

## Launch a local preview environment

Start a local WordPress instance with all seeded edge-case posts from the repository root:

```bash
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/margin-sidenotes" \
  --mount-before-install="$PWD/tests/e2e/fixtures/classic-sidebar-theme:/wordpress/wp-content/themes/classic-sidebar-theme" \
  --mount-before-install="$PWD/tests/e2e/fixtures/mu-plugins:/wordpress/wp-content/mu-plugins" \
  --blueprint=./tests/e2e/fixtures/e2e-blueprint.json
```

Alternatively, use the WordPress Playground link posted by [.github/workflows/playground-preview.yml](../.github/workflows/playground-preview.yml) on a repository PR, or open [blueprint.json](../blueprint.json) directly once `main` is updated.

### Seeded test routes

| Route | Scenario |
| --- | --- |
| `/sidenotes-demo/` | Right-margin default with 8 complex notes (consecutive stacked citations, long URL, inline SVG diagram, `<details>` toggle, comment clearance) |
| `/sidenotes-left-demo/` | Opposite (`inline-start`) margin default |
| `/footnotes-default-demo/` | Author default set to `footnotes` with reader control at `>= 1024px` |
| `/rtl-sidenotes-demo/?msid_test_rtl=1` | Arabic RTL layout with `inline-end` notes in the physical left margin (uses the mounted `e2e-test-helpers.php` MU plugin above) |
| `/sidenotes-demo/?msid_test_dark=1` | Dark color scheme (`html { color-scheme: dark; }`; uses the mounted `e2e-test-helpers.php` MU plugin above) |
| `/no-footnotes-demo/` | Plain post without footnotes (zero frontend plugin assets) |
| `/` | Home/archive Query Loop view (traditional baseline footnotes only) |

## Physical iPadOS and macOS Safari checks

| Check | Expected outcome | Status |
| --- | --- | --- |
| iPad portrait (`768px` / `820px` / `834px`) on `/sidenotes-demo/` | Centered narrow prose falls back automatically to end-of-article footnotes; `.msid-reader-control` stays hidden; zero horizontal scroll | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| iPad portrait (`768px`–`834px`) on an editorial layout with `>= 228px` clear margin | Author's default margin placement activates cleanly with `.msid-reader-control` hidden | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| iPad landscape (`1024px+`) on `/footnotes-default-demo/` | **Note placement** selector renders before the first footnote reference; switching to **Sidenotes** aligns notes cleanly beside references without reloading | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| Device rotation (landscape -> portrait -> landscape) | Rotating to portrait restores end-of-article footnotes automatically; rotating back restores the reader's selected sidenotes mode without overwriting `msid_note_placement` | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| Pinch zoom & Safari text zoom (`200%`) | When zoom shrinks unobstructed margin below `228px`, notes drop cleanly to the bottom with zero clipping or horizontal scroll | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| Touch target spacing & tap comfort | Radio options (`>= 24px` tall), **Move to left/right margin** button (`>= 28px` tall), superscript refs, and `↩︎` return links activate cleanly without accidental neighboring taps | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| Real Safari WebKit chained collision test on `/sidenotes-demo/` | Notes `3`, `4`, and `5` stack vertically with clean gap (`>= 12px`), Note `7`'s SVG diagram fits within column bounds, and Note `8` clears comments below | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |

## Standalone screen-reader checks (VoiceOver & NVDA)

Test VoiceOver on macOS (`Command+F5` + Safari) and iOS (iPad/iPhone Safari), plus NVDA on Windows (Firefox or Edge).

| Check | Expected outcome | Status |
| --- | --- | --- |
| Landmark & group announcement | Screen reader exposes `Note placement` region (`<section aria-label="Note placement">`) containing `<fieldset>` grouping **Author's default**, **Footnotes**, and **Sidenotes** radios (`<nav>` is not misused for non-link controls) | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Radio selected state & side toggle | Active option announces `checked` state; **Move to left margin** / **Move to right margin** updates label dynamically when activated | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Live-region feedback on change | Switching options politely speaks the active mode (`Showing notes as footnotes...`, `Showing notes as sidenotes in the right/left margin.`, or `Restored author's default note placement...`) | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Live-region & focus survival on forced fallback | Triggering post-layout fallback (where control hides automatically) still speaks the fallback announcement via the outside `.msid-sr-only[data-msid-live="1"]` node and places focus inside `.msid-scope`, not on `body` | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Reference -> sidenote -> return round trip | Activating superscript `1` moves to `#fn-demo-1`, reads the note without duplicate note nodes in the VoiceOver Rotor or NVDA Elements List, and activating `↩︎` returns to `#fn-demo-1-link` | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Forced colors / Windows High Contrast | With high-contrast mode enabled, radio controls restore system radio chrome, control/sidenote borders map to `CanvasText`, and paired focus/hover highlights render in `Highlight` color | Not yet verified on Windows NVDA (standalone AT logs pending) |
| Block editor preview semantics (Gutenberg) | Editing `core/footnotes` with **Sidenotes — right margin** selected keeps RichText editing functional, announces **Note placement** InspectorControls clearly, and avoids breaking footnote list navigation | Not yet verified on Windows NVDA (standalone AT logs pending) |

## Human QA sign-off log

| Device / OS | Browser / AT version | Tester | Date | Result | Notes |
| --- | --- | --- | --- | --- | --- |
| iPad (iPadOS) | Safari (version not recorded separately) | Courtney Robertson | 2026-12-10 | Passed | Hardware pass confirmed (device/OS versions not recorded separately) |
| Mac (macOS) | Desktop Safari (version not recorded separately) | Courtney Robertson | 2026-12-10 | Passed | Hardware pass confirmed (device/OS versions not recorded separately) |
| Windows PC | Firefox/Edge + NVDA + High Contrast | Pending | Pending | Not yet verified on Windows NVDA | Elements List, radio group, `forced-colors` |
