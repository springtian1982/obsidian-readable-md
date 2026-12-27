import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { gzipSync } from "node:zlib";

const BUNDLE_RAW_BUDGET_BYTES = 176128;
const BUNDLE_GZIP_BUDGET_BYTES = 51200;
const isProd = process.argv.includes("--production");

const rootDir = process.cwd();
const stylesSrc = path.join(rootDir, "styles", "styles.css");
const stylesDest = path.join(rootDir, "styles.css");
const manifestPath = path.join(rootDir, "manifest.json");
const mainOut = path.join(rootDir, "main.js");

function fileSizesOrZero(filePath) {
  if (!fs.existsSync(filePath)) {
    return { raw: 0, gzip: 0 };
  }
  const buf = fs.readFileSync(filePath);
  return {
    raw: buf.byteLength,
    gzip: gzipSync(buf, { level: 9 }).byteLength,
  };
}

await esbuild.build({
  entryPoints: [path.join(rootDir, "src", "main.ts")],
  bundle: true,
  outfile: mainOut,
  format: "cjs",
  target: "es2018",
  charset: "utf8",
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
  if (isProd) {
    const rawCss = fs.readFileSync(stylesSrc, "utf8");
    // L-017: target "chrome85" prevents esbuild CSS minifier from collapsing top/right/bottom/left into inset: 0
    const cssResult = await esbuild.transform(rawCss, {
      loader: "css",
      minify: true,
      target: "chrome85",
      charset: "utf8",
    });
    fs.writeFileSync(stylesDest, cssResult.code, "utf8");
  } else {
    fs.copyFileSync(stylesSrc, stylesDest);
  }
} else {
  console.warn("[build] styles/styles.css not found yet; skipped root styles.css copy.");
}

const manifestSizes = fileSizesOrZero(manifestPath);
const mainSizes = fileSizesOrZero(mainOut);
const stylesSizes = fileSizesOrZero(stylesDest);
const totalRawBytes = manifestSizes.raw + mainSizes.raw + stylesSizes.raw;
const totalGzipBytes = manifestSizes.gzip + mainSizes.gzip + stylesSizes.gzip;

console.log(
  `[build] ${isProd ? "production" : "dev"} bundle audit: ` +
    `manifest.json=${manifestSizes.raw}B (${manifestSizes.gzip}B gz), ` +
    `main.js=${mainSizes.raw}B (${mainSizes.gzip}B gz), ` +
    `styles.css=${stylesSizes.raw}B (${stylesSizes.gzip}B gz), ` +
    `totalRaw=${totalRawBytes}B / ${BUNDLE_RAW_BUDGET_BYTES}B, ` +
    `totalGzip=${totalGzipBytes}B / ${BUNDLE_GZIP_BUDGET_BYTES}B`
);

if (isProd && totalRawBytes >= BUNDLE_RAW_BUDGET_BYTES) {
  console.error(
    `[build] ERROR: Raw release payload (${totalRawBytes}B) exceeded ceiling (< ${BUNDLE_RAW_BUDGET_BYTES}B).`
  );
  process.exit(1);
}

if (isProd && totalGzipBytes >= BUNDLE_GZIP_BUDGET_BYTES) {
  console.error(
    `[build] ERROR: Gzip L9 release payload (${totalGzipBytes}B) exceeded ceiling (< ${BUNDLE_GZIP_BUDGET_BYTES}B).`
  );
  process.exit(1);
}
