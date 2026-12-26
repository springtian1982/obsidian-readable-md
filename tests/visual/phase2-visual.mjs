/**
 * Phase 2 Visual & Clipboard Verification Suite (M1–M4, M6)
 * Loads REAL compiled CJS `main.js` + `styles.css` in headless Chromium:
 *   - QC-09 E-Ink High-Contrast (VP-EINK-LANDSCAPE 1024x768 & VP-EINK-PORTRAIT 768x1024)
 *   - M2 Zero-Injected-Space Clipboard/Selection proof under body.rmd-cjk-autospace
 *   - M1 Wide Mermaid Symmetrical Breakout (Desktop + 4K) + DiagramZoomModal (+/-, fit, Esc)
 *   - M1 Optional Wide Code Breakout (off by default, breaks out when true)
 *   - M3 Heading Proximity Rhythm & M6 Light/Dark Thin Scrollbars
 *   - Command Palette toggle-eink-high-contrast -> 0 saveData() calls
 */
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchChromium } from "./chromium-launcher.mjs";
import { captureDenseCrop } from "./crop-helper.mjs";
import { VIEWPORT_BY_ID } from "./viewports.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const PHASE2_HTML_PATH = path.join(__dirname, "fixtures", "phase2-prose-eink.html");
const PHASE2_URL = pathToFileURL(PHASE2_HTML_PATH).href;
const BUILT_JS_PATH = path.join(ROOT, "main.js");
const BUILT_CSS_PATH = path.join(ROOT, "styles.css");
const DEFAULT_OUT_DIR = process.env.RMD_VISUAL_OUT_DIR
  ? path.resolve(process.env.RMD_VISUAL_OUT_DIR)
  : path.join(__dirname, "artifacts");

