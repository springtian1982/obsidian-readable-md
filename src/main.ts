import { MarkdownRenderChild, MarkdownView, Notice, Plugin } from "obsidian";
import type { App, Editor, Menu } from "obsidian";
import { createAnnotationController } from "./annotation/controller";
import type { AnnotationControllerHandle } from "./annotation/controller";
import { isAnnotationSidecarPath } from "./annotation/storage";
import { DEFAULT_DEVICE_PROFILE, DEFAULT_SETTINGS } from "./constants";
import { DiagramZoomModal } from "./prose/diagram-zoom-modal";
import { PropertiesCompactManager } from "./prose/properties-compact";
import {
  ReadabilityFlagsManager,
  detectEinkDevice,
} from "./prose/readability-flags";
import { WideMediaPipeline } from "./prose/wide-media";
import { ReadableMdSettingTab } from "./settings";
import { createDeviceStorageAdapter } from "./storage/device-storage";
import {
  mergeDeviceProfile,
  mergeSettings,
  resolveEffectiveConfig,
} from "./storage/settings-schema";
import { BreakoutLayoutManager } from "./table/breakout";
import { FullscreenTableModal } from "./table/fullscreen-modal";
import { LivePreviewTablePipeline } from "./table/live-preview-pipeline";
import {
  ReadingTablePipeline,
  getTableSizingResult,
} from "./table/reading-pipeline";
import type {
  DeviceProfile,
  DeviceStorageAdapter,
  EffectiveConfig,
  NoteBreakoutOverride,
  ObsidianAppStorageHost,
  ReadableMdSettings,
} from "./types";

/**
 * Safely enumerates instantiated MarkdownView leaves.
 * Uses strict `instanceof MarkdownView` to skip DeferredView placeholders (Obsidian 1.7.2+ / v1.16.x).
 */
export function getActiveMarkdownViews(app: App): MarkdownView[] {
  const views: MarkdownView[] = [];
  app.workspace.iterateAllLeaves((leaf) => {
    if (leaf.view instanceof MarkdownView) {
      views.push(leaf.view);
    }
  });
  return views;
}

function resolveNoteOverride(el: HTMLElement): NoteBreakoutOverride {
  const candidates: Array<Element | null> = [
    el,
    el.querySelector(".markdown-preview-sizer"),
    el.closest(".markdown-source-view"),
    el.closest(".workspace-leaf-content"),
  ];
  for (let i = 0; i < candidates.length; i++) {
    const node = candidates[i];
    if (!node) continue;
    if (node.classList.contains("rmd-no-breakout")) return "no-breakout";
    if (node.classList.contains("rmd-table-full")) return "table-full";
  }
  return "none";
}

export default class ReadableMdPlugin extends Plugin {
  settings: ReadableMdSettings = { ...DEFAULT_SETTINGS };
  deviceProfile: DeviceProfile = { ...DEFAULT_DEVICE_PROFILE };
  deviceStorage!: DeviceStorageAdapter;
  breakoutManager!: BreakoutLayoutManager;
  readingPipeline!: ReadingTablePipeline;
  livePreviewPipeline!: LivePreviewTablePipeline;
  readabilityFlags!: ReadabilityFlagsManager;
  wideMediaPipeline!: WideMediaPipeline;
  propertiesCompact!: PropertiesCompactManager;
  annotationController!: AnnotationControllerHandle;

  private cleanupCallbacks: Array<() => void> = [];

