# Forma

UI design system, GPU-only motion primitives, Playwright MCP, static anti-slop scanner, and 16-check browser audit studio (`bin/forma.mjs`).

## Quickstart

```bash
node setup/install.mjs --check
node setup/install.mjs core
```

## Install Profiles

| Profile | What it configures / installs | Hardware |
| --- | --- | --- |
| `core` | Forma presets, motion primitives & static CSS/JSX scanner | CPU |
| `playwright` | Playwright + Chromium for live 16-check audit | CPU |
| `a11y` | Optional axe-core / Lighthouse notes | CPU |
| `all` | Runs `core`, `playwright`, `a11y` | CPU |

## Deterministic Gates

* `check-css`: Flags `transition: all`, layout-property animations, `animate-pulse`, missing `tabular-nums`, unnested radii, and `>600` heading weights.
* `audit <url>`: Runs the 16-check Playwright runtime audit.
* `tokens-diff`: Compares CSS token files cleanly.

## Tests

```bash
node --test tests/forma.test.mjs
```
