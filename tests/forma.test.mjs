import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, "../bin/forma.mjs");

test("list returns presets, templates, and 16 audit checks", () => {
  const out = execFileSync(process.execPath, [CLI, "list"], { encoding: "utf8" });
  const data = JSON.parse(out);
  assert.equal(data.engine, "@ottailo/forma");
  assert.equal(data.presets.length, 4);
  assert.equal(data.templates.length, 1);
  assert.equal(data.auditChecks.length, 16);
});

test("preset writes CSS token file", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-preset-"));
  const outCss = path.join(tmpDir, "tokens.css");
  execFileSync(process.execPath, [CLI, "preset", "editorial-paper", "--out", outCss], { encoding: "utf8" });
  const css = fs.readFileSync(outCss, "utf8");
  assert.match(css, /--bg-page:\s*#f5f2eb/i);
  assert.match(css, /prefers-reduced-motion/);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("scaffold copies motion-primitives template with easedGradient and popoverOriginProps", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-scaffold-"));
  execFileSync(process.execPath, [CLI, "scaffold", "motion-primitives", "--out", tmpDir], { encoding: "utf8" });
  const modPath = path.join(tmpDir, "motion-primitives.js");
  assert.ok(fs.existsSync(modPath));
  const mod = await import(new URL(`file:///${modPath.replace(/\\/g, "/")}`).href);
  const grad = mod.easedGradient("10, 13, 18", "to bottom", 6);
  assert.match(grad, /^linear-gradient\(to bottom,/);
  assert.equal(grad.split("rgba(").length - 1, 6);
  const pop = mod.popoverOriginProps("bottom-end");
  assert.equal(pop.style.transformOrigin, "top right");
  assert.equal(pop.transition.duration, 0.2);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("check-css catches sloppy CSS/JSX and passes clean CSS/JSX", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-css-"));
  const badDir = path.join(tmpDir, "bad");
  const goodDir = path.join(tmpDir, "good");
  fs.mkdirSync(badDir);
  fs.mkdirSync(goodDir);

  fs.writeFileSync(
    path.join(badDir, "styles.css"),
    `
    h1 { font-weight: 800; }
    .btn { transition: all 0.2s ease; }
    .panel { transition-property: width, top; }
    .metric { font-size: 24px; }
    .card { border-radius: 16px; padding: 12px; }
    .card-inner { border-radius: 16px; }
    @keyframes slideIn { from { left: -20px; } to { left: 0; } }
    `,
    "utf8"
  );
  fs.writeFileSync(
    path.join(badDir, "Widget.jsx"),
    `export function Widget() { return <div className="animate-pulse metric"><h2 className="font-bold">Hi</h2></div>; }`,
    "utf8"
  );

  let badFailed = false;
  try {
    execFileSync(process.execPath, [CLI, "check-css", badDir], { encoding: "utf8" });
  } catch (err) {
    badFailed = true;
    const report = JSON.parse(err.stdout);
    assert.equal(report.ok, false);
    assert.ok(report.summary.transition_all >= 1);
    assert.ok(report.summary.layout_prop_animation >= 2);
    assert.ok(report.summary.animate_pulse >= 1);
    assert.ok(report.summary.missing_tabular_nums >= 2);
    assert.ok(report.summary.unnested_radii >= 1);
    assert.ok(report.summary.heading_weight_over_600 >= 2);
  }
  assert.ok(badFailed, "Expected check-css to exit 1 on sloppy dir");

  fs.writeFileSync(
    path.join(goodDir, "styles.css"),
    `
    h1 { font-weight: 500; }
    .btn { transition: transform 160ms ease-out, opacity 160ms ease-out; }
    .metric { font-size: 24px; font-variant-numeric: tabular-nums; }
    .card { border-radius: 16px; padding: 12px; }
    .card-inner { border-radius: 4px; }
    `,
    "utf8"
  );
  const goodOut = execFileSync(process.execPath, [CLI, "check-css", goodDir], { encoding: "utf8" });
  const goodReport = JSON.parse(goodOut);
  assert.equal(goodReport.ok, true);
  assert.equal(goodReport.violationCount, 0);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("tokens-diff compares two CSS token files", () => {
  const root = path.resolve(__dirname, "..");
  const a = path.join(root, "presets/editorial-paper.css");
  const b = path.join(root, "presets/obsidian-instrument.css");
  const out = execFileSync(process.execPath, [CLI, "tokens-diff", a, b], { encoding: "utf8" });
  const diff = JSON.parse(out);
  assert.equal(diff.ok, true);
  assert.ok(diff.changed.length > 0);
});

test("audit distinguishes sloppy HTML from clean HTML", async () => {
  const sloppyHtml = `<!doctype html><html><head><style>
    h1 { font-weight: 800; color: #bbb; background: #fff; }
    .pill { font-size: 11px; text-transform: uppercase; letter-spacing: 3px; }
    .btn { transition: all 0.2s ease; display: inline-block; height: 24px; }
  </style></head><body>
    <span class="pill">NAVIGATION</span>
    <h1>Welcome — seamless elevate unlock</h1>
    <p>● Live status</p>
    <a href="#go" class="btn">Go</a>
  </body></html>`;

  const cleanHtml = `<!doctype html><html><head><style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #f5f2eb; color: #15181c; }
    header, main, footer { max-width: 1100px; margin: 0 auto; padding: 16px; }
    h1 { font-weight: 500; font-size: 40px; color: #15181c; }
    p { color: #15181c; }
    a.cta { display: inline-flex; align-items: center; min-height: 44px; padding: 0 20px; background: #184e3d; color: #ffffff; }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms; } }
  </style></head><body>
    <header><nav><a href="/">Home</a></nav></header>
    <main>
      <h1>Systems engineer building resilient software</h1>
      <p>Real production systems in finance and automation.</p>
      <a href="#work" class="cta">Explore work</a>
    </main>
    <footer><p>Jane Doe</p></footer>
  </body></html>`;

  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(req.url === "/clean" ? cleanHtml : sloppyHtml);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-audit-"));

  try {
    const { stdout: sloppyOut } = await execFileAsync(
      process.execPath,
      [CLI, "audit", `http://127.0.0.1:${port}/sloppy`, "--out-dir", path.join(tmpDir, "sloppy")],
      { encoding: "utf8" }
    );
    const sloppyReport = JSON.parse(sloppyOut);

    const { stdout: cleanOut } = await execFileAsync(
      process.execPath,
      [CLI, "audit", `http://127.0.0.1:${port}/clean`, "--out-dir", path.join(tmpDir, "clean")],
      { encoding: "utf8" }
    );
    const cleanReport = JSON.parse(cleanOut);

    assert.ok(sloppyReport.score < 60, `Expected sloppy score < 60, got ${sloppyReport.score}`);
    assert.ok(cleanReport.score >= 85, `Expected clean score >= 85, got ${cleanReport.score}`);
    assert.ok(fs.existsSync(path.join(tmpDir, "clean", "desktop.png")));
    assert.ok(fs.existsSync(path.join(tmpDir, "clean", "mobile.png")));
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("forma check-css catches design-taste anti-slop rules (scale-0, gradient-text, outline-none, ghost-card)", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forma-taste-"));
  const badCss = path.join(tmpDir, "bad.css");
  const badHtml = path.join(tmpDir, "bad.html");
  fs.writeFileSync(
    badCss,
    ".btn:focus { outline: none; }\n" +
      ".hero { background-clip: text; transform: scale(0); z-index: 9999; }\n" +
      ".card { border: 1px solid #ccc; box-shadow: 0 4px 24px rgba(0,0,0,0.1); border-radius: 28px; border-left: 4px solid red; }\n" +
      ".crisp { border: 1px solid #ccc; box-shadow: 0 8px 12px rgba(0,0,0,0.2); }\n",
    "utf8"
  );
  fs.writeFileSync(badHtml, "<p>Hello &mdash; world</p><script>window.addEventListener('scroll', () => {});</script>", "utf8");

  try {
    let stdout = "";
    try {
      const res = await execFileAsync(process.execPath, [CLI, "check-css", tmpDir], { encoding: "utf8" });
      stdout = res.stdout;
    } catch (err) {
      stdout = err.stdout;
    }
    const report = JSON.parse(stdout);
    assert.equal(report.ok, false);
    assert.equal(report.summary.ghost_card_border_shadow, 1);
    for (const rule of [
      "outline_no_focus_visible",
      "gradient_text",
      "scale_zero_entry",
      "z_index_magic",
      "ghost_card_border_shadow",
      "card_radius_over_16px",
      "side_stripe_border",
      "em_dash_in_source",
      "scroll_listener",
    ]) {
      assert.ok(report.summary[rule] >= 1, `Expected rule ${rule} to fire`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("setup/install.mjs --check --json reports Forma profiles", () => {
  const rootDir = path.resolve(__dirname, "..");
  const out = execFileSync(process.execPath, [path.join(rootDir, "setup", "install.mjs"), "--check", "--json"], {
    encoding: "utf8",
  });
  const payload = JSON.parse(out);
  assert.equal(payload.studio, "Forma");
  assert.ok(payload.profiles.includes("core"));
});
