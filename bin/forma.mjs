#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PRESETS_DIR = path.join(ROOT_DIR, "presets");
const TEMPLATES_DIR = path.join(ROOT_DIR, "templates");

const AUDIT_CHECK_IDS = [
  "zero_console_errors",
  "no_desktop_overflow",
  "no_mobile_overflow",
  "no_broken_images",
  "no_circular_status_dots",
  "no_slop_copy",
  "heading_weight_discipline",
  "contrast_ratio",
  "hero_above_fold",
  "no_transition_all_or_pulse",
  "semantic_landmarks",
  "mobile_touch_targets",
  "fonts_loaded",
  "reduced_motion_support",
  "form_input_labels",
  "nav_single_line_and_h1_scale",
];

function parseArgs(argv) {
  const args = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      args.push(token);
    }
  }
  return { args, flags };
}

function loadCatalog() {
  const raw = fs.readFileSync(path.join(PRESETS_DIR, "index.json"), "utf8");
  return JSON.parse(raw);
}

async function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    path.resolve(ROOT_DIR, "../../ottailo-portfolio/node_modules/playwright/index.mjs"),
    "/usr/lib/node_modules/omniroute/node_modules/playwright/index.mjs",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return await import(pathToFileURL(candidate).href);
    }
  }
  return await import("playwright");
}

function cmdList() {
  const catalog = loadCatalog();
  const output = {
    engine: "@ottailo/forma",
    commands: ["list", "preset", "scaffold", "audit", "check-css", "tokens-diff"],
    presets: catalog.presets.map((p) => ({ name: p.name, mode: p.mode, description: p.description })),
    templates: catalog.templates,
    auditChecks: AUDIT_CHECK_IDS,
  };
  console.log(JSON.stringify(output, null, 2));
}

function cmdPreset(name, flags) {
  if (!name) {
    console.error("Usage: forma preset <name> [--out <file>]");
    process.exit(1);
  }
  const catalog = loadCatalog();
  const match = catalog.presets.find((p) => p.name === name);
  if (!match) {
    console.error(`Unknown preset "${name}". Available: ${catalog.presets.map((p) => p.name).join(", ")}`);
    process.exit(1);
  }
  const cssPath = path.join(ROOT_DIR, match.file);
  const content = fs.readFileSync(cssPath, "utf8");
  if (flags.out) {
    const outPath = path.resolve(String(flags.out));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, content, "utf8");
    console.log(JSON.stringify({ ok: true, preset: name, out: outPath }));
  } else {
    process.stdout.write(content);
  }
}

function cmdScaffold(name, flags) {
  if (!name) {
    console.error("Usage: forma scaffold <template> [--out <dir>]");
    process.exit(1);
  }
  const catalog = loadCatalog();
  const match = catalog.templates.find((t) => t.name === name);
  if (!match) {
    console.error(`Unknown template "${name}". Available: ${catalog.templates.map((t) => t.name).join(", ")}`);
    process.exit(1);
  }
  const outDir = path.resolve(String(flags.out || "."));
  fs.mkdirSync(outDir, { recursive: true });
  const copied = [];
  for (const file of match.files) {
    const src = path.join(TEMPLATES_DIR, file);
    const dst = path.join(outDir, file);
    fs.copyFileSync(src, dst);
    copied.push(dst);
  }
  console.log(JSON.stringify({ ok: true, template: name, files: copied }, null, 2));
}

