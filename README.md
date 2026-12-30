# Forma

UI token presets, GPU-only motion primitives, static CSS checks, and Playwright browser audit CLI.

## What It Does

* `list`: Lists available CSS token presets, motion helpers, and automated audit checks.
* `preset`: Exports curated neutral/ink CSS token ramps (`editorial-paper`, `obsidian-instrument`, `swiss-grid`, `quiet-studio`) with `prefers-reduced-motion` support.
* `scaffold`: Copies `motion-primitives.js` (ease-out curves, snappy springs, eased gradients, popover transform origins) into a target project.
* `check-css`: Scans CSS/JSX/HTML source files for `transition: all`, layout-property animations, `animate-pulse`, missing `tabular-nums`, and heavy heading weights.
* `tokens-diff`: Compares CSS custom property changes across two stylesheets.
* `audit`: Launches headless Chromium via Playwright across desktop (`1440x900`) and mobile (`390x844`) viewports, captures screenshots, and scores 14 layout, contrast, landmark, touch-target, and anti-slop checks.

## Usage

```bash
node bin/forma.mjs list
node bin/forma.mjs preset editorial-paper --out ./src/styles/tokens.css
node bin/forma.mjs check-css ./src
node bin/forma.mjs audit http://127.0.0.1:5173 --out-dir ./tests/screenshots/audit
```

## Tests

```bash
node --test tests/forma.test.mjs
```
