import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DEVICE_PROFILE,
  DEFAULT_SETTINGS,
  DEVICE_PROFILE_STORAGE_KEY,
} from "../src/constants";
import {
  buildVaultScopedFallbackKey,
  createDeviceStorageAdapter,
} from "../src/storage/device-storage";
import {
  mergeDeviceProfile,
  mergeSettings,
  resolveEffectiveConfig,
} from "../src/storage/settings-schema";
import type { ObsidianAppStorageHost } from "../src/types";

import { MarkdownView } from "obsidian";
import ReadableMdPlugin, { getActiveMarkdownViews } from "../src/main";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length(): number {
      return store.size;
    },
    clear(): void {
      store.clear();
    },
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number): string | null {
      const keys = Array.from(store.keys());
      return index >= 0 && index < keys.length ? keys[index] : null;
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
  };
}

function createThrowingStorage(): Storage {
  const throwSecurityError = (): never => {
    const err = new Error("Storage blocked");
    err.name = "SecurityError";
    throw err;
  };
  return {
    get length(): number {
      return 0;
    },
    clear: throwSecurityError,
    getItem: throwSecurityError,
    key: throwSecurityError,
    removeItem: throwSecurityError,
    setItem: throwSecurityError,
  };
}

describe("DeviceStorageAdapter & Dual-Layer Persistence", () => {
  it("uses native Obsidian v1.16.x app.loadLocalStorage/saveLocalStorage for objects, JSON strings, malformed JSON, and clear()", () => {
    let stored: unknown = null;
    const loadSpy = vi.fn(() => stored);
    const saveSpy = vi.fn((_key: string, data: unknown | null) => {
      stored = data;
    });
    const host: ObsidianAppStorageHost = {
      appId: "vault-abc",
      loadLocalStorage: loadSpy,
      saveLocalStorage: saveSpy,
    };

    const adapter = createDeviceStorageAdapter(host, createMemoryStorage());
    expect(adapter.storageBackend).toBe("obsidian-app-localstorage");
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);

    // Save sanitized object payload
    adapter.save({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "force-off",
      deviceMaxBreakoutWidthPx: 0,
    });
    expect(saveSpy).toHaveBeenCalledWith(DEVICE_PROFILE_STORAGE_KEY, {
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "force-off",
      deviceMaxBreakoutWidthPx: 0,
    });
    expect(adapter.load()).toEqual({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "force-off",
      deviceMaxBreakoutWidthPx: 0,
    });

    // Native backend returning JSON string
    stored = JSON.stringify({
      einkHighContrastMode: "off",
      deviceBreakoutOverride: "force-on",
      deviceMaxBreakoutWidthPx: 2400,
    });
    expect(adapter.load()).toEqual({
      einkHighContrastMode: "off",
      deviceBreakoutOverride: "force-on",
      deviceMaxBreakoutWidthPx: 2400,
    });

    // Malformed JSON recovery
    stored = "{not-valid-json";
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);

    // Out-of-bounds clamp and invalid enum recovery
    stored = {
      einkHighContrastMode: "invalid-mode",
      deviceBreakoutOverride: "bogus",
      deviceMaxBreakoutWidthPx: 9999,
    };
    expect(adapter.load()).toEqual({
      einkHighContrastMode: DEFAULT_DEVICE_PROFILE.einkHighContrastMode,
      deviceBreakoutOverride: DEFAULT_DEVICE_PROFILE.deviceBreakoutOverride,
      deviceMaxBreakoutWidthPx: 3200,
    });

    // Clear resets key to null
    adapter.clear();
    expect(saveSpy).toHaveBeenLastCalledWith(DEVICE_PROFILE_STORAGE_KEY, null);
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);
  });

  it("falls back to vault-scoped window.localStorage on < 1.8.7 runtimes", () => {
    const fallback = createMemoryStorage();
    const hostWithAppId: ObsidianAppStorageHost = {
      appId: "app-42",
      vault: { getName: () => "MainVault" },
    };
    expect(buildVaultScopedFallbackKey(hostWithAppId)).toBe(
      "app-42:" + DEVICE_PROFILE_STORAGE_KEY
    );

    const adapter = createDeviceStorageAdapter(hostWithAppId, fallback);
    expect(adapter.storageBackend).toBe("window-localstorage-fallback");

    adapter.save({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "inherit",
      deviceMaxBreakoutWidthPx: 1920,
    });
    const raw = fallback.getItem("app-42:" + DEVICE_PROFILE_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "inherit",
      deviceMaxBreakoutWidthPx: 1920,
    });
    expect(adapter.load().deviceMaxBreakoutWidthPx).toBe(1920);

    // Malformed stored JSON recovers cleanly
    fallback.setItem("app-42:" + DEVICE_PROFILE_STORAGE_KEY, "<<<broken>>>");
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);

    // Clear removes vault-scoped key
    adapter.clear();
    expect(fallback.getItem("app-42:" + DEVICE_PROFILE_STORAGE_KEY)).toBeNull();

    // Missing appId falls back to vault.getName(), and missing both falls back to "default"
    const hostWithVaultName: ObsidianAppStorageHost = {
      vault: { getName: () => "ResearchVault" },
    };
    expect(buildVaultScopedFallbackKey(hostWithVaultName)).toBe(
      "ResearchVault:" + DEVICE_PROFILE_STORAGE_KEY
    );
    expect(buildVaultScopedFallbackKey({})).toBe(
      "default:" + DEVICE_PROFILE_STORAGE_KEY
    );

    const vaultAdapter = createDeviceStorageAdapter(hostWithVaultName, fallback);
    vaultAdapter.save({
      einkHighContrastMode: "off",
      deviceBreakoutOverride: "force-on",
      deviceMaxBreakoutWidthPx: 0,
    });
    expect(
      fallback.getItem("ResearchVault:" + DEVICE_PROFILE_STORAGE_KEY)
    ).not.toBeNull();
    expect(vaultAdapter.load().deviceMaxBreakoutWidthPx).toBe(0);
  });

  it("falls back safely to memory storage when localStorage throws", () => {
    const adapter = createDeviceStorageAdapter({}, createThrowingStorage());
    expect(adapter.storageBackend).toBe("memory-fallback");
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);

    adapter.save({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "force-off",
      deviceMaxBreakoutWidthPx: 2048,
    });
    expect(adapter.load()).toEqual({
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "force-off",
      deviceMaxBreakoutWidthPx: 2048,
    });

    adapter.clear();
    expect(adapter.load()).toEqual(DEFAULT_DEVICE_PROFILE);
  });
});

