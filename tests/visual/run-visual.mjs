/**
 * Cumulative Playwright Visual Verification Entry Point (L-013)
 *
 * Phase 0: Baseline harness smoke checks (all 9 viewport profiles, Light/Dark/E-Ink/Print tokens,
 *          Seam Lock #1 mobile modal width <= 367px, Seam Lock #2 table host resets, 0 errors).
 * Phases 1–3 will import and invoke their visual suites from this single entry script
 * without modifying package.json.
 */
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchChromium } from "./chromium-launcher.mjs";
import { captureDenseCrop } from "./crop-helper.mjs";
import { runPhase1Visual } from "./phase1-visual.mjs";
import { runPhase2Visual } from "./phase2-visual.mjs";
import { runPhase3Visual } from "./phase3-visual.mjs";
import { runPhase4Visual } from "./phase4-visual.mjs";
import { runPhase5Visual } from "./phase5-visual.mjs";
import { runPhase6MermaidVisual } from "./phase6-mermaid-visual.mjs";
import { VIEWPORT_BY_ID, VIEWPORT_PROFILES } from "./viewports.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const SHELL_HTML_PATH = path.join(__dirname, "fixtures", "obsidian-shell.html");
const SHELL_URL = pathToFileURL(SHELL_HTML_PATH).href;
const BUILT_CSS_PATH = path.join(ROOT, "styles.css");
const OUT_DIR = process.env.RMD_VISUAL_OUT_DIR
  ? path.resolve(process.env.RMD_VISUAL_OUT_DIR)
  : path.join(__dirname, "artifacts");

const REQUIRED_PROFILE_IDS = [
  "VP-4K-SINGLE",
  "VP-4K-SPLIT",
  "VP-DESKTOP-LIGHT",
  "VP-DESKTOP-DARK",
  "VP-SPLIT-GUTTER",
  "VP-EINK-LANDSCAPE",
  "VP-EINK-PORTRAIT",
  "VP-MOBILE",
  "VP-PRINT",
];

function normalizeHex(val) {
  return String(val || "").trim().toLowerCase();
}

