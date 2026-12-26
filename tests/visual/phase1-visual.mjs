/**
 * Phase 1 Visual Verification Suite (T1–T5 + Dual Pipelines)
 * Loads the REAL compiled CJS `main.js` + `styles.css` inside headless Chromium
 * via an authentic Obsidian plugin-host shim and verifies:
 *   QC-01, QC-02, QC-03, QC-04, QC-05, QC-06, QC-11, QC-12, QC-13 (Part 1: 4K symmetry/split/override)
 *
 * Runnable standalone (`node tests/visual/phase1-visual.mjs`) or via `tests/visual/run-visual.mjs`.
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
const PHASE1_HTML_PATH = path.join(__dirname, "fixtures", "phase1-tables.html");
const PHASE1_URL = pathToFileURL(PHASE1_HTML_PATH).href;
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
      window.__rmdSettingTab = null;
      window.__rmdPluginInstance = null;
      window.__rmdLocalStore = {};

      class FakeComponent {
        constructor() { this._cleanups = []; }
        register(cb) {
          this._cleanups.push(cb);
          window.__rmdCleanups.push(cb);
        }
        registerEvent(ref) {
          if (ref && typeof ref.off === "function") {
            this.register(() => ref.off());
          }
        }
        registerDomEvent(el, type, cb, opts) {
          el.addEventListener(type, cb, opts);
          this.register(() => el.removeEventListener(type, cb, opts));
        }
      }

      class FakeMarkdownRenderChild extends FakeComponent {
        constructor(containerEl) {
          super();
          this.containerEl = containerEl;
        }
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
        constructor(app, manifest) {
          super();
          this.app = app;
          this.manifest = manifest;
        }
        async loadData() { return window.__rmdInitialSettings || {}; }
        async saveData(d) { window.__rmdSavedDataCalls.push(JSON.parse(JSON.stringify(d))); }
        registerMarkdownPostProcessor(cb) { window.__rmdPostProcessors.push(cb); return cb; }
        addSettingTab(tab) { window.__rmdSettingTab = tab; }
        addCommand(cmd) { window.__rmdCommands.push(cmd); return cmd; }
      }

      class FakePluginSettingTab {
        constructor(app, plugin) {
          this.app = app;
          this.plugin = plugin;
          this.containerEl = document.createElement("div");
        }
        display() {}
        hide() {}
      }

      class FakeSetting {
        constructor(containerEl) {
          this.settingEl = document.createElement("div");
          this.settingEl.className = "setting-item";
          containerEl.appendChild(this.settingEl);
        }
        setName() { return this; }
        setDesc() { return this; }
        setHeading() { return this; }
        setClass() { return this; }
        addToggle(cb) {
          const el = document.createElement("input");
          el.type = "checkbox";
          const comp = {
            toggleEl: el,
            setValue(v) { el.checked = Boolean(v); return comp; },
            onChange() { return comp; },
            setDisabled() { return comp; },
          };
          cb(comp);
          return this;
        }
        addSlider(cb) {
          const el = document.createElement("input");
          el.type = "range";
          const comp = {
            sliderEl: el,
            setLimits() { return comp; },
            setValue(v) { el.value = String(v); return comp; },
            setDynamicTooltip() { return comp; },
            setDisabled() { return comp; },
            onChange() { return comp; },
          };
          cb(comp);
          return this;
        }
        addDropdown(cb) {
          const el = document.createElement("select");
          const comp = {
            selectEl: el,
            addOption() { return comp; },
            setValue() { return comp; },
            onChange() { return comp; },
          };
          cb(comp);
          return this;
        }
        addText(cb) {
          const el = document.createElement("input");
          el.type = "text";
          const comp = {
            inputEl: el,
            setPlaceholder() { return comp; },
            setValue(v) { el.value = v || ""; return comp; },
            onChange() { return comp; },
          };
          cb(comp);
          return this;
        }
        addButton(cb) {
          const el = document.createElement("button");
          const comp = {
            buttonEl: el,
            setButtonText(t) { el.textContent = t; return comp; },
            setCta() { return comp; },
            setClass() { return comp; },
            onClick() { return comp; },
          };
          cb(comp);
          return this;
        }
      }

      class FakeModal {
        constructor(app) {
          this.app = app;
          this.containerEl = document.createElement("div");
          this.modalEl = document.createElement("div");
          this.titleEl = document.createElement("div");
          this.contentEl = document.createElement("div");
          this.modalEl.appendChild(this.titleEl);
          this.modalEl.appendChild(this.contentEl);
          this.containerEl.appendChild(this.modalEl);
        }
        open() { this.onOpen(); }
        close() { this.onClose(); }
        onOpen() {}
        onClose() {}
      }

      class FakeNotice {
        constructor(message) { this.message = message; }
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

      window.__rmdCreateLeaves = function () {
        const leaves = [];
        const rLeaf = document.getElementById("leaf-reading");
        const lLeaf = document.getElementById("leaf-lp");
        if (rLeaf && !rLeaf.classList.contains("is-hidden")) {
          leaves.push({ view: new FakeMarkdownView(rLeaf.querySelector(".workspace-leaf-content"), "preview") });
        }
        if (lLeaf && !lLeaf.classList.contains("is-hidden")) {
          leaves.push({ view: new FakeMarkdownView(lLeaf.querySelector(".workspace-leaf-content"), "source") });
        }
        return leaves;
      };

      window.__rmdApp = {
        appId: "visual-test-vault",
        vault: { getName: () => "visual-test-vault" },
        loadLocalStorage(k) { return Object.prototype.hasOwnProperty.call(window.__rmdLocalStore, k) ? window.__rmdLocalStore[k] : null; },
        saveLocalStorage(k, v) { if (v === null) delete window.__rmdLocalStore[k]; else window.__rmdLocalStore[k] = v; },
        workspace: {
          iterateAllLeaves(cb) {
            const leaves = window.__rmdCreateLeaves();
            for (const leaf of leaves) cb(leaf);
          },
          on(name, cb) {
            window.__rmdLeafCallbacks.push({ name, cb });
            return { off() {} };
          },
        },
        metadataCache: {
          getFileCache() { return null; },
        },
      };

      window.require = function (id) {
        if (id === "obsidian") return window.__rmdFakeObsidian;
        throw new Error("Unexpected require() in browser harness: " + id);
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

async function openPhase1Page(browser, profile, opts = {}) {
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

  await page.goto(PHASE1_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  await page.evaluate(
    ({ themeName, printClass, splitPane, mode, gutterWidth, initialSettings, initialDevice }) => {
      document.body.className = themeName;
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

      window.__rmdInitialSettings = initialSettings || {};
      window.__rmdInitialDevice = initialDevice || null;
    },
    {
      themeName: opts.theme || profile.theme || "theme-light",
      printClass: Boolean(profile.printClass),
      splitPane: Boolean(profile.splitPane),
      mode: profile.mode,
      gutterWidth: profile.gutterWidth || 0,
      initialSettings: opts.settings || {},
      initialDevice: opts.device || null,
    }
  );

  // Inject Obsidian host shim + real built main.js
  await page.addScriptTag({ content: buildObsidianHostShimSource() });
  await page.evaluate(() => {
    if (window.__rmdInitialDevice) {
      window.__rmdLocalStore["readable-md:device-profile"] = window.__rmdInitialDevice;
    }
  });
  await page.addScriptTag({ content: mainJs });

  // Instantiate and boot real ReadableMdPlugin
  await page.evaluate(async () => {
    const exported = window.module.exports;
    const PluginCtor = exported && exported.default ? exported.default : exported;
    const plugin = new PluginCtor(window.__rmdApp, {
      id: "readable-md",
      name: "Readable MD",
      version: "0.1.0",
      minAppVersion: "1.5.0",
      description: "",
      author: "",
    });
    window.__rmdPluginInstance = plugin;
    await plugin.onload();

    // Invoke registered MarkdownPostProcessors on Reading View container
    const previewRoot = document.getElementById("preview-pane");
    const renderChildren = [];
    const ctx = {
      docId: "phase1-fixture",
      sourcePath: "Phase1.md",
      frontmatter: null,
      addChild(child) {
        renderChildren.push(child);
        if (child && typeof child.onload === "function") child.onload();
      },
      getSectionInfo() { return null; },
    };
    window.__rmdRenderChildren = renderChildren;

    if (previewRoot && !document.getElementById("leaf-reading").classList.contains("is-hidden")) {
      for (const pp of window.__rmdPostProcessors) {
        await pp(previewRoot, ctx);
      }
    }

    // Fire workspace events so LP pipeline attaches immediately
    for (const entry of window.__rmdLeafCallbacks) {
      if (entry.name === "active-leaf-change" || entry.name === "layout-change") {
        try { entry.cb(); } catch (_) {}
      }
    }
    if (typeof plugin.refreshAllViews === "function") {
      plugin.refreshAllViews();
    }
  });

  await flushFrames(page, 6);
  return { context, page, consoleErrors, pageErrors };
}

function getAfterPseudoOpacity(selector) {
  return (sel) => {
    const host = document.querySelector(sel);
    if (!host) return null;
    return {
      hasLeft: host.classList.contains("rmd-has-overflow-left"),
      hasRight: host.classList.contains("rmd-has-overflow-right"),
      beforeOpacity: window.getComputedStyle(host, "::before").opacity,
      afterOpacity: window.getComputedStyle(host, "::after").opacity,
      beforeDisplay: window.getComputedStyle(host, "::before").display,
      afterDisplay: window.getComputedStyle(host, "::after").display,
      beforeLeft: window.getComputedStyle(host, "::before").left,
      stickyColW: host.style.getPropertyValue("--rmd-sticky-col-w"),
    };
  };
}

export async function runPhase1Visual(browser, outDir = DEFAULT_OUT_DIR) {
  assert.ok(fs.existsSync(BUILT_JS_PATH), "Missing main.js — run npm run build first");
  assert.ok(fs.existsSync(BUILT_CSS_PATH), "Missing styles.css — run npm run build first");
  fs.mkdirSync(outDir, { recursive: true });

  const checks = [];

  // ---------------------------------------------------------------------------
  // A. VP-DESKTOP-LIGHT: QC-01 (Light), QC-03, QC-04, QC-05, QC-06, QC-11, QC-12
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-LIGHT console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-LIGHT page errors: " + pageErrors.join("; "));

    // Full-window Reading View screenshot
    await page.screenshot({ path: path.join(outDir, "phase1-desktop-light.png"), fullPage: false });

    // QC-05: Narrow 3-col restraint, wide collinearity <= 1px, 0px page overflow
    const qc05 = await page.evaluate(() => {
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const narrow = document.getElementById("narrow-3col-wrap").getBoundingClientRect();
      const wide = document.getElementById("code-wrap-host").getBoundingClientRect();
      const narrowCs = window.getComputedStyle(document.getElementById("narrow-3col-wrap"));
      const wideCs = window.getComputedStyle(document.getElementById("code-wrap-host"));
      const sizerCenter = sizer.left + sizer.width / 2;
      const wideCenter = wide.left + wide.width / 2;
      return {
        proseWidth: sizer.width,
        narrowWidth: narrow.width,
        narrowMarginLeft: parseFloat(narrowCs.marginLeft) || 0,
        wideWidth: wide.width,
        wideMarginLeft: parseFloat(wideCs.marginLeft) || 0,
        centerDelta: Math.abs(wideCenter - sizerCenter),
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        headerlessClass: document.getElementById("headerless-table").classList.contains("rmd-table-headerless"),
        basesUntouched: !document.getElementById("bases-table").classList.contains("rmd-sized"),
        dvUntouched: !document.getElementById("dv-table").classList.contains("rmd-sized"),
      };
    });
    assert.ok(Math.abs(qc05.narrowWidth - qc05.proseWidth) <= 2, "QC-05 narrow table expanded: " + JSON.stringify(qc05));
    assert.equal(qc05.narrowMarginLeft, 0, "QC-05 narrow table marginLeft != 0");
    assert.ok(qc05.wideWidth > qc05.proseWidth + 50, "QC-05 wide table did not break out: " + JSON.stringify(qc05));
    assert.ok(qc05.centerDelta <= 1.1, "QC-05 collinearity failed: delta=" + qc05.centerDelta);
    assert.ok(Number.isInteger(qc05.wideMarginLeft), "QC-05 marginLeft not integer: " + qc05.wideMarginLeft);
    assert.ok(qc05.scrollWidth <= qc05.clientWidth, "QC-05 page overflow");
    assert.equal(qc05.headerlessClass, true, "Headerless table missing .rmd-table-headerless");
    assert.equal(qc05.basesUntouched, true, ".bases-view table must be hard-excluded");
    assert.equal(qc05.dvUntouched, true, "Dataview table must be excluded by default");
    checks.push({ id: "QC-05", ...qc05, status: "PASS" });

    // QC-03: 53-char inline code wraps inside >= 168px col without squeezing CJK cols
    const qc03 = await page.evaluate(() => {
      const table = document.getElementById("code-wrap-table");
      const codeEl = table.querySelector("tbody code");
      const codeCell = codeEl.closest("td");
      const firstHeader = table.querySelector("thead th:nth-child(1)");
      const secondHeader = table.querySelector("thead th:nth-child(2)");
      const codeRect = codeEl.getBoundingClientRect();
      const cellRect = codeCell.getBoundingClientRect();
      const codeCs = window.getComputedStyle(codeEl);
      return {
        col0Width: firstHeader.getBoundingClientRect().width,
        col1Width: secondHeader.getBoundingClientRect().width,
        codeColWidth: cellRect.width,
        codeOverflowX: codeRect.right - cellRect.right,
        overflowWrap: codeCs.overflowWrap,
        col0Height: firstHeader.getBoundingClientRect().height,
        col0CellHeight: table.querySelector("tbody tr td:nth-child(1)").getBoundingClientRect().height,
      };
    });
    assert.ok(qc03.codeColWidth >= 165, "QC-03 code column < 168px: " + qc03.codeColWidth);
    assert.ok(qc03.codeOverflowX <= 2, "QC-03 code overflowed cell: " + qc03.codeOverflowX);
    assert.ok(qc03.col0CellHeight <= 46, "QC-03 CJK col 0 collapsed vertically: h=" + qc03.col0CellHeight);
    await captureDenseCrop(page, "#code-wrap-host", path.join(outDir, "qc-03-code-wrap.png"), 12);
    checks.push({ id: "QC-03", ...qc03, status: "PASS" });

    // QC-04: 25-row P85 ignores single 140-char outlier
    const qc04 = await page.evaluate(() => {
      const table = document.getElementById("p85-outlier-table");
      const ths = Array.from(table.querySelectorAll("thead th"));
      const td1 = table.querySelector("tbody tr td:nth-child(2)");
      const td0 = table.querySelector("tbody tr td:nth-child(1)");
      return {
        widths: ths.map((th) => Math.round(th.getBoundingClientRect().width)),
        thHeights: ths.map((th) => Math.round(th.getBoundingClientRect().height)),
        td0Height: Math.round(td0.getBoundingClientRect().height),
        td1Height: Math.round(td1.getBoundingClientRect().height),
      };
    });
    assert.ok(qc04.td0Height <= 46 && qc04.td1Height <= 46, "QC-04 short Chinese cols wrapped vertically: " + JSON.stringify(qc04));
    assert.ok(qc04.thHeights.every((h) => h <= 46), "QC-04 short headers wrapped: " + JSON.stringify(qc04));
    await captureDenseCrop(page, "#p85-host", path.join(outDir, "qc-04-p85-outlier.png"), 12);
    checks.push({ id: "QC-04", ...qc04, status: "PASS" });

    // QC-01 (Light): 14x30 2D sticky top-left corner cell after scrolling (240, 180)
    await page.locator("#matrix-14x30-host").scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const s = document.querySelector("#matrix-14x30-host > .rmd-table-scroll");
      s.scrollTop = 240;
      s.scrollLeft = 180;
      s.dispatchEvent(new Event("scroll"));
    });
    await flushFrames(page, 4);
    await captureDenseCrop(
      page,
      "#matrix-14x30-host",
      path.join(outDir, "qc-01-sticky-corner-light.png"),
      8
    );
    const qc01Light = await page.evaluate(() => {
      const host = document.getElementById("matrix-14x30-host");
      const scroll = host.querySelector(".rmd-table-scroll");
      const corner = host.querySelector("thead th:first-child");
      const table = host.querySelector("table");
      const ccs = window.getComputedStyle(corner);
      const tcs = window.getComputedStyle(table);
      const hRect = scroll.getBoundingClientRect();
      const cRect = corner.getBoundingClientRect();
      return {
        isScroll2d: host.classList.contains("rmd-scroll-2d"),
        hasStickyHead: host.classList.contains("rmd-sticky-head"),
        hasStickyCol: host.classList.contains("rmd-has-sticky-col"),
        cornerZ: ccs.zIndex,
        cornerBg: ccs.backgroundColor,
        cornerPosition: ccs.position,
        cornerBottomBorder: ccs.borderBottomWidth,
        cornerRightBorder: ccs.borderRightWidth,
        cornerPinnedTop: Math.abs(cRect.top - hRect.top) <= 3,
        cornerPinnedLeft: Math.abs(cRect.left - hRect.left) <= 3,
        borderCollapse: tcs.borderCollapse,
      };
    });
    assert.equal(qc01Light.isScroll2d, true, "QC-01 matrix-14x30 must be .rmd-scroll-2d");
    assert.equal(qc01Light.hasStickyHead, true, "QC-01 missing .rmd-sticky-head");
    assert.equal(qc01Light.hasStickyCol, true, "QC-01 missing .rmd-has-sticky-col");
    assert.equal(qc01Light.cornerZ, "3", "QC-01 corner z-index must be 3");
    assert.equal(qc01Light.borderCollapse, "separate", "QC-01 must use border-collapse: separate");
    assert.ok(!/rgba\([^)]*,\s*0\)/.test(qc01Light.cornerBg), "QC-01 corner bg must be opaque: " + qc01Light.cornerBg);
    assert.equal(qc01Light.cornerPinnedTop, true, "QC-01 corner not pinned to top");
    assert.equal(qc01Light.cornerPinnedLeft, true, "QC-01 corner not pinned to left");
    const m14Shadow = await page.evaluate(getAfterPseudoOpacity("#matrix-14x30-host"), "#matrix-14x30-host");
    assert.equal(m14Shadow.hasLeft, true, "QC-06 2D left shadow missing at scrollLeft=180");
    assert.ok(parseFloat(m14Shadow.beforeLeft) >= 40, "QC-06 2D left shadow not offset right of sticky col 0: " + JSON.stringify(m14Shadow));
    // Also take tight zoomed crop specifically on top-left corner cell
    const cornerRect = await page.locator("#matrix-14x30 thead th:first-child").boundingBox();
    await captureDenseCrop(
      page,
      { x: Math.max(0, cornerRect.x - 10), y: Math.max(0, cornerRect.y - 10), width: 320, height: 220 },
      path.join(outDir, "qc-01-corner-zoom-light.png"),
      0
    );
    checks.push({ id: "QC-01-LIGHT", ...qc01Light, shadowBeforeLeft: m14Shadow.beforeLeft, status: "PASS" });

    // QC-06: T5 horizontal overflow shadows at scrollLeft=0, mid, max on .rmd-scroll-x
    await page.locator("#scrollx-host").scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const s = document.querySelector("#scrollx-host > .rmd-table-scroll");
      s.scrollLeft = 0;
      s.dispatchEvent(new Event("scroll"));
    });
    await flushFrames(page, 3);
    const sx0 = await page.evaluate(getAfterPseudoOpacity("#scrollx-host"), "#scrollx-host");
    assert.equal(sx0.hasLeft, false, "QC-06 left shadow active at scrollLeft=0");
    assert.equal(sx0.hasRight, true, "QC-06 right shadow missing at scrollLeft=0");

    await page.evaluate(() => {
      const s = document.querySelector("#scrollx-host > .rmd-table-scroll");
      s.scrollLeft = Math.round((s.scrollWidth - s.clientWidth) / 2);
      s.dispatchEvent(new Event("scroll"));
    });
    await flushFrames(page, 3);
    const sxMid = await page.evaluate(getAfterPseudoOpacity("#scrollx-host"), "#scrollx-host");
    assert.equal(sxMid.hasLeft, true, "QC-06 left shadow missing at mid-scroll");
    assert.equal(sxMid.hasRight, true, "QC-06 right shadow missing at mid-scroll");
    await captureDenseCrop(page, "#scrollx-host", path.join(outDir, "qc-06-shadows-mid-light.png"), 10);

    await page.evaluate(() => {
      const s = document.querySelector("#scrollx-host > .rmd-table-scroll");
      s.scrollLeft = s.scrollWidth - s.clientWidth;
      s.dispatchEvent(new Event("scroll"));
    });
    await flushFrames(page, 3);
    const sxMax = await page.evaluate(getAfterPseudoOpacity("#scrollx-host"), "#scrollx-host");
    assert.equal(sxMax.hasLeft, true, "QC-06 left shadow missing at max-scroll");
    assert.equal(sxMax.hasRight, false, "QC-06 right shadow still active at max-scroll");
    checks.push({ id: "QC-06", sx0, sxMid, sxMax, status: "PASS" });

    // QC-12: KaTeX + 120px image + numeric right-align vs semver/IPv4/ISO date + explicit center
    const qc12 = await page.evaluate(() => {
      const t = document.getElementById("katex-num-table");
      const ths = Array.from(t.querySelectorAll("thead th"));
      const tds = Array.from(t.querySelectorAll("tbody tr:first-child td"));
      const alignOf = (el) => window.getComputedStyle(el).textAlign;
      const fontVarOf = (el) => window.getComputedStyle(el).fontVariantNumeric;
      return {
        katexColW: Math.round(ths[1].getBoundingClientRect().width),
        imgColW: Math.round(ths[2].getBoundingClientRect().width),
        centerAlign: alignOf(tds[3]),
        currencyAlign: alignOf(tds[4]),
        pctAlign: alignOf(tds[5]),
        msAlign: alignOf(tds[6]),
        semverAlign: alignOf(tds[7]),
        ipAlign: alignOf(tds[8]),
        dateAlign: alignOf(tds[9]),
        semverNumericClass: tds[7].classList.contains("rmd-col-numeric"),
        ipNumericClass: tds[8].classList.contains("rmd-col-numeric"),
        dateNumericClass: tds[9].classList.contains("rmd-col-numeric"),
        currencyTabular: fontVarOf(tds[4]),
      };
    });
    assert.equal(qc12.centerAlign, "center", "QC-12 explicit center overridden");
    assert.equal(qc12.currencyAlign, "right", "QC-12 currency not right-aligned");
    assert.equal(qc12.pctAlign, "right", "QC-12 percent not right-aligned");
    assert.equal(qc12.msAlign, "right", "QC-12 ms not right-aligned");
    assert.equal(qc12.semverNumericClass, false, "QC-12 semver falsely marked numeric");
    assert.equal(qc12.ipNumericClass, false, "QC-12 IPv4 falsely marked numeric");
    assert.equal(qc12.dateNumericClass, false, "QC-12 ISO date falsely marked numeric");
    assert.ok(qc12.imgColW >= 120, "QC-12 image col narrower than 120px img: " + qc12.imgColW);
    assert.ok(qc12.katexColW <= 340, "QC-12 KaTeX col over-inflated by hidden MathML: " + qc12.katexColW);
    assert.ok(qc12.currencyTabular.includes("tabular-nums"), "QC-12 missing tabular-nums");
    await captureDenseCrop(page, "#katex-num-host", path.join(outDir, "qc-12-katex-numeric.png"), 12);
    checks.push({ id: "QC-12", ...qc12, status: "PASS" });

    // QC-11 (Nested isolation in Reading View)
    const qc11Nested = await page.evaluate(() => {
      const pairs = [
        ["#nested-callout", "#callout-nested-table"],
        ["#nested-quote", "#quote-nested-table"],
        ["#nested-list li", "#list-nested-table"],
        ["#nested-popover", "#popover-nested-table"],
      ];
      return pairs.map(([parentSel, tableSel]) => {
        const parent = document.querySelector(parentSel);
        const host = document.querySelector(tableSel).closest(".rmd-table-host");
        const pRect = parent.getBoundingClientRect();
        const hRect = host.getBoundingClientRect();
        const hcs = window.getComputedStyle(host);
        return {
          parentSel,
          marginLeft: parseFloat(hcs.marginLeft) || 0,
          overflowRight: hRect.right - pRect.right,
          hasBreakout: host.classList.contains("rmd-breakout-active"),
        };
      });
    });
    for (const item of qc11Nested) {
      assert.equal(item.marginLeft, 0, "QC-11 nested marginLeft != 0: " + item.parentSel);
      assert.equal(item.hasBreakout, false, "QC-11 nested must not break out: " + item.parentSel);
      assert.ok(item.overflowRight <= 2, "QC-11 nested overflowed parent: " + JSON.stringify(item));
    }
    checks.push({ id: "QC-11-NESTED", items: qc11Nested, status: "PASS" });

    await context.close();
  }

  // ---------------------------------------------------------------------------
  // B. VP-DESKTOP-DARK: QC-01 (Dark)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    await page.locator("#matrix-14x30-host").scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const s = document.querySelector("#matrix-14x30-host > .rmd-table-scroll");
      s.scrollTop = 240;
      s.scrollLeft = 180;
      s.dispatchEvent(new Event("scroll"));
    });
    await flushFrames(page, 4);
    await captureDenseCrop(
      page,
      "#matrix-14x30-host",
      path.join(outDir, "qc-01-sticky-corner-dark.png"),
      8
    );
    const darkCornerBg = await page.evaluate(() => {
      const c = document.querySelector("#matrix-14x30 thead th:first-child");
      return window.getComputedStyle(c).backgroundColor;
    });
    assert.ok(!/rgba\([^)]*,\s*0\)/.test(darkCornerBg), "QC-01 Dark corner must be opaque");
    checks.push({ id: "QC-01-DARK", darkCornerBg, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // C. VP-SPLIT-GUTTER: QC-02 (CM6 Live Preview Gutter + Handles + Focus Freeze)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-SPLIT-GUTTER"]
    );
    assert.equal(consoleErrors.length, 0, "VP-SPLIT-GUTTER console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-SPLIT-GUTTER page errors: " + pageErrors.join("; "));

    const qc02Before = await page.evaluate(() => {
      const widget = document.getElementById("lp-table-widget");
      const gutters = document.getElementById("lp-gutters").getBoundingClientRect();
      const wRect = widget.getBoundingClientRect();
      const table = document.getElementById("lp-table");
      const colBtn = widget.querySelector(".table-col-btn").getBoundingClientRect();
      const rowBtn = widget.querySelector(".table-row-btn").getBoundingClientRect();
      const ths = Array.from(table.querySelectorAll("thead th"));
      return {
        hasLpHostClass: widget.classList.contains("rmd-lp-table-host"),
        hasReadingHostClass: widget.classList.contains("rmd-table-host"),
        hasColgroup: Boolean(table.querySelector(":scope > colgroup")),
        tableParentIsWrapper: table.parentElement.classList.contains("table-wrapper"),
        maxHeight: window.getComputedStyle(widget).maxHeight,
        gutterRight: gutters.right,
        widgetLeft: wRect.left,
        clearancePx: wRect.left - gutters.right,
        colBtnAligned: Math.abs(colBtn.left - wRect.right) <= 4,
        rowBtnInside: rowBtn.bottom <= wRect.bottom + 4,
        colWidths: ths.map((th) => th.getBoundingClientRect().width),
        colInlineStyles: ths.map((th) => th.style.width + "|" + th.style.minWidth),
      };
    });
    assert.equal(qc02Before.hasLpHostClass, true, "QC-02 missing .rmd-lp-table-host (L-010)");
    assert.equal(qc02Before.hasReadingHostClass, false, "QC-02 must NOT share .rmd-table-host (L-010)");
    assert.equal(qc02Before.hasColgroup, false, "QC-02 Redline R3 violated: <colgroup> injected in LP!");
    assert.equal(qc02Before.tableParentIsWrapper, true, "QC-02 Redline R3 violated: table.table-editor wrapped!");
    assert.equal(qc02Before.maxHeight, "none", "QC-02 Seam Lock #3 violated: LP clamped vertically!");
    assert.ok(qc02Before.clearancePx >= 15, "QC-02 gutter clearance < 16px: " + qc02Before.clearancePx);
    assert.equal(qc02Before.colBtnAligned, true, "QC-02 .table-col-btn misaligned with broken-out widget");

    // Focus inside cell and type 40 chars (including unbroken ASCII!)
    // Assert BOTH inline style lock AND rendered column widths freeze at <= 1px jitter during :focus-within (BD-P1-01)!
    await page.locator("#lp-edit-cell").click();
    await flushFrames(page, 2);
    const qc02Locked = await page.evaluate(() => {
      const widget = document.getElementById("lp-table-widget");
      const ths = Array.from(document.querySelectorAll("#lp-table thead th"));
      return {
        isEditing: widget.classList.contains("rmd-lp-editing"),
        colInlineStyles: ths.map((th) => th.style.width + "|" + th.style.minWidth),
      };
    });
    assert.equal(qc02Locked.isEditing, true, "QC-02 BD-P1-01 missing .rmd-lp-editing on focusin");

    await page.keyboard.type("一二三四五六七八九十 一二三四五六七八九十 ABCDEFGH IJKLMNOP");
    await flushFrames(page, 4);
    const qc02Focused = await page.evaluate(() => {
      const ths = Array.from(document.querySelectorAll("#lp-table thead th"));
      return {
        colWidths: ths.map((th) => th.getBoundingClientRect().width),
        colInlineStyles: ths.map((th) => th.style.width + "|" + th.style.minWidth),
      };
    });
    assert.deepEqual(
      qc02Focused.colInlineStyles,
      qc02Locked.colInlineStyles,
      "QC-02 :focus-within mutated inline width/minWidth styles while typing!"
    );
    const maxJitter = Math.max(
      ...qc02Focused.colWidths.map((w, i) => Math.abs(w - qc02Before.colWidths[i]))
    );
    assert.ok(
      maxJitter <= 1,
      "QC-02 BD-P1-01 rendered keystroke jitter exceeded 1px: maxJitter=" + maxJitter.toFixed(2) + "px"
    );
    await captureDenseCrop(page, "#lp-table-widget", path.join(outDir, "qc-02-lp-gutter-focused.png"), 24);

    // Blur out of the widget and confirm .rmd-lp-editing clears & col 0 smoothly recalculates wider
    await page.locator("#lp-content > .cm-line").first().click();
    await flushFrames(page, 4);
    const qc02AfterBlur = await page.evaluate(() => {
      const widget = document.getElementById("lp-table-widget");
      const table = document.getElementById("lp-table");
      const th0 = table.querySelector("thead th:first-child");
      return {
        isEditing: widget.classList.contains("rmd-lp-editing"),
        tableInlineWidth: table.style.width,
        col0WidthAfter: th0.getBoundingClientRect().width,
      };
    });
    assert.equal(qc02AfterBlur.isEditing, false, "QC-02 BD-P1-01 .rmd-lp-editing not cleared after focusout");
    assert.equal(qc02AfterBlur.tableInlineWidth, "", "QC-02 BD-P1-01 table.style.width not cleared after focusout");
    assert.ok(
      qc02AfterBlur.col0WidthAfter > qc02Before.colWidths[0] + 10,
      "QC-02 post-focusout did not widen col 0: before=" + qc02Before.colWidths[0] + " after=" + qc02AfterBlur.col0WidthAfter
    );
    checks.push({
      id: "QC-02",
      clearancePx: Math.round(qc02Before.clearancePx),
      inlineStyleFrozen: true,
      maxRenderedJitterPx: Number(maxJitter.toFixed(2)),
      col0BeforePx: Number(qc02Before.colWidths[0].toFixed(1)),
      col0AfterBlurPx: Number(qc02AfterBlur.col0WidthAfter.toFixed(1)),
      status: "PASS",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // D. VP-4K-SINGLE (2560x1440@1.5x & 3840x2160@1x) + Local Override (QC-13 Part 1)
  // ---------------------------------------------------------------------------
  {
    const profile = VIEWPORT_BY_ID["VP-4K-SINGLE"];
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(browser, profile);
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);

    const default4k = await page.evaluate(() => {
      const host = document.getElementById("matrix-14x30-host");
      const rect = host.getBoundingClientRect();
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const ml = parseFloat(window.getComputedStyle(host).marginLeft) || 0;
      return {
        width: Math.round(rect.width),
        marginLeft: ml,
        isIntMargin: Number.isInteger(ml),
        centerDelta: Math.abs(rect.left + rect.width / 2 - (sizer.left + sizer.width / 2)),
      };
    });
    assert.ok(Math.abs(default4k.width - 1440) <= 2, "QC-13 default 4K cap expected ~1440px, got " + default4k.width);
    assert.equal(default4k.isIntMargin, true, "QC-13 marginLeft not integer: " + default4k.marginLeft);
    assert.ok(default4k.centerDelta <= 1, "QC-13 4K centerDelta > 1px: " + default4k.centerDelta);

    // Local device override = 2400px (MUST NOT call saveData!)
    const override2400 = await page.evaluate(async () => {
      const plugin = window.__rmdPluginInstance;
      const beforeCalls = window.__rmdSavedDataCalls.length;
      plugin.saveDeviceProfile({ deviceMaxBreakoutWidthPx: 2400 });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const host = document.getElementById("matrix-14x30-host");
      return {
        width: Math.round(host.getBoundingClientRect().width),
        marginLeft: parseFloat(window.getComputedStyle(host).marginLeft) || 0,
        saveDataDelta: window.__rmdSavedDataCalls.length - beforeCalls,
      };
    });
    assert.ok(override2400.width > 2000 && override2400.width <= 2402, "QC-13 2400px override failed: " + JSON.stringify(override2400));
    assert.equal(override2400.saveDataDelta, 0, "QC-13 local override wrote to data.json!");
    assert.equal(Number.isInteger(override2400.marginLeft), true);

    await page.locator("#matrix-14x30-host").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, "phase1-4k-single-2400.png"), fullPage: false });
    checks.push({ id: "QC-13-4K-SINGLE", default4k, override2400, status: "PASS" });
    await context.close();

    // 3840x2160 uncapped (deviceMaxBreakoutWidthPx = 0)
    const run3840 = await openPhase1Page(browser, profile, {
      ...profile.variants[0],
      device: { einkHighContrastMode: "off", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: 0 },
    });
    const uncapped = await run3840.page.evaluate(() => {
      const host = document.getElementById("matrix-14x30-host");
      const ml = parseFloat(window.getComputedStyle(host).marginLeft) || 0;
      return {
        width: Math.round(host.getBoundingClientRect().width),
        marginLeft: ml,
        isIntMargin: Number.isInteger(ml),
      };
    });
    assert.ok(uncapped.width > 1800 && uncapped.width < 3785, "QC-13 3840px uncapped (0) unexpected width: " + uncapped.width);
    assert.equal(uncapped.isIntMargin, true);
    checks.push({ id: "QC-13-4K-3840-UNCAPPED", ...uncapped, status: "PASS" });
    await run3840.context.close();
  }

  // ---------------------------------------------------------------------------
  // E. VP-4K-SPLIT (2560x1440 dual 1280px panes)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-4K-SPLIT"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);

    const splitCheck = await page.evaluate(() => {
      const rLeaf = document.getElementById("leaf-reading").getBoundingClientRect();
      const lLeaf = document.getElementById("leaf-lp").getBoundingClientRect();
      const rTable = document.getElementById("matrix-14x30-host").getBoundingClientRect();
      const lpWidget = document.getElementById("lp-table-widget").getBoundingClientRect();
      return {
        readingBleedRight: rTable.right - rLeaf.right,
        readingBleedLeft: rLeaf.left - rTable.left,
        lpBleedRight: lpWidget.right - lLeaf.right,
        lpBleedLeft: lLeaf.left - lpWidget.left,
        lpMarginLeft: parseFloat(window.getComputedStyle(document.getElementById("lp-table-widget")).marginLeft) || 0,
      };
    });
    assert.ok(splitCheck.readingBleedRight <= 1 && splitCheck.readingBleedLeft <= 1, "QC-13 split reading bleed: " + JSON.stringify(splitCheck));
    assert.ok(splitCheck.lpBleedRight <= 1 && splitCheck.lpBleedLeft <= 1, "QC-13 split LP bleed: " + JSON.stringify(splitCheck));
    assert.equal(Number.isInteger(splitCheck.lpMarginLeft), true);
    await page.screenshot({ path: path.join(outDir, "phase1-4k-split.png"), fullPage: false });
    checks.push({ id: "QC-13-4K-SPLIT", ...splitCheck, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // F. VP-MOBILE (390x844 — 1-col <= 360px & 0px page overflow)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-MOBILE"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const mobile = await page.evaluate(() => {
      const t = document.getElementById("single-col-table");
      return {
        singleColW: t.getBoundingClientRect().width,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    assert.ok(mobile.singleColW <= 361, "Mobile 1-col exceeded 360px: " + mobile.singleColW);
    assert.ok(mobile.scrollWidth <= mobile.clientWidth, "Mobile page overflow: " + JSON.stringify(mobile));
    checks.push({ id: "VP-MOBILE-SINGLE-COL", ...mobile, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // G. VP-PRINT (A4 media: print + .print — QC-11 Print Reset)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase1Page(
      browser,
      VIEWPORT_BY_ID["VP-PRINT"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const printCheck = await page.evaluate(() => {
      const host = document.getElementById("matrix-24x9-host");
      const th = host.querySelector("thead th");
      const hcs = window.getComputedStyle(host);
      const thcs = window.getComputedStyle(th);
      const shadowBefore = window.getComputedStyle(host, "::before").display;
      const shadowAfter = window.getComputedStyle(host, "::after").display;
      return {
        marginLeft: parseFloat(hcs.marginLeft) || 0,
        thPosition: thcs.position,
        shadowBefore,
        shadowAfter,
      };
    });
    assert.equal(printCheck.marginLeft, 0, "QC-11 Print marginLeft != 0");
    assert.equal(printCheck.thPosition, "static", "QC-11 Print thead th not static");
    assert.equal(printCheck.shadowBefore, "none", "QC-11 Print shadow ::before visible");
    assert.equal(printCheck.shadowAfter, "none", "QC-11 Print shadow ::after visible");
    checks.push({ id: "QC-11-PRINT", ...printCheck, status: "PASS" });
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
      const results = await runPhase1Visual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-1-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase1-visual] FAILED:", err);
    process.exit(1);
  });
}