describe("resolveEffectiveConfig & Settings Schema", () => {
  it("preserves explicit deviceMaxBreakoutWidthPx === 0 (uncapped) vs null (inherit) per L-007", () => {
    const baseSettings = mergeSettings({
      ...DEFAULT_SETTINGS,
      maxBreakoutWidthPx: 1440,
    });

    const uncapped = resolveEffectiveConfig(
      baseSettings,
      mergeDeviceProfile({ deviceMaxBreakoutWidthPx: 0 }),
      false
    );
    expect(uncapped.effectiveMaxBreakoutWidthPx).toBe(0);

    const uncappedFromString = resolveEffectiveConfig(
      baseSettings,
      mergeDeviceProfile({ deviceMaxBreakoutWidthPx: "0" }),
      false
    );
    expect(uncappedFromString.effectiveMaxBreakoutWidthPx).toBe(0);

    const inherited = resolveEffectiveConfig(
      baseSettings,
      mergeDeviceProfile({ deviceMaxBreakoutWidthPx: null }),
      false
    );
    expect(inherited.effectiveMaxBreakoutWidthPx).toBe(1440);

    const overridden = resolveEffectiveConfig(
      baseSettings,
      mergeDeviceProfile({ deviceMaxBreakoutWidthPx: 2400 }),
      false
    );
    expect(overridden.effectiveMaxBreakoutWidthPx).toBe(2400);
  });

  it("resolves einkActive and breakoutEnabled overrides deterministically", () => {
    const settings = mergeSettings({ enableWideTableBreakout: true });

    expect(
      resolveEffectiveConfig(
        settings,
        mergeDeviceProfile({
          einkHighContrastMode: "auto",
          deviceBreakoutOverride: "inherit",
        }),
        true
      )
    ).toMatchObject({ einkActive: true, breakoutEnabled: true });

    expect(
      resolveEffectiveConfig(
        settings,
        mergeDeviceProfile({
          einkHighContrastMode: "off",
          deviceBreakoutOverride: "force-off",
        }),
        true
      )
    ).toMatchObject({ einkActive: false, breakoutEnabled: false });

    const disabledSettings = mergeSettings({ enableWideTableBreakout: false });
    expect(
      resolveEffectiveConfig(
        disabledSettings,
        mergeDeviceProfile({
          einkHighContrastMode: "on",
          deviceBreakoutOverride: "force-on",
        }),
        false
      )
    ).toMatchObject({ einkActive: true, breakoutEnabled: true });
  });
});