function buildObsidianHostShimSource() {
  return `
    (function () {
      window.__rmdPostProcessors = [];
      window.__rmdLeafCallbacks = [];
      window.__rmdCleanups = [];
      window.__rmdSavedDataCalls = [];
      window.__rmdCommands = [];
      window.__rmdNotices = [];
      window.__rmdLocalStore = {};

      // Safe Obsidian DOM helper polyfills (no-op if browser already has them)
      if (!HTMLElement.prototype.empty) {
        HTMLElement.prototype.empty = function () {
          while (this.firstChild) this.removeChild(this.firstChild);
        };
      }
      if (!HTMLElement.prototype.addClass) {
        HTMLElement.prototype.addClass = function (cls) { this.classList.add(cls); };
      }
      if (!HTMLElement.prototype.removeClass) {
        HTMLElement.prototype.removeClass = function (cls) { this.classList.remove(cls); };
      }
      if (!HTMLElement.prototype.createEl) {
        HTMLElement.prototype.createEl = function (tag, opts) {
          const el = document.createElement(tag);
          if (opts) {
            if (opts.cls) {
              String(opts.cls).split(/\\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
            }
            if (opts.text !== undefined) el.textContent = String(opts.text);
            if (opts.attr) {
              Object.keys(opts.attr).forEach((k) => el.setAttribute(k, String(opts.attr[k])));
            }
          }
          this.appendChild(el);
          return el;
        };
      }
      if (!HTMLElement.prototype.createDiv) {
        HTMLElement.prototype.createDiv = function (opts) {
          return this.createEl("div", opts);
        };
      }
      if (!HTMLElement.prototype.createSpan) {
        HTMLElement.prototype.createSpan = function (opts) {
          return this.createEl("span", opts);
        };
      }

      class FakeComponent {
        constructor() { this._cleanups = []; }
        register(cb) { this._cleanups.push(cb); window.__rmdCleanups.push(cb); }
        registerEvent(ref) { if (ref && typeof ref.off === "function") this.register(() => ref.off()); }
        registerDomEvent(el, type, cb, opts) {
          el.addEventListener(type, cb, opts);
          this.register(() => el.removeEventListener(type, cb, opts));
        }
      }

      class FakeMarkdownRenderChild extends FakeComponent {
        constructor(containerEl) { super(); this.containerEl = containerEl; }
        onload() {}
        onunload() {
          while (this._cleanups.length) {
            const fn = this._cleanups.pop();
            try { fn(); } catch (_) {}
          }
        }
      }

      class FakeMarkdownView {
        constructor(containerEl, mode) {
          this.containerEl = containerEl;
          this.contentEl = containerEl.querySelector(".view-content") || containerEl;
          this._mode = mode;
        }
        getViewType() { return "markdown"; }
        getMode() { return this._mode; }
      }

      class FakePlugin extends FakeComponent {
        constructor(app, manifest) { super(); this.app = app; this.manifest = manifest; }
        async loadData() { return window.__rmdInitialSettings || {}; }
        async saveData(d) { window.__rmdSavedDataCalls.push(JSON.parse(JSON.stringify(d))); }
        registerMarkdownPostProcessor(cb) { window.__rmdPostProcessors.push(cb); return cb; }
        addSettingTab() {}
        addCommand(cmd) { window.__rmdCommands.push(cmd); return cmd; }
      }

      class FakeModal {
        constructor(app) {
          this.app = app;
          this.containerEl = document.createElement("div");
          this.containerEl.className = "modal-container";
          this.modalBgEl = document.createElement("div");
          this.modalBgEl.className = "modal-bg";
          this.modalEl = document.createElement("div");
          this.modalEl.className = "modal";
          this.closeBtnEl = document.createElement("button");
          this.closeBtnEl.className = "modal-close-button";
          this.titleEl = document.createElement("div");
          this.titleEl.className = "modal-title";
          this.contentEl = document.createElement("div");
          this.contentEl.className = "modal-content";
          this.modalEl.appendChild(this.closeBtnEl);
          this.modalEl.appendChild(this.titleEl);
          this.modalEl.appendChild(this.contentEl);
          this.containerEl.appendChild(this.modalBgEl);
          this.containerEl.appendChild(this.modalEl);
          this._onKeyDown = (e) => { if (e.key === "Escape") this.close(); };
        }
        open() {
          document.body.appendChild(this.containerEl);
          this.containerEl.style.display = "flex";
          this.containerEl.classList.add("is-open");
          document.addEventListener("keydown", this._onKeyDown);
          this.onOpen();
        }
        close() {
          document.removeEventListener("keydown", this._onKeyDown);
          this.onClose();
          if (this.containerEl.parentNode) this.containerEl.parentNode.removeChild(this.containerEl);
        }
        onOpen() {}
        onClose() {}
      }

      class FakeNotice {
        constructor(msg) { window.__rmdNotices.push(String(msg)); }
      }

      class FakePluginSettingTab {
        constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl = document.createElement("div"); }
      }
      class FakeSetting {
        constructor(el) { this.settingEl = document.createElement("div"); el.appendChild(this.settingEl); }
        setName() { return this; } setDesc() { return this; } setHeading() { return this; } setClass() { return this; }
        addToggle() { return this; } addSlider() { return this; } addDropdown() { return this; }
        addText() { return this; } addButton() { return this; }
      }

      window.__rmdFakeObsidian = {
        Plugin: FakePlugin,
        MarkdownView: FakeMarkdownView,
        MarkdownRenderChild: FakeMarkdownRenderChild,
        PluginSettingTab: FakePluginSettingTab,
        Setting: FakeSetting,
        Modal: FakeModal,
        Notice: FakeNotice,
      };

      window.__rmdApp = {
        appId: "visual-phase2-vault",
        vault: { getName: () => "visual-phase2-vault" },
        loadLocalStorage(k) { return Object.prototype.hasOwnProperty.call(window.__rmdLocalStore, k) ? window.__rmdLocalStore[k] : null; },
        saveLocalStorage(k, v) { if (v === null) delete window.__rmdLocalStore[k]; else window.__rmdLocalStore[k] = v; },
        workspace: {
          iterateAllLeaves(cb) {
            const leaf = document.getElementById("leaf-reading");
            if (leaf) cb({ view: new FakeMarkdownView(leaf.querySelector(".workspace-leaf-content"), "preview") });
          },
          on(name, cb) { window.__rmdLeafCallbacks.push({ name, cb }); return { off() {} }; },
          onLayoutReady(cb) { cb(); },
        },
        metadataCache: { getFileCache() { return null; } },
      };

      window.require = function (id) {
        if (id === "obsidian") return window.__rmdFakeObsidian;
        throw new Error("Unexpected require: " + id);
      };
      window.module = { exports: {} };
      window.exports = window.module.exports;
    })();
  `;
}

