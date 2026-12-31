---
name: design-systems
description: Scaffold curated surface tokens (editorial-paper, obsidian-instrument, quiet-studio, swiss-grid) and export JSON token maps.
---

# Design Systems Skill

## Workflow
1. Choose a surface preset and write tokens:
   ```bash
   node bin/forma.mjs preset obsidian-instrument --out tokens.css
   ```
2. Export CSS variables to JSON for Tailwind/JS consumers:
   ```bash
   node pipelines/export_tokens.mjs presets/obsidian-instrument.css
   ```
3. Keep heading weights <= 600, enforce `tabular-nums` on metrics, and nest inner radii (`outerRadius - padding`).
