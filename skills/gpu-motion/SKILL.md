---
name: gpu-motion
description: Apply GPU-only springs, eased gradients, and origin-aware popovers without layout-thrashing animations.
---

# GPU Motion Skill

## Workflow
1. Scaffold `templates/motion-primitives.js` into your project:
   ```bash
   node bin/forma.mjs scaffold motion-primitives --out ./src/lib
   ```
2. Animate only `transform` and `opacity`; never use `transition: all` or animate `width`/`top`/`left`.
3. Honor `prefers-reduced-motion` on every interactive surface.
