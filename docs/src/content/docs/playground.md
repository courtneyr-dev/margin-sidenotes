---
title: WordPress Playground demo
description: "Run Trail Margin Notes live in your browser via WordPress Playground with sample stacked notes, RTL prose, long URLs, and theme fallbacks."
---

Test Trail Margin Notes directly in your browser with zero WordPress setup required.

## Open from GitHub

Launch the preconfigured demo site in WordPress Playground:

[Launch Trail Margin Notes in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/courtneyr-dev/margin-sidenotes/main/blueprint.json)

The blueprint installs Trail Margin Notes from `main`, activates it, seeds the demo posts from `examples/seed-demo.php`, and lands on `/sidenotes-demo/`.

## Sample scenarios seeded in the demo

- `/sidenotes-demo/`: Right-margin default with 8 notes covering consecutive stacked references (`3`, `4`, `5`), long unbreakable URL wrapping, an inline SVG diagram (`7`), an expandable toggle, and trailing comment clearance (`8`).
- `/sidenotes-left-demo/`: Opposite (`inline-start`) margin placement.
- `/footnotes-default-demo/`: Author placement set to traditional `Footnotes` at the bottom across every viewport.
- `/legacy-uuid-demo/`: WordPress 6.3 through 7.1 numeric-leading footnote UUID compatibility.
- `/rtl-sidenotes-demo/`: Arabic right-to-left prose displaying `inline-end` notes in the physical left margin.
- `/no-footnotes-demo/`: Plain post confirming zero frontend plugin scripts or styles load without footnotes.

## Run locally with Playground CLI

From a cloned plugin checkout:

```bash
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/trail-margin-notes" \
  --blueprint=./tests/e2e/fixtures/e2e-blueprint.json
```
