/**
 * Phase 4 Visual & Zero-Coupling Physics Verification Suite (T7 / QC-14)
 * Executes REAL compiled CJS `main.js` + `styles.css` in headless Chromium:
 *   1. Rest vs Hover Visual Cleanliness (Light & Dark): opacity 0 at rest -> 4x18px capsule, unclipped over sticky th
 *   2. Strict Zero-Coupling Pair-Sum Physics: drag seam 1 by +60px -> dW1=+60, dW2=-60, cols {0,3,4,5} <= 0.5px, dWtable=0, dMarginLeft=0, no T6 sort
 *   3. Chained Drag + Narrowed Compact/Numeric Safe Wrapping + dblclick P85 reset
 *   4. 2D Sticky col 0 Live Sync (--rmd-sticky-col-w updates in lockstep + T7-B z-index safety)
 *   5. Fullscreen Table Modal T6 + T7 (drag, zero-coupling, no sort, dblclick reset, T7-C clone preservation)
 *   6. Redline-R3 CM6 Live Preview External Overlay (0 nodes inside table.table-editor/th, 8px top clearance, drag, :focus-within hide, T7-A preserve across edit, dblclick reset)
 *   7. E-Ink (#000000/#0d5bd9, 0s transition) & Print (display:none, 100% width reset)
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
const PHASE4_HTML_PATH = path.join(__dirname, "fixtures", "phase4-t7-resizer.html");
const PHASE4_URL = pathToFileURL(PHASE4_HTML_PATH).href;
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
      window.__rmdNotices = [];
      window.__rmdLocalStore = {};

      if (!HTMLElement.prototype.empty) {
        HTMLElement.prototype.empty = function () {
          while (this.firstChild) this.removeChild(this.firstChild);
        };
      }
      if (!HTMLElement.prototype.addClass) {
        HTMLElement.prototype.addClass = function (...classes) {
          for (const cls of classes) String(cls).split(/\\s+/).filter(Boolean).forEach((c) => this.classList.add(c));
        };
      }
      if (!HTMLElement.prototype.removeClass) {
        HTMLElement.prototype.removeClass = function (...classes) {
          for (const cls of classes) String(cls).split(/\\s+/).filter(Boolean).forEach((c) => this.classList.remove(c));
        };
      }
      if (!HTMLElement.prototype.toggleClass) {
        HTMLElement.prototype.toggleClass = function (cls, value) { this.classList.toggle(cls, value); };
      }
      if (!HTMLElement.prototype.setText) {
        HTMLElement.prototype.setText = function (text) { this.textContent = String(text); };
      }
      if (!HTMLElement.prototype.createEl) {
        HTMLElement.prototype.createEl = function (tag, opts) {
          const el = document.createElement(tag);
          if (opts) {
            if (opts.cls) String(opts.cls).split(/\\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
            if (opts.text !== undefined) el.textContent = String(opts.text);
            if (opts.attr) Object.keys(opts.attr).forEach((k) => el.setAttribute(k, String(opts.attr[k])));
          }
          this.appendChild(el);
          return el;
        };
      }
      if (!HTMLElement.prototype.createDiv) {
        HTMLElement.prototype.createDiv = function (opts) { return this.createEl("div", opts); };
      }
      if (!HTMLElement.prototype.createSpan) {
        HTMLElement.prototype.createSpan = function (opts) { return this.createEl("span", opts); };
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
        addSettingTab(tab) { window.__rmdSettingTab = tab; }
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
          this.closeBtnEl.textContent = "×";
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
        constructor(parent) { this.settingEl = document.createElement("div"); parent.appendChild(this.settingEl); }
        setName() { return this; }
        setDesc() { return this; }
        setHeading() { return this; }
        setClass() { return this; }
        addToggle() { return this; }
        addSlider() { return this; }
        addDropdown() { return this; }
        addText() { return this; }
        addButton() { return this; }
      }

      class FakeNotice {
        constructor(msg) { window.__rmdNotices.push(String(msg)); }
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
        appId: "visual-phase4-vault",
        vault: { getName: () => "visual-phase4-vault" },
        loadLocalStorage(k) { return Object.prototype.hasOwnProperty.call(window.__rmdLocalStore, k) ? window.__rmdLocalStore[k] : null; },
        saveLocalStorage(k, v) { if (v === null) delete window.__rmdLocalStore[k]; else window.__rmdLocalStore[k] = v; },
        workspace: {
          iterateAllLeaves(cb) {
            const rLeaf = document.getElementById("leaf-reading");
            const lLeaf = document.getElementById("leaf-lp");
            if (rLeaf && !rLeaf.classList.contains("is-hidden")) {
              cb({ view: new FakeMarkdownView(rLeaf.querySelector(".workspace-leaf-content"), "preview") });
            }
            if (lLeaf && !lLeaf.classList.contains("is-hidden")) {
              cb({ view: new FakeMarkdownView(lLeaf.querySelector(".workspace-leaf-content"), "source") });
            }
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

async function openPhase4Page(browser, profile, opts = {}) {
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

  await page.goto(PHASE4_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  await page.evaluate(
    ({ themeName, printClass, showLp, initialSettings, initialDevice }) => {
      document.body.className = themeName;
      if (printClass) document.body.classList.add("print");
      const rLeaf = document.getElementById("leaf-reading");
      const lLeaf = document.getElementById("leaf-lp");
      if (showLp) {
        rLeaf.classList.add("is-hidden");
        lLeaf.classList.remove("is-hidden");
      } else {
        rLeaf.classList.remove("is-hidden");
        lLeaf.classList.add("is-hidden");
      }
      window.__rmdInitialSettings = initialSettings || {};
      window.__rmdInitialDevice = initialDevice || null;
    },
    {
      themeName: opts.theme || profile.theme || "theme-light",
      printClass: Boolean(profile.printClass),
      showLp: Boolean(opts.showLp),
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
      version: "1.0.0",
      minAppVersion: "1.5.0",
      description: "",
      author: "",
    });
    window.__rmdPluginInstance = plugin;
    await plugin.onload();

    const previewRoot = document.getElementById("preview-pane");
    const ctx = {
      docId: "phase4-fixture",
      sourcePath: "Phase4.md",
      frontmatter: null,
      addChild(child) {
        if (child && typeof child.onload === "function") child.onload();
      },
      getSectionInfo() { return null; },
    };
    if (previewRoot && !document.getElementById("leaf-reading").classList.contains("is-hidden")) {
      for (const pp of window.__rmdPostProcessors) {
        await pp(previewRoot, ctx);
      }
    }
    if (typeof plugin.refreshAllViews === "function") {
      plugin.refreshAllViews();
    }
  });

  await flushFrames(page, 6);
  return { context, page, consoleErrors, pageErrors };
}

async function readTableMetrics(page, tableSelector, hostSelector) {
  return page.evaluate(
    ({ tSel, hSel }) => {
      const table = document.querySelector(tSel);
      const host = hSel ? document.querySelector(hSel) : table.parentElement;
      const ths = Array.from(table.querySelectorAll("thead th"));
      const colWidths = ths.map((th) => th.getBoundingClientRect().width);
      const ariaSorts = ths.map((th) => th.getAttribute("aria-sort"));
      const rowOrder = Array.from(table.querySelectorAll("tbody tr")).map((tr) =>
        (tr.cells[0] ? tr.cells[0].textContent : "").trim()
      );
      const tRect = table.getBoundingClientRect();
      const hcs = window.getComputedStyle(host);
      return {
        colWidths,
        tableW: tRect.width,
        marginLeft: parseFloat(hcs.marginLeft) || 0,
        stickyColWVar: host.style.getPropertyValue("--rmd-sticky-col-w").trim(),
        manualResized: table.classList.contains("rmd-manual-resized"),
        ariaSorts,
        rowOrder,
      };
    },
    { tSel: tableSelector, hSel: hostSelector }
  );
}

async function dragSeamBy(page, handleLocator, dx, opts = {}) {
  const box = await handleLocator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, "dragSeamBy: handle has empty bounding box");
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.waitForTimeout(80);
  await page.mouse.down();
  const steps = opts.steps || 10;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(startX + (dx * i) / steps, startY);
  }
  await flushFrames(page, 2);

  const draggingBodyClass = await page.evaluate(() =>
    document.body.classList.contains("rmd-is-col-resizing")
  );
  if (typeof opts.onMidDrag === "function") {
    await opts.onMidDrag({ startX, startY, endX: startX + dx });
  }
  await page.mouse.up();
  await flushFrames(page, 2);
  const afterBodyClass = await page.evaluate(() =>
    document.body.classList.contains("rmd-is-col-resizing")
  );
  return { draggingBodyClass, afterBodyClass };
}

function assertPairResize(before, after, seamIdx, expectedDx, label) {
  const wL0 = before.colWidths[seamIdx];
  const wR0 = before.colWidths[seamIdx + 1];
  const wL1 = after.colWidths[seamIdx];
  const wR1 = after.colWidths[seamIdx + 1];
  const dL = wL1 - wL0;
  const dR = wR1 - wR0;
  const pairDrift = Math.abs(wL1 + wR1 - (wL0 + wR0));
  const tableDrift = Math.abs(after.tableW - before.tableW);
  const marginDrift = Math.abs(after.marginLeft - before.marginLeft);

  assert.ok(
    Math.abs(dL - expectedDx) <= 1.0,
    `${label}: ΔW_${seamIdx} expected ~${expectedDx}px, got ${dL.toFixed(2)}px`
  );
  assert.ok(
    Math.abs(dR + expectedDx) <= 1.0,
    `${label}: ΔW_${seamIdx + 1} expected ~${-expectedDx}px, got ${dR.toFixed(2)}px`
  );
  assert.ok(
    pairDrift <= 0.5,
    `${label}: pair sum drift ${pairDrift.toFixed(2)}px > 0.5px`
  );

  let maxNonAdjDrift = 0;
  for (let c = 0; c < before.colWidths.length; c++) {
    if (c === seamIdx || c === seamIdx + 1) continue;
    const drift = Math.abs(after.colWidths[c] - before.colWidths[c]);
    if (drift > maxNonAdjDrift) maxNonAdjDrift = drift;
    assert.ok(
      drift <= 0.5,
      `${label}: NON-ADJACENT col ${c} drifted ${drift.toFixed(2)}px (> 0.5px)!`
    );
  }
  assert.ok(tableDrift <= 0.5, `${label}: ΔW_table ${tableDrift.toFixed(2)}px > 0.5px`);
  assert.ok(marginDrift <= 0.5, `${label}: ΔmarginLeft ${marginDrift.toFixed(2)}px > 0.5px`);
  assert.equal(after.manualResized, true, `${label}: missing .rmd-manual-resized`);
  return {
    dL: Number(dL.toFixed(2)),
    dR: Number(dR.toFixed(2)),
    pairDrift: Number(pairDrift.toFixed(2)),
    maxNonAdjDrift: Number(maxNonAdjDrift.toFixed(2)),
    tableDrift: Number(tableDrift.toFixed(2)),
    marginDrift: Number(marginDrift.toFixed(2)),
  };
}

export async function runPhase4Visual(browser, outDir = DEFAULT_OUT_DIR) {
  assert.ok(fs.existsSync(BUILT_JS_PATH), "Missing main.js — run npm run build first");
  assert.ok(fs.existsSync(BUILT_CSS_PATH), "Missing styles.css — run npm run build first");
  fs.mkdirSync(outDir, { recursive: true });

  const checks = [];

  // ---------------------------------------------------------------------------
  // 1. VP-DESKTOP-LIGHT: Rest vs Hover, Zero-Coupling Drag, Chained Narrow Wrap,
  //    dblclick Reset, 2D Sticky Col 0 Sync & T7-B Z-Index, Fullscreen Modal T6+T7
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-LIGHT console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-LIGHT page errors: " + pageErrors.join("; "));

    // 1A. Rest vs Hover visual cleanliness on #rv-6col-table
    const restCheck = await page.evaluate(() => {
      const handles = Array.from(document.querySelectorAll("#rv-6col-table .rmd-col-resizer"));
      return {
        count: handles.length,
        allOpacityZero: handles.every((h) => window.getComputedStyle(h).opacity === "0"),
        allEmptyText: handles.every((h) => h.textContent === ""),
        allAriaHidden: handles.every((h) => h.getAttribute("aria-hidden") === "true"),
        th2Owner: Boolean(
          document.querySelector("#rv-6col-table thead th:nth-child(3) > .rmd-col-resizer[data-rmd-seam='1']")
        ),
        tableHasStickyHead: document.getElementById("rv-6col-host").classList.contains("rmd-sticky-head"),
      };
    });
    assert.equal(restCheck.count, 5, "Expected 5 seam handles on 6-col table");
    assert.equal(restCheck.allOpacityZero, true, "QC-14: rest handles must have opacity === '0'");
    assert.equal(restCheck.allEmptyText, true, "QC-14: handles must have empty textContent");
    assert.equal(restCheck.allAriaHidden, true, "QC-14: handles must be aria-hidden");
    assert.equal(restCheck.th2Owner, true, "QC-14: seam 1 must mount on th[2] (left: -6px)");

    const rvHostBox = await page.locator("#rv-6col-host").boundingBox();
    const seam1 = page.locator("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
    await seam1.scrollIntoViewIfNeeded();
    await seam1.hover();
    await page.waitForTimeout(160);
    await flushFrames(page, 2);

    const hoverSeam = await page.evaluate(() => {
      const h = document.querySelector("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
      const grip = h.querySelector(".rmd-col-resizer-grip");
      const hcs = window.getComputedStyle(h);
      const hr = h.getBoundingClientRect();
      const gr = grip.getBoundingClientRect();
      const topEl = document.elementFromPoint(hr.left + hr.width / 2, hr.top + hr.height / 2);
      return {
        opacity: hcs.opacity,
        cursor: hcs.cursor,
        zIndex: hcs.zIndex,
        gripW: Number(gr.width.toFixed(1)),
        gripH: Number(gr.height.toFixed(1)),
        unclippedHit: topEl === h || topEl === grip,
        hitClass: topEl ? topEl.className : "null",
      };
    });
    assert.equal(hoverSeam.opacity, "1", "QC-14: hovered seam opacity must be 1");
    assert.equal(hoverSeam.cursor, "col-resize", "QC-14: cursor must be col-resize");
    assert.ok(Math.abs(hoverSeam.gripW - 4) <= 0.5, "QC-14: grip width != 4px: " + hoverSeam.gripW);
    assert.ok(Math.abs(hoverSeam.gripH - 18) <= 0.5, "QC-14: grip height != 18px: " + hoverSeam.gripH);
    assert.equal(hoverSeam.unclippedHit, true, "QC-14: seam 1 clipped by sibling th! hit=" + hoverSeam.hitClass);

    const rvSeam1Box = await seam1.boundingBox();
    await captureDenseCrop(
      page,
      {
        x: Math.max(0, rvSeam1Box.x - 160),
        y: Math.max(0, rvSeam1Box.y - 16),
        width: 340,
        height: 110,
      },
      path.join(outDir, "qc-14-rv-hover-handle.png"),
      0
    );
    checks.push({ id: "QC-14-RV-HOVER-LIGHT", restCheck, hoverSeam, status: "PASS" });

    // 1B. Strict Zero-Coupling Pair-Sum Physics (+60px on seam 1)
    const beforeDrag1 = await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host");
    assert.ok(beforeDrag1.marginLeft < 0, "Expected #rv-6col-host to be broken out symmetrically (marginLeft < 0)");
    const drag1State = await dragSeamBy(page, seam1, 60, {
      onMidDrag: async () => {
        const curBox = await page.locator("#rv-6col-host").boundingBox();
        await captureDenseCrop(
          page,
          { x: Math.max(0, curBox.x), y: Math.max(0, curBox.y - 28), width: curBox.width, height: 186 },
          path.join(outDir, "qc-14-rv-drag-zero-coupling.png"),
          0
        );
      },
    });
    assert.equal(drag1State.draggingBodyClass, true, "QC-14: body.rmd-is-col-resizing missing during drag");
    assert.equal(drag1State.afterBodyClass, false, "QC-14: body.rmd-is-col-resizing not cleaned after pointerup");

    const afterDrag1 = await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host");
    const pair1 = assertPairResize(beforeDrag1, afterDrag1, 1, 60, "QC-14-RV-DRAG-SEAM-1");
    assert.deepEqual(afterDrag1.ariaSorts, [null, null, null, null, null, null], "QC-14: drag release triggered T6 sort!");
    assert.deepEqual(afterDrag1.rowOrder, beforeDrag1.rowOrder, "QC-14: drag release changed row order!");
    checks.push({ id: "QC-14-RV-ZERO-COUPLING", ...pair1, marginLeftPx: afterDrag1.marginLeft, status: "PASS" });

    // 1C. Chained drag narrowing compact/numeric col 4 ("单价预算") to 48px floor + safe wrap + dblclick reset
    const beforeNarrow = await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host");
    const col4Start = beforeNarrow.colWidths[4];
    assert.ok(col4Start > 56, "Fixture col 4 should start > 56px so narrowing tests real 48px clamp: " + col4Start);
    const seam4 = page.locator("#rv-6col-table .rmd-col-resizer[data-rmd-seam='4']");
    await dragSeamBy(page, seam4, -(col4Start + 80));
    const afterNarrow = await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host");
    assert.ok(
      afterNarrow.colWidths[4] >= 47.5 && afterNarrow.colWidths[4] <= 49.0,
      "QC-14: col 4 failed to clamp to 48px floor: " + afterNarrow.colWidths[4]
    );
    // Non-adjacent cols 0..3 must preserve their chained post-drag-1 widths!
    for (let c = 0; c <= 3; c++) {
      const drift = Math.abs(afterNarrow.colWidths[c] - beforeNarrow.colWidths[c]);
      assert.ok(drift <= 0.5, `QC-14 chained drag: col ${c} drifted ${drift.toFixed(2)}px`);
    }
    const wrapAudit = await page.evaluate(() => {
      const th4 = document.querySelector("#rv-6col-table thead th:nth-child(5)");
      const td4 = document.querySelector("#rv-6col-table tbody tr:first-child td:nth-child(5)");
      const td5 = document.querySelector("#rv-6col-table tbody tr:first-child td:nth-child(6)");
      const td4cs = window.getComputedStyle(td4);
      const td4Rect = td4.getBoundingClientRect();
      const td5Rect = td5.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(td4);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
      const maxTextRight = rects.length ? Math.max(...rects.map((r) => r.right)) : td4Rect.left;
      return {
        thWhiteSpace: window.getComputedStyle(th4).whiteSpace,
        tdWhiteSpace: td4cs.whiteSpace,
        tdTextAlign: td4cs.textAlign,
        scrollW: td4.scrollWidth,
        clientW: td4.clientWidth,
        maxTextRight: Number(maxTextRight.toFixed(1)),
        td4Right: Number(td4Rect.right.toFixed(1)),
        td5Left: Number(td5Rect.left.toFixed(1)),
        overlapsAdj: maxTextRight > td5Rect.left + 0.5,
      };
    });
    assert.equal(wrapAudit.tdWhiteSpace, "normal", "QC-14: .rmd-manual-resized must unlock white-space: normal");
    assert.equal(wrapAudit.overlapsAdj, false, "QC-14: narrowed col 4 text overlapped col 5: " + JSON.stringify(wrapAudit));
    assert.ok(wrapAudit.scrollW <= wrapAudit.clientW + 2, "QC-14: narrowed col 4 overflowed cell box: " + JSON.stringify(wrapAudit));

    const narrowHostBox = await page.locator("#rv-6col-host").boundingBox();
    await captureDenseCrop(
      page,
      {
        x: Math.max(0, narrowHostBox.x + narrowHostBox.width - 360),
        y: Math.max(0, narrowHostBox.y - 28),
        width: 372,
        height: 242,
      },
      path.join(outDir, "qc-14-narrow-wrap-safe.png"),
      0
    );

    // Double-click seam 4 to reset to SmartTableSizer P85 widths
    await seam4.dblclick();
    await flushFrames(page, 4);
    const afterReset = await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host");
    assert.equal(afterReset.manualResized, false, "QC-14: dblclick did not remove .rmd-manual-resized");
    for (let c = 0; c < beforeDrag1.colWidths.length; c++) {
      assert.ok(
        Math.abs(afterReset.colWidths[c] - beforeDrag1.colWidths[c]) <= 1.5,
        `QC-14 reset: col ${c} did not restore P85 width (${afterReset.colWidths[c].toFixed(1)} vs ${beforeDrag1.colWidths[c].toFixed(1)})`
      );
    }
    assert.deepEqual(afterReset.ariaSorts, [null, null, null, null, null, null], "QC-14: dblclick triggered T6 sort!");
    checks.push({ id: "QC-14-NARROW-WRAP-RESET", col4Clamped: Number(afterNarrow.colWidths[4].toFixed(2)), wrapAudit, status: "PASS" });

    // 1D. 2D Sticky col 0 live --rmd-sticky-col-w sync + T7-B z-index safety
    const stickyInfo = await page.evaluate(() => {
      const host = document.getElementById("rv-2d-host");
      const scroller = host.querySelector(".rmd-table-scroll");
      scroller.scrollLeft = 140;
      scroller.scrollTop = 120;
      scroller.dispatchEvent(new Event("scroll"));
      return {
        is2d: host.classList.contains("rmd-scroll-2d"),
        hasStickyCol: host.classList.contains("rmd-has-sticky-col"),
        initialStickyVar: host.style.getPropertyValue("--rmd-sticky-col-w").trim(),
        seam0InTh0: Boolean(
          document.querySelector("#rv-2d-table thead th:first-child > .rmd-col-resizer--right[data-rmd-seam='0']")
        ),
      };
    });
    await flushFrames(page, 3);
    assert.equal(stickyInfo.is2d, true, "QC-14: #rv-2d-host must be .rmd-scroll-2d");
    assert.equal(stickyInfo.hasStickyCol, true, "QC-14: #rv-2d-host must be .rmd-has-sticky-col");
    assert.equal(stickyInfo.seam0InTh0, true, "QC-14: seam 0 must anchor on th[0] with .rmd-col-resizer--right");

    const seam0 = page.locator("#rv-2d-table thead th:first-child > .rmd-col-resizer[data-rmd-seam='0']");
    await seam0.hover();
    await page.waitForTimeout(140);
    const beforeSticky = await readTableMetrics(page, "#rv-2d-table", "#rv-2d-host");
    const seam0Unclipped = await page.evaluate(() => {
      const h = document.querySelector("#rv-2d-table .rmd-col-resizer[data-rmd-seam='0']");
      const grip = h.querySelector(".rmd-col-resizer-grip");
      const r = h.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el === h || el === grip;
    });
    assert.equal(seam0Unclipped, true, "QC-14: sticky seam 0 is clipped!");

    await dragSeamBy(page, seam0, 35, {
      onMidDrag: async () => {
        const hBox = await page.locator("#rv-2d-host").boundingBox();
        await captureDenseCrop(
          page,
          { x: Math.max(0, hBox.x), y: Math.max(0, hBox.y - 2), width: 520, height: 222 },
          path.join(outDir, "qc-14-sticky-col0-sync.png"),
          0
        );
      },
    });
    const afterSticky = await readTableMetrics(page, "#rv-2d-table", "#rv-2d-host");
    const stickyPair = assertPairResize(beforeSticky, afterSticky, 0, 35, "QC-14-STICKY-COL0");
    const stickyVarNum = parseFloat(afterSticky.stickyColWVar);
    assert.ok(
      Math.abs(stickyVarNum - Math.round(afterSticky.colWidths[0])) <= 1,
      `QC-14: --rmd-sticky-col-w (${afterSticky.stickyColWVar}) out of sync with th[0] (${afterSticky.colWidths[0].toFixed(1)}px)`
    );

    // T7-B: Ensure dragging an interior th NEVER elevates th z-index to 6 above sticky corner (3)
    const seam3 = page.locator("#rv-2d-table .rmd-col-resizer[data-rmd-seam='3']");
    const th3Z = await (async () => {
      const box = await seam3.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2);
      await flushFrames(page, 1);
      const z = await page.evaluate(() => {
        const th3 = document.querySelector("#rv-2d-table thead th:nth-child(5)");
        return window.getComputedStyle(th3).zIndex;
      });
      await page.mouse.up();
      return z;
    })();
    assert.notEqual(th3Z, "6", "T7-B violation: dragging elevated th z-index to 6 above sticky corner!");
    checks.push({ id: "QC-14-STICKY-COL0-SYNC", ...stickyPair, stickyColWVar: afterSticky.stickyColWVar, th3Z, status: "PASS" });

    // 1E. Fullscreen Table Modal T6 + T7 + T7-C clone manual preservation
    // First apply a manual drag on source table, then open modal -> verify T7-C preserves width & dblclick resets!
    await seam1.scrollIntoViewIfNeeded();
    await dragSeamBy(page, seam1, 40);
    const srcManualW1 = (await readTableMetrics(page, "#rv-6col-table", "#rv-6col-host")).colWidths[1];
    await page.locator("#rv-6col-host").hover();
    await page.waitForTimeout(180);
    await page.locator("#rv-6col-host > .rmd-hover-actions .rmd-btn-expand").click();
    await flushFrames(page, 4);

    const modalInit = await page.evaluate(() => {
      const tbl = document.querySelector(".rmd-fullscreen-modal table");
      const handles = tbl.querySelectorAll(".rmd-col-resizer");
      return {
        manualCloned: tbl.classList.contains("rmd-manual-resized"),
        handleCount: handles.length,
        clonedW1: tbl.querySelector("thead th:nth-child(2)").getBoundingClientRect().width,
      };
    });
    assert.equal(modalInit.handleCount, 5, "QC-14 modal: expected exactly 5 unique resizer handles");
    assert.equal(modalInit.manualCloned, true, "T7-C: modal did not preserve source .rmd-manual-resized");
    assert.ok(Math.abs(modalInit.clonedW1 - srcManualW1) <= 2, "T7-C: modal cloned width drifted from source");

    const modalBefore = await readTableMetrics(page, ".rmd-fullscreen-modal table", ".rmd-fullscreen-modal .rmd-modal-body");
    const modalSeam1 = page.locator(".rmd-fullscreen-modal .rmd-col-resizer[data-rmd-seam='1']");
    await dragSeamBy(page, modalSeam1, -25);
    const modalAfter = await readTableMetrics(page, ".rmd-fullscreen-modal table", ".rmd-fullscreen-modal .rmd-modal-body");
    const modalPair = assertPairResize(modalBefore, modalAfter, 1, -25, "QC-14-MODAL-DRAG");
    assert.deepEqual(modalAfter.ariaSorts, [null, null, null, null, null, null], "QC-14 modal: drag release triggered T6 sort!");

    await modalSeam1.dblclick();
    await flushFrames(page, 3);
    const modalReset = await readTableMetrics(page, ".rmd-fullscreen-modal table", ".rmd-fullscreen-modal .rmd-modal-body");
    assert.equal(modalReset.manualResized, false, "QC-14 modal: dblclick did not reset .rmd-manual-resized");

    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    checks.push({ id: "QC-14-MODAL-T6-T7", modalInit, ...modalPair, modalResetManual: modalReset.manualResized, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // 2. VP-DESKTOP-DARK: Hover Handle Crisp Contrast in Dark Mode
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const seam1 = page.locator("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
    await seam1.scrollIntoViewIfNeeded();
    await seam1.hover();
    await page.waitForTimeout(160);
    const darkSeam = await page.evaluate(() => {
      const h = document.querySelector("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
      const grip = h.querySelector(".rmd-col-resizer-grip");
      return {
        opacity: window.getComputedStyle(h).opacity,
        gripBg: window.getComputedStyle(grip).backgroundColor,
        cursor: window.getComputedStyle(h).cursor,
      };
    });
    assert.equal(darkSeam.opacity, "1");
    assert.equal(darkSeam.cursor, "col-resize");
    const dSeam1Box = await seam1.boundingBox();
    await captureDenseCrop(
      page,
      {
        x: Math.max(0, dSeam1Box.x - 160),
        y: Math.max(0, dSeam1Box.y - 16),
        width: 340,
        height: 110,
      },
      path.join(outDir, "qc-14-rv-hover-handle-dark.png"),
      0
    );
    checks.push({ id: "QC-14-RV-HOVER-DARK", darkSeam, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // 3. VP-SPLIT-GUTTER: Redline-R3 CM6 Live Preview External Overlay
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
      browser,
      VIEWPORT_BY_ID["VP-SPLIT-GUTTER"],
      { showLp: true }
    );
    assert.equal(consoleErrors.length, 0, "LP console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "LP page errors: " + pageErrors.join("; "));

    // At rest: ZERO nodes injected inside table.table-editor, and lazy overlay NOT mounted yet!
    const lpRest = await page.evaluate(() => {
      const widget = document.getElementById("lp-table-widget");
      const table = document.getElementById("lp-table-editor");
      return {
        insideTable: table.querySelectorAll(".rmd-col-resizer, .rmd-lp-resizer-layer").length,
        insideTh: table.querySelectorAll("th .rmd-col-resizer").length,
        overlayAtRest: widget.querySelectorAll(":scope > .rmd-lp-resizer-layer").length,
        colgroups: table.querySelectorAll("colgroup").length,
      };
    });
    assert.equal(lpRest.insideTable, 0, "Redline-R3 violation: resizer nodes found inside table.table-editor!");
    assert.equal(lpRest.insideTh, 0, "Redline-R3 violation: resizer nodes found inside <th>!");
    assert.equal(lpRest.overlayAtRest, 0, "LP overlay should mount lazily on hover (0 at rest)");
    assert.equal(lpRest.colgroups, 0, "Redline-R3 violation: <colgroup> found in Live Preview!");

    // Hover #lp-table-widget -> lazy external .rmd-lp-resizer-layer mounts outside .table-wrapper!
    await page.locator("#lp-table-widget").hover();
    await flushFrames(page, 3);
    const lpMount = await page.evaluate(() => {
      const widget = document.getElementById("lp-table-widget");
      const table = document.getElementById("lp-table-editor");
      const layer = widget.querySelector(":scope > .rmd-lp-resizer-layer");
      const th0 = table.querySelector("thead th:first-child");
      const handles = layer ? Array.from(layer.querySelectorAll(".rmd-col-resizer")) : [];
      const th0Top = th0.getBoundingClientRect().top;
      const clearances = handles.map((h) => Number((h.getBoundingClientRect().top - th0Top).toFixed(1)));
      return {
        hasLayer: Boolean(layer),
        layerOutsideWrapper: layer ? !layer.closest(".table-wrapper") : false,
        insideTableAfterHover: table.querySelectorAll(".rmd-col-resizer, .rmd-lp-resizer-layer").length,
        handleCount: handles.length,
        clearances,
      };
    });
    assert.equal(lpMount.hasLayer, true, "QC-14 LP: .rmd-lp-resizer-layer did not mount on hover");
    assert.equal(lpMount.layerOutsideWrapper, true, "QC-14 LP: overlay must live outside .table-wrapper");
    assert.equal(lpMount.insideTableAfterHover, 0, "Redline-R3 violation after hover!");
    assert.ok(lpMount.handleCount >= 3, "QC-14 LP: expected visible seam handles on hover");
    for (const cl of lpMount.clearances) {
      assert.ok(cl >= 7, "QC-14 LP: handle top did not clear 8px .table-col-drag-handle zone: " + cl);
    }

    // Drag seam 1 by +50px -> verify strict zero-coupling!
    const lpBefore = await readTableMetrics(page, "#lp-table-editor", "#lp-table-widget");
    const lpSeam1 = page.locator("#lp-table-widget > .rmd-lp-resizer-layer .rmd-col-resizer[data-rmd-seam='1']");
    await dragSeamBy(page, lpSeam1, 50, {
      onMidDrag: async () => {
        const wBox = await page.locator("#lp-table-widget").boundingBox();
        await captureDenseCrop(
          page,
          { x: Math.max(0, wBox.x - 10), y: Math.max(0, wBox.y - 16), width: Math.min(760, wBox.width + 28), height: 190 },
          path.join(outDir, "qc-14-lp-external-overlay.png"),
          0
        );
      },
    });
    const lpAfter = await readTableMetrics(page, "#lp-table-editor", "#lp-table-widget");
    const lpPair = assertPairResize(lpBefore, lpAfter, 1, 50, "QC-14-LP-DRAG");

    // Focus cell -> :focus-within hides .rmd-lp-resizer-layer; edit text & focusout -> T7-A preserves widths!
    await page.locator("#lp-edit-cell").click();
    await flushFrames(page, 2);
    const hiddenDuringFocus = await page.evaluate(() => {
      const layer = document.querySelector("#lp-table-widget > .rmd-lp-resizer-layer");
      return layer ? window.getComputedStyle(layer).display : "absent";
    });
    assert.equal(hiddenDuringFocus, "none", "QC-14 LP: overlay must hide while :focus-within is active");

    await page.keyboard.type("新增文本测试123456");
    await page.evaluate(() => document.getElementById("lp-edit-cell").blur());
    await page.waitForTimeout(80);
    await flushFrames(page, 4);

    const lpAfterEdit = await readTableMetrics(page, "#lp-table-editor", "#lp-table-widget");
    assert.equal(lpAfterEdit.manualResized, true, "T7-A: manual widths lost after cell edit + focusout!");
    for (let c = 0; c < lpAfter.colWidths.length; c++) {
      const drift = Math.abs(lpAfterEdit.colWidths[c] - lpAfter.colWidths[c]);
      assert.ok(drift <= 0.5, `T7-A: col ${c} drifted ${drift.toFixed(2)}px after cell edit + focusout`);
    }

    // Re-hover & double-click reset -> restores P85 auto sizing!
    await page.locator("#lp-table-widget").hover();
    await flushFrames(page, 2);
    await page.locator("#lp-table-widget > .rmd-lp-resizer-layer .rmd-col-resizer[data-rmd-seam='1']").dblclick();
    await flushFrames(page, 4);
    const lpReset = await readTableMetrics(page, "#lp-table-editor", "#lp-table-widget");
    assert.equal(lpReset.manualResized, false, "QC-14 LP: dblclick did not remove .rmd-manual-resized");

    checks.push({ id: "QC-14-LP-REDLINE-R3", lpRest, lpMount, ...lpPair, hiddenDuringFocus, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // 4. VP-EINK-LANDSCAPE: Solid #000000 / #0d5bd9 & 0s Transition
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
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
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const seam1 = page.locator("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
    await seam1.scrollIntoViewIfNeeded();
    await seam1.hover();
    const einkMetrics = await page.evaluate(() => {
      const h = document.querySelector("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']");
      const grip = h.querySelector(".rmd-col-resizer-grip");
      const hcs = window.getComputedStyle(h);
      const gcs = window.getComputedStyle(grip);
      const probe = document.createElement("span");
      probe.style.backgroundColor = "var(--rmd-resizer-line)";
      document.body.appendChild(probe);
      const lineBg = window.getComputedStyle(probe).backgroundColor;
      document.body.removeChild(probe);
      return {
        lineBg,
        gripBg: gcs.backgroundColor,
        handleTransition: hcs.transitionDuration,
        gripTransition: gcs.transitionDuration,
        boxShadow: gcs.boxShadow,
      };
    });
    assert.equal(einkMetrics.lineBg, "rgb(0, 0, 0)", "QC-14 E-Ink line != #000000");
    assert.equal(einkMetrics.gripBg, "rgb(13, 91, 217)", "QC-14 E-Ink grip != #0d5bd9");
    assert.equal(einkMetrics.handleTransition, "0s", "QC-14 E-Ink transition must be 0s");
    assert.equal(einkMetrics.gripTransition, "0s", "QC-14 E-Ink grip transition must be 0s");
    assert.equal(einkMetrics.boxShadow, "none");
    checks.push({ id: "QC-14-EINK", einkMetrics, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // 5. VP-PRINT: Resizers Hidden + .rmd-manual-resized Reset to 100% Width
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { width: 794, height: 1123 }
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    // First drag seam 1 so .rmd-manual-resized is active with explicit px widths
    await dragSeamBy(page, page.locator("#rv-6col-table .rmd-col-resizer[data-rmd-seam='1']"), 40);
    assert.equal(
      await page.evaluate(() => document.getElementById("rv-6col-table").classList.contains("rmd-manual-resized")),
      true
    );

    // Switch to Print media + .print class
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.body.classList.add("print"));
    await flushFrames(page, 3);

    const printCheck = await page.evaluate(() => {
      const table = document.getElementById("rv-6col-table");
      const host = document.getElementById("rv-6col-host");
      const handles = Array.from(table.querySelectorAll(".rmd-col-resizer"));
      const tcs = window.getComputedStyle(table);
      const tRect = table.getBoundingClientRect();
      const pRect = host.getBoundingClientRect();
      return {
        allHidden: handles.every((h) => window.getComputedStyle(h).display === "none"),
        tableLayout: tcs.tableLayout,
        tableW: Math.round(tRect.width),
        hostW: Math.round(pRect.width),
        clipped: tRect.width > pRect.width + 2,
      };
    });
    assert.equal(printCheck.allHidden, true, "QC-14 Print: resizers must have display === 'none'");
    assert.equal(printCheck.tableLayout, "auto", "QC-14 Print: .rmd-manual-resized must reset table-layout: auto");
    assert.equal(printCheck.clipped, false, "QC-14 Print: table clipped A4 width: " + JSON.stringify(printCheck));
    checks.push({ id: "QC-14-PRINT", printCheck, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // 5B. VP-PRINT (Live Preview): .rmd-lp-resizer-layer Hidden + Width Reset
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase4Page(
      browser,
      VIEWPORT_BY_ID["VP-SPLIT-GUTTER"],
      { width: 794, height: 1123, showLp: true }
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    await page.locator("#lp-table-widget").hover();
    await flushFrames(page, 3);
    await dragSeamBy(page, page.locator("#lp-table-widget > .rmd-lp-resizer-layer .rmd-col-resizer[data-rmd-seam='1']"), 30);
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.body.classList.add("print"));
    await flushFrames(page, 3);
    const lpPrintCheck = await page.evaluate(() => {
      const layer = document.querySelector("#lp-table-widget > .rmd-lp-resizer-layer");
      const tbl = document.getElementById("lp-table-editor");
      const wrap = tbl.closest(".table-wrapper");
      return {
        layerDisplay: layer ? window.getComputedStyle(layer).display : "absent",
        tableLayout: window.getComputedStyle(tbl).tableLayout,
        clipped: tbl.getBoundingClientRect().width > wrap.getBoundingClientRect().width + 2,
      };
    });
    assert.ok(lpPrintCheck.layerDisplay === "none" || lpPrintCheck.layerDisplay === "absent", "QC-14 LP Print: overlay visible in Print!");
    assert.equal(lpPrintCheck.tableLayout, "auto", "QC-14 LP Print: .rmd-manual-resized did not reset table-layout: auto");
    assert.equal(lpPrintCheck.clipped, false, "QC-14 LP Print: table clipped A4 width: " + JSON.stringify(lpPrintCheck));
    checks.push({ id: "QC-14-LP-PRINT", lpPrintCheck, status: "PASS" });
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
      const results = await runPhase4Visual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-4-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase4-visual] FAILED:", err);
    process.exit(1);
  });
}