async function openHarnessPage(browser, profile, opts = {}) {
  const context = await browser.newContext({
    viewport: { width: opts.width || profile.width, height: opts.height || profile.height },
    deviceScaleFactor: opts.deviceScaleFactor || profile.deviceScaleFactor || 1,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(String(err));
  });

  if (profile.media === "print") {
    await page.emulateMedia({ media: "print" });
  }

  await page.goto(SHELL_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  const theme = opts.theme || profile.theme || "theme-light";
  await page.evaluate(
    ({ themeName, eink, printClass, splitPane, mode, gutterWidth }) => {
      document.body.className = themeName;
      if (eink) document.body.classList.add("rmd-eink-mode");
      if (printClass) document.body.classList.add("print");

      const readingLeaf = document.getElementById("leaf-reading");
      const lpLeaf = document.getElementById("leaf-lp");
      const lpGutters = document.getElementById("lp-gutters");

      if (splitPane) {
        readingLeaf.classList.remove("is-hidden");
        lpLeaf.classList.remove("is-hidden");
      } else if (mode === "live-preview") {
        readingLeaf.classList.add("is-hidden");
        lpLeaf.classList.remove("is-hidden");
      } else {
        readingLeaf.classList.remove("is-hidden");
        lpLeaf.classList.add("is-hidden");
      }

      if (lpGutters && gutterWidth) {
        lpGutters.classList.remove("is-hidden");
        lpGutters.style.width = gutterWidth + "px";
        lpGutters.style.flex = "0 0 " + gutterWidth + "px";
      }

      // Stamp Seam Lock #2 anchor classes on Reading View wide table & LP marker
      const wideHost = document.getElementById("wide-table-host");
      const wideTable = document.getElementById("wide-table");
      if (wideHost && wideTable) {
        wideHost.classList.add("rmd-table-host");
        wideTable.classList.add("rmd-sized");
      }
      const lpWidget = document.getElementById("lp-table-widget");
      if (lpWidget) {
        lpWidget.classList.add("rmd-lp-table-host");
      }
    },
    {
      themeName: theme,
      eink: Boolean(profile.eink),
      printClass: Boolean(profile.printClass),
      splitPane: Boolean(profile.splitPane),
      mode: profile.mode,
      gutterWidth: profile.gutterWidth || 0,
    }
  );

  // Note: obsidian-shell.html places theme class on <body>, so tokens inherit cleanly.
  // Verify body.rmd-eink-mode prints expected concrete colors via resolved CSS probe.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

  return { context, page, consoleErrors, pageErrors };
}

async function readTokens(page) {
  return page.evaluate(() => {
    function rgbToHex(rgb) {
      const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(String(rgb || "").trim());
      if (!m) return String(rgb || "").trim().toLowerCase();
      const toHex = (n) => Number(n).toString(16).padStart(2, "0");
      return "#" + toHex(m[1]) + toHex(m[2]) + toHex(m[3]);
    }

    function resolveColorVar(varName, targetEl = document.body) {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      probe.style.backgroundColor = "var(" + varName + ")";
      targetEl.appendChild(probe);
      const resolved = window.getComputedStyle(probe).backgroundColor;
      targetEl.removeChild(probe);
      return rgbToHex(resolved);
    }

    const cs = window.getComputedStyle(document.body);
    const preview = document.getElementById("preview-pane");
    const pcs = preview ? window.getComputedStyle(preview) : cs;
    return {
      rmdBgPrimary: resolveColorVar("--rmd-bg-primary"),
      rmdTextNormal: resolveColorVar("--rmd-text-normal"),
      rmdTableHeaderBg: resolveColorVar("--rmd-table-header-bg"),
      rmdPillShadow: cs.getPropertyValue("--rmd-pill-shadow").trim(),
      fileLineWidth: pcs.getPropertyValue("--file-line-width").trim(),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
}

async function checkSeamLock1Modal(page) {
  await page.evaluate(() => {
    document.getElementById("modal-container").classList.add("is-open");
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const rect = await page.locator("#fullscreen-modal").boundingBox();
  await page.evaluate(() => {
    document.getElementById("modal-container").classList.remove("is-open");
  });
  return rect;
}

async function runPhase0Smoke(browser) {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Verify exact 9 viewport profiles
  assert.equal(VIEWPORT_PROFILES.length, 9, "Expected exactly 9 viewport profiles");
  for (const id of REQUIRED_PROFILE_IDS) {
    assert.ok(VIEWPORT_BY_ID[id], "Missing viewport profile: " + id);
  }

  const results = [];

  // 1. VP-DESKTOP-LIGHT + baseline screenshot
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );
    const tokens = await readTokens(page);
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-LIGHT console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-LIGHT page errors: " + pageErrors.join("; "));
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#ffffff");
    assert.equal(tokens.fileLineWidth, "700px");
    assert.ok(tokens.scrollWidth <= tokens.clientWidth, "Page overflow in VP-DESKTOP-LIGHT");

    const seamLock2 = await page.evaluate(() => {
      const host = document.getElementById("wide-table-host");
      const table = document.getElementById("wide-table");
      const hcs = window.getComputedStyle(host);
      const tcs = window.getComputedStyle(table);
      return {
        hostOverflow: hcs.overflow,
        hostPosition: hcs.position,
        tableDisplay: tcs.display,
        tableOverflow: tcs.overflow,
      };
    });
    assert.equal(seamLock2.hostOverflow, "visible");
    assert.equal(seamLock2.hostPosition, "relative");
    assert.equal(seamLock2.tableDisplay, "table");
    assert.equal(seamLock2.tableOverflow, "visible");

    await page.screenshot({
      path: path.join(OUT_DIR, "phase0-desktop-light.png"),
      fullPage: false,
    });
    const crop = await captureDenseCrop(
      page,
      "#wide-table-host",
      path.join(OUT_DIR, "phase0-crop-wide-table-light.png"),
      12
    );
    assert.ok(crop.rect.width > 100);
    results.push({ id: "VP-DESKTOP-LIGHT", bg: tokens.rmdBgPrimary, lineWidth: tokens.fileLineWidth, status: "PASS" });
    await context.close();
  }

  // 2. VP-DESKTOP-DARK
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"]
    );
    const tokens = await readTokens(page);
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-DARK console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-DARK page errors: " + pageErrors.join("; "));
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#1e1e1e");
    assert.equal(tokens.fileLineWidth, "700px");
    results.push({ id: "VP-DESKTOP-DARK", bg: tokens.rmdBgPrimary, lineWidth: tokens.fileLineWidth, status: "PASS" });
    await context.close();
  }

  // 3. VP-EINK-LANDSCAPE + baseline screenshot
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-EINK-LANDSCAPE"]
    );
    const tokens = await readTokens(page);
    assert.equal(consoleErrors.length, 0, "VP-EINK-LANDSCAPE console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-EINK-LANDSCAPE page errors: " + pageErrors.join("; "));
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#ffffff");
    assert.equal(normalizeHex(tokens.rmdTextNormal), "#000000");
    assert.equal(normalizeHex(tokens.rmdTableHeaderBg), "#d6e8ff");
    assert.equal(normalizeHex(tokens.rmdPillShadow), "none");

    await page.screenshot({
      path: path.join(OUT_DIR, "phase0-eink-landscape.png"),
      fullPage: false,
    });
    results.push({ id: "VP-EINK-LANDSCAPE", bg: tokens.rmdBgPrimary, thBg: tokens.rmdTableHeaderBg, status: "PASS" });
    await context.close();
  }

  // 4. VP-EINK-PORTRAIT (Seam Lock #1 on 768px)
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-EINK-PORTRAIT"]
    );
    const tokens = await readTokens(page);
    const modalRect = await checkSeamLock1Modal(page);
    assert.equal(consoleErrors.length, 0, "VP-EINK-PORTRAIT console errors");
    assert.equal(pageErrors.length, 0, "VP-EINK-PORTRAIT page errors");
    assert.equal(normalizeHex(tokens.rmdTableHeaderBg), "#d6e8ff");
    assert.ok(modalRect && modalRect.width <= Math.ceil(768 * 0.94), "Seam Lock #1 failed at 768px: " + (modalRect && modalRect.width));
    results.push({ id: "VP-EINK-PORTRAIT", modalW: Math.round(modalRect.width), status: "PASS" });
    await context.close();
  }

  // 5. VP-4K-SINGLE (2560x1440@1.5x & 3840x2160@1x)
  {
    const profile = VIEWPORT_BY_ID["VP-4K-SINGLE"];
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(browser, profile);
    const tokens = await readTokens(page);
    const modalRect = await checkSeamLock1Modal(page);
    assert.equal(consoleErrors.length, 0, "VP-4K-SINGLE console errors");
    assert.equal(pageErrors.length, 0, "VP-4K-SINGLE page errors");
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#ffffff");
    assert.equal(tokens.fileLineWidth, "700px");
    assert.ok(modalRect && Math.abs(modalRect.width - 1384) <= 2, "4K anti-overstretch expected ~1384px, got " + (modalRect && modalRect.width));
    results.push({ id: "VP-4K-SINGLE", dpr: 1.5, modalW: Math.round(modalRect.width), status: "PASS" });
    await context.close();

    const variant = profile.variants[0];
    const vRun = await openHarnessPage(browser, profile, variant);
    const vTokens = await readTokens(vRun.page);
    const vModal = await checkSeamLock1Modal(vRun.page);
    assert.equal(vRun.consoleErrors.length, 0, "VP-4K-SINGLE-3840 console errors");
    assert.equal(vRun.pageErrors.length, 0, "VP-4K-SINGLE-3840 page errors");
    assert.equal(normalizeHex(vTokens.rmdBgPrimary), "#1e1e1e");
    assert.ok(vModal && Math.abs(vModal.width - 1384) <= 2, "3840px modal anti-overstretch failed: " + (vModal && vModal.width));
    results.push({ id: "VP-4K-SINGLE-3840", modalW: Math.round(vModal.width), status: "PASS" });
    await vRun.context.close();
  }

  // 6. VP-4K-SPLIT (2560x1440 dual 1280px panes) + baseline screenshot
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-4K-SPLIT"]
    );
    const tokens = await readTokens(page);
    assert.equal(consoleErrors.length, 0, "VP-4K-SPLIT console errors");
    assert.equal(pageErrors.length, 0, "VP-4K-SPLIT page errors");
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#1e1e1e");
    assert.ok(tokens.scrollWidth <= tokens.clientWidth, "VP-4K-SPLIT horizontal overflow");

    const paneWidths = await page.evaluate(() => {
      const r = document.getElementById("leaf-reading").getBoundingClientRect().width;
      const l = document.getElementById("leaf-lp").getBoundingClientRect().width;
      return { reading: r, lp: l };
    });
    assert.ok(Math.abs(paneWidths.reading - 1280) <= 2, "Reading split pane width mismatch: " + paneWidths.reading);
    assert.ok(Math.abs(paneWidths.lp - 1280) <= 2, "LP split pane width mismatch: " + paneWidths.lp);

    await page.screenshot({
      path: path.join(OUT_DIR, "phase0-4k-split.png"),
      fullPage: false,
    });
    results.push({ id: "VP-4K-SPLIT", readingW: paneWidths.reading, lpW: paneWidths.lp, status: "PASS" });
    await context.close();
  }

  // 7. VP-SPLIT-GUTTER (960x800 Live Preview with 56px gutters)
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-SPLIT-GUTTER"]
    );
    assert.equal(consoleErrors.length, 0, "VP-SPLIT-GUTTER console errors");
    assert.equal(pageErrors.length, 0, "VP-SPLIT-GUTTER page errors");
    const gutterRect = await page.locator("#lp-gutters").boundingBox();
    const lpWidgetRect = await page.locator("#lp-table-widget").boundingBox();
    assert.ok(gutterRect && Math.round(gutterRect.width) === 56, "Expected 56px CM6 gutter");
    assert.ok(lpWidgetRect && lpWidgetRect.x >= gutterRect.x + gutterRect.width, "LP widget overlapped gutters");
    results.push({ id: "VP-SPLIT-GUTTER", gutterW: Math.round(gutterRect.width), status: "PASS" });
    await context.close();
  }

  // 8. VP-MOBILE (390x844 — Seam Lock #1 <= 367px)
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-MOBILE"]
    );
    const tokens = await readTokens(page);
    const modalRect = await checkSeamLock1Modal(page);
    assert.equal(consoleErrors.length, 0, "VP-MOBILE console errors");
    assert.equal(pageErrors.length, 0, "VP-MOBILE page errors");
    assert.ok(tokens.scrollWidth <= tokens.clientWidth, "VP-MOBILE horizontal overflow");
    assert.ok(modalRect && modalRect.width <= 367, "Seam Lock #1 FAILED on 390px mobile: modal width = " + (modalRect && modalRect.width) + "px (must be <= 367px, NOT 960px!)");
    results.push({ id: "VP-MOBILE", modalW: Number(modalRect.width.toFixed(1)), status: "PASS" });
    await context.close();
  }

  // 9. VP-PRINT (A4 media: print + .print)
  {
    const { context, page, consoleErrors, pageErrors } = await openHarnessPage(
      browser,
      VIEWPORT_BY_ID["VP-PRINT"]
    );
    const tokens = await readTokens(page);
    assert.equal(consoleErrors.length, 0, "VP-PRINT console errors");
    assert.equal(pageErrors.length, 0, "VP-PRINT page errors");
    assert.equal(normalizeHex(tokens.rmdBgPrimary), "#ffffff");
    assert.equal(normalizeHex(tokens.rmdTextNormal), "#000000");
    results.push({ id: "VP-PRINT", bg: tokens.rmdBgPrimary, status: "PASS" });
    await context.close();
  }

  return results;
}

async function main() {
  assert.ok(
    fs.existsSync(BUILT_CSS_PATH),
    "Missing built styles.css at " + BUILT_CSS_PATH + ". Run 'npm run build' first."
  );

  const { browser, executablePath } = await launchChromium();
  try {
    const phase0Results = await runPhase0Smoke(browser);
    const phase1Results = await runPhase1Visual(browser, OUT_DIR);
    const phase2Results = await runPhase2Visual(browser, OUT_DIR);
    const phase3Results = await runPhase3Visual(browser, OUT_DIR);
    const phase4Results = await runPhase4Visual(browser, OUT_DIR);
    const phase5Results = await runPhase5Visual(browser, OUT_DIR);
    const phase6Results = await runPhase6MermaidVisual(browser, OUT_DIR);
    console.log(
      JSON.stringify(
        {
          suite: "cumulative-visual-gate",
          chromium: executablePath,
          profilesVerified: VIEWPORT_PROFILES.length,
          outDir: OUT_DIR,
          phase0: phase0Results,
          phase1: phase1Results,
          phase2: phase2Results,
          phase3: phase3Results,
          phase4: phase4Results,
          phase5: phase5Results,
          phase6: phase6Results,
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("[visual-harness] FAILED:", err);
  process.exit(1);
});
