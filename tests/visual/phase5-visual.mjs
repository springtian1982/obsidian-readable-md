/**
 * Phase 5 Visual & End-to-End AI Annotation Verification Suite (A1–A4 / QC-15 & QC-16)
 * Executes REAL compiled CJS `main.js` + `styles.css` in headless Chromium:
 *   - QC-15A: Pure Reading zero-interference default (reviewMode=false, 0 bubbles, Mermaid zoom works)
 *   - QC-15B: Review Mode 6-intent bubble, mousedown selection preserve, prose <mark>,
 *             table cell class-only marker (0 text pollution + T6 sort + T7 resizer coexistence)
 *   - QC-15C: Mermaid <g class="node"> click intercept + secondary `⤢ 放大` -> DiagramZoomModal
 *   - QC-16A: Desktop 320px flex drawer + wide table/Mermaid re-centering (1440px Light, 4K Light, 1440px Dark),
 *             storage badge (sidecar vs notesync-mirror), D-012 `[ 复制 AI 指令 ]`, filter chips,
 *             inline edit, bidirectional scroll & .rmd-ann-pulse, two-step clear deleting .annotations.md,
 *             0 writes to <note>.md, *.annotations.md self-annotation guard,
 *             CM6 LP editor-menu + QuickAnnotationModal (ANN-2 1-indexed L9, 0 LP bubbles)
 *   - QC-16B: Responsive <900px overlay (768px & 390px), E-Ink L-049 pastel+#000000+2px border (all 6 intents),
 *             Print hide all UI + transparent/borderless <mark>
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
const PHASE5_HTML_PATH = path.join(__dirname, "fixtures", "phase5-annotations.html");
const PHASE5_URL = pathToFileURL(PHASE5_HTML_PATH).href;
const BUILT_JS_PATH = path.join(ROOT, "main.js");
const BUILT_CSS_PATH = path.join(ROOT, "styles.css");
const DEFAULT_OUT_DIR = process.env.RMD_VISUAL_OUT_DIR
  ? path.resolve(process.env.RMD_VISUAL_OUT_DIR)
  : path.join(__dirname, "artifacts");

const NOTE_PATH = "notes/Phase5-AI审阅批注验收.md";
const SIDECAR_PATH = "notes/Phase5-AI审阅批注验收.annotations.md";
const ARTIFACT_COPY_DIR = path.join(
  "/home/springtian/.gemini/antigravity/brain/dfd5ef53-99b0-4132-b342-d8655a25cc42",
  "phase5-screenshots"
);

// Matches src/annotation/storage.ts encodeFallbackAnnotationFilename verbatim
function fnv1aHex8(input) {
  const encoded = encodeURIComponent(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < encoded.length; i++) {
    let byte;
    if (encoded.charAt(i) === "%" && i + 2 < encoded.length) {
      byte = parseInt(encoded.slice(i + 1, i + 3), 16);
      i += 2;
    } else {
      byte = encoded.charCodeAt(i);
    }
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  }
  return ("00000000" + hash.toString(16)).slice(-8);
}

function buildPluginDirPath(configDir, notePath) {
  const norm = notePath.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
  const hash = fnv1aHex8(norm);
  let slug = norm
    .replace(/\.md$/i, "")
    .replace(/\//g, "__")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/[. ]+$/g, "");
  if (slug.length > 96) slug = slug.slice(0, 96).replace(/[. ]+$/g, "");
  if (!slug) slug = "note";
  return configDir + "/plugins/readable-md/annotations/" + slug + "--" + hash + ".annotations.md";
}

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
      window.__rmdClipboardWrites = [];
      window.__rmdVaultWrites = [];
      window.__rmdVaultRemoves = [];
      window.__rmdVaultFiles = window.__rmdInitialVaultFiles || {};
      window.__rmdVaultDirs = new Set();

      if (navigator.clipboard) {
        try {
          Object.defineProperty(navigator.clipboard, "writeText", {
            configurable: true,
            value: async function (text) {
              window.__rmdClipboardWrites.push(String(text));
            },
          });
        } catch (_) {
          navigator.clipboard.writeText = async function (text) {
            window.__rmdClipboardWrites.push(String(text));
          };
        }
      } else {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async function (text) {
              window.__rmdClipboardWrites.push(String(text));
            },
          },
        });
      }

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
          this.editor = window.__rmdFakeEditor || null;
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
          const item = {
            title: "",
            icon: "",
            onClickCb: null,
            setTitle(t) { this.title = t; return this; },
            setIcon(i) { this.icon = i; return this; },
            onClick(fn) { this.onClickCb = fn; return this; },
            setSection() { return this; },
          };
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
          if (!Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, np)) {
            throw new Error("ENOENT: " + np);
          }
          return window.__rmdVaultFiles[np];
        },
        async write(p, data) {
          const np = normalizeP(p);
          window.__rmdVaultFiles[np] = String(data);
          window.__rmdVaultWrites.push({ path: np, data: String(data) });
        },
        async mkdir(p) {
          window.__rmdVaultDirs.add(normalizeP(p));
        },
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
        appId: "visual-phase5-vault",
        vault: {
          configDir: window.__rmdConfigDir || ".obsidian",
          adapter,
          getName: () => "visual-phase5-vault",
          getAbstractFileByPath(p) {
            const np = normalizeP(p);
            return Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, np) ? makeTFile(np) : null;
          },
          async read(file) {
            const p = typeof file === "string" ? file : file.path;
            return adapter.read(p);
          },
          async cachedRead(file) {
            const p = typeof file === "string" ? file : file.path;
            return adapter.read(p);
          },
        },
        loadLocalStorage(k) { return Object.prototype.hasOwnProperty.call(window.__rmdLocalStore, k) ? window.__rmdLocalStore[k] : null; },
        saveLocalStorage(k, v) { if (v === null) delete window.__rmdLocalStore[k]; else window.__rmdLocalStore[k] = v; },
        workspace: {
          iterateAllLeaves(cb) {
            for (const view of buildActiveViews()) {
              cb({ view });
            }
          },
          getActiveViewOfType(Type) {
            const views = buildActiveViews();
            if (!views.length) return null;
            return views[0] instanceof Type ? views[0] : null;
          },
          getActiveFile() {
            return makeTFile(window.__rmdActiveNotePath || "${NOTE_PATH}");
          },
          on(name, cb) {
            if (!window.__rmdWorkspaceCallbacks[name]) window.__rmdWorkspaceCallbacks[name] = [];
            window.__rmdWorkspaceCallbacks[name].push(cb);
            return {
              off() {
                window.__rmdWorkspaceCallbacks[name] = (window.__rmdWorkspaceCallbacks[name] || []).filter((fn) => fn !== cb);
              },
            };
          },
          trigger(name, ...args) {
            const cbs = window.__rmdWorkspaceCallbacks[name] || [];
            for (const cb of cbs) cb(...args);
          },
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

async function openPhase5Page(browser, profile, opts = {}) {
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

  await page.goto(PHASE5_URL, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ path: BUILT_CSS_PATH });

  await page.evaluate(
    ({
      themeName,
      eink,
      printClass,
      showLp,
      initialSettings,
      initialDevice,
      notePath,
      extraVaultFiles,
      configDir,
      fakeEditor,
    }) => {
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
      window.__rmdActiveNotePath = notePath;
      const files = {};
      files[notePath] = window.__rmdPhase5SourceText;
      if (extraVaultFiles) {
        Object.keys(extraVaultFiles).forEach((k) => {
          files[k] = extraVaultFiles[k];
        });
      }
      window.__rmdInitialVaultFiles = files;
      window.__rmdConfigDir = configDir || ".obsidian";
      window.__rmdInitialSettings = initialSettings || {};
      window.__rmdInitialDevice = initialDevice || null;
      if (fakeEditor) {
        window.__rmdFakeEditor = {
          getSelection: () => fakeEditor.selection,
          getCursor: (which) => (which === "from" ? fakeEditor.from : fakeEditor.to),
          getValue: () => fakeEditor.value || window.__rmdPhase5SourceText,
        };
      }
      const headerTitle = document.getElementById("reading-header-title");
      if (headerTitle) {
        const parts = notePath.split("/");
        headerTitle.textContent = parts[parts.length - 1];
      }
    },
    {
      themeName: opts.theme || profile.theme || "theme-light",
      eink: Boolean(opts.eink || profile.eink),
      printClass: Boolean(opts.printClass || profile.printClass),
      showLp: Boolean(opts.showLp),
      initialSettings: opts.settings || {},
      initialDevice: opts.device || null,
      notePath: opts.notePath || NOTE_PATH,
      extraVaultFiles: opts.extraVaultFiles || null,
      configDir: opts.configDir || ".obsidian",
      fakeEditor: opts.fakeEditor || null,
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
    const sectionMap = window.__rmdPhase5SectionMap || {};
    const ctx = {
      docId: "phase5-fixture",
      sourcePath: window.__rmdActiveNotePath,
      frontmatter: null,
      addChild(child) {
        if (child && typeof child.onload === "function") child.onload();
      },
      getSectionInfo(el) {
        const key = el && el.getAttribute ? el.getAttribute("data-rmd-section") : null;
        if (key && sectionMap[key]) {
          return {
            text: window.__rmdPhase5SourceText,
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

  await page.waitForTimeout(60);
  await flushFrames(page, 6);
  return { context, page, consoleErrors, pageErrors };
}

async function selectSubText(page, selector, substr) {
  const rect = await page.evaluate(
    ({ sel, sub }) => {
      const el = document.querySelector(sel);
      if (!el) throw new Error("selectSubText: element not found: " + sel);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const idx = node.textContent.indexOf(sub);
        if (idx >= 0) {
          const range = document.createRange();
          range.setStart(node, idx);
          range.setEnd(node, idx + sub.length);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          const r = range.getBoundingClientRect();
          el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, clientX: r.left + 8, clientY: r.top + 8 }));
          return { x: r.left, y: r.top, width: r.width, height: r.height, text: selection.toString() };
        }
      }
      throw new Error("selectSubText: substring not found: " + sub + " in " + sel);
    },
    { sel: selector, sub: substr }
  );
  await page.waitForTimeout(100);
  await flushFrames(page, 2);
  return rect;
}

const SEEDED_SIDECAR = [
  "# AI 审阅批注清单",
  "",
  "> **目标文档**: `" + NOTE_PATH + "`",
  "> **执行指令**: 请按以下清单从上到下逐条修订目标文档（保留未提及内容不变）；`QUESTION` 项请先给出简明回复与建议方案。",
  "",
  "## 1. [MODIFY · 修改] L9 · §一、核心引擎与排版参数 > 1.1 分位数采样与表头策略",
  "> P85 分位数估算 CJK 列宽",
  "",
  "明确写出 4K 屏下默认 1440px 与无上限模式的切换路径。",
  "",
  "## 2. [ELABORATE · 细化] L14 · §一、核心引擎与排版参数 > 1.1 分位数采样与表头策略 · 表格(行: `MOD-02`, 列: `核心职责说明`)",
  "> 4K 整数像素对称扩展并保持中心轴共线",
  "",
  "补充 `deltaPx = Math.floor(...)` 示例数值。",
  "",
  "## 3. [QUESTION · 提问] L21-L25 · §二、架构流程图（Mermaid 节点批注） · Mermaid(节点: `BreakoutLayoutManager`)",
  "> BreakoutLayoutManager",
  "",
  "确认抽屉打开触发重居中时是否包含 Mermaid 宽图？",
].join("\n");

export async function runPhase5Visual(browser, outDir = DEFAULT_OUT_DIR) {
  fs.mkdirSync(outDir, { recursive: true });
  const checks = [];

  // -------------------------------------------------------------------------
  // QC-15A/B/C + QC-16A (Light Desktop: full interactive lifecycle)
  // -------------------------------------------------------------------------
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"]
    );

    // 1. QC-15A: Pure Reading Zero-Interference Default
    const pillCheck = await page.evaluate(() => {
      const pill = document.querySelector(".rmd-ann-pill");
      if (!pill) return null;
      const cs = window.getComputedStyle(pill);
      const r = pill.getBoundingClientRect();
      return {
        text: pill.textContent.trim(),
        zIndex: cs.zIndex,
        display: cs.display,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      };
    });
    assert.ok(pillCheck && pillCheck.display !== "none", "QC-15A: .rmd-ann-pill missing or hidden");
    assert.equal(pillCheck.zIndex, "7", "QC-15A: .rmd-ann-pill z-index must be 7");

    await selectSubText(page, "#p-sizing", "P85 分位数估算 CJK 列宽");
    const bubblesOffProse = await page.locator(".rmd-ann-bubble, .rmd-ann-popover").count();
    assert.equal(bubblesOffProse, 0, "QC-15A: bubble popped while reviewMode=false on prose!");

    await selectSubText(page, "#rv-wide-table tbody tr:nth-child(2) td:nth-child(3)", "整数像素对称扩展");
    const bubblesOffCell = await page.locator(".rmd-ann-bubble, .rmd-ann-popover").count();
    assert.equal(bubblesOffCell, 0, "QC-15A: bubble popped while reviewMode=false on table cell!");

    // Pure reading Mermaid click still opens M1 DiagramZoomModal
    await page.locator("#flowchart-SmartTableSizer-0").click();
    await flushFrames(page, 3);
    const zoomOpenPure = await page.locator(".rmd-mermaid-modal").count();
    assert.equal(zoomOpenPure, 1, "QC-15A: Mermaid click with reviewMode=false must open DiagramZoomModal");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    await page.evaluate(() => {
      window.getSelection().removeAllRanges();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    });
    await flushFrames(page, 2);
    const qc15aPath = path.join(outDir, "qc-15-pure-reading-pill.png");
    await page.screenshot({ path: qc15aPath, fullPage: false });
    mirrorArtifactCopy(qc15aPath);
    checks.push({ id: "QC-15A-PURE-READING", pillCheck, bubblesOffProse, bubblesOffCell, zoomOpenPure, status: "PASS" });

    // 2. QC-15B: Toggle Review Mode ON -> Prose + Table Cell Annotations + T6/T7 coexistence
    await page.locator(".rmd-ann-pill-btn").click();
    await flushFrames(page, 3);
    const reviewActive = await page.evaluate(() =>
      document.getElementById("reading-view").classList.contains("rmd-review-mode-active")
    );
    assert.equal(reviewActive, true, "QC-15B: clicking .rmd-ann-pill-btn did not activate Review Mode");

    // Prose selection bubble
    await selectSubText(page, "#p-sizing", "P85 分位数估算 CJK 列宽");
    const bubbleMetrics = await page.evaluate(() => {
      const bubble = document.querySelector(".rmd-ann-bubble");
      if (!bubble) return null;
      const cs = window.getComputedStyle(bubble);
      const btns = Array.from(bubble.querySelectorAll("button.rmd-ann-intent-btn"));
      const br = bubble.getBoundingClientRect();
      const rr = document.getElementById("reading-view").getBoundingClientRect();
      return {
        zIndex: cs.zIndex,
        buttonTexts: btns.map((b) => b.textContent.trim()),
        count: btns.length,
        clampedInHost: br.left >= rr.left && br.right <= rr.right + 1,
      };
    });
    assert.ok(bubbleMetrics && bubbleMetrics.count === 6, "QC-15B: expected 6-intent bubble");
    assert.equal(bubbleMetrics.zIndex, "9", "QC-15B: bubble z-index must be 9");
    assert.equal(bubbleMetrics.clampedInHost, true, "QC-15B: bubble escaped host bounds");

    // mousedown preserves selection
    const firstIntentBtn = page.locator(".rmd-ann-bubble button.rmd-ann-intent-btn").first();
    const boxBtn = await firstIntentBtn.boundingBox();
    await page.mouse.move(boxBtn.x + boxBtn.width / 2, boxBtn.y + boxBtn.height / 2);
    await page.mouse.down();
    const selAfterMouseDown = await page.evaluate(() => window.getSelection().toString());
    assert.ok(selAfterMouseDown.includes("P85 分位数估算"), "QC-15B: mousedown cleared text selection!");
    await page.mouse.up();
    await flushFrames(page, 2);

    // Popover open + save via Ctrl+Enter
    await page.locator(".rmd-ann-popover textarea").fill("补充说明 P90 与 P85 的对比指标与 4K 边界行为。");
    await page.locator(".rmd-ann-popover textarea").press("Control+Enter");
    await page.waitForTimeout(40);
    await flushFrames(page, 4);
    const proseMarks = await page.locator("mark.rmd-ann-mark").count();
    assert.ok(proseMarks >= 1, "QC-15B: expected <mark class='rmd-ann-mark'> on annotated prose");

    // Table cell annotation -> capture qc-15-review-bubble-table.png while bubble is visible
    const tableTextsBefore = await page.evaluate(() =>
      Array.from(document.querySelectorAll("#rv-wide-table th, #rv-wide-table td")).map((c) => c.textContent)
    );
    await selectSubText(page, "#rv-wide-table tbody tr:nth-child(2) td:nth-child(3)", "整数像素对称扩展");
    const qc15bPath = path.join(outDir, "qc-15-review-bubble-table.png");
    await captureDenseCrop(page, "#rv-wide-host", qc15bPath, 68);
    mirrorArtifactCopy(qc15bPath);

    await page.locator(".rmd-ann-bubble button.rmd-ann-intent-btn").nth(3).click(); // ELABORATE / 细化
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-popover textarea").fill("列出 2560px 与 3840px 下的 deltaPx 示例值。");
    await page.locator(".rmd-ann-popover textarea").press("Control+Enter");
    await page.waitForTimeout(40);
    await flushFrames(page, 4);

    const cellCheck = await page.evaluate((beforeTexts) => {
      const td = document.querySelector("#rv-wide-table tbody tr:nth-child(2) td:nth-child(3)");
      const afterTexts = Array.from(document.querySelectorAll("#rv-wide-table th, #rv-wide-table td")).map((c) => c.textContent);
      const resizers = document.querySelectorAll("#rv-wide-table .rmd-col-resizer").length;
      return {
        marked: td.classList.contains("rmd-ann-cell-marked"),
        allCellTextsIdentical: JSON.stringify(afterTexts) === JSON.stringify(beforeTexts),
        resizerCount: resizers,
      };
    }, tableTextsBefore);
    assert.equal(cellCheck.marked, true, "QC-15B: expected .rmd-ann-cell-marked on annotated td");
    assert.equal(cellCheck.allCellTextsIdentical, true, "QC-15B: table cell textContent polluted (affects TSV/sort)!");
    assert.ok(cellCheck.resizerCount >= 1, "QC-15B: expected T7 .rmd-col-resizer handles coexisting");

    // Verify T6 sort still works cleanly & restores order
    await page.locator("#rv-wide-table thead th").nth(5).click();
    await flushFrames(page, 2);
    const sortAsc = await page.locator("#rv-wide-table thead th").nth(5).getAttribute("aria-sort");
    assert.equal(sortAsc, "ascending", "QC-15B: T6 sort broken after table cell annotation!");
    await page.locator("#rv-wide-table thead th").nth(5).click(); // desc
    await page.locator("#rv-wide-table thead th").nth(5).click(); // none
    await flushFrames(page, 2);
    checks.push({ id: "QC-15B-PROSE-TABLE", bubbleMetrics, proseMarks, cellCheck, sortAsc, status: "PASS" });

    // 3. QC-15C: Mermaid <g class="node"> Intercept + `⤢ 放大`
    // Scroll Mermaid host into view BEFORE clicking so captureDenseCrop does not trigger closeBubble-on-scroll
    await page.locator("#rv-mermaid-host").scrollIntoViewIfNeeded();
    await flushFrames(page, 3);
    await page.locator("#flowchart-BreakoutLayoutManager-1").click();
    await flushFrames(page, 3);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 0, "QC-15C: zoom modal opened prematurely in Review Mode!");
    const mermaidBubble = await page.evaluate(() => {
      const b = document.querySelector(".rmd-ann-bubble");
      if (!b) return null;
      return {
        hasZoom: Boolean(b.querySelector("button.rmd-ann-zoom-btn")),
        intentCount: b.querySelectorAll("button.rmd-ann-intent-btn").length,
      };
    });
    assert.ok(mermaidBubble && mermaidBubble.hasZoom && mermaidBubble.intentCount === 6, "QC-15C: Mermaid bubble invalid");

    // Capture crop directly from boundingBox without calling scrollIntoViewIfNeeded
    const mermaidBox = await page.locator("#rv-mermaid-host").boundingBox();
    const qc15cPath = path.join(outDir, "qc-15-mermaid-node-bubble.png");
    await captureDenseCrop(page, mermaidBox, qc15cPath, 54);
    mirrorArtifactCopy(qc15cPath);

    // Click zoom button on bubble -> DiagramZoomModal opens
    await page.locator(".rmd-ann-bubble button.rmd-ann-zoom-btn").click();
    await flushFrames(page, 2);
    assert.equal(await page.locator(".rmd-mermaid-modal").count(), 1, "QC-15C: ⤢ 放大 did not open DiagramZoomModal");
    await page.keyboard.press("Escape");
    await flushFrames(page, 2);

    // Re-click node and save Mermaid annotation
    await page.locator("#flowchart-BreakoutLayoutManager-1").click();
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-bubble button.rmd-ann-intent-btn").nth(4).click(); // RESTRUCTURE
    await flushFrames(page, 2);
    await page.locator(".rmd-ann-popover textarea").fill("补充抽屉打开时的重新居中回流箭头。");
    await page.locator(".rmd-ann-popover textarea").press("Control+Enter");
    await page.waitForTimeout(40);
    await flushFrames(page, 4);
    checks.push({ id: "QC-15C-MERMAID-NODE", mermaidBubble, status: "PASS" });

    // 4. QC-16A: Desktop 320px Flex Drawer + Breakout Re-Centering + Light Screenshot
    await page.locator(".rmd-ann-pill-drawer-btn").click();
    await flushFrames(page, 6);

    const drawerMetrics = await page.evaluate(() => {
      const rv = document.getElementById("reading-view");
      const preview = document.getElementById("preview-pane");
      const sizer = document.getElementById("preview-sizer");
      const drawer = document.querySelector(".rmd-ann-drawer");
      const host = document.getElementById("rv-wide-host");
      const mHost = document.getElementById("rv-mermaid-host");
      const badge = document.querySelector(".rmd-ann-storage-badge");
      if (!drawer) return null;
      const dr = drawer.getBoundingClientRect();
      const pr = sizer.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const mr = mHost.getBoundingClientRect();
      const proseCenter = pr.left + pr.width / 2;
      return {
        openClass: rv.classList.contains("rmd-ann-drawer-open"),
        flexClass: rv.classList.contains("rmd-a-flex"),
        isOverlay: drawer.classList.contains("rmd-ann-drawer--overlay"),
        drawerW: Math.round(dr.width),
        previewW: Math.round(preview.getBoundingClientRect().width),
        tableCenterDiff: Number(Math.abs(hr.left + hr.width / 2 - proseCenter).toFixed(2)),
        mermaidCenterDiff: Number(Math.abs(mr.left + mr.width / 2 - proseCenter).toFixed(2)),
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        badgeText: badge ? badge.textContent.trim() : "",
        cardCount: document.querySelectorAll(".rmd-ann-card").length,
        pillDisplayWhileFlex: window.getComputedStyle(document.querySelector(".rmd-ann-pill")).display,
      };
    });
    assert.ok(drawerMetrics && drawerMetrics.openClass && drawerMetrics.flexClass, "QC-16A: drawer flex not active");
    assert.equal(drawerMetrics.isOverlay, false, "QC-16A: 1440px desktop drawer must be flex, not overlay");
    assert.ok(Math.abs(drawerMetrics.drawerW - 320) <= 2, "QC-16A: drawer width != 320px: " + drawerMetrics.drawerW);
    assert.ok(drawerMetrics.tableCenterDiff <= 1.0, "QC-16A: wide table not re-centered: diff=" + drawerMetrics.tableCenterDiff);
    assert.ok(drawerMetrics.mermaidCenterDiff <= 1.0, "QC-16A: Mermaid not re-centered: diff=" + drawerMetrics.mermaidCenterDiff);
    assert.ok(drawerMetrics.scrollWidth <= drawerMetrics.clientWidth, "QC-16A: page horizontal overflow!");
    assert.ok(drawerMetrics.badgeText.includes("同目录"), "QC-16A: expected sidecar badge, got " + drawerMetrics.badgeText);
    assert.equal(drawerMetrics.cardCount, 3, "QC-16A: expected 3 annotation cards");

    // Verify [ 复制 AI 指令 ] produces canonical D-012 output
    await page.locator(".rmd-ann-drawer button", { hasText: "复制 AI 指令" }).click();
    await flushFrames(page, 2);
    const copiedPrompt = await page.evaluate(
      () => window.__rmdClipboardWrites[window.__rmdClipboardWrites.length - 1] || ""
    );
    assert.ok(copiedPrompt.includes("目标文档"), "QC-16A: copied AI prompt missing 目标文档");
    assert.ok(copiedPrompt.includes("L9"), "QC-16A: copied AI prompt missing 1-indexed L9");
    assert.ok(copiedPrompt.includes("表格(行:"), "QC-16A: copied AI prompt missing table anchor");
    assert.ok(copiedPrompt.includes("Mermaid(节点:"), "QC-16A: copied AI prompt missing Mermaid node anchor");

    // Bidirectional card click -> .rmd-ann-pulse
    await page.locator(".rmd-ann-card").first().click();
    await flushFrames(page, 2);
    const pulseCount = await page.locator(".rmd-ann-pulse").count();
    assert.ok(pulseCount >= 1, "QC-16A: card click did not trigger .rmd-ann-pulse");

    const qc16LightPath = path.join(outDir, "qc-16-drawer-desktop-light.png");
    await page.screenshot({ path: qc16LightPath, fullPage: false });
    mirrorArtifactCopy(qc16LightPath);

    // Inline edit updates card AND sidecar markdown
    await page.locator(".rmd-ann-card").first().locator("button", { hasText: "编辑" }).click();
    await flushFrames(page, 2);
    const editTa = page.locator(".rmd-ann-card .rmd-ann-textarea");
    const prevVal = await editTa.inputValue();
    await editTa.fill(prevVal + " [已复核]");
    await page.locator(".rmd-ann-card button", { hasText: "保存" }).click();
    await page.waitForTimeout(40);
    await flushFrames(page, 3);
    const editedSidecar = await page.evaluate((sp) => window.__rmdVaultFiles[sp] || "", SIDECAR_PATH);
    assert.ok(editedSidecar.includes("[已复核]"), "QC-16A: inline edit did not persist to sidecar!");

    // Filter chip works
    await page.locator(".rmd-ann-drawer .rmd-ann-chip", { hasText: "细化" }).click();
    await flushFrames(page, 2);
    assert.equal(await page.locator(".rmd-ann-card").count(), 1, "QC-16A: filter chip failed");
    await page.locator(".rmd-ann-drawer .rmd-ann-chip", { hasText: "全部" }).click();
    await flushFrames(page, 2);

    // Zero writes to <note>.md!
    const noteWrites = await page.evaluate(
      (np) => window.__rmdVaultWrites.filter((w) => w.path === np).length,
      NOTE_PATH
    );
    assert.equal(noteWrites, 0, "QC-16A REDLINE R1 VIOLATION: wrote to <note>.md!");
    const sidecarExistsBeforeClear = await page.evaluate(
      (sp) => Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, sp),
      SIDECAR_PATH
    );
    assert.equal(sidecarExistsBeforeClear, true, "QC-16A: sidecar .annotations.md was not written");

    // Two-step [ 清空 ] deletes .annotations.md
    const clearBtn = page.locator(".rmd-ann-drawer button", { hasText: "清空" }).first();
    await clearBtn.click();
    await flushFrames(page, 2);
    assert.ok((await clearBtn.textContent()).includes("确认"), "QC-16A: first clear click should prompt confirmation");
    await clearBtn.click();
    await page.waitForTimeout(40);
    await flushFrames(page, 4);
    const sidecarAfterClear = await page.evaluate(
      (sp) => Object.prototype.hasOwnProperty.call(window.__rmdVaultFiles, sp),
      SIDECAR_PATH
    );
    assert.equal(sidecarAfterClear, false, "QC-16A: clearing all did not auto-delete .annotations.md");

    assert.equal(consoleErrors.length, 0, "QC-15/16 Light console errors: " + consoleErrors.join("; "));
    assert.equal(pageErrors.length, 0, "QC-15/16 Light page errors: " + pageErrors.join("; "));
    checks.push({ id: "QC-16A-DESKTOP-LIGHT", drawerMetrics, noteWrites, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-16A-4K: 2560x1440@1.5x Drawer Open + Symmetrical Re-Centering
  // -------------------------------------------------------------------------
  {
    const mirrorPath4k = buildPluginDirPath(".obsidian", NOTE_PATH);
    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-4K-SINGLE"],
      { extraVaultFiles: { [SIDECAR_PATH]: SEEDED_SIDECAR }, notePath: NOTE_PATH }
    );
    assert.ok(mirrorPath4k.length > 0);
    await page.locator(".rmd-ann-pill-drawer-btn").click();
    await flushFrames(page, 6);
    const m4k = await page.evaluate(() => {
      const sizer = document.getElementById("preview-sizer").getBoundingClientRect();
      const tbl = document.getElementById("rv-wide-host").getBoundingClientRect();
      return {
        tableCenterDiff: Number(Math.abs(tbl.left + tbl.width / 2 - (sizer.left + sizer.width / 2)).toFixed(2)),
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        cards: document.querySelectorAll(".rmd-ann-card").length,
      };
    });
    assert.ok(m4k.tableCenterDiff <= 1.0, "QC-16A-4K: table not centered diff=" + m4k.tableCenterDiff);
    assert.ok(m4k.scrollWidth <= m4k.clientWidth, "QC-16A-4K: horizontal overflow");
    assert.equal(m4k.cards, 3, "QC-16A-4K: expected 3 loaded cards");
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-16A-4K-RECENTER", m4k, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-16A-DARK: Mirror Vault Fallback Badge + Pre-Seeded Plugin-Dir Dark Drawer
  // -------------------------------------------------------------------------
  {
    const fallbackPath = buildPluginDirPath(".obsidian", NOTE_PATH);
    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-DARK"],
      {
        extraVaultFiles: {
          "00_最近更新.md": "# 最近更新",
          "00_目录总览.md": "# 目录总览",
          [fallbackPath]: SEEDED_SIDECAR,
        },
        settings: { annotationStorageMode: "sidecar-first" },
      }
    );
    await page.locator(".rmd-ann-pill-drawer-btn").click();
    await flushFrames(page, 6);

    const darkMetrics = await page.evaluate(() => {
      const b = document.querySelector(".rmd-ann-storage-badge");
      return {
        badge: b ? b.textContent.trim() : "",
        cardCount: document.querySelectorAll(".rmd-ann-card").length,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    assert.ok(darkMetrics.badge.includes("镜像保护"), "QC-16A-DARK: expected 镜像保护 badge, got " + darkMetrics.badge);
    assert.equal(darkMetrics.cardCount, 3, "QC-16A-DARK: expected 3 cards loaded from mirror fallback path");
    assert.ok(darkMetrics.scrollWidth <= darkMetrics.clientWidth, "QC-16A-DARK: horizontal overflow");

    const qc16DarkPath = path.join(outDir, "qc-16-drawer-desktop-dark.png");
    await page.screenshot({ path: qc16DarkPath, fullPage: false });
    mirrorArtifactCopy(qc16DarkPath);
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-16A-DESKTOP-DARK-MIRROR", darkMetrics, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-16A-GUARD & LP: *.annotations.md Self-Guard + CM6 editor-menu & QuickAnnotationModal
  // -------------------------------------------------------------------------
  {
    const { context, page } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-DESKTOP-LIGHT"],
      { notePath: SIDECAR_PATH }
    );
    assert.equal(await page.locator(".rmd-ann-pill").count(), 0, "Self-annotation guard failed: pill mounted on *.annotations.md!");
    checks.push({ id: "QC-16A-SIDECAR-SELF-GUARD", status: "PASS" });
    await context.close();
  }
  {
    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-SPLIT-GUTTER"],
      {
        showLp: true,
        fakeEditor: {
          selection: "P85 分位数估算 CJK 列宽",
          from: { line: 8, ch: 7 },
          to: { line: 8, ch: 21 },
        },
      }
    );
    await selectSubText(page, "#lp-target-line", "P85 分位数估算");
    assert.equal(await page.locator(".rmd-ann-bubble").count(), 0, "CM6 LP must show ZERO selection bubbles!");

    const menuItems = await page.evaluate(() => {
      const m = new window.__rmdFakeObsidian.Menu();
      const v = window.__rmdBuildActiveViews()[0];
      window.__rmdApp.workspace.trigger("editor-menu", m, v.editor, v);
      return m.items.map((it) => it.title);
    });
    assert.ok(menuItems.includes("添加 AI 审阅批注"), "CM6 editor-menu missing 添加 AI 审阅批注: " + JSON.stringify(menuItems));

    await page.evaluate(() => {
      const cmd = window.__rmdCommands.find((c) => c.id === "add-ai-review-annotation");
      if (cmd && cmd.callback) cmd.callback();
    });
    await page.waitForTimeout(40);
    await flushFrames(page, 3);
    const modalText = await page.locator(".rmd-quick-ann-modal").textContent();
    assert.ok(modalText && modalText.includes("L9"), "QuickAnnotationModal missing ANN-2 1-indexed L9: " + modalText);
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-16A-LP-QUICK-MODAL", menuItems, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-16B: Responsive Overlay (<900px: 768px & 390px)
  // -------------------------------------------------------------------------
  for (const vpId of ["VP-EINK-PORTRAIT", "VP-MOBILE"]) {
    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID[vpId],
      {
        eink: vpId === "VP-EINK-PORTRAIT",
        device: vpId === "VP-EINK-PORTRAIT"
          ? { einkHighContrastMode: "on", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: null }
          : null,
        extraVaultFiles: { [SIDECAR_PATH]: SEEDED_SIDECAR },
      }
    );
    await page.locator(".rmd-ann-pill-drawer-btn").click();
    await flushFrames(page, 5);
    const ov = await page.evaluate(() => {
      const d = document.querySelector(".rmd-ann-drawer");
      if (!d) return null;
      const r = d.getBoundingClientRect();
      const cs = window.getComputedStyle(d);
      return {
        isOverlay: d.classList.contains("rmd-ann-drawer--overlay"),
        widthPct: Number((r.width / document.documentElement.clientWidth).toFixed(3)),
        zIndex: cs.zIndex,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    assert.ok(ov && ov.isOverlay, vpId + ": expected .rmd-ann-drawer--overlay");
    assert.ok(ov.widthPct <= 0.925, vpId + ": overlay width > 92%: " + ov.widthPct);
    assert.equal(ov.zIndex, "8", vpId + ": overlay z-index must be 8");
    assert.ok(ov.scrollWidth <= ov.clientWidth, vpId + ": horizontal overflow!");
    if (vpId === "VP-MOBILE") {
      const pMobile = path.join(outDir, "qc-16-drawer-mobile-overlay.png");
      await page.screenshot({ path: pMobile, fullPage: false });
      mirrorArtifactCopy(pMobile);
    }
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-16B-OVERLAY-" + vpId, ov, status: "PASS" });
    await context.close();
  }

  // -------------------------------------------------------------------------
  // QC-16B: E-Ink L-049 (all 6 intents) & Print Hide + Mark Strip
  // -------------------------------------------------------------------------
  {
    const allSixSidecar = [
      "# AI 审阅批注清单",
      "",
      "> **目标文档**: `" + NOTE_PATH + "`",
      "",
      "## 1. [MODIFY · 修改] L9 · §一、核心引擎与排版参数",
      "> P85 分位数估算 CJK 列宽",
      "",
      "修改示例",
      "",
      "## 2. [ADD · 补充] L3 · §AI 审阅批注验收文档",
      "> 零修改原文",
      "",
      "补充示例",
      "",
      "## 3. [DELETE · 删除] L29 · §三、验收总结",
      "> 零字节写入",
      "",
      "删除示例",
      "",
      "## 4. [ELABORATE · 细化] L14 · §一、核心引擎与排版参数 · 表格(行: `MOD-02`, 列: `核心职责说明`)",
      "> 4K 整数像素对称扩展",
      "",
      "细化示例",
      "",
      "## 5. [RESTRUCTURE · 重构] L21-L25 · §二、架构流程图（Mermaid 节点批注） · Mermaid(节点: `BreakoutLayoutManager`)",
      "> BreakoutLayoutManager",
      "",
      "重构示例",
      "",
      "## 6. [QUESTION · 提问] L16 · §一、核心引擎与排版参数 · 表格(行: `MOD-04`, 列: `核心职责说明`)",
      "> 其余列零联动",
      "",
      "提问示例",
    ].join("\n");

    const { context, page, consoleErrors, pageErrors } = await openPhase5Page(
      browser,
      VIEWPORT_BY_ID["VP-EINK-LANDSCAPE"],
      {
        device: { einkHighContrastMode: "on", deviceBreakoutOverride: "inherit", deviceMaxBreakoutWidthPx: null },
        extraVaultFiles: { [SIDECAR_PATH]: allSixSidecar },
      }
    );
    await page.locator(".rmd-ann-pill-drawer-btn").click();
    await flushFrames(page, 5);
    const einkMetrics = await page.evaluate(() => {
      const drawer = document.querySelector(".rmd-ann-drawer");
      const badges = Array.from(document.querySelectorAll(".rmd-ann-intent-badge"));
      const dcs = window.getComputedStyle(drawer);
      const badgeStyles = badges.map((b) => {
        const cs = window.getComputedStyle(b);
        return {
          text: b.textContent.trim(),
          color: cs.color,
          bg: cs.backgroundColor,
          borderW: cs.borderTopWidth,
        };
      });
      return {
        bg: dcs.backgroundColor,
        boxShadow: dcs.boxShadow,
        transitionDuration: dcs.transitionDuration,
        badgeCount: badgeStyles.length,
        allBadgesBlackInk: badgeStyles.every((b) => b.color === "rgb(0, 0, 0)"),
        allBadges2pxBorder: badgeStyles.every((b) => b.borderW === "2px"),
        allBadgesPastelNotWhite: badgeStyles.every((b) => b.bg !== "rgb(255, 255, 255)" && b.bg !== "rgba(0, 0, 0, 0)"),
        badgeStyles,
      };
    });
    assert.equal(einkMetrics.bg, "rgb(255, 255, 255)", "E-Ink drawer bg must be #ffffff");
    assert.equal(einkMetrics.boxShadow, "none", "E-Ink drawer boxShadow must be none");
    assert.equal(einkMetrics.transitionDuration, "0s", "E-Ink transitionDuration must be 0s");
    assert.equal(einkMetrics.badgeCount, 6, "E-Ink L-049: expected all 6 intent badges");
    assert.equal(einkMetrics.allBadgesBlackInk, true, "E-Ink L-049: all 6 intent badges must use #000000 ink!");
    assert.equal(einkMetrics.allBadges2pxBorder, true, "E-Ink L-049: all 6 intent badges must use 2px border!");
    assert.equal(einkMetrics.allBadgesPastelNotWhite, true, "E-Ink L-049: expected pastel fill on all 6 intents!");

    const qc16EinkPath = path.join(outDir, "qc-16-drawer-eink-l049.png");
    await page.screenshot({ path: qc16EinkPath, fullPage: false });
    mirrorArtifactCopy(qc16EinkPath);

    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.body.classList.add("print"));
    await flushFrames(page, 3);
    const printCheck = await page.evaluate(() => {
      const ui = Array.from(
        document.querySelectorAll(".rmd-ann-pill, .rmd-ann-drawer, .rmd-ann-bubble, .rmd-ann-popover")
      );
      const marks = Array.from(document.querySelectorAll("mark.rmd-ann-mark"));
      return {
        uiHidden: ui.every((el) => window.getComputedStyle(el).display === "none"),
        markCount: marks.length,
        marksStripped: marks.every((m) => {
          const cs = window.getComputedStyle(m);
          return (
            (cs.backgroundColor === "rgba(0, 0, 0, 0)" || cs.backgroundColor === "transparent") &&
            cs.borderBottomWidth === "0px"
          );
        }),
      };
    });
    assert.equal(printCheck.uiHidden, true, "Print: annotation UI must be display: none");
    assert.ok(printCheck.markCount >= 1, "Print: expected at least 1 <mark> to verify stripping");
    assert.equal(printCheck.marksStripped, true, "Print: <mark> background/border must be transparent/none");
    assert.equal(consoleErrors.length, 0);
    assert.equal(pageErrors.length, 0);
    checks.push({ id: "QC-16B-EINK-PRINT", einkMetrics, printCheck, status: "PASS" });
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
      const results = await runPhase5Visual(browser, DEFAULT_OUT_DIR);
      console.log(
        JSON.stringify(
          { suite: "phase-5-visual", chromium: executablePath, outDir: DEFAULT_OUT_DIR, results },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error("[phase5-visual] FAILED:", err);
    process.exit(1);
  });
}