async function launchBrowser(pw) {
  try {
    return await pw.chromium.launch({ headless: true });
  } catch (err) {
    const localAppData = process.env.LOCALAPPDATA || "";
    const msPwDir = path.join(localAppData, "ms-playwright");
    if (localAppData && fs.existsSync(msPwDir)) {
      const dirs = fs
        .readdirSync(msPwDir)
        .filter((d) => d.startsWith("chromium_headless_shell-"))
        .sort()
        .reverse();
      for (const d of dirs) {
        const exe = path.join(msPwDir, d, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
        if (fs.existsSync(exe)) {
          return await pw.chromium.launch({ headless: true, executablePath: exe });
        }
      }
    }
    for (const cacheBase of [
      process.env.HOME ? path.join(process.env.HOME, ".cache", "ms-playwright") : "",
      "/var/lib/openbot/.cache/ms-playwright",
      "/home/ubuntu/.cache/ms-playwright",
    ].filter(Boolean)) {
      if (!fs.existsSync(cacheBase)) continue;
      const dirs = fs
        .readdirSync(cacheBase)
        .filter((d) => d.startsWith("chromium_headless_shell-") || d.startsWith("chromium-"))
        .sort()
        .reverse();
      for (const d of dirs) {
        for (const rel of [
          "chrome-headless-shell-linux-arm64/chrome-headless-shell",
          "chrome-headless-shell-linux64/chrome-headless-shell",
          "chrome-linux/chrome",
        ]) {
          const exe = path.join(cacheBase, d, rel);
          if (fs.existsSync(exe)) {
            return await pw.chromium.launch({ headless: true, executablePath: exe });
          }
        }
      }
    }
    if (process.platform === "win32") {
      return await pw.chromium.launch({ headless: true, channel: "msedge" });
    }
    throw err;
  }
}

function evaluateDesktopPage() {
  function parseRgba(str) {
    const m = String(str).match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/);
    if (!m) return null;
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] === undefined ? 1 : Number(m[4]),
    };
  }
  function blendOver(fg, bg) {
    const a = fg.a ?? 1;
    return {
      r: Math.round(fg.r * a + bg.r * (1 - a)),
      g: Math.round(fg.g * a + bg.g * (1 - a)),
      b: Math.round(fg.b * a + bg.b * (1 - a)),
      a: 1,
    };
  }
  function relLum(c) {
    const toLin = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
  }
  function contrast(c1, c2) {
    const l1 = relLum(c1);
    const l2 = relLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function effectiveBg(el) {
    let cur = el;
    const layers = [];
    while (cur) {
      const bg = parseRgba(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a > 0) layers.push(bg);
      cur = cur.parentElement;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) {
      base = blendOver(layers[i], base);
    }
    return base;
  }

  const overflowDesktop = document.documentElement.scrollWidth > window.innerWidth + 1;
  const imgs = Array.from(document.querySelectorAll("img"));
  const brokenImages = imgs.filter((img) => {
    const rect = img.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && img.complete && img.naturalWidth === 0;
  }).length;

  const visibleText = document.body ? document.body.innerText || "" : "";
  const circularDotChars = (visibleText.match(/●/g) || []).length;
  const dotSpans = Array.from(document.querySelectorAll("span, i, div")).filter((el) => {
    if (el.children.length > 0 || el.textContent.trim() !== "") return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.width > 12 || r.height > 12) return false;
    const cs = getComputedStyle(el);
    const br = parseFloat(cs.borderTopLeftRadius) || 0;
    const bg = parseRgba(cs.backgroundColor);
    return br >= Math.min(r.width, r.height) / 2 && bg && bg.a > 0.2;
  }).length;

  const slopWords = [
    "seamless", "elevate", "unlock", "cutting-edge", "revolutionize",
    "next-gen", "synergize", "game-changer", "delve", "tapestry", "empower",
  ];
  const lowerText = visibleText.toLowerCase();
  const foundSlopWords = slopWords.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(lowerText));
  const emDashes = (visibleText.match(/—/g) || []).length;

  const h1s = Array.from(document.querySelectorAll("h1")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const h1 = h1s[0] || null;
  const h1Weight = h1 ? Number(getComputedStyle(h1).fontWeight) || 400 : 0;

  const trackedCapsEyebrows = Array.from(document.querySelectorAll("*")).filter((el) => {
    if (el.children.length > 0 || !el.textContent.trim()) return false;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize) || 16;
    const ls = parseFloat(cs.letterSpacing) || 0;
    return fs < 14 && cs.textTransform === "uppercase" && ls >= 2.2;
  }).length;

  const sampleSelectors = ["h1", "main p", "main a, main button"];
  const contrastResults = [];
  for (const sel of sampleSelectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const cs = getComputedStyle(el);
    const fg = parseRgba(cs.color);
    const bg = effectiveBg(el);
    if (fg && bg) {
      const fs = parseFloat(cs.fontSize) || 16;
      const fw = Number(cs.fontWeight) || 400;
      const isLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
      const ratio = Number(contrast(blendOver(fg, bg), bg).toFixed(2));
      contrastResults.push({ selector: sel, ratio, required: isLarge ? 3.0 : 4.5, pass: ratio >= (isLarge ? 3.0 : 4.5) });
    }
  }

  const h1Rect = h1 ? h1.getBoundingClientRect() : null;
  const ctaEl = document.querySelector("main a, main button");
  const ctaRect = ctaEl ? ctaEl.getBoundingClientRect() : null;
  const heroAboveFold = Boolean(
    h1Rect && h1Rect.top < 900 && h1Rect.bottom > 0 && ctaRect && ctaRect.top < 900
  );

  const badTransitions = Array.from(document.querySelectorAll("*")).filter((el) => {
    if (el.classList.contains("animate-pulse")) return true;
    const cs = getComputedStyle(el);
    return cs.transitionProperty === "all" && parseFloat(cs.transitionDuration) > 0;
  }).length;

  const hasMain = Boolean(document.querySelector("main"));
  const hasHeaderOrNav = Boolean(document.querySelector("header, nav"));
  const hasFooter = Boolean(document.querySelector("footer"));

  let hasReducedMotion = false;
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules || [])) {
        if (rule.conditionText && rule.conditionText.includes("prefers-reduced-motion")) {
          hasReducedMotion = true;
          break;
        }
      }
    } catch {
      // Cross-origin stylesheet ignored
    }
    if (hasReducedMotion) break;
  }

  const fontsLoaded = document.fonts ? document.fonts.status === "loaded" && document.fonts.size > 0 : false;

  const unlabeledInputs = Array.from(document.querySelectorAll("input, textarea, select")).filter((el) => {
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset"].includes(type)) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return false;
    if (el.closest("label")) return false;
    const id = el.getAttribute("id");
    if (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) return false;
    return true;
  }).length;

  const wrappedNavLinks = Array.from(document.querySelectorAll("header nav a, nav a")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.getClientRects().length > 1;
  }).length;
  const h1FontSize = h1 ? parseFloat(getComputedStyle(h1).fontSize) || 0 : 0;

  return {
    overflowDesktop,
    brokenImages,
    circularDotChars,
    dotSpans,
    foundSlopWords,
    emDashes,
    h1Count: h1s.length,
    h1Weight,
    h1FontSize,
    trackedCapsEyebrows,
    contrastResults,
    heroAboveFold,
    badTransitions,
    hasMain,
    hasHeaderOrNav,
    hasFooter,
    hasReducedMotion,
    fontsLoaded,
    unlabeledInputs,
    wrappedNavLinks,
  };
}

