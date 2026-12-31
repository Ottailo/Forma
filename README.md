<p align="center">
  <img src="assets/banner.svg" alt="Forma UI Studio Banner" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.0.0-10b981?style=flat-square" alt="Version 2.0.0" />
  <img src="https://img.shields.io/badge/tier-build--studio-34d399?style=flat-square" alt="Build Studio" />
  <img src="https://img.shields.io/badge/license-MIT-10b981?style=flat-square" alt="MIT License" />
</p>

# Forma

**Kill generic AI UI slop before it ever hits production.**

Every LLM loves `transition: all`, bloated `font-weight: 800` headings, unnested card radii, and `animate-pulse` skeletons. **Forma** gives your agent curated surface presets (`editorial-paper`, `obsidian-instrument`, `quiet-studio`, `swiss-grid`), GPU-only motion primitives, Playwright MCP config, and a 16-check browser + static CSS/JSX audit that fails fast on sloppy UI.

```mermaid
flowchart LR
  P[presets/*.css + motion-primitives.js] --> UI[templates/landing-shell/]
  UI -->|pipelines/visual_audit.mjs| S[check-css static scan]
  S -->|optional --url| PW[16-check Playwright audit]
```

## Quickstart

```bash
git clone https://github.com/Ottailo/Forma.git
cd Forma
node setup/install.mjs --check
node setup/install.mjs core
```

## Install Profiles

| Profile | What it configures / installs | Hardware |
| --- | --- | --- |
| `core` | Forma CSS presets, motion primitives & static CSS/JSX scanner | CPU |
| `playwright` | Playwright + Chromium for live 16-check browser audits | CPU |
| `a11y` | Optional axe-core & Lighthouse CLI notes | CPU |

## Deterministic Gates (`bin/forma.mjs`)

* `check-css`: Catches `transition: all`, layout-property animations (`width`/`top`/`left`), `animate-pulse`, missing `tabular-nums`, unnested radii, and `>600` heading weights.
* `audit <url>`: Runs the 16-check Playwright runtime audit across desktop and mobile viewports.
* `preset` / `scaffold` / `tokens-diff`: Generates curated token CSS, scaffolds GPU motion helpers, and diffs token files.
* `pipelines/export_tokens.mjs`: Exports CSS custom properties into structured JSON.

## Works Anywhere

Zero external Node dependencies for `core` — clone into `~/Downloads/Forma` or any repo and run `node bin/forma.mjs`.

## Tests

```bash
node --test tests/forma.test.mjs
```
