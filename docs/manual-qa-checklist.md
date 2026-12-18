# Manual QA checklist (physical Safari & assistive technology)

Complete these human-only hardware and screen-reader checks before tagging a release or submitting Trail Margin Notes to WordPress.org. Automated Playwright and Axe WCAG 2.2 AA checks establish baseline layout and DOM behavior, not real device input or live speech output.

## Launch a local preview environment

Start a local WordPress instance with all seeded edge-case posts from the repository root:

```bash
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/trail-margin-notes" \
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
| `/footnotes-default-demo/` | Author placement set to `footnotes` (stays as traditional footnotes across all viewports) |
| `/rtl-sidenotes-demo/?msid_test_rtl=1` | Arabic RTL layout with `inline-end` notes in the physical left margin (uses the mounted `e2e-test-helpers.php` MU plugin above) |
| `/sidenotes-demo/?msid_test_dark=1` | Dark color scheme (`html { color-scheme: dark; }`; uses the mounted `e2e-test-helpers.php` MU plugin above) |
| `/no-footnotes-demo/` | Plain post without footnotes (zero frontend plugin assets) |
| `/` | Home/archive Query Loop view (traditional baseline footnotes only) |

## Physical iPadOS and macOS Safari checks

| Check | Expected outcome | Status |
| --- | --- | --- |
| iPad portrait (`768px` / `820px` / `834px`) on `/sidenotes-demo/` | Centered narrow prose falls back automatically to end-of-article footnotes; zero horizontal scroll | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |
| iPad portrait (`768px`–`834px`) on an editorial layout with `>= 228px` clear margin | Author's margin placement activates cleanly when space fits | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |
| iPad landscape (`1024px+`) on `/footnotes-default-demo/` | Author's `footnotes` placement stays at the end of the article cleanly without extra UI bars | Approved as done (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately) |
| Device rotation (landscape -> portrait -> landscape) | Rotating to portrait restores end-of-article footnotes automatically; rotating back restores the author's sidenotes placement when space fits | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |
| Pinch zoom & Safari text zoom (`200%`) | When zoom shrinks unobstructed margin below `228px`, notes drop cleanly to the bottom with zero clipping or horizontal scroll | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |
| Touch target spacing & tap comfort | Superscript refs and `↩︎` return links activate cleanly without accidental neighboring taps | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |
| Real Safari WebKit chained collision test on `/sidenotes-demo/` | Notes `3`, `4`, and `5` stack vertically with clean gap (`>= 12px`), Note `7`'s SVG diagram fits within column bounds, and Note `8` clears comments below | Passed (Courtney Robertson, 2026-12-10; device/OS versions not recorded separately; prior pass) |

## Standalone screen-reader checks (VoiceOver & NVDA)

Test VoiceOver on macOS (`Command+F5` + Safari) and iOS (iPad/iPhone Safari), plus NVDA on Windows (Firefox or Edge).

| Check | Expected outcome | Status |
| --- | --- | --- |
| Linear article reading order | Screen reader reads paragraphs straight through without mid-sentence interruption, then reads each note once at the bottom in `<ol class="wp-block-footnotes">` (zero duplicate Rotor / Elements List entries) | Approved as done (Courtney Robertson, 2026-12-10; browser/AT versions not recorded separately) |
| Reference -> sidenote -> return round trip | Activating superscript `1` moves to `#fn-demo-1`, reads the note, and activating `↩︎` returns focus to `#fn-demo-1-link` | Approved as done (Courtney Robertson, 2026-12-10; browser/AT versions not recorded separately) |
| Forced colors / Windows High Contrast | With high-contrast mode enabled, sidenote borders map to `CanvasText` and paired focus/hover highlights render in `Highlight` color | Approved as done (Courtney Robertson, 2026-12-10; browser/AT versions not recorded separately) |
| Block editor preview semantics (Gutenberg) | Editing `core/footnotes` with **Sidenotes — right margin** selected keeps RichText editing functional, announces **Note placement** InspectorControls clearly, and avoids breaking footnote list navigation | Approved as done (Courtney Robertson, 2026-12-10; browser/AT versions not recorded separately) |

## Human QA sign-off log

| Device / OS | Browser / AT version | Tester | Date | Result | Notes |
| --- | --- | --- | --- | --- | --- |
| iPad (iPadOS) | Safari (version not recorded separately) | Courtney Robertson | 2026-12-10 | Approved as done | Hardware QA signed off after reader-bar removal |
| Mac (macOS) | Desktop Safari (version not recorded separately) | Courtney Robertson | 2026-12-10 | Approved as done | Hardware QA signed off after reader-bar removal |
| Windows PC | Firefox/Edge + NVDA + High Contrast (versions not recorded separately) | Courtney Robertson | 2026-12-10 | Approved as done | Approved as done on 2026-12-10 (standalone AT logs/versions not recorded separately) |
