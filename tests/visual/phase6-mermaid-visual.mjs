/**
 * Phase 6 Visual & E2E Authentic Obsidian Mermaid Fullscreen Parity Suite (M1+ / QC-17)
 * Executes REAL compiled CJS `main.js` + `styles.css` in headless Chromium against
 * authentic Obsidian v1.16.x DOM structures (ZERO .block-language-mermaid wrappers):
 *   - QC-17A: Reading View sync `.el-pre > .mermaid` symmetrical breakout (`centerDelta === 0`),
 *             `[ ⤢ ]` hover pill (`opacity: 0` -> `1`, `top: -21px; right: 6px`), fullscreen modal
 *   - QC-17B: Reading View async `.el-pre > pre.language-mermaid` swapped 50ms later to `.mermaid > svg`
 *   - QC-17C: Nested `.callout .mermaid` zero breakout (`marginLeft === 0px`) + `[ ⤢ ]` fullscreen modal
 *   - QC-17D: CM6 Live Preview `.cm-embed-block.cm-lang-mermaid` (initial + dynamic mount after attachPane),
 *             zero overlap with `.edit-block-button` (`</>`), `cm6EnteredSourceEdit === false`
 *   - QC-17E: `DiagramZoomModal` (`94vw × 90vh`, `<foreignObject>` non-zero labels, internal `<style>`,
 *             `[ 1:1 ]` -> `100%`, `[ + ]` / `[ − ]`, cursor-centered wheel zoom across `[15%..600%]`,
 *             pointer drag-pan, `[ 适应窗口 ]`, `Esc` close) in Light, Dark, E-Ink, Mobile (<= 367px),
 *             plus Print `.rmd-hover-actions` hidden & `enableWideMermaidBreakout: false` decoupling
 *   - QC-17F: Phase 5 Review Mode Mermaid `<g class="node">` click annotation on real `.el-pre > .mermaid > svg`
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
const PHASE6_HTML_PATH = path.join(__dirname, "fixtures", "phase6-mermaid-fullscreen.html");
const PHASE6_URL = pathToFileURL(PHASE6_HTML_PATH).href;
const BUILT_JS_PATH = path.join(ROOT, "main.js");
const BUILT_CSS_PATH = path.join(ROOT, "styles.css");
const DEFAULT_OUT_DIR = process.env.RMD_VISUAL_OUT_DIR
  ? path.resolve(process.env.RMD_VISUAL_OUT_DIR)
  : path.join(__dirname, "artifacts");

const NOTE_PATH = "notes/Phase6-Mermaid全屏检视验收.md";
const SIDECAR_PATH = "notes/Phase6-Mermaid全屏检视验收.annotations.md";
const ARTIFACT_COPY_DIR = path.join(
  "/home/springtian/.gemini/antigravity/brain/56ac295f-3e3e-47db-aa86-a539f266a308",
  "phase6-screenshots"
);

function buildObsidianHostShimSource() {
  return `
    (function () {
      window.__rmdPostProcessors = [];
      window.__rmdWorkspaceCallbacks = {};
      window.__rmdCleanups = [];
      window.__rmdSavedDataCalls = [];
      window.__rmdCommands = [];
      window.__rmdSettingTab = null;
      window.__rmdNotices = [];
      window.__rmdLocalStore = {};
      window.__rmdVaultWrites = [];
      window.__rmdVaultRemoves = [];
      window.__rmdVaultFiles = window.__rmdInitialVaultFiles || {};
      window.__rmdVaultDirs = new Set();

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
            if (opts.type) el.type = String(opts.type);
            if (opts.placeholder) el.placeholder = String(opts.placeholder);
            if (opts.value !== undefined) el.value = String(opts.value);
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

      function normalizeP(p) {
        return String(p || "").replace(/\\\\/g, "/").replace(/^\\.\\//, "").replace(/^\\/+/, "");
      }

      function makeTFile(filePath) {
        const p = normalizeP(filePath);
        const parts = p.split("/");
        const name = parts[parts.length - 1] || p;
        const dotIdx = name.lastIndexOf(".");
        return {
          path: p,
          name,
          basename: dotIdx > 0 ? name.slice(0, dotIdx) : name,
          extension: dotIdx > 0 ? name.slice(dotIdx + 1) : "",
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
        constructor(containerEl, mode, filePath) {
          this.containerEl = containerEl;
          this.contentEl = containerEl.querySelector(".view-content") || containerEl;
          this._mode = mode;
          this.file = makeTFile(filePath || window.__rmdActiveNotePath || "${NOTE_PATH}");
          this.editor = null;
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

      class FakeMenu {
        constructor() { this.items = []; }
        addItem(cb) {
          const item = { title: "", icon: "", onClickCb: null, setTitle(t) { this.title = t; return this; }, setIcon(i) { this.icon = i; return this; }, onClick(fn) { this.onClickCb = fn; return this; }, setSection() { return this; } };
          cb(item);
          this.items.push(item);
          return this;
        }
        addSeparator() { return this; }
      }

      window.__rmdFakeObsidian = {
        Plugin: FakePlugin,
        MarkdownView: FakeMarkdownView,
        MarkdownRenderChild: FakeMarkdownRenderChild,
        PluginSettingTab: FakePluginSettingTab,
        Setting: FakeSetting,
        Modal: FakeModal,
        Notice: FakeNotice,
        Menu: FakeMenu,
        normalizePath: normalizeP,
      };

      const adapter = {
        async exists(p) {
          const np = normalizeP(p);
          return Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, np) || window.__rmdVaultDirs.has(np);
        },
        async read(p) {
          const np = normalizeP(p);
          if (!Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, np)) throw new Error("ENOENT: " + np);
          return window.__rmdVaultFiles[np];
        },
        async write(p, data) {
          const np = normalizeP(p);
          window.__rmdVaultFiles[np] = String(data);
          window.__rmdVaultWrites.push({ path: np, data: String(data) });
        },
        async mkdir(p) { window.__rmdVaultDirs.add(normalizeP(p)); },
        async remove(p) {
          const np = normalizeP(p);
          delete window.__rmdVaultFiles[np];
          window.__rmdVaultRemoves.push(np);
        },
      };

      function buildActiveViews() {
        const list = [];
        const rLeaf = document.getElementById("leaf-reading");
        const lLeaf = document.getElementById("leaf-lp");
        if (rLeaf && !rLeaf.classList.contains("is-hidden")) {
          if (!window.__rmdReadingView) {
            window.__rmdReadingView = new FakeMarkdownView(
              rLeaf.querySelector(".workspace-leaf-content"),
              "preview",
              window.__rmdActiveNotePath
            );
          }
          list.push(window.__rmdReadingView);
        }
        if (lLeaf && !lLeaf.classList.contains("is-hidden")) {
          if (!window.__rmdLpView) {
            window.__rmdLpView = new FakeMarkdownView(
              lLeaf.querySelector(".workspace-leaf-content"),
              "source",
              window.__rmdActiveNotePath
            );
          }
          list.push(window.__rmdLpView);
        }
        return list;
      }

      window.__rmdBuildActiveViews = buildActiveViews;

      window.__rmdApp = {
        appId: "visual-phase6-vault",
        vault: {
          configDir: ".obsidian",
          adapter,
          getName: () => "visual-phase6-vault",
          getAbstractFileByPath(p) {
            const np = normalizeP(p);
            return Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, np) ? makeTFile(np) : null;
          },
          async read(file) { return adapter.read(typeof file === "string" ? file : file.path); },
          async cachedRead(file) { return adapter.read(typeof file === "string" ? file : file.path); },
        },
        loadLocalStorage(k) { return Object.prototype.hasOwnProperty.call(window.__rmdLocalStore, k) ? window.__rmdLocalStore[k] : null; },
        saveLocalStorage(k, v) { if (v === null) delete window.__rmdLocalStore[k]; else window.__rmdLocalStore[k] = v; },
        workspace: {
          iterateAllLeaves(cb) { for (const view of buildActiveViews()) cb({ view }); },
          getActiveViewOfType(Type) {
            const views = buildActiveViews();
            return views.length && views[0] instanceof Type ? views[0] : null;
          },
          getActiveFile() { return makeTFile(window.__rmdActiveNotePath || "${NOTE_PATH}"); },
          on(name, cb) {
            if (!window.__rmdWorkspaceCallbacks[name]) window.__rmdWorkspaceCallbacks[name] = [];
            window.__rmdWorkspaceCallbacks[name].push(cb);
            return { off() { window.__rmdWorkspaceCallbacks[name] = (window.__rmdWorkspaceCallbacks[name] || []).filter((fn) => fn !== cb); } };
          },
          trigger(name, ...args) { for (const cb of (window.__rmdWorkspaceCallbacks[name] || [])) cb(...args); },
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

function mirrorArtifactCopy(srcPath) {
  if (!fs.existsSync(srcPath)) return null;
  fs.mkdirSync(ARTIFACT_COPY_DIR, { recursive: true });
  const dst = path.join(ARTIFACT_COPY_DIR, path.basename(srcPath));
  fs.copyFileSync(srcPath, dst);
  return dst;
}

function rectsOverlap(a, b) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

async function openPhase6Page(browser, profile, opts = {}) {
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

  await page.goto(PHASE6_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  await page.evaluate(
    ({ themeName, eink, printClass, showLp, showGutters, initialSettings, initialDevice }) => {
      document.body.className = themeName;
      if (eink) document.body.classList.add("rmd-eink-mode");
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
      const gutters = document.getElementById("lp-gutters");
      if (gutters) gutters.classList.toggle("is-hidden", !showGutters);

      window.__rmdActiveNotePath = "notes/Phase6-Mermaid全屏检视验收.md";
      window.__rmdInitialVaultFiles = {
        "notes/Phase6-Mermaid全屏检视验收.md": window.__rmdPhase6SourceText,
      };
      window.__rmdInitialSettings = initialSettings || {};
      window.__rmdInitialDevice = initialDevice || null;
      window.__rmdCm6EnteredSourceEdit = false;
      window.__rmdCm6SourceEditClicks = 0;

      // Spy on .cm-embed-block clicks: clicking anywhere that does NOT stopPropagation triggers source edit
      document.querySelectorAll(".cm-embed-block").forEach((block) => {
        block.addEventListener("click", () => {
          window.__rmdCm6EnteredSourceEdit = true;
          window.__rmdCm6SourceEditClicks += 1;
        });
      });
    },
    {
      themeName: opts.theme || profile.theme || "theme-light",
      eink: Boolean(opts.eink || profile.eink),
      printClass: Boolean(opts.printClass || profile.printClass),
      showLp: Boolean(opts.showLp),
      showGutters: Boolean(opts.showGutters),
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
    const sectionMap = window.__rmdPhase6SectionMap || {};
    const ctx = {
      docId: "phase6-fixture",
      sourcePath: window.__rmdActiveNotePath,
      frontmatter: null,
      addChild(child) {
        if (child && typeof child.onload === "function") child.onload();
      },
      getSectionInfo(el) {
        const key = el && el.getAttribute ? el.getAttribute("data-rmd-section") : null;
        if (key && sectionMap[key]) {
          return {
            text: window.__rmdPhase6SourceText,
            lineStart: sectionMap[key].lineStart,
            lineEnd: sectionMap[key].lineEnd,
          };
        }
        return null;
      },
    };
    if (previewRoot && !document.getElementById("leaf-reading").classList.contains("is-hidden")) {
      const blocks = Array.from(previewRoot.querySelectorAll("[data-rmd-section]"));
      for (const block of blocks) {
        for (const pp of window.__rmdPostProcessors) {
          await pp(block, ctx);
        }
      }
      for (const pp of window.__rmdPostProcessors) {
        await pp(previewRoot, ctx);
      }
    }
    if (typeof plugin.refreshAllViews === "function") {
      plugin.refreshAllViews();
    }
    const activeViews = window.__rmdBuildActiveViews();
    if (activeViews.length) {
      window.__rmdApp.workspace.trigger("active-leaf-change", { view: activeViews[0] });
      window.__rmdApp.workspace.trigger("file-open", activeViews[0].file);
    }
  });

  await flushFrames(page, 6);
  return { context, page, consoleErrors, pageErrors };
}

async function readScaleTransform(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector(".rmd-mermaid-canvas");
    const readout = document.querySelector(".rmd-zoom-readout");
    if (!canvas) return null;
    const raw = canvas.style.transform || "";
    const m = /translate\(\s*(-?\d+(?:\.\d+)?)px\s*,\s*(-?\d+(?:\.\d+)?)px\s*\)\s*scale\(\s*(-?\d+(?:\.\d+)?)\s*\)/.exec(raw);
    return {
      raw,
      tx: m ? Number(m[1]) : 0,
      ty: m ? Number(m[2]) : 0,
      scale: m ? Number(m[3]) : 1,
      readout: readout ? readout.textContent.trim() : "",
    };
  });
}

async function verifyModalInteractions(page, viewport, expectLabel) {
  const modalBox = await page.locator(".rmd-mermaid-modal").boundingBox();
  assert.ok(modalBox, expectLabel + ": .rmd-mermaid-modal missing");
  const expectedW = Math.min(viewport.width * 0.94, Math.max(720, viewport.width * 0.94));
  const expectedH = viewport.height * 0.9;
  assert.ok(
    Math.abs(modalBox.width - expectedW) <= 3,
    expectLabel + ": modal width mismatch got=" + modalBox.width + " expected~" + expectedW
  );
  assert.ok(
    Math.abs(modalBox.height - expectedH) <= 3,
    expectLabel + ": modal height mismatch got=" + modalBox.height + " expected~" + expectedH
  );

  // <foreignObject> labels render with non-zero dimensions & internal <style> rules match
  const svgAudit = await page.evaluate(() => {
    const svg = document.querySelector(".rmd-mermaid-modal svg");
    if (!svg) return null;
    const fos = Array.from(svg.querySelectorAll("foreignObject"));
    const foRects = fos.map((fo) => {
      const r = fo.getBoundingClientRect();
      return { w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)), text: (fo.textContent || "").trim().slice(0, 28) };
    });
    const firstRect = svg.querySelector("rect.node-rect, rect.c-box, rect.lp-box");
    const styleEl = svg.querySelector("style");
    return {
      id: svg.getAttribute("id"),
      hasInternalStyle: Boolean(styleEl),
      rectFill: firstRect ? window.getComputedStyle(firstRect).fill : "",
      foCount: fos.length,
      allFoNonZero: fos.length > 0 && foRects.every((x) => x.w > 0 && x.h > 0),
      foRects,
    };
  });
  assert.ok(svgAudit && svgAudit.foCount >= 1, expectLabel + ": missing <foreignObject> inside cloned SVG");
  assert.equal(svgAudit.allFoNonZero, true, expectLabel + ": <foreignObject> collapsed to 0x0: " + JSON.stringify(svgAudit.foRects));

  // Verify [ 1:1 ] sets 100%
  const oneToOneBtn = page.locator(".rmd-mermaid-modal button", { hasText: "1:1" });
  assert.equal(await oneToOneBtn.count(), 1, expectLabel + ": missing [ 1:1 ] button");
  await oneToOneBtn.click();
  await page.waitForTimeout(220);
  await flushFrames(page, 2);
  const t1 = await readScaleTransform(page);
  assert.equal(t1.readout, "100%", expectLabel + ": [ 1:1 ] did not set 100%: " + JSON.stringify(t1));
  assert.equal(t1.scale, 1, expectLabel + ": [ 1:1 ] scale !== 1");

  // Verify [ + ] and [ − ]
  await page.locator('.rmd-mermaid-modal button[aria-label*="放大"]').click();
  await page.waitForTimeout(220);
  await flushFrames(page, 2);
  const tPlus = await readScaleTransform(page);
  assert.ok(tPlus.scale > 1, expectLabel + ": [ + ] did not zoom in: " + JSON.stringify(tPlus));

  await page.locator('.rmd-mermaid-modal button[aria-label*="缩小"]').click();
  await page.waitForTimeout(220);
  await flushFrames(page, 2);
  const tMinus = await readScaleTransform(page);
  assert.ok(Math.abs(tMinus.scale - 1) < 0.01, expectLabel + ": [ − ] did not zoom back down: " + JSON.stringify(tMinus));

  // Verify cursor-centered wheel zoom (off-center point stays pinned under cursor once settled!)
  const stageBox = await page.locator(".rmd-mermaid-stage").boundingBox();
  assert.ok(stageBox, expectLabel + ": missing .rmd-mermaid-stage");
  const cursorX = stageBox.x + stageBox.width * 0.25;
  const cursorY = stageBox.y + stageBox.height * 0.3;
  const beforeWheel = await page.evaluate(
    ({ cx, cy }) => {
      const c = document.querySelector(".rmd-mermaid-canvas").getBoundingClientRect();
      return { rx: (cx - c.left) / c.width, ry: (cy - c.top) / c.height };
    },
    { cx: cursorX, cy: cursorY }
  );
  await page.mouse.move(cursorX, cursorY);
  await page.mouse.wheel(0, -120);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(260);
  await flushFrames(page, 2);
  const afterWheel = await page.evaluate(
    ({ cx, cy }) => {
      const c = document.querySelector(".rmd-mermaid-canvas").getBoundingClientRect();
      return { rx: (cx - c.left) / c.width, ry: (cy - c.top) / c.height };
    },
    { cx: cursorX, cy: cursorY }
  );
  const wheelDriftX = Math.abs(afterWheel.rx - beforeWheel.rx);
  const wheelDriftY = Math.abs(afterWheel.ry - beforeWheel.ry);
  assert.ok(
    wheelDriftX < 0.005 && wheelDriftY < 0.005,
    expectLabel + ": wheel zoom is NOT cursor-centered! drift=(" + wheelDriftX.toFixed(4) + ", " + wheelDriftY.toFixed(4) + ")"
  );

  // Verify clamp bounds [15%..600%]
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, -120);
  }
  await page.waitForTimeout(260);
  await flushFrames(page, 2);
  const tMax = await readScaleTransform(page);
  assert.equal(tMax.readout, "600%", expectLabel + ": max zoom clamp expected 600%, got " + JSON.stringify(tMax));

  for (let i = 0; i < 55; i++) {
    await page.mouse.wheel(0, 120);
  }
  await page.waitForTimeout(260);
  await flushFrames(page, 2);
  const tMin = await readScaleTransform(page);
  assert.equal(tMin.readout, "15%", expectLabel + ": min zoom clamp expected 15%, got " + JSON.stringify(tMin));

  // Verify [ 适应窗口 ] resets translate & fits viewport
  const fitBtn = page.locator(".rmd-mermaid-modal button", { hasText: "适应窗口" });
  await fitBtn.click();
  await page.waitForTimeout(260);
  await flushFrames(page, 2);
  const tFit = await readScaleTransform(page);
  assert.equal(tFit.tx, 0, expectLabel + ": [ 适应窗口 ] did not reset tx");
  assert.equal(tFit.ty, 0, expectLabel + ": [ 适应窗口 ] did not reset ty");
  assert.ok(tFit.scale >= 0.15 && tFit.scale <= 1.5, expectLabel + ": fit scale out of bounds: " + tFit.scale);

  // Verify pointer drag-pan
  const midX = stageBox.x + stageBox.width / 2;
  const midY = stageBox.y + stageBox.height / 2;
  await page.mouse.move(midX, midY);
  await page.mouse.down();
  await page.mouse.move(midX + 90, midY + 45, { steps: 4 });
  await page.mouse.up();
  await flushFrames(page, 2);
  const tPan = await readScaleTransform(page);
  assert.ok(
    Math.abs(tPan.tx - 90) <= 2 && Math.abs(tPan.ty - 45) <= 2,
    expectLabel + ": pointer drag-pan failed: " + JSON.stringify(tPan)
  );

  // Reset to fit cleanly before any screenshot
  await fitBtn.click();
  await page.waitForTimeout(260);
  await flushFrames(page, 2);

  return { modalW: Math.round(modalBox.width), modalH: Math.round(modalBox.height), svgAudit, tFit, tMax: tMax.readout, tMin: tMin.readout, wheelDriftX: Number(wheelDriftX.toFixed(4)), wheelDriftY: Number(wheelDriftY.toFixed(4)) };
}

export async function runPhase6MermaidVisual(browser, outDir = DEFAULT_OUT_DIR) {
  fs.mkdirSync(outDir, { recursive: true });
  const checks = [];

  // -------------------------------------------------------------------------
  // QC-17A/B/C/E/F: Reading View (Light 1440x900)
  // -------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );

    // Confirm NO .block-language-mermaid exists anywhere in authentic Obsidian fixture
    assert.equal(await page.locator(".block-language-mermaid").count(), 0, "Fixture must NOT use synthetic .block-language-mermaid");

    // 1. QC-17A: Sync Reading View `.el-pre > .mermaid` breakout + hover pill
    const syncRest = await page.evaluate(() => {
      const host = document.getElementById("rv-mermaid-sync-el-pre");
      const sizer = document.getElementById("preview-sizer");
      const pill = host.querySelector(".rmd-hover-actions");
      const btn = host.querySelector(".rmd-btn-expand");
      if (!pill || !btn) return null;
      const hr = host.getBoundingClientRect();
      const sr = sizer.getBoundingClientRect();
      const pcs = window.getComputedStyle(pill);
      return {
        hasHostClass: host.classList.contains("rmd-media-host"),
        centerDelta: Number(Math.abs(hr.left + hr.width / 2 - (sr.left + sr.width / 2)).toFixed(2)),
        hostW: Math.round(hr.width),
        proseW: Math.round(sr.width),
        marginLeft: host.style.marginLeft,
        restOpacity: pcs.opacity,
        top: pcs.top,
        right: pcs.right,
      };
    });
    assert.ok(syncRest && syncRest.hasHostClass, "QC-17A: #rv-mermaid-sync-el-pre missing .rmd-media-host");
    assert.equal(syncRest.centerDelta, 0, "QC-17A: sync Mermaid not symmetrically centered: " + JSON.stringify(syncRest));
    assert.ok(syncRest.hostW > syncRest.proseW, "QC-17A: sync Mermaid did not break out beyond prose width");
    assert.equal(syncRest.restOpacity, "0", "QC-17A: [ ⤢ ] pill must be opacity 0 at rest");
    assert.equal(syncRest.top, "-21px", "QC-17A: Reading View [ ⤢ ] pill top must be -21px");
    assert.equal(syncRest.right, "6px", "QC-17A: Reading View [ ⤢ ] pill right must be 6px");

    await page.locator("#rv-mermaid-sync-el-pre").scrollIntoViewIfNeeded();
    await page.locator("#rv-mermaid-sync-el-pre").hover();
    await page.waitForTimeout(180);
    await flushFrames(page, 3);
    const syncHoverOpacity = await page.evaluate(() =>
      window.getComputedStyle(document.querySelector("#rv-mermaid-sync-el-pre .rmd-hover-actions")).opacity
    );
    assert.equal(syncHoverOpacity, "1", "QC-17A: [ ⤢ ] pill must reveal to opacity 1 on hover");

    const cropRvHover = path.join(outDir, "qc-17-rv-mermaid-hover-pill.png");
    await captureDenseCrop(page, "#rv-mermaid-sync-el-pre", cropRvHover, 34);
    mirrorArtifactCopy(cropRvHover);

    // Click [ ⤢ ] -> opens DiagramZoomModal (full interactive check!)
    await page.locator("#rv-mermaid-sync-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 4);
    const modalStatsLight = await verifyModalInteractions(page, { width: 1440, height: 900 }, "QC-17E-LIGHT");
    assert.equal(modalStatsLight.svgAudit.hasInternalStyle, true, "QC-17E: cloned SVG lost internal <style>");
    assert.equal(modalStatsLight.svgAudit.rectFill, "rgb(233, 241, 250)", "QC-17E: internal #mermaid-rv-1 <style> fill not applied");

    const modalShotLight = path.join(outDir, "qc-17-diagram-zoom-modal-light.png");
    await page.screenshot({ path: modalShotLight, fullPage: false });
    mirrorArtifactCopy(modalShotLight);

    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 0, "QC-17E: Esc did not close DiagramZoomModal");
    checks.push({ id: "QC-17A-RV-SYNC", syncRest, syncHoverOpacity, status: "PASS" });
    checks.push({ id: "QC-17E-MODAL-LIGHT", modalStatsLight, status: "PASS" });

    // 2. QC-17B: Async `.el-pre > pre.language-mermaid` (with .copy-code-button svg.svg-icon!) swapped to `.mermaid > svg` 50ms later
    const asyncBefore = await page.evaluate(() => {
      const host = document.getElementById("async-el-pre");
      return {
        hasMermaidSvg: Boolean(host.querySelector(".mermaid svg")),
        hasCopyIconSvg: Boolean(host.querySelector(".copy-code-button svg.svg-icon")),
        hasExpandBtn: Boolean(host.querySelector(".rmd-btn-expand")),
        hasBreakout: host.classList.contains("rmd-breakout-active"),
      };
    });
    assert.equal(asyncBefore.hasMermaidSvg, false, "QC-17B: #async-el-pre should start as <pre> without .mermaid <svg>");
    assert.equal(asyncBefore.hasCopyIconSvg, true, "QC-17B fixture must include real .copy-code-button svg.svg-icon");
    assert.equal(asyncBefore.hasExpandBtn, false, "QC-17B BD-P6-01: must NOT hijack .copy-code-button svg.svg-icon before async Mermaid render!");
    assert.equal(asyncBefore.hasBreakout, false, "QC-17B BD-P6-01: must NOT break out unrendered pre.language-mermaid on .svg-icon!");
    await page.waitForTimeout(50);
    await page.evaluate(() => {
      const pre = document.querySelector("#async-el-pre pre.language-mermaid");
      if (!pre) throw new Error("Missing #async-el-pre pre.language-mermaid");
      const wrap = document.createElement("div");
      wrap.className = "mermaid";
      wrap.innerHTML = [
        '<svg id="mermaid-rv-async" viewBox="0 0 1280 300" style="max-width: 1280px;" width="100%" role="img" aria-label="Async Flow">',
        '<style>#mermaid-rv-async .a-box { fill: #d4f3df; stroke: #137a3a; stroke-width: 2px; } #mermaid-rv-async .a-lbl { font-size: 16px; color: #0f172a; display:flex; align-items:center; justify-content:center; width:100%; height:100%; }</style>',
        '<g class="node default" id="flowchart-AsyncA-0"><rect class="a-box" x="40" y="90" width="320" height="120" rx="10"></rect><foreignObject x="56" y="110" width="288" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="a-lbl"><strong>Async Swap A</strong></div></foreignObject></g>',
        '<line x1="360" y1="150" x2="480" y2="150" stroke="#475569" stroke-width="2"></line>',
        '<g class="node default" id="flowchart-AsyncB-1"><rect class="a-box" x="480" y="90" width="320" height="120" rx="10"></rect><foreignObject x="496" y="110" width="288" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="a-lbl"><strong>Mermaid Render B</strong></div></foreignObject></g>',
        '<line x1="800" y1="150" x2="920" y2="150" stroke="#475569" stroke-width="2"></line>',
        '<g class="node default" id="flowchart-AsyncC-2"><rect class="a-box" x="920" y="90" width="320" height="120" rx="10"></rect><foreignObject x="936" y="110" width="288" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="a-lbl"><strong>Fullscreen Ready C</strong></div></foreignObject></g>',
        "</svg>",
      ].join("");
      pre.parentNode.replaceChild(wrap, pre);
    });
    await page.waitForTimeout(80);
    await flushFrames(page, 6);

    const asyncAfter = await page.evaluate(() => {
      const host = document.getElementById("async-el-pre");
      const sizer = document.getElementById("preview-sizer");
      const pill = host.querySelector(".rmd-hover-actions");
      if (!pill) return null;
      const hr = host.getBoundingClientRect();
      const sr = sizer.getBoundingClientRect();
      const pcs = window.getComputedStyle(pill);
      return {
        hasHostClass: host.classList.contains("rmd-media-host"),
        centerDelta: Number(Math.abs(hr.left + hr.width / 2 - (sr.left + sr.width / 2)).toFixed(2)),
        hostW: Math.round(hr.width),
        proseW: Math.round(sr.width),
        restOpacity: pcs.opacity,
        top: pcs.top,
        right: pcs.right,
      };
    });
    assert.ok(asyncAfter && asyncAfter.hasHostClass, "QC-17B: async swap did not mount .rmd-media-host");
    assert.equal(asyncAfter.centerDelta, 0, "QC-17B: async Mermaid not symmetrically centered: " + JSON.stringify(asyncAfter));
    assert.ok(asyncAfter.hostW > asyncAfter.proseW, "QC-17B: async Mermaid did not break out");
    assert.equal(asyncAfter.restOpacity, "0", "QC-17B: async [ ⤢ ] pill should be opacity 0 at rest");
    await page.locator("#async-el-pre").scrollIntoViewIfNeeded();
    await page.locator("#async-el-pre").hover();
    await page.waitForTimeout(180);
    await page.locator("#async-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 3);
    assert.equal(await page.locator(".rmd-mermaid-modal #mermaid-rv-async").count(), 1, "QC-17B: async Mermaid modal missing #mermaid-rv-async");
    assert.equal(await page.locator(".rmd-mermaid-modal svg.svg-icon").count(), 0, "QC-17B BD-P6-01: modal hijacked .svg-icon!");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    checks.push({ id: "QC-17B-RV-ASYNC-SWAP", asyncBefore, asyncAfter, status: "PASS" });

    // 3. QC-17C: Nested `.callout .mermaid` stays contained + [ ⤢ ] opens modal
    await page.locator("#callout-el-pre").scrollIntoViewIfNeeded();
    await page.locator("#callout-el-pre").hover();
    await page.waitForTimeout(180);
    await flushFrames(page, 3);
    const calloutMetrics = await page.evaluate(() => {
      const host = document.getElementById("callout-el-pre");
      const callout = document.getElementById("nested-callout");
      const pill = host.querySelector(".rmd-hover-actions");
      if (!pill) return null;
      const hr = host.getBoundingClientRect();
      const cr = callout.getBoundingClientRect();
      const hcs = window.getComputedStyle(host);
      const pcs = window.getComputedStyle(pill);
      return {
        marginLeft: hcs.marginLeft,
        hasBreakout: host.classList.contains("rmd-breakout-active"),
        containedInCallout: hr.left >= cr.left - 1 && hr.right <= cr.right + 1,
        hoverOpacity: pcs.opacity,
      };
    });
    assert.ok(calloutMetrics, "QC-17C: nested Callout Mermaid missing [ ⤢ ] pill");
    assert.equal(calloutMetrics.marginLeft, "0px", "QC-17C: nested Callout Mermaid broke out (marginLeft != 0px)");
    assert.equal(calloutMetrics.hasBreakout, false, "QC-17C: nested Callout Mermaid must not have .rmd-breakout-active");
    assert.equal(calloutMetrics.containedInCallout, true, "QC-17C: nested Callout Mermaid escaped Callout bounds");
    assert.equal(calloutMetrics.hoverOpacity, "1", "QC-17C: nested Callout [ ⤢ ] pill did not reveal on hover");

    const cropCallout = path.join(outDir, "qc-17-callout-mermaid-hover.png");
    await captureDenseCrop(page, "#nested-callout", cropCallout, 20);
    mirrorArtifactCopy(cropCallout);

    await page.locator("#callout-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 3);
    assert.equal(await page.locator(".rmd-mermaid-modal #mermaid-callout-1").count(), 1, "QC-17C: Callout Mermaid failed to open DiagramZoomModal");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);
    checks.push({ id: "QC-17C-CALLOUT-NESTED", calloutMetrics, status: "PASS" });

    // 4. QC-17F: Phase 5 Review Mode Mermaid node click annotation on real `.el-pre > .mermaid > svg`
    await page.locator("#rv-mermaid-sync-el-pre").scrollIntoViewIfNeeded();
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-pill-btn").click();
    await flushFrames(page, 3);
    await page.locator("#flowchart-WideMediaPipeline-1").click();
    await page.waitForTimeout(100);
    await flushFrames(page, 3);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 0, "QC-17F: zoom modal opened prematurely in Review Mode");
    const reviewBubble = await page.evaluate(() => {
      const b = document.querySelector(".rmd-ann-bubble");
      if (!b) return null;
      return {
        intentCount: b.querySelectorAll("button.rmd-ann-intent-btn").length,
        hasZoomBtn: Boolean(b.querySelector("button.rmd-ann-zoom-btn")),
      };
    });
    assert.ok(reviewBubble && reviewBubble.intentCount === 6 && reviewBubble.hasZoomBtn, "QC-17F: Review Mode Mermaid bubble missing/killed on real .mermaid svg");

    const rvReviewBox = await page.locator("#rv-mermaid-sync-el-pre").boundingBox();
    const cropReview = path.join(outDir, "qc-17-rv-real-mermaid-review-bubble.png");
    await captureDenseCrop(page, rvReviewBox, cropReview, 52);
    mirrorArtifactCopy(cropReview);

    await page.locator(".rmd-ann-bubble button.rmd-ann-zoom-btn").click();
    await flushFrames(page, 2);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 1, "QC-17F: bubble ⤢ 放大 failed on real .mermaid");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    await page.locator("#flowchart-WideMediaPipeline-1").click();
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-bubble button.rmd-ann-intent-btn").nth(3).click();
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-popover textarea").fill("补充说明异步 MutationObserver 断开时机。");
    await page.locator(".rmd-ann-popover textarea").press("Control+Enter");
    await page.waitForTimeout(50);
    await flushFrames(page, 4);

    const annVerify = await page.evaluate(
      ({ notePath, sidecarPath }) => ({
        noteWrites: window.__rmdVaultWrites.filter((w) => w.path === notePath).length,
        sidecar: window.__rmdVaultFiles[sidecarPath] || "",
        nodeMarked: document.querySelector("#flowchart-WideMediaPipeline-1").classList.contains("rmd-ann-mermaid-node-marked"),
      }),
      { notePath: NOTE_PATH, sidecarPath: SIDECAR_PATH }
    );
    assert.equal(annVerify.noteWrites, 0, "QC-17F REDLINE R1: wrote to <note>.md!");
    assert.ok(annVerify.sidecar.includes("WideMediaPipeline"), "QC-17F: sidecar missing Mermaid node label");
    assert.equal(annVerify.nodeMarked, true, "QC-17F: node missing .rmd-ann-mermaid-node-marked");
    checks.push({ id: "QC-17F-REVIEW-REAL-MERMAID", reviewBubble, nodeMarked: annVerify.nodeMarked, status: "PASS" });

    assert.equal(consoleErrors.length, 0, "QC-17 RV console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "QC-17 RV page errors: " + pageErrors.join("; "));
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-17D: CM6 Live Preview `.cm-embed-block.cm-lang-mermaid` (Initial + Dynamic Mount)
  // -------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { showLp: true, showGutters: false }
    );

    const lpInitial = await page.evaluate(() => {
      const block = document.getElementById("lp-mermaid-1");
      const content = document.getElementById("lp-content");
      const pill = block.querySelector(".rmd-hover-actions");
      const editBtn = block.querySelector(".edit-block-button");
      if (!pill || !editBtn) return null;
      const br = block.getBoundingClientRect();
      const cr = content.getBoundingClientRect();
      return {
        hasHostClass: block.classList.contains("rmd-media-host"),
        centerDelta: Number(Math.abs(br.left + br.width / 2 - (cr.left + cr.width / 2)).toFixed(2)),
        hostW: Math.round(br.width),
        proseW: Math.round(cr.width),
        restOpacity: window.getComputedStyle(pill).opacity,
      };
    });
    assert.ok(lpInitial && lpInitial.hasHostClass, "QC-17D: #lp-mermaid-1 missing .rmd-media-host");
    assert.equal(lpInitial.centerDelta, 0, "QC-17D: LP initial Mermaid not centered: " + JSON.stringify(lpInitial));
    assert.ok(lpInitial.hostW > lpInitial.proseW, "QC-17D: LP initial Mermaid did not break out");
    assert.equal(lpInitial.restOpacity, "0", "QC-17D: LP [ ⤢ ] pill should be opacity 0 at rest");

    await page.locator("#lp-mermaid-1").hover();
    await page.waitForTimeout(180);
    await flushFrames(page, 3);
    const lpHoverCheck = await page.evaluate(() => {
      const pill = document.querySelector("#lp-mermaid-1 .rmd-hover-actions");
      const editBtn = document.querySelector("#lp-mermaid-1 .edit-block-button");
      const pr = pill.getBoundingClientRect();
      const er = editBtn.getBoundingClientRect();
      return {
        opacity: window.getComputedStyle(pill).opacity,
        pillRect: { left: pr.left, right: pr.right, top: pr.top, bottom: pr.bottom },
        editRect: { left: er.left, right: er.right, top: er.top, bottom: er.bottom },
        gapPx: Number((er.left - pr.right).toFixed(1)),
      };
    });
    assert.equal(lpHoverCheck.opacity, "1", "QC-17D: LP [ ⤢ ] pill did not reveal on hover");
    assert.equal(rectsOverlap(lpHoverCheck.pillRect, lpHoverCheck.editRect), false, "QC-17D: [ ⤢ ] overlaps CM6 .edit-block-button: " + JSON.stringify(lpHoverCheck));

    const cropLpHover = path.join(outDir, "qc-17-lp-mermaid-hover-pill.png");
    await captureDenseCrop(page, "#lp-mermaid-1", cropLpHover, 28);
    mirrorArtifactCopy(cropLpHover);

    await page.locator("#lp-mermaid-1 .rmd-btn-expand").click();
    await flushFrames(page, 3);
    const lpClickResult = await page.evaluate(() => ({
      modalOpen: document.querySelectorAll(".rmd-mermaid-modal #mermaid-lp-1").length === 1,
      hijackedIcon: document.querySelectorAll(".rmd-mermaid-modal svg.svg-icon").length,
      cm6EnteredSourceEdit: window.__rmdCm6EnteredSourceEdit,
    }));
    assert.equal(lpClickResult.modalOpen, true, "QC-17D: LP initial [ ⤢ ] did not open DiagramZoomModal with #mermaid-lp-1");
    assert.equal(lpClickResult.hijackedIcon, 0, "QC-17D BD-P6-01: modal hijacked .edit-block-button svg.svg-icon!");
    assert.equal(lpClickResult.cm6EnteredSourceEdit, false, "QC-17D: clicking [ ⤢ ] leaked to CM6 source edit mode!");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    // Dynamic virtualized mount after attachPane
    await page.evaluate(() => {
      const content = document.getElementById("lp-content");
      const wrap = document.createElement("div");
      wrap.className = "cm-embed-block markdown-rendered cm-lang-mermaid";
      wrap.id = "lp-mermaid-dynamic";
      wrap.innerHTML = [
        '<div class="edit-block-button" aria-label="Edit this block"><svg class="svg-icon lucide-code-2" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 16 4-4-4-4"></path><path d="m6 8-4 4 4 4"></path><path d="m14.5 4-5 16"></path></svg></div>',
        '<div class="mermaid"><svg id="mermaid-lp-dyn" viewBox="0 0 1240 280" style="max-width: 1240px;" width="100%" role="img" aria-label="Dynamic LP">',
        '<style>#mermaid-lp-dyn .d-box { fill: #ffe5c2; stroke: #9a5200; stroke-width: 2px; } #mermaid-lp-dyn .d-lbl { font-size: 16px; color: #111; display:flex; align-items:center; justify-content:center; width:100%; height:100%; }</style>',
        '<g class="node default" id="flowchart-Dyn1-0"><rect class="d-box" x="40" y="80" width="440" height="120" rx="10"></rect><foreignObject x="60" y="100" width="400" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="d-lbl"><strong>Dynamic Virtualized Mount</strong></div></foreignObject></g>',
        '<line x1="480" y1="140" x2="640" y2="140" stroke="#475569" stroke-width="2"></line>',
        '<g class="node default" id="flowchart-Dyn2-1"><rect class="d-box" x="640" y="80" width="440" height="120" rx="10"></rect><foreignObject x="660" y="100" width="400" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="d-lbl"><strong>Auto-Enhanced [ ⤢ ]</strong></div></foreignObject></g>',
        "</svg></div>",
      ].join("");
      wrap.addEventListener("click", () => {
        window.__rmdCm6EnteredSourceEdit = true;
        window.__rmdCm6SourceEditClicks += 1;
      });
      content.appendChild(wrap);
    });
    await page.waitForTimeout(80);
    await flushFrames(page, 6);

    const lpDyn = await page.evaluate(() => {
      const block = document.getElementById("lp-mermaid-dynamic");
      const content = document.getElementById("lp-content");
      const pill = block.querySelector(".rmd-hover-actions");
      if (!pill) return null;
      const br = block.getBoundingClientRect();
      const cr = content.getBoundingClientRect();
      return {
        hasHostClass: block.classList.contains("rmd-media-host"),
        centerDelta: Number(Math.abs(br.left + br.width / 2 - (cr.left + cr.width / 2)).toFixed(2)),
        hostW: Math.round(br.width),
        proseW: Math.round(cr.width),
        restOpacity: window.getComputedStyle(pill).opacity,
      };
    });
    assert.ok(lpDyn && lpDyn.hasHostClass, "QC-17D: dynamic LP embed missing .rmd-media-host");
    assert.equal(lpDyn.centerDelta, 0, "QC-17D: dynamic LP embed not symmetrically centered: " + JSON.stringify(lpDyn));
    assert.ok(lpDyn.hostW > lpDyn.proseW, "QC-17D: dynamic LP embed did not break out");
    assert.equal(lpDyn.restOpacity, "0", "QC-17D: dynamic LP [ ⤢ ] pill should be opacity 0 at rest");

    await page.locator("#lp-mermaid-dynamic").scrollIntoViewIfNeeded();
    await page.locator("#lp-mermaid-dynamic").hover();
    await page.waitForTimeout(180);
    const lpDynOverlap = await page.evaluate(() => {
      const pill = document.querySelector("#lp-mermaid-dynamic .rmd-hover-actions");
      const editBtn = document.querySelector("#lp-mermaid-dynamic .edit-block-button");
      const pr = pill.getBoundingClientRect();
      const er = editBtn.getBoundingClientRect();
      return { opacity: window.getComputedStyle(pill).opacity, pr: { left: pr.left, right: pr.right, top: pr.top, bottom: pr.bottom }, er: { left: er.left, right: er.right, top: er.top, bottom: er.bottom } };
    });
    assert.equal(lpDynOverlap.opacity, "1", "QC-17D: dynamic LP [ ⤢ ] pill did not reveal on hover");
    assert.equal(rectsOverlap(lpDynOverlap.pr, lpDynOverlap.er), false, "QC-17D: dynamic LP [ ⤢ ] overlaps .edit-block-button");

    await page.locator("#lp-mermaid-dynamic .rmd-btn-expand").click();
    await flushFrames(page, 3);
    assert.equal(await page.locator(".rmd-mermaid-modal #mermaid-lp-dyn").count(), 1, "QC-17D: dynamic LP [ ⤢ ] did not open modal with #mermaid-lp-dyn");
    assert.equal(await page.locator(".rmd-mermaid-modal svg.svg-icon").count(), 0, "QC-17D BD-P6-01: dynamic modal hijacked .svg-icon!");
    assert.equal(await page.evaluate(() => window.__rmdCm6EnteredSourceEdit), false, "QC-17D: dynamic LP [ ⤢ ] leaked to CM6 source edit mode!");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    // Sanity check spy: clicking non-pill area DOES trigger CM6 source edit
    await page.locator("#flowchart-LPStart-0").click();
    assert.equal(await page.evaluate(() => window.__rmdCm6EnteredSourceEdit), true, "QC-17D: spy verification failed");

    assert.equal(consoleErrors.length, 0, "QC-17 LP console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "QC-17 LP page errors: " + pageErrors.join("; "));
    checks.push({ id: "QC-17D-LP-INITIAL-AND-DYNAMIC", lpInitial, lpHoverCheck, lpDyn, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-17E: Dark Modal, E-Ink Modal + Print Hide + Mobile Seam Lock #1 + Decoupled Setting
  // -------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"]
    );
    await page.locator("#rv-mermaid-sync-el-pre").hover();
    await page.waitForTimeout(160);
    await page.locator("#rv-mermaid-sync-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 4);
    const modalStatsDark = await verifyModalInteractions(page, { width: 1440, height: 900 }, "QC-17E-DARK");
    const modalShotDark = path.join(outDir, "qc-17-diagram-zoom-modal-dark.png");
    await page.screenshot({ path: modalShotDark, fullPage: false });
    mirrorArtifactCopy(modalShotDark);
    await page.keyboard.press("Escape");
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-17E-MODAL-DARK", modalStatsDark, status: "PASS" });
    await context.close();
  }

  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-EINK-LANDSCAPE"],
      {
        device: { einkHighContrastMode: "on", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: null },
      }
    );
    // Confirm hover pill is intentionally hidden on E-Ink (zero hover clutter), then tap SVG directly to open modal
    const einkHoverDisplay = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".rmd-hover-actions")).map((el) => window.getComputedStyle(el).display)
    );
    assert.ok(einkHoverDisplay.length >= 2 && einkHoverDisplay.every((d) => d === "none"), "QC-17E E-Ink: hover pills should be display: none");
    await page.locator("#mermaid-rv-1").click();
    await flushFrames(page, 4);
    const einkModal = await page.evaluate(() => {
      const m = document.querySelector(".rmd-mermaid-modal");
      const stage = document.querySelector(".rmd-mermaid-stage");
      const mcs = window.getComputedStyle(m);
      const scs = window.getComputedStyle(stage);
      return {
        bg: mcs.backgroundColor,
        color: mcs.color,
        boxShadow: mcs.boxShadow,
        transitionDuration: mcs.transitionDuration,
        borderW: mcs.borderTopWidth,
        stageBg: scs.backgroundColor,
      };
    });
    assert.equal(einkModal.bg, "rgb(255, 255, 255)", "QC-17E E-Ink modal bg must be #ffffff");
    assert.equal(einkModal.boxShadow, "none", "QC-17E E-Ink modal boxShadow must be none");
    assert.equal(einkModal.transitionDuration, "0s", "QC-17E E-Ink transitionDuration must be 0s");
    const modalStatsEink = await verifyModalInteractions(page, { width: 1024, height: 768 }, "QC-17E-EINK");
    const modalShotEink = path.join(outDir, "qc-17-diagram-zoom-modal-eink.png");
    await page.screenshot({ path: modalShotEink, fullPage: false });
    mirrorArtifactCopy(modalShotEink);
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-17E-EINK-MODAL", einkHoverDisplay, einkModal, modalStatsEink, status: "PASS" });
    await context.close();
  }

  // Print hides .rmd-hover-actions independently of E-Ink (starts inline-flex in Light theme -> none in Print)
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );
    const beforePrintDisplay = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".rmd-hover-actions")).map((el) => window.getComputedStyle(el).display)
    );
    assert.ok(beforePrintDisplay.length >= 2 && beforePrintDisplay.every((d) => d !== "none"), "QC-17E Print pre-check: expected visible-capable pills in Light screen mode");
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.body.classList.add("print"));
    await flushFrames(page, 3);
    const printPillDisplay = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".rmd-hover-actions")).map((el) => window.getComputedStyle(el).display)
    );
    assert.ok(printPillDisplay.length >= 2 && printPillDisplay.every((d) => d === "none"), "QC-17E Print: .rmd-hover-actions must be display: none: " + JSON.stringify(printPillDisplay));
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-17E-PRINT-HIDE", beforePrintDisplay, printPillDisplay, status: "PASS" });
    await context.close();
  }

  // Mobile Seam Lock #1 check + enableWideMermaidBreakout: false decoupling
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-MOBILE"]
    );
    await page.locator("#rv-mermaid-sync-el-pre").hover();
    await page.waitForTimeout(180);
    await page.locator("#rv-mermaid-sync-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 3);
    const mobileBox = await page.locator(".rmd-mermaid-modal").boundingBox();
    assert.ok(mobileBox && mobileBox.width <= 367, "QC-17E Mobile Seam Lock #1 failed: " + (mobileBox && mobileBox.width));
    await page.keyboard.press("Escape");
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-17E-MOBILE-MODAL", modalW: Math.round(mobileBox.width), status: "PASS" });
    await context.close();
  }

  {
    const { context, page, consoleErrors, pageErrors } = await openPhase6Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { settings: { enableWideMermaidBreakout: false, enableTableFullscreenModal: true } }
    );
    const decoupled = await page.evaluate(() => {
      const host = document.getElementById("rv-mermaid-sync-el-pre");
      return {
        hasBreakout: host.classList.contains("rmd-breakout-active"),
        hasExpandBtn: Boolean(host.querySelector(".rmd-btn-expand")),
      };
    });
    assert.equal(decoupled.hasBreakout, false, "QC-17E: breakout should stay off when enableWideMermaidBreakout=false");
    assert.equal(decoupled.hasExpandBtn, true, "QC-17E: [ ⤢ ] must still work when enableWideMermaidBreakout=false");
    await page.locator("#rv-mermaid-sync-el-pre").hover();
    await page.waitForTimeout(160);
    await page.locator("#rv-mermaid-sync-el-pre .rmd-btn-expand").click();
    await flushFrames(page, 2);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 1, "QC-17E: modal failed when breakout disabled");
    await page.keyboard.press("Escape");
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-17E-DECOUPLED-SETTING", decoupled, status: "PASS" });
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
      const results = await runPhase6MermaidVisual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-6-mermaid-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase6-mermaid-visual] FAILED:", err);
    process.exit(1);
  });
}
