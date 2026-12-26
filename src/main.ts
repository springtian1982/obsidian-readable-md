import { MarkdownView, Plugin } from "obsidian";
import type { App } from "obsidian";
import { DEFAULT_DEVICE_PROFILE, DEFAULT_SETTINGS } from "./constants";
import { createDeviceStorageAdapter } from "./storage/device-storage";
import {
  mergeDeviceProfile,
  mergeSettings,
  resolveEffectiveConfig,
} from "./storage/settings-schema";
import type {
  DeviceProfile,
  DeviceStorageAdapter,
  EffectiveConfig,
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

export default class ReadableMdPlugin extends Plugin {
  settings: ReadableMdSettings = { ...DEFAULT_SETTINGS };
  deviceProfile: DeviceProfile = { ...DEFAULT_DEVICE_PROFILE };
  deviceStorage!: DeviceStorageAdapter;

  private cleanupCallbacks: Array<() => void> = [];

  async onload(): Promise<void> {
    const rawSettings: unknown = await this.loadData();
    this.settings = mergeSettings(rawSettings);

    this.deviceStorage = createDeviceStorageAdapter(
      this.app as unknown as ObsidianAppStorageHost
    );
    this.deviceProfile = this.deviceStorage.load();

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

  refreshAllViews(): void {
    // Phase 1-3 pipelines attach view refresh logic here.
  }

  onunload(): void {
    while (this.cleanupCallbacks.length > 0) {
      const cleanup = this.cleanupCallbacks.pop();
      if (cleanup) {
        cleanup();
      }
    }
  }
}
