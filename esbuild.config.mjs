import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const BUNDLE_BUDGET_BYTES = 35840;
const isProd = process.argv.includes("--production");

const rootDir = process.cwd();
const stylesSrc = path.join(rootDir, "styles", "styles.css");
const stylesDest = path.join(rootDir, "styles.css");
const manifestPath = path.join(rootDir, "manifest.json");
const mainOut = path.join(rootDir, "main.js");

function fileSizeOrZero(filePath) {
  return fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
}

await esbuild.build({
  entryPoints: [path.join(rootDir, "src", "main.ts")],
  bundle: true,
  outfile: mainOut,
  format: "cjs",
  target: "es2018",
  platform: "browser",
  treeShaking: true,
  minify: isProd,
  sourcemap: isProd ? false : "inline",
  logLevel: "info",
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
  ],
});

if (fs.existsSync(stylesSrc)) {
  fs.copyFileSync(stylesSrc, stylesDest);
} else {
  console.warn("[build] styles/styles.css not found yet; skipped root styles.css copy.");
}

const manifestBytes = fileSizeOrZero(manifestPath);
const mainBytes = fileSizeOrZero(mainOut);
const stylesBytes = fileSizeOrZero(stylesDest);
const totalBytes = manifestBytes + mainBytes + stylesBytes;

console.log(
  `[build] ${isProd ? "production" : "dev"} bundle audit: ` +
    `manifest.json=${manifestBytes}B, main.js=${mainBytes}B, styles.css=${stylesBytes}B, ` +
    `total=${totalBytes}B / ${BUNDLE_BUDGET_BYTES}B`
);

if (isProd && totalBytes >= BUNDLE_BUDGET_BYTES) {
  console.error(
    `[build] ERROR: Release payload (${totalBytes}B) exceeded strict ceiling (< ${BUNDLE_BUDGET_BYTES}B).`
  );
  process.exit(1);
}
