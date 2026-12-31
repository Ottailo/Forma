#!/usr/bin/env node
/**
 * Export CSS custom properties (--token: value) from a preset CSS file to JSON.
 */
import fs from "node:fs";
import process from "node:process";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h") || args.length === 0) {
  console.log("Usage: node pipelines/export_tokens.mjs <preset.css>");
  process.exit(0);
}

const cssFile = args[0];
if (!fs.existsSync(cssFile)) {
  console.error(`File not found: ${cssFile}`);
  process.exit(1);
}

const css = fs.readFileSync(cssFile, "utf8");
const tokens = {};
for (const match of css.matchAll(/(--[a-zA-Z0-9-_]+)\s*:\s*([^;]+);/g)) {
  tokens[match[1]] = match[2].trim();
}
console.log(JSON.stringify({ source: cssFile, count: Object.keys(tokens).length, tokens }, null, 2));
