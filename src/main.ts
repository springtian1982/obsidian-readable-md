import { MarkdownView, Plugin } from "obsidian";
import type { App } from "obsidian";
import { DEFAULT_DEVICE_PROFILE, DEFAULT_SETTINGS } from "./constants";
import { ReadableMdSettingTab } from "./settings";
import { createDeviceStorageAdapter } from "./storage/device-storage";
import {
  mergeDeviceProfile,
  mergeSettings,
  resolveEffectiveConfig,
} from "./storage/settings-schema";
import { BreakoutLayoutManager } from "./table/breakout";
import { LivePreviewTablePipeline } from "./table/live-preview-pipeline";
import { ReadingTablePipeline } from "./table/reading-pipeline";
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

  private cleanupCallbacks: Array<() => void> = [];

  async onload(): Promise<void> {
    const rawSettings: unknown = await this.loadData();
    this.settings = mergeSettings(rawSettings);

    this.deviceStorage = createDeviceStorageAdapter(
      this.app as unknown as ObsidianAppStorageHost
    );
    this.deviceProfile = this.deviceStorage.load();

    this.breakoutManager = new BreakoutLayoutManager({
      getEdgeGutterPx: () => this.settings.paneEdgeGutterPx,
      getMaxBreakoutWidthPx: () =>
        this.getEffectiveConfig().effectiveMaxBreakoutWidthPx,
      getNoteOverride: resolveNoteOverride,
    });

    this.readingPipeline = new ReadingTablePipeline(this.breakoutManager, () =>
      this.getEffectiveConfig()
    );
    this.livePreviewPipeline = new LivePreviewTablePipeline(
      this.breakoutManager,
      () => this.getEffectiveConfig()
    );

    if (typeof this.registerMarkdownPostProcessor === "function") {
      this.registerMarkdownPostProcessor((el, ctx) => {
        this.readingPipeline.processContainer(el, ctx);
      });
    }

    if (typeof this.addSettingTab === "function") {
      this.addSettingTab(new ReadableMdSettingTab(this.app, this));
    }

    const ws = this.app.workspace;
    if (ws && typeof ws.on === "function") {
      this.registerEvent(ws.on("layout-change", () => this.syncLiveViews()));
      this.registerEvent(ws.on("active-leaf-change", () => this.syncLiveViews()));
      this.registerEvent(ws.on("css-change", () => this.breakoutManager.refreshAll()));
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

  getEffectiveConfig(einkAutoDetected = false): EffectiveConfig {
    return resolveEffectiveConfig(
      this.settings,
      this.deviceProfile,
      einkAutoDetected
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
      }

      const scrollerEl = container.querySelector(
        ".cm-scroller"
      ) as HTMLElement | null;
      if (scrollerEl) {
        const sourceEl =
          (container.querySelector(".markdown-source-view") as HTMLElement | null) ||
          scrollerEl;
        this.livePreviewPipeline.attachPane(scrollerEl, sourceEl);
      }
    }
  }

  refreshAllViews(): void {
    if (!this.readingPipeline || !this.livePreviewPipeline || !this.breakoutManager) {
      return;
    }
    this.readingPipeline.refreshAll();
    this.livePreviewPipeline.refreshAll();
    this.syncLiveViews();
    this.breakoutManager.refreshAll();
  }

  onunload(): void {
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
