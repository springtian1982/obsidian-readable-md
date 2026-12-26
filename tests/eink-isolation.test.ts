import { describe, expect, it, vi } from "vitest";
import { DEFAULT_DEVICE_PROFILE, DEFAULT_SETTINGS } from "../src/constants";
import ReadableMdPlugin from "../src/main";
import {
  READABILITY_BODY_CLASSES,
  ReadabilityFlagsManager,
  detectEinkDevice,
} from "../src/prose/readability-flags";
import {
  mergeDeviceProfile,
  resolveEffectiveConfig,
} from "../src/storage/settings-schema";

describe("detectEinkDevice — Seam Lock #5 (L-005)", () => {
  it("returns true for supported E-Ink vendor User-Agents", () => {
    const uas = [
      "Mozilla/5.0 (Linux; Android 10; Onyx Nova3Color) AppleWebKit/537.36",
      "Mozilla/5.0 (Linux; Android 11; BOOX NoteAir2)",
      "Mozilla/5.0 (Linux; U; Kindle)",
      "Mozilla/5.0 (X11; Linux armv7l; Kobo Touch)",
      "Supernote A5X",
      "Bigme inkNote Color",
      "Hisense A9",
      "Meebook M7",
    ];
    for (let i = 0; i < uas.length; i++) {
      expect(detectEinkDevice({ userAgent: uas[i] })).toBe(true);
    }
  });

  it("returns true when matchMedia('(monochrome)') matches", () => {
    const result = detectEinkDevice({
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) Electron/38.0.0",
      matchMedia: (q: string) => ({ matches: q === "(monochrome)" }),
    });
    expect(result).toBe(true);
  });

  it("returns false for desktop/tablet with prefers-reduced-motion: reduce (never false-positive)", () => {
    const desktopReduced = detectEinkDevice({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Electron/38.0.0 Obsidian/1.16.0",
      matchMedia: (q: string) => ({
        matches: q === "(prefers-reduced-motion: reduce)",
      }),
    });
    expect(desktopReduced).toBe(false);
  });
});

describe("ReadabilityFlagsManager & Syncthing data.json Isolation", () => {
  it("toggles all 4 body classes and clears every class unconditionally on unload", () => {
    const body = document.createElement("body");
    const mgr = new ReadabilityFlagsManager(body);

    const activeConfig = resolveEffectiveConfig(
      {
        ...DEFAULT_SETTINGS,
        enableCjkAutospaceAndWrap: true,
        enableHeadingRhythm: true,
        enableThinScrollbars: true,
      },
      mergeDeviceProfile({ einkHighContrastMode: "on" }),
      false
    );
    mgr.apply(activeConfig);
    for (let i = 0; i < READABILITY_BODY_CLASSES.length; i++) {
      expect(body.classList.contains(READABILITY_BODY_CLASSES[i])).toBe(true);
    }

    const offConfig = resolveEffectiveConfig(
      {
        ...DEFAULT_SETTINGS,
        enableCjkAutospaceAndWrap: false,
        enableHeadingRhythm: false,
        enableThinScrollbars: false,
      },
      mergeDeviceProfile({ einkHighContrastMode: "off" }),
      true
    );
    mgr.apply(offConfig);
    for (let i = 0; i < READABILITY_BODY_CLASSES.length; i++) {
      expect(body.classList.contains(READABILITY_BODY_CLASSES[i])).toBe(false);
    }

    mgr.apply(activeConfig);
    mgr.clear();
    for (let i = 0; i < READABILITY_BODY_CLASSES.length; i++) {
      expect(body.classList.contains(READABILITY_BODY_CLASSES[i])).toBe(false);
    }
  });

  it("keeps data.json byte-identical when toggling E-Ink device profile via saveDeviceProfile", async () => {
    let serializedDataJson = JSON.stringify(DEFAULT_SETTINGS);
    const saveDataSpy = vi.fn(async (data: unknown) => {
      serializedDataJson = JSON.stringify(data);
    });
    const localStore = new Map<string, unknown>();
    const fakeApp = {
      loadLocalStorage: (k: string) => localStore.get(k) ?? null,
      saveLocalStorage: (k: string, v: unknown | null) => {
        if (v === null) localStore.delete(k);
        else localStore.set(k, v);
      },
      workspace: {
        iterateAllLeaves: () => {},
        on: () => ({}),
        onLayoutReady: () => {},
      },
    };

    const plugin = new ReadableMdPlugin(fakeApp as never, {
      id: "readable-md",
      name: "Readable MD",
      version: "0.1.0",
      minAppVersion: "1.5.0",
      description: "",
      author: "",
    });
    plugin.loadData = async () => JSON.parse(serializedDataJson);
    plugin.saveData = saveDataSpy;

    await plugin.onload();
    const before = serializedDataJson;

    plugin.saveDeviceProfile({
      ...DEFAULT_DEVICE_PROFILE,
      einkHighContrastMode: "on",
    });

    expect(saveDataSpy).toHaveBeenCalledTimes(0);
    expect(serializedDataJson).toBe(before);
    expect(plugin.deviceProfile.einkHighContrastMode).toBe("on");
    expect(plugin.getEffectiveConfig(false).einkActive).toBe(true);

    plugin.onunload();
  });
});