function buildAuditChecks(consoleErrors, pageErrors, desktopMetrics, mobileMetrics) {
  return [
    { id: "zero_console_errors", pass: consoleErrors.length === 0 && pageErrors.length === 0, detail: { consoleErrors, pageErrors } },
    { id: "no_desktop_overflow", pass: !desktopMetrics.overflowDesktop, detail: { overflowDesktop: desktopMetrics.overflowDesktop } },
    { id: "no_mobile_overflow", pass: !mobileMetrics.overflowMobile, detail: { overflowMobile: mobileMetrics.overflowMobile } },
    { id: "no_broken_images", pass: desktopMetrics.brokenImages === 0, detail: { brokenImages: desktopMetrics.brokenImages } },
    { id: "no_circular_status_dots", pass: desktopMetrics.circularDotChars === 0 && desktopMetrics.dotSpans === 0, detail: { circularDotChars: desktopMetrics.circularDotChars, dotSpans: desktopMetrics.dotSpans } },
    { id: "no_slop_copy", pass: desktopMetrics.foundSlopWords.length === 0 && desktopMetrics.emDashes === 0, detail: { foundSlopWords: desktopMetrics.foundSlopWords, emDashes: desktopMetrics.emDashes } },
    { id: "heading_weight_discipline", pass: desktopMetrics.h1Weight > 0 && desktopMetrics.h1Weight <= 600 && desktopMetrics.trackedCapsEyebrows === 0, detail: { h1Weight: desktopMetrics.h1Weight, trackedCapsEyebrows: desktopMetrics.trackedCapsEyebrows } },
    { id: "contrast_ratio", pass: desktopMetrics.contrastResults.length > 0 && desktopMetrics.contrastResults.every((c) => c.pass), detail: desktopMetrics.contrastResults },
    { id: "hero_above_fold", pass: desktopMetrics.heroAboveFold, detail: { heroAboveFold: desktopMetrics.heroAboveFold } },
    { id: "no_transition_all_or_pulse", pass: desktopMetrics.badTransitions === 0, detail: { badTransitions: desktopMetrics.badTransitions } },
    { id: "semantic_landmarks", pass: desktopMetrics.hasMain && desktopMetrics.hasHeaderOrNav && desktopMetrics.hasFooter && desktopMetrics.h1Count === 1, detail: { hasMain: desktopMetrics.hasMain, hasHeaderOrNav: desktopMetrics.hasHeaderOrNav, hasFooter: desktopMetrics.hasFooter, h1Count: desktopMetrics.h1Count } },
    { id: "mobile_touch_targets", pass: mobileMetrics.checkedTargets > 0 && mobileMetrics.smallTargets === 0, detail: mobileMetrics },
    { id: "fonts_loaded", pass: desktopMetrics.fontsLoaded, detail: { fontsLoaded: desktopMetrics.fontsLoaded } },
    { id: "reduced_motion_support", pass: desktopMetrics.hasReducedMotion, detail: { hasReducedMotion: desktopMetrics.hasReducedMotion } },
    { id: "form_input_labels", pass: desktopMetrics.unlabeledInputs === 0, detail: { unlabeledInputs: desktopMetrics.unlabeledInputs } },
    { id: "nav_single_line_and_h1_scale", pass: desktopMetrics.wrappedNavLinks === 0 && desktopMetrics.h1FontSize <= 96, detail: { wrappedNavLinks: desktopMetrics.wrappedNavLinks, h1FontSize: desktopMetrics.h1FontSize } },
  ];
}

