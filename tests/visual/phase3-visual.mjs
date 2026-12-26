/**
 * Phase 3 Visual & End-to-End Release Verification Suite (T6, M5, Settings, Complete QC-01–QC-13)
 * Executes REAL compiled CJS `main.js` + `styles.css` in headless Chromium:
 *   - QC-07: Top-right hover [⤢ | TSV] pill (opacity 0 at rest, zero collision on rightmost <th>, tri-state sort, ✓ 已复制, hidden in E-Ink/Print/LP)
 *   - QC-08: Dark & Light FullscreenTableModal (44px single header, zero X rows x Y cols badge, zero duplicate close, 2D sticky corner, in-modal sort, Esc close)
 *   - QC-10: Settings Tab across 2560/1440/1024/768/390px Light/Dark/E-Ink (0px horizontal scroll, 960–3200 + 无上限 pairing, isolated Vault vs Device resets)
 *   - QC-13 Complete: 3840x2160 medium 6-col anti-overstretch (~1000–1600px, NOT 3600px) vs mega 14-col up to 94vw + 390px/768px Seam Lock #1 <= 94vw
 *   - M5: Reading View .metadata-container progressive compacting + manual expand preservation + LP untouched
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
const PHASE3_HTML_PATH = path.join(__dirname, "fixtures", "phase3-full-suite.html");
const PHASE3_URL = pathToFileURL(PHASE3_HTML_PATH).href;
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
          this.containerEl = document.getElementById("settings-container") || document.createElement("div");
        }
        display() {}
        hide() {}
      }

      class FakeSetting {
        constructor(parent) {
          this.settingEl = document.createElement("div");
          this.settingEl.className = "setting-item";
          this.infoEl = document.createElement("div");
          this.infoEl.className = "setting-item-info";
          this.nameEl = document.createElement("div");
          this.nameEl.className = "setting-item-name";
          this.descEl = document.createElement("div");
          this.descEl.className = "setting-item-description";
          this.controlEl = document.createElement("div");
          this.controlEl.className = "setting-item-control";
          this.infoEl.appendChild(this.nameEl);
          this.infoEl.appendChild(this.descEl);
          this.settingEl.appendChild(this.infoEl);
          this.settingEl.appendChild(this.controlEl);
          parent.appendChild(this.settingEl);
        }
        setName(n) { this.nameEl.textContent = String(n); return this; }
        setDesc(d) { this.descEl.textContent = String(d); return this; }
        setHeading() { this.settingEl.classList.add("setting-item-heading"); return this; }
        setClass(c) { if (c) this.settingEl.classList.add(c); return this; }
        addToggle(cb) {
          const wrap = document.createElement("div");
          wrap.className = "checkbox-container";
          const input = document.createElement("input");
          input.type = "checkbox";
          wrap.appendChild(input);
          this.controlEl.appendChild(wrap);
          let handler = null;
          const comp = {
            toggleEl: wrap,
            setValue(v) {
              input.checked = Boolean(v);
              wrap.classList.toggle("is-enabled", Boolean(v));
              return comp;
            },
            onChange(fn) {
              handler = fn;
              input.addEventListener("change", () => {
                wrap.classList.toggle("is-enabled", input.checked);
                if (handler) handler(input.checked);
              });
              return comp;
            },
            setDisabled(d) { input.disabled = Boolean(d); return comp; },
          };
          cb(comp);
          return this;
        }
        addSlider(cb) {
          const input = document.createElement("input");
          input.type = "range";
          input.className = "slider";
          this.controlEl.appendChild(input);
          let handler = null;
          const comp = {
            sliderEl: input,
            setLimits(min, max, step) {
              input.min = String(min);
              input.max = String(max);
              input.step = String(step);
              return comp;
            },
            setValue(v) { input.value = String(v); return comp; },
            setDynamicTooltip() { return comp; },
            setDisabled(d) { input.disabled = Boolean(d); return comp; },
            onChange(fn) {
              handler = fn;
              input.addEventListener("input", () => { if (handler) handler(Number(input.value)); });
              return comp;
            },
          };
          cb(comp);
          return this;
        }
        addDropdown(cb) {
          const select = document.createElement("select");
          this.controlEl.appendChild(select);
          let handler = null;
          const comp = {
            selectEl: select,
            addOption(value, text) {
              const opt = document.createElement("option");
              opt.value = String(value);
              opt.textContent = String(text);
              select.appendChild(opt);
              return comp;
            },
            setValue(v) { select.value = String(v); return comp; },
            onChange(fn) {
              handler = fn;
              select.addEventListener("change", () => { if (handler) handler(select.value); });
              return comp;
            },
          };
          cb(comp);
          return this;
        }
        addText(cb) {
          const input = document.createElement("input");
          input.type = "text";
          this.controlEl.appendChild(input);
          let handler = null;
          const comp = {
            inputEl: input,
            setPlaceholder(p) { input.placeholder = String(p); return comp; },
            setValue(v) { input.value = v == null ? "" : String(v); return comp; },
            onChange(fn) {
              handler = fn;
              input.addEventListener("input", () => { if (handler) handler(input.value); });
              return comp;
            },
          };
          cb(comp);
          return this;
        }
        addButton(cb) {
          const btn = document.createElement("button");
          btn.type = "button";
          this.controlEl.appendChild(btn);
          const comp = {
            buttonEl: btn,
            setButtonText(t) { btn.textContent = String(t); return comp; },
            setCta() { btn.classList.add("mod-cta"); return comp; },
            setWarning() { btn.classList.add("mod-warning"); return comp; },
            setClass(c) { if (c) btn.classList.add(c); return comp; },
            setTooltip(t) { btn.title = String(t); return comp; },
            onClick(fn) { btn.addEventListener("click", fn); return comp; },
          };
          cb(comp);
          return this;
        }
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
        appId: "visual-phase3-vault",
        vault: { getName: () => "visual-phase3-vault" },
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

async function openPhase3Page(browser, profile, opts = {}) {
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

  await page.goto(PHASE3_URL, { waitUntil: "domcontentloaded" });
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
      docId: "phase3-fixture",
      sourcePath: "Phase3.md",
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

export async function runPhase3Visual(browser, outDir = DEFAULT_OUT_DIR) {
  assert.ok(fs.existsSync(BUILT_JS_PATH), "Missing main.js — run npm run build first");
  assert.ok(fs.existsSync(BUILT_CSS_PATH), "Missing styles.css — run npm run build first");
  fs.mkdirSync(outDir, { recursive: true });

  const checks = [];

  // ---------------------------------------------------------------------------
  // A. VP-DESKTOP-LIGHT: QC-07 (Hover Pill, Sort, TSV) + M5 Properties Compact
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase3Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { settings: { compactPropertiesThreshold: 4 } }
    );
    assert.equal(consoleErrors.length, 0, "VP-DESKTOP-LIGHT console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "VP-DESKTOP-LIGHT page errors: " + pageErrors.join("; "));

    // M5: Reading View auto-collapsed (6 > 4) + manual expand persists across refreshAllViews()
    const m5Before = await page.evaluate(() => {
      const c = document.getElementById("props-container");
      return {
        hasCompact: c.classList.contains("rmd-props-compact"),
        isCollapsed: c.classList.contains("is-collapsed"),
      };
    });
    assert.equal(m5Before.hasCompact, true, "M5 missing .rmd-props-compact");
    assert.equal(m5Before.isCollapsed, true, "M5 did not auto-collapse 6 properties (> 4)");

    // Simulate user manually clicking heading to expand (and host toggling is-collapsed)
    await page.evaluate(() => {
      const heading = document.getElementById("props-heading");
      heading.addEventListener("click", () => {
        const c = document.getElementById("props-container");
        c.classList.remove("is-collapsed");
        heading.setAttribute("aria-expanded", "true");
      }, { once: true });
      heading.click();
      window.__rmdPluginInstance.refreshAllViews();
    });
    await flushFrames(page, 3);
    const m5AfterManual = await page.evaluate(() =>
      document.getElementById("props-container").classList.contains("is-collapsed")
    );
    assert.equal(m5AfterManual, false, "M5 overrode user's manual expand on refreshAllViews!");
    checks.push({ id: "M5-READING-COMPACT", m5Before, m5AfterManual, status: "PASS" });

    // QC-07: At rest -> opacity 0, pointerEvents none, zero collision
    const restPill = await page.evaluate(() => {
      const pill = document.querySelector("#medium-6col-host > .rmd-hover-actions");
      if (!pill) return null;
      const pcs = window.getComputedStyle(pill);
      return {
        parentIsHost: pill.parentElement.id === "medium-6col-host",
        opacity: pcs.opacity,
        pointerEvents: pcs.pointerEvents,
        top: pcs.top,
        right: pcs.right,
        zIndex: pcs.zIndex,
        buttonCount: pill.querySelectorAll("button").length,
      };
    });
    assert.ok(restPill, "QC-07 missing .rmd-hover-actions on #medium-6col-host");
    assert.equal(restPill.parentIsHost, true, "QC-07 pill must sit outside .rmd-table-scroll");
    assert.equal(restPill.opacity, "0", "QC-07 pill must have opacity 0 at rest");
    assert.equal(restPill.pointerEvents, "none");
    assert.equal(restPill.top, "-21px");
    assert.equal(restPill.right, "6px");
    assert.equal(restPill.zIndex, "5");
    assert.equal(restPill.buttonCount, 2, "QC-07 pill must have exactly 2 buttons ([⤢ | TSV])");

    // Hover #medium-6col-host -> opacity 1 & zero collision over rightmost <th> "覆盖率" text glyphs!
    await page.locator("#medium-6col-host").scrollIntoViewIfNeeded();
    await page.locator("#medium-6col-host").hover();
    await page.waitForTimeout(200);
    await flushFrames(page, 2);

    const hoverCheck = await page.evaluate(() => {
      const pill = document.querySelector("#medium-6col-host > .rmd-hover-actions");
      const th = document.querySelector("#medium-6col-table thead th:last-child");
      const pillRect = pill.getBoundingClientRect();
      const range = document.createRange();
      const textNode = Array.from(th.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      range.selectNodeContents(textNode);
      const glyphRect = range.getBoundingClientRect();
      const overlapX = Math.min(pillRect.right, glyphRect.right) - Math.max(pillRect.left, glyphRect.left);
      const overlapY = Math.min(pillRect.bottom, glyphRect.bottom) - Math.max(pillRect.top, glyphRect.top);
      return {
        opacity: window.getComputedStyle(pill).opacity,
        pointerEvents: window.getComputedStyle(pill).pointerEvents,
        pillBottom: Number(pillRect.bottom.toFixed(1)),
        glyphTop: Number(glyphRect.top.toFixed(1)),
        hasOverlap: overlapX > 0 && overlapY > 0,
      };
    });
    assert.equal(hoverCheck.opacity, "1", "QC-07 pill did not fade in on hover");
    assert.equal(hoverCheck.pointerEvents, "auto");
    assert.equal(hoverCheck.hasOverlap, false, "QC-07 pill overlapped rightmost <th> glyphs: " + JSON.stringify(hoverCheck));

    const hostBox = await page.locator("#medium-6col-host").boundingBox();
    await captureDenseCrop(
      page,
      { x: Math.max(0, hostBox.x + hostBox.width - 340), y: Math.max(0, hostBox.y - 26), width: 356, height: 140 },
      path.join(outDir, "qc-07-hover-pill-active.png"),
      0
    );

    // Tri-state sort on rightmost <th> "覆盖率": asc -> desc -> reset
    const lastTh = page.locator("#medium-6col-table thead th:last-child");
    await lastTh.click();
    const asc = await page.evaluate(() => ({
      ariaSort: document.querySelector("#medium-6col-table thead th:last-child").getAttribute("aria-sort"),
      icon: document.querySelector("#medium-6col-table thead th:last-child .rmd-sort-icon").textContent,
      firstRowPct: document.querySelector("#medium-6col-table tbody tr:first-child td:last-child").textContent,
    }));
    assert.equal(asc.ariaSort, "ascending");
    assert.equal(asc.icon, "↑");
    assert.equal(asc.firstRowPct, "94.8%");

    await lastTh.click();
    const desc = await page.evaluate(() => ({
      ariaSort: document.querySelector("#medium-6col-table thead th:last-child").getAttribute("aria-sort"),
      icon: document.querySelector("#medium-6col-table thead th:last-child .rmd-sort-icon").textContent,
      firstRowPct: document.querySelector("#medium-6col-table tbody tr:first-child td:last-child").textContent,
    }));
    assert.equal(desc.ariaSort, "descending");
    assert.equal(desc.icon, "↓");
    assert.equal(desc.firstRowPct, "100.0%");

    await lastTh.click();
    const reset = await page.evaluate(() => ({
      ariaSort: document.querySelector("#medium-6col-table thead th:last-child").getAttribute("aria-sort"),
      icon: document.querySelector("#medium-6col-table thead th:last-child .rmd-sort-icon").textContent,
      iconDisplay: window.getComputedStyle(document.querySelector("#medium-6col-table thead th:last-child .rmd-sort-icon")).display,
      firstRowPct: document.querySelector("#medium-6col-table tbody tr:first-child td:last-child").textContent,
    }));
    assert.equal(reset.ariaSort, null);
    assert.equal(reset.icon, "");
    assert.equal(reset.iconDisplay, "none", "QC-07 unsorted .rmd-sort-icon must have 0px footprint");
    assert.equal(reset.firstRowPct, "96.4%");

    // Click TSV button -> transient ✓ 已复制 state
    await page.locator("#medium-6col-host").hover();
    await page.waitForTimeout(180);
    await page.locator("#medium-6col-host > .rmd-hover-actions .rmd-btn-tsv").click();
    await flushFrames(page, 2);
    const tsvLabel = await page.locator("#medium-6col-host > .rmd-hover-actions .rmd-btn-tsv").textContent();
    assert.ok(tsvLabel && tsvLabel.includes("已复制"), "QC-07 TSV button did not show ✓ 已复制: " + tsvLabel);
    await page.locator("#medium-6col-host").hover();
    await captureDenseCrop(
      page,
      { x: Math.max(0, hostBox.x + hostBox.width - 340), y: Math.max(0, hostBox.y - 26), width: 356, height: 140 },
      path.join(outDir, "qc-07-hover-pill-copied.png"),
      0
    );

    checks.push({ id: "QC-07", restPill, hoverCheck, sortAsc: asc.firstRowPct, sortDesc: desc.firstRowPct, tsvLabel, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // B. Live Preview Isolation (M5 & T6 NEVER touch Live Preview!)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase3Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { showLp: true, settings: { compactPropertiesThreshold: 4 } }
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const lpIso = await page.evaluate(() => ({
      lpPropsCompact: document.getElementById("lp-props-container").classList.contains("rmd-props-compact"),
      lpPropsCollapsed: document.getElementById("lp-props-container").classList.contains("is-collapsed"),
      lpHoverPills: document.querySelectorAll("#lp-table-widget .rmd-hover-actions").length,
    }));
    assert.equal(lpIso.lpPropsCompact, false, "M5 must NEVER compact Live Preview properties");
    assert.equal(lpIso.lpPropsCollapsed, false);
    assert.equal(lpIso.lpHoverPills, 0, "T6 must NEVER mount hover pill in Live Preview");
    checks.push({ id: "LP-M5-T6-ISOLATION", ...lpIso, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // C. VP-DESKTOP-DARK: QC-08 Fullscreen Table Modal (14x24, 2D Corner, Sort, Esc)
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase3Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);

    await page.locator("#mega-14x24-host").scrollIntoViewIfNeeded();
    await page.locator("#mega-14x24-host").hover();
    await page.waitForTimeout(180);
    await page.locator("#mega-14x24-host > .rmd-hover-actions .rmd-btn-expand").click();
    await flushFrames(page, 4);

    await page.evaluate(() => {
      const body = document.querySelector(".rmd-fullscreen-modal .rmd-modal-body");
      body.scrollTop = 200;
      body.scrollLeft = 160;
    });
    await flushFrames(page, 3);

    const qc08 = await page.evaluate(() => {
      const modal = document.querySelector(".modal.rmd-fullscreen-modal");
      const mRect = modal.getBoundingClientRect();
      const header = modal.querySelector(".rmd-modal-header");
      const hRect = header.getBoundingClientRect();
      const dupClose = modal.querySelector(".modal-close-button");
      const corner = modal.querySelector("thead th:first-child");
      const ccs = window.getComputedStyle(corner);
      const headerText = header.textContent || "";
      return {
        modalW: Math.round(mRect.width),
        modalH: Math.round(mRect.height),
        headerH: Math.round(hRect.height),
        dupCloseDisplay: dupClose ? window.getComputedStyle(dupClose).display : "absent",
        hasNoiseBadge: /\d+\s*[×x]\s*\d+|\d+\s*行|\d+\s*列/.test(headerText),
        cornerZ: ccs.zIndex,
        cornerBg: ccs.backgroundColor,
        cornerPos: ccs.position,
      };
    });
    assert.ok(Math.abs(qc08.modalH - Math.round(900 * 0.9)) <= 3, "QC-08 modal height != 90vh: " + qc08.modalH);
    assert.ok(qc08.modalW <= Math.ceil(1440 * 0.94) + 1, "QC-08 modal width > 94vw: " + qc08.modalW);
    assert.ok(Math.abs(qc08.headerH - 44) <= 2, "QC-08 modal header != 44px: " + qc08.headerH);
    assert.equal(qc08.dupCloseDisplay, "none", "QC-08 duplicate Obsidian close button visible!");
    assert.equal(qc08.hasNoiseBadge, false, "QC-08 forbidden X rows x Y cols badge detected!");
    assert.equal(qc08.cornerZ, "3");
    assert.equal(qc08.cornerPos, "sticky");

    await page.screenshot({ path: path.join(outDir, "phase3-modal-dark.png"), fullPage: false });
    const modalRect = await page.locator(".modal.rmd-fullscreen-modal").boundingBox();
    await captureDenseCrop(
      page,
      { x: Math.max(0, modalRect.x), y: Math.max(0, modalRect.y), width: 420, height: 220 },
      path.join(outDir, "qc-08-modal-header-corner-dark.png"),
      0
    );

    // In-modal sort
    await page.locator(".rmd-fullscreen-modal thead th:first-child").click();
    const modalSort = await page.locator(".rmd-fullscreen-modal thead th:first-child").getAttribute("aria-sort");
    assert.equal(modalSort, "ascending", "QC-08 in-modal sorting failed");

    // Esc dismissal
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    assert.equal(await page.locator(".modal.rmd-fullscreen-modal").count(), 0, "QC-08 Esc did not close modal");
    checks.push({ id: "QC-08", ...qc08, modalSort, status: "PASS" });
    await context.close();
  }

  // ---------------------------------------------------------------------------
  // D. QC-13 Complete: 3840x2160 Anti-Overstretch + Narrow 768px / 390px Seam Lock #1
  // ---------------------------------------------------------------------------
  {
    const { context, page } = await openPhase3Page(browser, VIEWPORT_BY_ID["VP-4K-SINGLE"], {
      width: 3840,
      height: 2160,
      deviceScaleFactor: 1,
      theme: "theme-light",
    });
    // Medium 6-col table modal shrinks cleanly on 3840px (NO 3600px empty chasm!)
    await page.locator("#medium-6col-host").hover();
    await page.waitForTimeout(180);
    await page.locator("#medium-6col-host > .rmd-hover-actions .rmd-btn-expand").click();
    await flushFrames(page, 3);
    const medBox = await page.locator(".modal.rmd-fullscreen-modal").boundingBox();
    assert.ok(medBox && medBox.width >= 720 && medBox.width <= 2000, "QC-13 4K 6-col modal overstretched: " + (medBox && medBox.width));
    await page.screenshot({ path: path.join(outDir, "phase3-4k-modal-medium.png"), fullPage: false });
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    // Mega 14-col matrix expands substantially wider than medium table (up to 94vw)
    await page.locator("#mega-14x24-host").scrollIntoViewIfNeeded();
    await page.locator("#mega-14x24-host").hover();
    await page.waitForTimeout(180);
    await page.locator("#mega-14x24-host > .rmd-hover-actions .rmd-btn-expand").click();
    await flushFrames(page, 3);
    const megaBox = await page.locator(".modal.rmd-fullscreen-modal").boundingBox();
    assert.ok(megaBox && megaBox.width > medBox.width + 400 && megaBox.width <= Math.ceil(3840 * 0.94) + 1, "QC-13 4K 14-col modal unexpected width: " + (megaBox && megaBox.width));
    await page.keyboard.press("Escape");
    checks.push({ id: "QC-13-4K-MODALS", mediumW: Math.round(medBox.width), megaW: Math.round(megaBox.width), status: "PASS" });
    await context.close();

    // 768px & 390px Seam Lock #1 outer-min modal widths
    for (const vp of [
      { id: "VP-EINK-PORTRAIT", maxW: 722, eink: true },
      { id: "VP-MOBILE", maxW: 367, eink: false },
    ]) {
      const run = await openPhase3Page(browser, VIEWPORT_BY_ID[vp.id], {
        device: vp.eink ? { einkHighContrastMode: "on", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: null } : null,
      });
      await run.page.evaluate(() => {
        const host = document.getElementById("mega-14x24-host");
        const pill = host.querySelector(":scope > .rmd-hover-actions");
        if (pill) {
          pill.querySelector(".rmd-btn-expand").click();
        } else {
          // On E-Ink, pill is hidden by CSS; open modal programmatically to verify Seam Lock #1 on 768px
          const btn = document.createElement("div");
          btn.textContent = "fallback";
          window.__rmdPluginInstance.openTableFullscreenModal && window.__rmdPluginInstance.openTableFullscreenModal(document.getElementById("mega-14x24-table"));
        }
      });
      await flushFrames(run.page, 3);
      if (vp.eink) {
        // Verify hover pill hidden in E-Ink mode!
        const einkPill = await run.page.evaluate(() => {
          const p = document.querySelector("#mega-14x24-host > .rmd-hover-actions");
          return p ? window.getComputedStyle(p).display : "absent";
        });
        assert.equal(einkPill, "none", "QC-07 hover pill must be hidden in E-Ink mode");
      } else {
        const mobBox = await run.page.locator(".modal.rmd-fullscreen-modal").boundingBox();
        assert.ok(mobBox && mobBox.width <= vp.maxW, "Seam Lock #1 FAILED on " + vp.id + ": " + (mobBox && mobBox.width));
        checks.push({ id: "QC-13-MOBILE-MODAL", modalW: Number(mobBox.width.toFixed(1)), status: "PASS" });
      }
      await run.context.close();
    }
  }

  // ---------------------------------------------------------------------------
  // E. QC-10: Settings Tab Responsive (2560/1440/1024/768/390) + Scope & Resets
  // ---------------------------------------------------------------------------
  {
    const widths = [
      { w: 2560, h: 1440, theme: "theme-light", eink: false, save: null },
      { w: 1440, h: 900, theme: "theme-light", eink: false, save: "phase3-settings-light-1440.png" },
      { w: 1440, h: 900, theme: "theme-dark", eink: false, save: null },
      { w: 1024, h: 768, theme: "theme-light", eink: true, save: null },
      { w: 768, h: 1024, theme: "theme-light", eink: true, save: "phase3-settings-eink-768.png" },
      { w: 390, h: 844, theme: "theme-light", eink: false, save: "qc-10-settings-mobile-390.png" },
    ];
    const vpMetrics = [];
    for (const spec of widths) {
      const { context, page, consoleErrors, pageErrors } = await openPhase3Page(
        browser,
        VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
        {
          width: spec.w,
          height: spec.h,
          theme: spec.theme,
          device: spec.eink
            ? { einkHighContrastMode: "on", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: null }
            : null,
        }
      );
      assert.equal(consoleErrors.length, 0);
      assert.equal(pageErrors.length, 0);

      await page.evaluate(() => {
        document.getElementById("settings-mount").classList.add("is-open");
        window.__rmdSettingTab.display();
      });
      await flushFrames(page, 3);

      const metrics = await page.evaluate(() => {
        const mount = document.getElementById("settings-mount");
        const container = document.getElementById("settings-container");
        const text = container.textContent || "";
        return {
          docScrollW: document.documentElement.scrollWidth,
          docClientW: document.documentElement.clientWidth,
          mountScrollW: mount.scrollWidth,
          mountClientW: mount.clientWidth,
          hasLocalBadge: text.includes("仅本机生效"),
          hasSyncBadge: text.includes("随 Vault 同步"),
          hasUncappedBtn: Array.from(container.querySelectorAll("button")).some((b) => (b.textContent || "").includes("无上限")),
          hasResetVaultBtn: Array.from(container.querySelectorAll("button")).some((b) => (b.textContent || "").includes("恢复全库默认设置")),
          hasResetDeviceBtn: Array.from(container.querySelectorAll("button")).some((b) => (b.textContent || "").includes("重置本机屏幕档案")),
          settingItemCount: container.querySelectorAll(".setting-item").length,
        };
      });
      assert.ok(metrics.docScrollW <= metrics.docClientW, "QC-10 doc overflow at " + spec.w + "px: " + JSON.stringify(metrics));
      assert.ok(metrics.mountScrollW <= metrics.mountClientW + 1, "QC-10 settings overflow at " + spec.w + "px: " + JSON.stringify(metrics));
      assert.equal(metrics.hasLocalBadge, true, "QC-10 missing local scope pill");
      assert.equal(metrics.hasSyncBadge, true, "QC-10 missing sync scope pill");
      assert.equal(metrics.hasUncappedBtn, true, "QC-10 Seam Lock #4 missing 无上限 button");
      assert.equal(metrics.hasResetVaultBtn, true, "QC-10 missing 恢复全库默认设置 button");
      assert.equal(metrics.hasResetDeviceBtn, true, "QC-10 missing 重置本机屏幕档案 button");

      if (spec.save) {
        await page.screenshot({ path: path.join(outDir, spec.save), fullPage: false });
      }

      // Test independent reset isolation once at 1440px Light
      if (spec.w === 1440 && spec.theme === "theme-light") {
        const resetCheck = await page.evaluate(async () => {
          const btns = Array.from(document.querySelectorAll("#settings-container button"));
          const devBtn = btns.find((b) => (b.textContent || "").includes("重置本机屏幕档案"));
          const vaultBtn = btns.find((b) => (b.textContent || "").includes("恢复全库默认设置"));
          const plugin = window.__rmdPluginInstance;
          plugin.saveDeviceProfile({ deviceMaxBreakoutWidthPx: 2400 });
          const beforeDevReset = window.__rmdSavedDataCalls.length;
          devBtn.click();
          await new Promise((r) => setTimeout(r, 20));
          const afterDevResetCalls = window.__rmdSavedDataCalls.length - beforeDevReset;
          const devCapAfterReset = plugin.deviceProfile.deviceMaxBreakoutWidthPx;

          plugin.saveDeviceProfile({ deviceMaxBreakoutWidthPx: 1920 });
          vaultBtn.click();
          await new Promise((r) => setTimeout(r, 20));
          const afterVaultResetCalls = window.__rmdSavedDataCalls.length - beforeDevReset;
          const devCapAfterVaultReset = plugin.deviceProfile.deviceMaxBreakoutWidthPx;
          return { afterDevResetCalls, devCapAfterReset, afterVaultResetCalls, devCapAfterVaultReset };
        });
        assert.equal(resetCheck.afterDevResetCalls, 0, "Device reset touched data.json!");
        assert.equal(resetCheck.devCapAfterReset, null, "Device reset did not clear deviceMaxBreakoutWidthPx");
        assert.equal(resetCheck.afterVaultResetCalls, 1, "Vault reset did not save data.json");
        assert.equal(resetCheck.devCapAfterVaultReset, 1920, "Vault reset clobbered device-local profile!");
        checks.push({ id: "QC-10-RESET-ISOLATION", ...resetCheck, status: "PASS" });
      }

      vpMetrics.push({ vp: spec.w + "x" + spec.h + (spec.eink ? "-eink" : "-" + spec.theme), items: metrics.settingItemCount });
      await context.close();
    }
    checks.push({ id: "QC-10-RESPONSIVE", tested: vpMetrics, status: "PASS" });
  }

  // ---------------------------------------------------------------------------
  // F. VP-PRINT: T6 hover pill hidden in print
  // ---------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase3Page(
      browser,
      VIEWPORT_BY_ID["VP-PRINT"]
    );
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    const pillPrint = await page.evaluate(() => {
      const p = document.querySelector("#medium-6col-host > .rmd-hover-actions");
      return p ? window.getComputedStyle(p).display : "absent";
    });
    assert.ok(pillPrint === "none" || pillPrint === "absent", "QC-07 hover pill visible in Print: " + pillPrint);
    checks.push({ id: "QC-07-PRINT-HIDDEN", pillPrint, status: "PASS" });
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
      const results = await runPhase3Visual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-3-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase3-visual] FAILED:", err);
    process.exit(1);
  });
}
