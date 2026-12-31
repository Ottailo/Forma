#!/usr/bin/env node
/**
 * Run Forma static CSS/JSX anti-slop scan and optional live URL 16-check Playwright audit.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h") || args.length === 0) {
  console.log("Usage: node pipelines/visual_audit.mjs <target_dir> [--url <http://...>]");
  process.exit(0);
}

const targetDir = args[0];
const urlIdx = args.indexOf("--url");
const url = urlIdx !== -1 ? args[urlIdx + 1] : "";
const formaBin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bin", "forma.mjs");

if (!fs.existsSync(targetDir)) {
  console.error(`Target not found: ${targetDir}`);
  process.exit(1);
}

execFileSync(process.execPath, [formaBin, "check-css", targetDir], { stdio: "inherit" });
if (url) {
  execFileSync(process.execPath, [formaBin, "audit", url], { stdio: "inherit" });
}
