// GPU-only motion constants (transform & opacity only, zero layout thrashing)
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];
export const EASE_OUT_QUINT = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const VIEWPORT_ONCE = {
  once: true,
  margin: "-64px",
};

export function fadeUpProps(reducedMotion = false, delay = 0) {
  if (reducedMotion) {
    return {};
  }
  return {
    initial: { opacity: 0, y: 12 },
    whileInView: { opacity: 1, y: 0 },
    viewport: VIEWPORT_ONCE,
    transition: { duration: 0.32, delay, ease: EASE_OUT_EXPO },
  };
}

/**
 * Physical press feedback: scales children too (label + icon move together).
 */
export function pressableProps(reducedMotion = false) {
  if (reducedMotion) {
    return {};
  }
  return {
    whileTap: { scale: 0.97 },
    transition: { duration: 0.16, ease: EASE_OUT_EXPO },
  };
}

/**
 * Generate eased CSS linear-gradient stops so fades have no visible hard edge.
 * Extracted from emilkowalski-skills/ui-cheatsheet.md ("eased gradient").
 */
export function easedGradient(
  rgb = "0, 0, 0",
  direction = "to bottom",
  stops = 8,
  maxAlpha = 1
) {
  const count = Math.max(3, stops);
  const cubicOut = (t) => 1 - Math.pow(1 - t, 3);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const alpha = Number((cubicOut(t) * maxAlpha).toFixed(4));
    const pct = Number((t * 100).toFixed(2));
    parts.push(`rgba(${rgb}, ${alpha}) ${pct}%`);
  }
  return `linear-gradient(${direction}, ${parts.join(", ")})`;
}

/**
 * Compute CSS transform-origin anchored to trigger side (modals stay centered).
 * Extracted from emilkowalski-skills/ui-cheatsheet.md & RECIPES.md.
 */
export function getPopoverTransformOrigin(placement = "bottom-start") {
  const map = {
    "top": "bottom center",
    "top-start": "bottom left",
    "top-end": "bottom right",
    "bottom": "top center",
    "bottom-start": "top left",
    "bottom-end": "top right",
    "left": "right center",
    "left-start": "right top",
    "left-end": "right bottom",
    "right": "left center",
    "right-start": "left top",
    "right-end": "left bottom",
  };
  return map[placement] || "top left";
}

/**
 * Framer Motion props for trigger-anchored popovers, dropdowns, and selects.
 * Uses ease-out under 300ms and transform-origin at the trigger.
 */
export function popoverOriginProps(placement = "bottom-start", reducedMotion = false) {
  const transformOrigin = getPopoverTransformOrigin(placement);
  if (reducedMotion) {
    return { style: { transformOrigin } };
  }
  return {
    style: { transformOrigin },
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.95 },
    transition: { duration: 0.2, ease: EASE_OUT_EXPO },
  };
}