async function cmdAudit(url, flags) {
  if (!url) {
    console.error("Usage: forma audit <url> [--out-dir <dir>] [--strict]");
    process.exit(1);
  }
  const outDir = path.resolve(String(flags["out-dir"] || path.join(process.cwd(), "forma-audit")));
  fs.mkdirSync(outDir, { recursive: true });

  const pw = await loadPlaywright();
  const browser = await launchBrowser(pw);

  try {
    const consoleErrors = [];
    const pageErrors = [];

    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktopCtx.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(450);

    await page.screenshot({ path: path.join(outDir, "desktop.png"), fullPage: false });
    await page.screenshot({ path: path.join(outDir, "desktop-full.png"), fullPage: true });
    const desktopMetrics = await page.evaluate(evaluateDesktopPage);
    await desktopCtx.close();

    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await mobilePage.waitForTimeout(350);
    await mobilePage.screenshot({ path: path.join(outDir, "mobile.png"), fullPage: false });

    const mobileMetrics = await mobilePage.evaluate(() => {
      const overflowMobile = document.documentElement.scrollWidth > window.innerWidth + 1;
      const targets = Array.from(document.querySelectorAll("main a, main button, header nav a"))
        .slice(0, 6)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
      const smallTargets = targets.filter((el) => el.getBoundingClientRect().height < 36).length;
      const below44Targets = targets.filter((el) => el.getBoundingClientRect().height < 44).length;
      return { overflowMobile, checkedTargets: targets.length, smallTargets, below44Targets };
    });
    await mobileCtx.close();

    const checks = buildAuditChecks(consoleErrors, pageErrors, desktopMetrics, mobileMetrics);
    const passed = checks.filter((c) => c.pass).length;
    const score = Math.round((passed / checks.length) * 100);
    const report = {
      engine: "@ottailo/forma",
      url,
      auditedAt: new Date().toISOString(),
      score,
      passed,
      total: checks.length,
      screenshots: {
        desktop: path.join(outDir, "desktop.png"),
        desktopFull: path.join(outDir, "desktop-full.png"),
        mobile: path.join(outDir, "mobile.png"),
      },
      checks,
    };

    fs.writeFileSync(path.join(outDir, "audit.json"), JSON.stringify(report, null, 2), "utf8");
    console.log(JSON.stringify(report, null, 2));
    if (flags.strict && passed < checks.length) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

function parseCssTokens(cssText) {
  const cleaned = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = new Map();
  const re = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    tokens.set(m[1], m[2].trim().replace(/\s+/g, " "));
  }
  return tokens;
}

function cmdTokensDiff(fileA, fileB) {
  if (!fileA || !fileB) {
    console.error("Usage: forma tokens-diff <cssA> <cssB>");
    process.exit(1);
  }
  const pathA = path.resolve(fileA);
  const pathB = path.resolve(fileB);
  if (!fs.existsSync(pathA) || !fs.existsSync(pathB)) {
    console.error(JSON.stringify({ ok: false, error: "One or both CSS files do not exist.", pathA, pathB }));
    process.exit(1);
  }
  const tokensA = parseCssTokens(fs.readFileSync(pathA, "utf8"));
  const tokensB = parseCssTokens(fs.readFileSync(pathB, "utf8"));

  const added = [];
  const removed = [];
  const changed = [];
  let unchangedCount = 0;

  for (const [k, vA] of tokensA.entries()) {
    if (!tokensB.has(k)) {
      removed.push({ token: k, valueA: vA });
    } else if (tokensB.get(k) !== vA) {
      changed.push({ token: k, valueA: vA, valueB: tokensB.get(k) });
    } else {
      unchangedCount++;
    }
  }
  for (const [k, vB] of tokensB.entries()) {
    if (!tokensA.has(k)) {
      added.push({ token: k, valueB: vB });
    }
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        engine: "@ottailo/forma",
        fileA: pathA,
        fileB: pathB,
        added,
        removed,
        changed,
        unchangedCount,
      },
      null,
      2
    )
  );
}

