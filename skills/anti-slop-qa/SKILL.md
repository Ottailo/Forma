---
name: anti-slop-qa
description: Run static CSS/JSX anti-slop linting and 16-check Playwright browser audits before shipping UI.
---

# Anti-Slop QA Skill

## Workflow
1. Run static + optional live URL audit:
   ```bash
   node pipelines/visual_audit.mjs templates/landing-shell
   ```
2. For interactive inspection, connect Playwright MCP via `mcp/mcp-config.example.json`.
3. Confirm `check-css` reports zero violations and `audit <url>` passes all 16 checks.