async function flushFrames(page, count = 4) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let left = n;
        function step() {
          if (--left <= 0) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    count
  );
}

async function openPhase2Page(browser, profile, opts = {}) {
  const mainJs = fs.readFileSync(BUILT_JS_PATH, "utf8");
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
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  if (profile.media === "print") {
    await page.emulateMedia({ media: "print" });
  }

  await page.goto(PHASE2_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  await page.evaluate(
    ({ themeName, printClass, initialSettings, initialDevice }) => {
      document.body.className = themeName;
      if (printClass) document.body.classList.add("print");
      window.__rmdInitialSettings = initialSettings || {};
      window.__rmdInitialDevice = initialDevice || null;
    },
    {
      themeName: opts.theme || profile.theme || "theme-light",
      printClass: Boolean(profile.printClass),
      initialSettings: opts.settings || {},
      initialDevice: opts.device || null,
    }
  );

  await page.addScriptTag({ content: buildObsidianHostShimSource() });
  await page.evaluate(() => {
    if (window.__rmdInitialDevice) {
      window.__rmdLocalStore["readable-md:device-profile"] = window.__rmdInitialDevice;
    }
  });
  await page.addScriptTag({ content: mainJs });

  await page.evaluate(async () => {
    const exported = window.module.exports;
    const PluginCtor = exported && exported.default ? exported.default : exported;
    const plugin = new PluginCtor(window.__rmdApp, {
      id: "readable-md",
      name: "Readable MD",
      version: "0.2.0",
      minAppVersion: "1.5.0",
      description: "",
      author: "",
    });
    window.__rmdPluginInstance = plugin;
    await plugin.onload();

    const previewRoot = document.getElementById("preview-pane");
    const ctx = {
      docId: "phase2-fixture",
      sourcePath: "Phase2.md",
      frontmatter: null,
      addChild(child) {
        if (child && typeof child.onload === "function") child.onload();
      },
      getSectionInfo() { return null; },
    };
    for (const pp of window.__rmdPostProcessors) {
      await pp(previewRoot, ctx);
    }
    if (typeof plugin.refreshAllViews === "function") {
      plugin.refreshAllViews();
    }
  });

  await flushFrames(page, 6);
  return { context, page, consoleErrors, pageErrors };
}

export async function runPhase2Visual(browser, outDir = DEFAULT_OUT_DIR) {
  assert.ok(fs.existsSync(BUILT_JS_PATH), "Missing main.js — run npm run build first");
  assert.ok(fs.existsSync(BUILT_CSS_PATH), "Missing styles.css — run npm run build first");
  fs.mkdirSync(outDir, { recursive: true });

  const checks = [];

  // ---------------------------------------------------------------------------
  // A. VP-EINK-LANDSCAPE (1024x768) — QC-09 Dense Inspection
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-EINK-LANDSCAPE"],
      {
        device: {
          einkHighContrastMode: "on",
          deviceBreakoutOverride: "inherit",
          deviceMaxBreakoutWidthPx: null,
        },
      }
    );
    assert.equal(consoleErrors.length, 0, "VP-EINK-LANDSCAPE console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-EINK-LANDSCAPE page errors: " + pageErrors.join("; "));

    const qc09 = await page.evaluate(() => {
      const hasEinkClass = document.body.classList.contains("rmd-eink-mode");
      const preview = document.getElementById("preview-pane");
      const th = document.querySelector("#eink-table thead th");
      const td = document.querySelector("#eink-table tbody td:nth-child(2)");
      const tdSticky = document.querySelector("#eink-table tbody td:first-child");
      const host = document.getElementById("eink-table-host");
      const tip = document.getElementById("callout-tip");
      const note = document.getElementById("callout-note");
      const warn = document.getElementById("callout-warning");
      const danger = document.getElementById("callout-danger");
      const mermaidHost = document.getElementById("wide-mermaid-host");
      const code = document.querySelector("p code");
      const pcs = window.getComputedStyle(preview);
      const thcs = window.getComputedStyle(th);
      const tdcs = window.getComputedStyle(td);
      const tdStickyCs = window.getComputedStyle(tdSticky);
      const tipcs = window.getComputedStyle(tip);
      const notecs = window.getComputedStyle(note);
      const warncs = window.getComputedStyle(warn);
      const dangercs = window.getComputedStyle(danger);
      const mcs = window.getComputedStyle(mermaidHost);
      const ccs = window.getComputedStyle(code);
      return {
        hasEinkClass,
        canvasBg: pcs.backgroundColor,
        thBg: thcs.backgroundColor,
        thColor: thcs.color,
        thBorderBottomW: thcs.borderBottomWidth,
        thBorderBottomColor: thcs.borderBottomColor,
        tdBg: tdcs.backgroundColor,
        tdColor: tdcs.color,
        tdBorderRightW: tdcs.borderRightWidth,
        tdBorderBottomW: tdcs.borderBottomWidth,
        tdStickyRightW: tdStickyCs.borderRightWidth,
        tdBorderRightColor: tdcs.borderRightColor,
        tdBoxShadow: tdcs.boxShadow,
        tdTransition: tdcs.transitionDuration,
        hostBeforeDisplay: window.getComputedStyle(host, "::before").display,
        hostAfterDisplay: window.getComputedStyle(host, "::after").display,
        tipBg: tipcs.backgroundColor,
        tipColor: tipcs.color,
        tipBorderColor: tipcs.borderTopColor,
        noteBg: notecs.backgroundColor,
        warnBg: warncs.backgroundColor,
        dangerBg: dangercs.backgroundColor,
        mermaidBg: mcs.backgroundColor,
        mermaidBorderW: mcs.borderTopWidth,
        mermaidBorderColor: mcs.borderTopColor,
        codeBg: ccs.backgroundColor,
        codeColor: ccs.color,
      };
    });
    assert.equal(qc09.hasEinkClass, true, "QC-09 missing body.rmd-eink-mode");
    assert.equal(qc09.canvasBg, "rgb(255, 255, 255)", "QC-09 canvas not #ffffff");
    assert.equal(qc09.thBg, "rgb(214, 232, 255)", "QC-09 th not #d6e8ff: " + qc09.thBg);
    assert.equal(qc09.thColor, "rgb(0, 0, 0)", "QC-09 th ink not #000000");
    assert.equal(qc09.thBorderBottomW, "2px", "QC-09 th border not 2px: " + qc09.thBorderBottomW);
    assert.equal(qc09.thBorderBottomColor, "rgb(0, 0, 0)");
    assert.equal(qc09.tdBg, "rgb(255, 255, 255)", "QC-09 td not #ffffff");
    assert.equal(qc09.tdColor, "rgb(0, 0, 0)", "QC-09 td ink not #000000");
    // Blink snaps CSS 1.5px border-width to integer 1px at DPR=1 (paints 1.5px at DPR>=1.5); assert solid black 1–2px grid!
    assert.ok(qc09.tdBorderRightW === "1.5px" || qc09.tdBorderRightW === "1px", "QC-09 normal td borderRight unexpected: " + qc09.tdBorderRightW);
    assert.ok(qc09.tdBorderBottomW === "1.5px" || qc09.tdBorderBottomW === "1px", "QC-09 normal td borderBottom unexpected: " + qc09.tdBorderBottomW);
    assert.equal(qc09.tdStickyRightW, "2px", "QC-09 sticky col 0 seam borderRight not 2px: " + qc09.tdStickyRightW);
    assert.equal(qc09.tdBoxShadow, "none", "QC-09 boxShadow not none");
    assert.equal(qc09.tdTransition, "0s", "QC-09 transitionDuration not 0s");
    assert.equal(qc09.hostBeforeDisplay, "none", "QC-09 T5 ::before shadow not hidden");
    assert.equal(qc09.hostAfterDisplay, "none", "QC-09 T5 ::after shadow not hidden");
    assert.equal(qc09.tipBg, "rgb(212, 243, 223)", "QC-09 tip callout not #d4f3df");
    assert.equal(qc09.tipColor, "rgb(0, 0, 0)", "QC-09 tip text not #000000");
    assert.equal(qc09.noteBg, "rgb(214, 232, 255)", "QC-09 note callout not #d6e8ff");
    assert.equal(qc09.warnBg, "rgb(255, 229, 194)", "QC-09 warn callout not #ffe5c2");
    assert.equal(qc09.dangerBg, "rgb(250, 216, 216)", "QC-09 danger callout not #fad8d8");
    assert.equal(qc09.mermaidBg, "rgb(255, 255, 255)", "QC-09 mermaid bg not #ffffff");
    assert.equal(qc09.mermaidBorderW, "2px", "QC-09 mermaid border not 2px");

    await page.screenshot({ path: path.join(outDir, "phase2-eink-landscape.png"), fullPage: false });
    await page.locator("#eink-table-host").scrollIntoViewIfNeeded();
    await flushFrames(page, 3);
    await captureDenseCrop(page, "#eink-table-host", path.join(outDir, "qc-09-eink-table.png"), 10);
    await page.locator("#callout-tip").scrollIntoViewIfNeeded();
    await flushFrames(page, 3);
    await captureDenseCrop(page, "#callout-tip", path.join(outDir, "qc-09-eink-callout.png"), 10);
    checks.push({ id: "QC-09-LANDSCAPE", ...qc09, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // B. VP-EINK-PORTRAIT (768x1024) — QC-09 Portrait + Mermaid Modal Seam Lock #1
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-EINK-PORTRAIT"],
      {
        device: {
          einkHighContrastMode: "on",
          deviceBreakoutOverride: "inherit",
          deviceMaxBreakoutWidthPx: null,
        },
      }
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const portrait = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      thBg: window.getComputedStyle(document.querySelector("#eink-table thead th")).backgroundColor,
    }));
    assert.equal(portrait.thBg, "rgb(214, 232, 255)");
    assert.ok(portrait.scrollW <= portrait.clientW, "E-Ink portrait horizontal overflow: " + JSON.stringify(portrait));

    await page.screenshot({ path: path.join(outDir, "phase2-eink-portrait.png"), fullPage: false });

    // Open DiagramZoomModal and verify Seam Lock #1 width <= 722px at 768px
    await page.locator("#wide-mermaid-svg").click();
    await flushFrames(page, 3);
    const modalRect = await page.locator(".modal.rmd-mermaid-modal").boundingBox();
    assert.ok(modalRect && modalRect.width <= 722, "Mermaid modal overflowed 768px: " + (modalRect && modalRect.width));
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    checks.push({ id: "QC-09-PORTRAIT", ...portrait, modalW: Math.round(modalRect.width), status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // C. VP-DESKTOP-LIGHT (1440x900) — M1 Mermaid + Modal + M2 Clipboard + M3 + M6 + Cmd
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-LIGHT console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-LIGHT page errors: " + pageErrors.join("; "));

    // M2 Clipboard / Selection zero-injected-space proof
    const m2 = await page.evaluate(() => {
      const hasClass = document.body.classList.contains("rmd-cjk-autospace");
      const p = document.getElementById("m2-clipboard-para");
      const original = p.textContent;
      const range = document.createRange();
      range.selectNodeContents(p);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      const selected = sel.toString();
      sel.removeAllRanges();
      return {
        hasClass,
        textAutospace: window.getComputedStyle(p).textAutospace || "unsupported",
        original,
        selected,
        exactMatch: selected === original,
      };
    });
    assert.equal(m2.hasClass, true, "M2 missing body.rmd-cjk-autospace");
    assert.equal(m2.exactMatch, true, "M2 selection injected extra spaces: " + JSON.stringify(m2));
    checks.push({ id: "M2-CLIPBOARD-ZERO-SPACE", exactMatch: m2.exactMatch, textAutospace: m2.textAutospace, status: "PASS" });

    // M3 Heading proximity rhythm & M6 Light thin scrollbars
    const m3m6 = await page.evaluate(() => {
      const h1 = document.getElementById("first-h1");
      const h2 = document.getElementById("heading-h2");
      const pre = document.getElementById("wide-code-pre");
      const h1cs = window.getComputedStyle(h1);
      const h2cs = window.getComputedStyle(h2);
      const pcs = window.getComputedStyle(pre);
      return {
        hasHeadingClass: document.body.classList.contains("rmd-heading-rhythm"),
        hasScrollbarClass: document.body.classList.contains("rmd-thin-scrollbars"),
        h1MarginTop: parseFloat(h1cs.marginTop),
        h2MarginTop: parseFloat(h2cs.marginTop),
        h2MarginBottom: parseFloat(h2cs.marginBottom),
        h2ScrollMarginTop: h2cs.scrollMarginTop,
        h2BorderBottomW: h2cs.borderBottomWidth,
        preScrollbarWidth: pcs.scrollbarWidth,
      };
    });
    assert.equal(m3m6.hasHeadingClass, true);
    assert.equal(m3m6.hasScrollbarClass, true);
    assert.equal(m3m6.h1MarginTop, 0, "M3 first h1 margin-top should be 0");
    assert.ok(m3m6.h2MarginTop > m3m6.h2MarginBottom * 2, "M3 top-loose bottom-tight rhythm failed: " + JSON.stringify(m3m6));
    assert.equal(m3m6.h2ScrollMarginTop, "24px", "M3 scroll-margin-top != 24px");
    assert.equal(m3m6.preScrollbarWidth, "thin", "M6 Light scrollbar-width != thin");
    checks.push({ id: "M3-M6-LIGHT", ...m3m6, status: "PASS" });

    // M1 Mermaid symmetrical breakout + nested exclusion + default code stays inside column
    const m1 = await page.evaluate(() => {
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const wideM = document.getElementById("wide-mermaid-host");
      const nestedM = document.getElementById("nested-mermaid-host");
      const codePre = document.getElementById("wide-code-el-pre");
      const mRect = wideM.getBoundingClientRect();
      const ncs = window.getComputedStyle(nestedM);
      const svg = document.getElementById("wide-mermaid-svg");
      return {
        proseW: sizer.width,
        mermaidW: Math.round(mRect.width),
        mermaidMarginLeft: parseFloat(window.getComputedStyle(wideM).marginLeft) || 0,
        centerDelta: Math.abs(mRect.left + mRect.width / 2 - (sizer.left + sizer.width / 2)),
        svgZoomable: svg.classList.contains("rmd-mermaid-zoomable"),
        nestedBreakout: nestedM.classList.contains("rmd-breakout-active"),
        nestedMarginLeft: parseFloat(ncs.marginLeft) || 0,
        codeDefaultBreakout: codePre.classList.contains("rmd-breakout-active"),
      };
    });
    assert.ok(m1.mermaidW > m1.proseW + 100, "M1 wide Mermaid did not break out: " + JSON.stringify(m1));
    assert.ok(m1.centerDelta <= 1.1, "M1 Mermaid centerDelta > 1px: " + m1.centerDelta);
    assert.equal(Number.isInteger(m1.mermaidMarginLeft), true);
    assert.equal(m1.svgZoomable, true, "M1 SVG missing .rmd-mermaid-zoomable");
    assert.equal(m1.nestedBreakout, false, "M1 nested Mermaid must NOT break out");
    assert.equal(m1.nestedMarginLeft, 0);
    assert.equal(m1.codeDefaultBreakout, false, "M1 wide code must stay disabled by default");

    await page.screenshot({ path: path.join(outDir, "phase2-desktop-light.png"), fullPage: false });

    // M1 DiagramZoomModal click -> + / - / fit / Esc
    await page.locator("#wide-mermaid-svg").click();
    await flushFrames(page, 4);
    const zoomInit = await page.locator(".rmd-zoom-readout").textContent();
    await page.locator('.rmd-mermaid-modal button[aria-label="放大图表"]').click();
    await flushFrames(page, 2);
    const zoomAfterPlus = await page.locator(".rmd-zoom-readout").textContent();
    const parsePct = (s) => parseInt(String(s || "").replace(/[^\d]/g, ""), 10);
    assert.ok(parsePct(zoomAfterPlus) > parsePct(zoomInit), "Zoom + did not increase scale: " + zoomInit + " -> " + zoomAfterPlus);

    await page.screenshot({ path: path.join(outDir, "phase2-mermaid-zoom-modal.png"), fullPage: false });

    await page.locator('.rmd-mermaid-modal button[aria-label="缩小图表"]').click();
    await flushFrames(page, 2);
    const zoomAfterMinus = await page.locator(".rmd-zoom-readout").textContent();
    assert.ok(parsePct(zoomAfterMinus) < parsePct(zoomAfterPlus), "Zoom - did not decrease scale");

    await page.locator('.rmd-mermaid-modal button:has-text("适应窗口")').click();
    await flushFrames(page, 2);

    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    const modalGone = await page.locator(".modal.rmd-mermaid-modal").count();
    assert.equal(modalGone, 0, "DiagramZoomModal did not close on Escape");
    checks.push({ id: "M1-MERMAID-ZOOM-MODAL", ...m1, zoomInit, zoomAfterPlus, zoomAfterMinus, status: "PASS" });

    // Command Palette toggle-eink-high-contrast leaves data.json untouched (0 saveData calls!)
    const cmdTest = await page.evaluate(() => {
      const cmd = window.__rmdCommands.find((c) => c.id === "toggle-eink-high-contrast");
      const refreshCmd = window.__rmdCommands.find((c) => c.id === "refresh-readable-md-layout");
      const before = window.__rmdSavedDataCalls.length;
      if (!cmd) return { found: false };
      cmd.callback();
      const onActive = document.body.classList.contains("rmd-eink-mode");
      cmd.callback();
      const offActive = !document.body.classList.contains("rmd-eink-mode");
      return {
        found: true,
        hasRefreshCmd: Boolean(refreshCmd),
        onActive,
        offActive,
        saveDataDelta: window.__rmdSavedDataCalls.length - before,
      };
    });
    assert.equal(cmdTest.found, true, "Missing toggle-eink-high-contrast command");
    assert.equal(cmdTest.hasRefreshCmd, true, "Missing refresh-readable-md-layout command");
    assert.equal(cmdTest.onActive, true, "Toggle ON did not add rmd-eink-mode");
    assert.equal(cmdTest.offActive, true, "Toggle OFF did not remove rmd-eink-mode");
    assert.equal(cmdTest.saveDataDelta, 0, "E-Ink command wrote to data.json!");
    checks.push({ id: "CMD-EINK-ISOLATION", ...cmdTest, status: "PASS" });

    await context.close();
  }

  // ---------------------------------------------------------------------------
  // D. VP-DESKTOP-DARK (1440x900) — M6 Dark Scrollbars + M1 Wide Code Opt-in
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"],
      { settings: { enableWideCodeBreakout: true } }
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const darkCheck = await page.evaluate(() => {
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const codeHost = document.getElementById("wide-code-el-pre");
      const pre = document.getElementById("wide-code-pre");
      const pcs = window.getComputedStyle(pre);
      return {
        proseW: sizer.width,
        codeBreakout: codeHost.classList.contains("rmd-breakout-active"),
        codeW: Math.round(codeHost.getBoundingClientRect().width),
        scrollbarWidth: pcs.scrollbarWidth,
      };
    });
    assert.equal(darkCheck.codeBreakout, true, "M1 wide code opt-in did not break out");
    assert.ok(darkCheck.codeW > darkCheck.proseW + 50, "M1 wide code width did not expand: " + JSON.stringify(darkCheck));
    assert.equal(darkCheck.scrollbarWidth, "thin", "M6 Dark scrollbar-width != thin");
    await page.screenshot({ path: path.join(outDir, "phase2-desktop-dark.png"), fullPage: false });
    checks.push({ id: "M1-CODE-OPTIN-M6-DARK", ...darkCheck, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // E. VP-4K-SINGLE (2560x1440@1.5x) — M1 4K Mermaid Symmetrical Breakout
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-4K-SINGLE"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const m4k = await page.evaluate(() => {
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const host = document.getElementById("wide-mermaid-host");
      const rect = host.getBoundingClientRect();
      const ml = parseFloat(window.getComputedStyle(host).marginLeft) || 0;
      return {
        width: Math.round(rect.width),
        marginLeft: ml,
        isIntMargin: Number.isInteger(ml),
        centerDelta: Math.abs(rect.left + rect.width / 2 - (sizer.left + sizer.width / 2)),
      };
    });
    assert.ok(m4k.width >= 1200 && m4k.width <= 1442, "4K Mermaid breakout width unexpected: " + JSON.stringify(m4k));
    assert.equal(m4k.isIntMargin, true);
    assert.ok(m4k.centerDelta <= 1.1);
    await page.screenshot({ path: path.join(outDir, "phase2-4k-mermaid.png"), fullPage: false });
    checks.push({ id: "M1-4K-MERMAID", ...m4k, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // F. VP-MOBILE (390x844) — DiagramZoomModal Seam Lock #1 <= 367px
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-MOBILE"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    await page.locator("#wide-mermaid-svg").click();
    await flushFrames(page, 3);
    const rect = await page.locator(".modal.rmd-mermaid-modal").boundingBox();
    assert.ok(rect && rect.width <= 367, "Mermaid modal overflowed 390px mobile: " + (rect && rect.width));
    await page.keyboard.press("Escape");
    checks.push({ id: "M1-MOBILE-MODAL", modalW: Number(rect.width.toFixed(1)), status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // G. VP-PRINT (794x1123) — .rmd-media-host Print Reset
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase2Page(
      browser,
      VIEWPORT_BY_ID["VP-PRINT"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const printMedia = await page.evaluate(() => {
      const host = document.getElementById("wide-mermaid-host");
      const hcs = window.getComputedStyle(host);
      return {
        marginLeft: parseFloat(hcs.marginLeft) || 0,
        hasBreakout: host.classList.contains("rmd-breakout-active"),
      };
    });
    assert.equal(printMedia.marginLeft, 0, "Print Mermaid marginLeft != 0");
    assert.equal(printMedia.hasBreakout, false, "Print must skip Mermaid breakout");
    checks.push({ id: "M1-PRINT-RESET", ...printMedia, status: "PASS" });
    await context.close();
  }

  return checks;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  (async () => {
    const { browser, executablePath } = await launchChromium();
    try {
      const results = await runPhase2Visual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-2-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase2-visual] FAILED:", err);
    process.exit(1);
  });
}
