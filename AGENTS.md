# AGENTS.md — Forma UI Design & Motion Studio

You are working inside **Forma**, a UI design system, GPU-only motion primitives, Playwright MCP, and anti-slop browser verification studio.

## Golden Rules

1. **Start with `core` (`node setup/install.mjs core`).** Scaffold with Forma's curated token presets (`presets/*.css`) and GPU-only primitives (`templates/motion-primitives.js`).
2. **Never vendor upstream repositories.** Upstream skills and references are pinned in `engine.manifest.json`.
3. **Zero AI-slop defaults.** Enforce `node bin/forma.mjs check-css <dir>` and `node pipelines/visual_audit.mjs <dir>` before delivery.

## Task-to-Tool Routing

| What you need | Primary Tool(s) | Skill |
| --- | --- | --- |
| Token presets & landing shell | `presets/*.css`, `templates/landing-shell/` | `skills/design-systems/SKILL.md` |
| GPU-only springs & transitions | `templates/motion-primitives.js` | `skills/gpu-motion/SKILL.md` |
| Static CSS/JSX + Playwright 16-check audit | `pipelines/visual_audit.mjs` + `mcp/mcp-config.example.json` | `skills/anti-slop-qa/SKILL.md` |
| Export CSS tokens to JSON | `pipelines/export_tokens.mjs` | `skills/design-systems/SKILL.md` |