function collectSourceFiles(targetPath) {
  const exts = new Set([".css", ".scss", ".jsx", ".tsx", ".js", ".ts", ".html"]);
  const skipDirs = new Set(["node_modules", ".git", "dist", ".next", "build"]);
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];

  const results = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && exts.has(path.extname(entry.name).toLowerCase())) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  walk(targetPath);
  return results.sort();
}

function scanCssAndJsxFile(filePath, rootDir) {
  const rel = path.relative(rootDir, filePath) || path.basename(filePath);
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);
  const ext = path.extname(filePath).toLowerCase();
  const violations = [];
  const add = (rule, line, detail) => violations.push({ file: rel, line, rule, detail });

  // 1. Line-level checks: transition: all, animate-pulse, layout-prop transitions/animations, >600 heading weights in JSX
  lines.forEach((lineText, idx) => {
    const ln = idx + 1;
    if (/\btransition\s*:\s*all\b/i.test(lineText) || /\btransition-property\s*:\s*all\b/i.test(lineText) || /\btransition-all\b/.test(lineText)) {
      add("transition_all", ln, "Avoid 'transition: all' / 'transition-all'; animate explicit compositor properties.");
    }
    if (/\banimate-pulse\b/.test(lineText)) {
      add("animate_pulse", ln, "Banned 'animate-pulse' utility.");
    }
    if (/\btransition(?:-property)?\s*:[^;]*\b(?:width|height|top|left|margin|padding)\b/i.test(lineText)) {
      add("layout_prop_animation", ln, "Animating layout properties (width/height/top/left/margin/padding) triggers reflow.");
    }
    if (/\b(?:animate|whileHover|whileTap)\s*=\s*\{\{[^}]*\b(?:width|height|top|left)\s*:/i.test(lineText)) {
      add("layout_prop_animation", ln, "Motion prop animates layout property (width/height/top/left); use transform/opacity.");
    }
    if (/<h[1-6][^>]*\bclass(?:Name)?\s*=\s*["'][^"']*\bfont-(?:bold|extrabold|black)\b/i.test(lineText)) {
      add("heading_weight_over_600", ln, "Heading uses weight >600 (bold/extrabold/black); cap headings at 500-600.");
    }
    if (/\bclass(?:Name)?\s*=\s*["'][^"']*\b(?:metric|stat|price|counter|timer|kpi)\b[^"']*["']/i.test(lineText) && !/\btabular-nums\b/.test(lineText)) {
      add("missing_tabular_nums", ln, "Numeric display class missing 'tabular-nums'.");
    }
    if (/scale\(\s*0\s*\)|scale:\s*0(?:\s|;|,|\})|\bscale-0\b/i.test(lineText)) {
      add("scale_zero_entry", ln, "Avoid scale(0) entry animations; start from >=0.95 with opacity.");
    }
    if (/addEventListener\s*\(\s*['"]scroll['"]/.test(lineText)) {
      add("scroll_listener", ln, "Avoid main-thread 'scroll' listeners; use IntersectionObserver or scroll-timeline.");
    }
    if (/background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text|\bbg-clip-text\b/i.test(lineText)) {
      add("gradient_text", ln, "Banned AI-slop gradient text (background-clip: text / bg-clip-text).");
    }
    if (/repeating-linear-gradient\s*\(/i.test(lineText)) {
      add("repeating_linear_gradient", ln, "Avoid repeating-linear-gradient decorative stripes.");
    }
    if (/<feTurbulence\b/i.test(lineText)) {
      add("fe_turbulence", ln, "Avoid inline SVG <feTurbulence> noise filters.");
    }
    if (/cursor\s*:\s*url\s*\(/i.test(lineText)) {
      add("cursor_url", ln, "Avoid custom cursor: url(...) overrides.");
    }
    if (/(?:border-(?:left|right)\s*:\s*(?:[2-9]|\d{2,})px|\bborder-[lr]-(?:2|4|8)\b)/i.test(lineText) && !/border-(?:top|bottom)/i.test(lineText)) {
      add("side_stripe_border", ln, "Avoid thick left/right accent stripe borders on cards/callouts.");
    }
    if (/\bz-(?:index\s*:\s*999\d*|\[999\d*\])|\bzIndex\s*:\s*999\d*/.test(lineText)) {
      add("z_index_magic", ln, "Avoid magic z-index 999/9999 values; use a small z-index token scale.");
    }
    if (/\u2014|&mdash;|&#8212;|&#x2014;/i.test(lineText) && ext !== ".js" && ext !== ".ts") {
      add("em_dash_in_source", ln, "Em-dash (—) found in UI markup/styles; use plain punctuation.");
    }
    if (/(?:outline\s*:\s*(?:none|0(?:px)?)\b|\boutline-none\b|\boutline-hidden\b)/i.test(lineText) && !/:focus-visible|focus-visible:/i.test(raw)) {
      add("outline_no_focus_visible", ln, "outline: none / outline-none used without any :focus-visible ring in file.");
    }
  });

  // 2. CSS block-level checks (for .css/.scss or <style> blocks)
  const cssSource = ext === ".css" || ext === ".scss"
    ? raw
    : (raw.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || []).join("\n");

  if (cssSource) {
    // @keyframes animating layout props
    const kfRe = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{([\s\S]*?\})\s*\}/g;
    let kfMatch;
    while ((kfMatch = kfRe.exec(cssSource)) !== null) {
      if (/\b(?:width|height|top|left)\s*:/i.test(kfMatch[2])) {
        const lineNum = cssSource.slice(0, kfMatch.index).split(/\r?\n/).length;
        add("layout_prop_animation", lineNum, `@keyframes ${kfMatch[1]} animates layout property (width/height/top/left).`);
      }
    }

    // Standard CSS rules: heading weight >600, missing tabular-nums, un-nested radii
    const ruleRe = /([^{}@]+)\{([^{}]+)\}/g;
    const radiusBySelector = [];
    let rMatch;
    while ((rMatch = ruleRe.exec(cssSource)) !== null) {
      const selector = rMatch[1].trim();
      const body = rMatch[2];
      const lineNum = cssSource.slice(0, rMatch.index).split(/\r?\n/).length;

      if (/(?:^|[\s,])(?:h[1-6]|\.heading|\.title|\.hero-title)\b/i.test(selector)) {
        const fw = body.match(/font-weight\s*:\s*(\d+|bold|bolder)/i);
        if (fw) {
          const val = fw[1].toLowerCase();
          const num = val === "bold" || val === "bolder" ? 700 : Number(val);
          if (num > 600) {
            add("heading_weight_over_600", lineNum, `Selector '${selector}' sets font-weight ${fw[1]} (>600).`);
          }
        }
      }

      if (/\.(?:metric|stat|price|counter|timer|kpi|numeric)\b/i.test(selector)) {
        if (!/font-variant-numeric\s*:\s*[^;]*tabular-nums/i.test(body)) {
          add("missing_tabular_nums", lineNum, `Numeric selector '${selector}' missing 'font-variant-numeric: tabular-nums'.`);
        }
      }

      const brMatch = body.match(/border-radius\s*:\s*(\d+(?:\.\d+)?)px/i);
      const padMatch = body.match(/padding\s*:\s*(\d+(?:\.\d+)?)px/i);
      if (brMatch) {
        const radiusVal = Number(brMatch[1]);
        if (/\.(?:card|panel|tile|modal|dialog)\b/i.test(selector) && radiusVal >= 20 && radiusVal <= 100) {
          add("card_radius_over_16px", lineNum, `Card selector '${selector}' border-radius ${radiusVal}px exceeds 16px cap.`);
        }
        radiusBySelector.push({
          selector,
          radius: radiusVal,
          padding: padMatch ? Number(padMatch[1]) : 0,
          line: lineNum,
        });
      }

      const hasThinBorder = /border(?:-width)?\s*:\s*1px\b/i.test(body);
      const bigShadowMatch = body.match(
        /box-shadow\s*:\s*(?:inset\s+)?-?\d+(?:\.\d+)?(?:px|rem|em)?\s+-?\d+(?:\.\d+)?(?:px|rem|em)?\s+(\d+(?:\.\d+)?)px/i
      );
      if (hasThinBorder && bigShadowMatch && Number(bigShadowMatch[1]) >= 16) {
        add("ghost_card_border_shadow", lineNum, `Selector '${selector}' combines 1px border with heavy box-shadow (ghost-card slop).`);
      }
    }

    // Check un-nested radii between parent/child-named selectors (e.g., .card and .card-inner / .card > .inner)
    for (const outer of radiusBySelector) {
      for (const inner of radiusBySelector) {
        if (outer === inner) continue;
        const isNestedPair =
          inner.selector.startsWith(outer.selector + " ") ||
          inner.selector.startsWith(outer.selector + ">") ||
          inner.selector.startsWith(outer.selector + "-") ||
          inner.selector.startsWith(outer.selector + "__");
        if (isNestedPair && outer.radius > 0 && inner.radius > Math.max(0, outer.radius - outer.padding)) {
          add(
            "unnested_radii",
            inner.line,
            `Un-nested radius: '${inner.selector}' (${inner.radius}px) > '${outer.selector}' (${outer.radius}px) - padding (${outer.padding}px).`
          );
        }
      }
    }
  }

  return violations;
}

function cmdCheckCss(targetDir) {
  if (!targetDir) {
    console.error("Usage: forma check-css <dir>");
    process.exit(1);
  }
  const absTarget = path.resolve(targetDir);
  if (!fs.existsSync(absTarget)) {
    console.error(JSON.stringify({ ok: false, error: `Target not found: ${absTarget}` }));
    process.exit(1);
  }
  const files = collectSourceFiles(absTarget);
  const violations = [];
  for (const f of files) {
    violations.push(...scanCssAndJsxFile(f, absTarget));
  }
  const byRule = {};
  for (const v of violations) {
    byRule[v.rule] = (byRule[v.rule] || 0) + 1;
  }
  const report = {
    ok: violations.length === 0,
    engine: "@ottailo/forma",
    target: absTarget,
    filesChecked: files.length,
    violationCount: violations.length,
    summary: byRule,
    violations,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

const { args, flags } = parseArgs(process.argv.slice(2));
const cmd = args[0];

if (cmd === "list") {
  cmdList();
} else if (cmd === "preset") {
  cmdPreset(args[1], flags);
} else if (cmd === "scaffold") {
  cmdScaffold(args[1], flags);
} else if (cmd === "audit") {
  await cmdAudit(args[1], flags);
} else if (cmd === "check-css") {
  cmdCheckCss(args[1]);
} else if (cmd === "tokens-diff") {
  cmdTokensDiff(args[1], args[2]);
} else {
  console.error("Usage: forma <list|preset|scaffold|audit|check-css|tokens-diff> ...");
  process.exit(1);
}