  async onload(): Promise<void> {
    const rawSettings: unknown = await this.loadData();
    this.settings = mergeSettings(rawSettings);

    this.deviceStorage = createDeviceStorageAdapter(
      this.app as unknown as ObsidianAppStorageHost
    );
    this.deviceProfile = this.deviceStorage.load();

    this.readabilityFlags = new ReadabilityFlagsManager();
    this.propertiesCompact = new PropertiesCompactManager();
    this.breakoutManager = new BreakoutLayoutManager({
      getEdgeGutterPx: () => this.settings.paneEdgeGutterPx,
      getMaxBreakoutWidthPx: () =>
        this.getEffectiveConfig().effectiveMaxBreakoutWidthPx,
      getNoteOverride: resolveNoteOverride,
    });

    this.readingPipeline = new ReadingTablePipeline(
      this.breakoutManager,
      () => this.getEffectiveConfig(),
      (table, title, activeSortState) => {
        new FullscreenTableModal(
          this.app,
          table,
          title,
          getTableSizingResult(table) || null,
          activeSortState,
          {
            enableSort: this.settings.enableReadingViewSort,
            stickyFirstColumn: this.settings.stickyFirstColumnOnOverflow,
            enableManualColumnResize: this.settings.enableManualColumnResize,
          }
        ).open();
      }
    );
    this.livePreviewPipeline = new LivePreviewTablePipeline(
      this.breakoutManager,
      () => this.getEffectiveConfig()
    );
    this.annotationController = createAnnotationController({
      app: this.app,
      getSettings: () => this.settings,
      breakoutManager: this.breakoutManager,
      onZoomDiagram: (svg, title) => {
        if (
          !this.settings.enableTableFullscreenModal &&
          !this.settings.enableWideMermaidBreakout
        ) {
          return;
        }
        new DiagramZoomModal(this.app, svg, title).open();
      },
    });
    this.wideMediaPipeline = new WideMediaPipeline({
      breakoutManager: this.breakoutManager,
      getSettings: () => this.settings,
      getBreakoutEnabled: () => this.getEffectiveConfig().breakoutEnabled,
      onInterceptSvgClick: (svg, title, ev) =>
        this.annotationController
          ? this.annotationController.tryHandleMermaidClick(svg, title, ev)
          : false,
      onZoomSvg: (svg, title) => {
        if (
          !this.settings.enableTableFullscreenModal &&
          !this.settings.enableWideMermaidBreakout
        ) {
          return;
        }
        new DiagramZoomModal(this.app, svg, title).open();
      },
    });

    if (typeof this.registerMarkdownPostProcessor === "function") {
      this.registerMarkdownPostProcessor((el, ctx) => {
        // ANN-2: convert 0-based ctx.getSectionInfo(el) line numbers to 1-indexed L<start>-L<end>
        if (
          ctx &&
          typeof ctx.getSectionInfo === "function" &&
          !(ctx.sourcePath && isAnnotationSidecarPath(ctx.sourcePath)) &&
          !el.closest(".print")
        ) {
          const sec = ctx.getSectionInfo(el);
          if (sec && typeof sec.lineStart === "number" && sec.lineStart >= 0) {
            el.setAttribute("data-rmd-line-start", String(sec.lineStart + 1));
            const endLine =
              typeof sec.lineEnd === "number" && sec.lineEnd >= sec.lineStart
                ? sec.lineEnd + 1
                : sec.lineStart + 1;
            el.setAttribute("data-rmd-line-end", String(endLine));
          }
        }
        this.readingPipeline.processContainer(el, ctx);
        let disposeMedia: (() => void) | null = null;
        let rafId: number | null = null;
        let disposed = false;

        const attachMedia = (): void => {
          if (disposed) return;
          const paneEl = el.closest(".markdown-preview-view") as HTMLElement | null;
          if (!paneEl) return;
          const proseEl =
            (el.closest(".markdown-preview-sizer") as HTMLElement | null) ||
            paneEl;
          disposeMedia = this.wideMediaPipeline.processReadingSubtree(
            el,
            paneEl,
            proseEl,
            paneEl
          );
          const readingViewEl = el.closest(
            ".markdown-reading-view"
          ) as HTMLElement | null;
          if (readingViewEl) {
            this.propertiesCompact.processReadingView(
              readingViewEl,
              this.settings.compactPropertiesThreshold
            );
          }
        };

        if (el.closest(".markdown-preview-view")) {
          attachMedia();
        } else if (typeof requestAnimationFrame === "function") {
          let firedSync = false;
          const id = requestAnimationFrame(() => {
            firedSync = true;
            rafId = null;
            attachMedia();
          });
          if (!firedSync) rafId = id;
        }

        if (ctx && typeof ctx.addChild === "function") {
          const child = new MarkdownRenderChild(el);
          child.onunload = () => {
            disposed = true;
            if (rafId !== null && typeof cancelAnimationFrame === "function") {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
            if (disposeMedia) disposeMedia();
          };
          ctx.addChild(child);
        }
      });
    }

    if (typeof this.addSettingTab === "function") {
      this.addSettingTab(new ReadableMdSettingTab(this.app, this));
    }

    if (typeof this.addCommand === "function") {
      this.addCommand({
        id: "toggle-eink-high-contrast",
        name: "切换本机墨水屏高对比模式",
        callback: () => {
          const currentlyActive = this.getEffectiveConfig().einkActive;
          this.saveDeviceProfile({
            einkHighContrastMode: currentlyActive ? "off" : "on",
          });
          new Notice(
            currentlyActive
              ? "已关闭本机墨水屏高对比模式"
              : "已开启本机墨水屏高对比模式（仅本机生效）"
          );
        },
      });
      this.addCommand({
        id: "refresh-readable-md-layout",
        name: "刷新当前视图表格与宽图排版",
        callback: () => {
          this.refreshAllViews();
          new Notice("已刷新当前视图表格与宽图排版");
        },
      });
      const annCmds: Array<[string, string, (c: AnnotationControllerHandle) => void]> = [
        ["toggle-review-annotation-mode", "切换审阅批注模式", (c) => c.toggleReviewMode()],
        ["toggle-annotation-drawer", "打开/收起批注面板", (c) => c.toggleDrawer()],
        ["add-ai-review-annotation", "为当前选区添加 AI 审阅批注", (c) => void c.addAnnotationForActiveView()],
        ["copy-ai-revision-prompt", "复制当前文档 AI 修订指令包", (c) => void c.copyAiPromptForActiveView()],
        ["clear-document-annotations", "清空当前文档全部批注", (c) => void c.clearActiveDocumentAnnotations()],
      ];
      for (let i = 0; i < annCmds.length; i++) {
        const [id, name, fn] = annCmds[i];
        this.addCommand({ id, name, callback: () => { if (this.annotationController) fn(this.annotationController); } });
      }
    }

    const ws = this.app.workspace;
    if (ws && typeof ws.on === "function") {
      this.registerEvent(ws.on("layout-change", () => this.syncLiveViews()));
      this.registerEvent(ws.on("active-leaf-change", () => this.syncLiveViews()));
      this.registerEvent(ws.on("file-open", () => this.syncLiveViews()));
      this.registerEvent(ws.on("css-change", () => this.breakoutManager.refreshAll()));
      this.registerEvent(
        ws.on("editor-menu", (menu: Menu, editor: Editor, info: unknown) => {
          if (this.annotationController && info instanceof MarkdownView) {
            this.annotationController.handleEditorMenu(menu, editor, info);
          }
        })
      );
    }
    if (ws && typeof ws.onLayoutReady === "function") {
      ws.onLayoutReady(() => this.syncLiveViews());
    }

    this.refreshAllViews();
  }

  async saveSettings(partial: Partial<ReadableMdSettings>): Promise<void> {
    this.settings = mergeSettings({ ...this.settings, ...partial });
    await this.saveData(this.settings);
    this.refreshAllViews();
  }

  saveDeviceProfile(partial: Partial<DeviceProfile>): void {
    this.deviceProfile = mergeDeviceProfile({ ...this.deviceProfile, ...partial });
    this.deviceStorage.save(this.deviceProfile);
    this.refreshAllViews();
  }

  resetDeviceProfile(): void {
    this.deviceStorage.clear();
    this.deviceProfile = { ...DEFAULT_DEVICE_PROFILE };
    this.refreshAllViews();
  }

  getEffectiveConfig(einkAutoDetected?: boolean): EffectiveConfig {
    const autoDetected =
      einkAutoDetected !== undefined ? einkAutoDetected : detectEinkDevice();
    return resolveEffectiveConfig(
      this.settings,
      this.deviceProfile,
      autoDetected
    );
  }

  registerCleanup(callback: () => void): void {
    this.cleanupCallbacks.push(callback);
  }

  syncLiveViews(): void {
    if (!this.readingPipeline || !this.livePreviewPipeline) {
      return;
    }
    const views = getActiveMarkdownViews(this.app);
    for (let i = 0; i < views.length; i++) {
      const container = (views[i] as { containerEl?: HTMLElement }).containerEl;
      if (!container) continue;

      const previewEl = container.querySelector(
        ".markdown-preview-view"
      ) as HTMLElement | null;
      if (previewEl) {
        this.readingPipeline.processContainer(previewEl);
        if (this.propertiesCompact) {
          const readingViewEl =
            (previewEl.closest(".markdown-reading-view") as HTMLElement | null) ||
            (container.querySelector(".markdown-reading-view") as HTMLElement | null);
          if (readingViewEl) {
            this.propertiesCompact.processReadingView(
              readingViewEl,
              this.settings.compactPropertiesThreshold
            );
          }
        }
        if (this.wideMediaPipeline) {
          const proseEl =
            (previewEl.querySelector(".markdown-preview-sizer") as HTMLElement | null) ||
            previewEl;
          this.wideMediaPipeline.processReadingSubtree(
            previewEl,
            previewEl,
            proseEl,
            previewEl
          );
        }
      }

      const scrollerEl = container.querySelector(
        ".cm-scroller"
      ) as HTMLElement | null;
      if (scrollerEl) {
        const sourceEl =
          (container.querySelector(".markdown-source-view") as HTMLElement | null) ||
          scrollerEl;
        this.livePreviewPipeline.attachPane(scrollerEl, sourceEl);
        if (this.wideMediaPipeline) {
          const lpProseEl =
            (scrollerEl.querySelector(".cm-content") as HTMLElement | null) ||
            scrollerEl;
          this.wideMediaPipeline.processLivePreviewPane(
            scrollerEl,
            lpProseEl,
            sourceEl
          );
        }
      }

      if (this.annotationController) {
        this.annotationController.syncView(views[i]);
      }
    }
  }

  refreshAllViews(): void {
    if (this.readabilityFlags) {
      this.readabilityFlags.apply(this.getEffectiveConfig());
    }
    if (!this.readingPipeline || !this.livePreviewPipeline || !this.breakoutManager) {
      return;
    }
    if (this.wideMediaPipeline) {
      this.wideMediaPipeline.destroy();
    }
    this.readingPipeline.refreshAll();
    this.livePreviewPipeline.refreshAll();
    this.syncLiveViews();
    if (this.annotationController) {
      this.annotationController.onSettingsChanged();
    }
    this.breakoutManager.refreshAll();
  }

  onunload(): void {
    if (this.annotationController) {
      this.annotationController.destroy();
    }
    if (this.readabilityFlags) {
      this.readabilityFlags.clear();
    }
    if (this.wideMediaPipeline) {
      this.wideMediaPipeline.destroy();
    }
    if (this.readingPipeline) {
      this.readingPipeline.destroy();
    }
    if (this.livePreviewPipeline) {
      this.livePreviewPipeline.destroy();
    }
    if (this.breakoutManager) {
      this.breakoutManager.destroy();
    }
    while (this.cleanupCallbacks.length > 0) {
      const cleanup = this.cleanupCallbacks.pop();
      if (cleanup) {
        cleanup();
      }
    }
  }
}
