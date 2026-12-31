#!/usr/bin/env node
/**
 * Forma Studio — Cross-platform environment checker & profile installer.
 */
import { execFileSync, spawnSync } from "node:child_process";
import process from "node:process";

const PROFILES = {
  core: { hardware: "CPU", description: "Node.js + Forma presets & static CSS/JSX scanner" },
  playwright: { hardware: "CPU", description: "Playwright & Chromium for 16-check browser audit" },
  a11y: { hardware: "CPU", description: "axe-core / Lighthouse CLI notes" },
};

function which(bin) {
  const cmd = process.platform === "win32" ? "where" : "which";
  const res = spawnSync(cmd, [bin], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  if (res.status === 0 && res.stdout) return res.stdout.split(/\r?\n/).find(Boolean) || "";
  return "";
}

function checkBin(name, hint) {
  const p = which(name);
  return { name, present: Boolean(p), path: p, hint };
}

function runCheck(asJson) {
  const binaries = [
    checkBin("node", "Node.js 20+ required"),
    checkBin("npm", "Bundled with Node.js"),
    checkBin("npx", "Bundled with Node.js"),
    checkBin("playwright", "npm i -D playwright && npx playwright install chromium"),
  ];
  const report = {
    studio: "Forma",
    platform: process.platform,
    binaries,
    profiles: Object.keys(PROFILES),
  };
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return 0;
  }
  console.log("Forma Studio Environment Check:");
  for (const b of binaries) {
    const tag = b.present ? "OK  " : "MISS";
    console.log(`  [${tag}] ${b.name.padEnd(12)} ${b.present ? b.path : b.hint}`);
  }
  return 0;
}

function installProfile(profile, dryRun) {
  if (profile === "all") {
    for (const p of Object.keys(PROFILES)) {
      const rc = installProfile(p, dryRun);
      if (rc !== 0) return rc;
    }
    return 0;
  }
  if (!PROFILES[profile]) {
    console.error(`Unknown profile: ${profile}`);
    return 1;
  }
  console.log(`\n[Forma] Profile: ${profile} (${PROFILES[profile].hardware})`);
  if (profile === "core") {
    console.log("  i Core presets and static scanner run natively on Node.js with zero external packages.");
    return 0;
  }
  if (profile === "playwright") {
    const cmd = ["npx", "playwright", "install", "chromium"];
    console.log(`  $ ${cmd.join(" ")}`);
    if (!dryRun) execFileSync(cmd[0], cmd.slice(1), { stdio: "inherit" });
    return 0;
  }
  if (profile === "a11y") {
    console.log("  i Optional a11y/perf checks: npx @axe-core/cli <url> or npx lighthouse <url>");
    return 0;
  }
  return 0;
}

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const dryRun = args.includes("--dry-run");
const isCheck = args.includes("--check");
const isHelp = args.includes("--help") || args.includes("-h");
const profile = args.find((a) => !a.startsWith("-"));

if (isHelp) {
  console.log("Usage: node setup/install.mjs [--check [--json]] [<profile> [--dry-run]]");
  process.exit(0);
}
if (isCheck) process.exit(runCheck(asJson));
if (profile) process.exit(installProfile(profile, dryRun));
console.log("Usage: node setup/install.mjs [--check [--json]] [<profile> [--dry-run]]");