describe("DeferredView Guard & Plugin Persistence Isolation", () => {
  it("filters out DeferredView placeholders even if getViewType() returns 'markdown' (D-006)", () => {
    const realView = new MarkdownView({} as ConstructorParameters<typeof MarkdownView>[0]);
    const deferredPlaceholder = {
      getViewType: () => "markdown",
      isDeferred: true,
    };
    const otherView = {
      getViewType: () => "graph",
    };

    const mockApp = {
      workspace: {
        iterateAllLeaves(cb: (leaf: { view: unknown }) => void): void {
          cb({ view: deferredPlaceholder });
          cb({ view: realView });
          cb({ view: otherView });
        },
      },
    };

    const views = getActiveMarkdownViews(mockApp as unknown as Parameters<typeof getActiveMarkdownViews>[0]);
    expect(views).toHaveLength(1);
    expect(views[0]).toBe(realView);
  });

  it("saveDeviceProfile() never invokes saveData() (0 calls)", async () => {
    let localStored: unknown = null;
    const nativeSave = vi.fn((_k: string, v: unknown | null) => {
      localStored = v;
    });
    const nativeLoad = vi.fn(() => localStored);

    const mockApp = {
      appId: "iso-vault",
      loadLocalStorage: nativeLoad,
      saveLocalStorage: nativeSave,
      workspace: {
        iterateAllLeaves: vi.fn(),
      },
    };

    const plugin = new ReadableMdPlugin(
      mockApp as unknown as ConstructorParameters<typeof ReadableMdPlugin>[0],
      {
        id: "readable-md",
        name: "Readable MD",
        version: "0.1.0",
        minAppVersion: "1.5.0",
        description: "",
        author: "",
      }
    );

    const saveDataSpy = vi.spyOn(plugin, "saveData");
    await plugin.onload();
    expect(saveDataSpy).toHaveBeenCalledTimes(0);

    plugin.saveDeviceProfile({
      einkHighContrastMode: "on",
      deviceMaxBreakoutWidthPx: 0,
    });
    expect(saveDataSpy).toHaveBeenCalledTimes(0);
    expect(nativeSave).toHaveBeenCalledWith(DEVICE_PROFILE_STORAGE_KEY, {
      einkHighContrastMode: "on",
      deviceBreakoutOverride: "inherit",
      deviceMaxBreakoutWidthPx: 0,
    });

    await plugin.saveSettings({ maxBreakoutWidthPx: 1920 });
    expect(saveDataSpy).toHaveBeenCalledTimes(1);
    expect(nativeSave).toHaveBeenCalledTimes(1);
  });
});
