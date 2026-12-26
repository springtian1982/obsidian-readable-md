import {
  DEFAULT_DEVICE_PROFILE,
  DEVICE_PROFILE_STORAGE_KEY,
} from "../constants";
import type {
  DeviceProfile,
  DeviceStorageAdapter,
  ObsidianAppStorageHost,
} from "../types";
import { mergeDeviceProfile } from "./settings-schema";

type StorageBackendKind = DeviceStorageAdapter["storageBackend"];

export function buildVaultScopedFallbackKey(app: ObsidianAppStorageHost): string {
  const vaultName =
    app.vault && typeof app.vault.getName === "function"
      ? app.vault.getName()
      : "";
  const scope = app.appId || vaultName || "default";
  return `${scope}:${DEVICE_PROFILE_STORAGE_KEY}`;
}

function parseStoredProfile(raw: unknown): DeviceProfile {
  if (raw === null || raw === undefined) {
    return { ...DEFAULT_DEVICE_PROFILE };
  }
  if (typeof raw === "string") {
    if (!raw.trim()) {
      return { ...DEFAULT_DEVICE_PROFILE };
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      return mergeDeviceProfile(parsed);
    } catch {
      return { ...DEFAULT_DEVICE_PROFILE };
    }
  }
  return mergeDeviceProfile(raw);
}

function resolveWindowStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDeviceStorageAdapter(
  app: ObsidianAppStorageHost,
  fallbackStorage?: Storage | null
): DeviceStorageAdapter {
  let memoryState: DeviceProfile = { ...DEFAULT_DEVICE_PROFILE };

  const hasNativeAppStorage =
    typeof app.loadLocalStorage === "function" &&
    typeof app.saveLocalStorage === "function";

  if (hasNativeAppStorage) {
    let backend: StorageBackendKind = "obsidian-app-localstorage";

    return {
      get storageBackend(): StorageBackendKind {
        return backend;
      },
      load(): DeviceProfile {
        try {
          const raw = app.loadLocalStorage!(DEVICE_PROFILE_STORAGE_KEY);
          const profile = parseStoredProfile(raw);
          memoryState = { ...profile };
          return profile;
        } catch {
          backend = "memory-fallback";
          return { ...memoryState };
        }
      },
      save(profile: DeviceProfile): void {
        const sanitized = mergeDeviceProfile(profile);
        memoryState = { ...sanitized };
        try {
          app.saveLocalStorage!(DEVICE_PROFILE_STORAGE_KEY, sanitized);
        } catch {
          backend = "memory-fallback";
        }
      },
      clear(): void {
        memoryState = { ...DEFAULT_DEVICE_PROFILE };
        try {
          app.saveLocalStorage!(DEVICE_PROFILE_STORAGE_KEY, null);
        } catch {
          backend = "memory-fallback";
        }
      },
    };
  }

  const storage =
    fallbackStorage !== undefined ? fallbackStorage : resolveWindowStorage();

  const canUseFallbackStorage =
    storage !== null &&
    typeof storage.getItem === "function" &&
    typeof storage.setItem === "function" &&
    typeof storage.removeItem === "function";

  if (canUseFallbackStorage) {
    const scopedKey = buildVaultScopedFallbackKey(app);
    let backend: StorageBackendKind = "window-localstorage-fallback";

    // Probe read access upfront so blocked/SecurityError storage immediately reports memory-fallback
    try {
      storage.getItem(scopedKey);
    } catch {
      backend = "memory-fallback";
    }

    if (backend === "window-localstorage-fallback") {
      return {
        get storageBackend(): StorageBackendKind {
          return backend;
        },
        load(): DeviceProfile {
          try {
            const raw = storage.getItem(scopedKey);
            const profile = parseStoredProfile(raw);
            memoryState = { ...profile };
            return profile;
          } catch {
            backend = "memory-fallback";
            return { ...memoryState };
          }
        },
        save(profile: DeviceProfile): void {
          const sanitized = mergeDeviceProfile(profile);
          memoryState = { ...sanitized };
          try {
            storage.setItem(scopedKey, JSON.stringify(sanitized));
          } catch {
            backend = "memory-fallback";
          }
        },
        clear(): void {
          memoryState = { ...DEFAULT_DEVICE_PROFILE };
          try {
            storage.removeItem(scopedKey);
          } catch {
            backend = "memory-fallback";
          }
        },
      };
    }
  }

  return {
    get storageBackend(): StorageBackendKind {
      return "memory-fallback";
    },
    load(): DeviceProfile {
      return { ...memoryState };
    },
    save(profile: DeviceProfile): void {
      memoryState = { ...mergeDeviceProfile(profile) };
    },
    clear(): void {
      memoryState = { ...DEFAULT_DEVICE_PROFILE };
    },
  };
}
