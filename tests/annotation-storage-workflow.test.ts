import { describe, expect, it, vi } from "vitest";
import {
  AnnotationStorageService,
  buildPluginDirAnnotationPath,
  buildSidecarAnnotationPath,
  encodeFallbackAnnotationFilename,
  isAnnotationSidecarPath,
  isWritePermissionError,
  normalizeVaultPath,
} from "../src/annotation/storage";
import { DEFAULT_SETTINGS } from "../src/constants";
import { mergeSettings } from "../src/storage/settings-schema";
import type { AnnotationDocument, AnnotationVaultAdapter } from "../src/types";

function createMemoryAdapter(
  initialFiles: Record<string, string> = {},
  writeError?: Error
): {
  adapter: AnnotationVaultAdapter;
  files: Map<string, string>;
  dirs: Set<string>;
  writes: string[];
  removes: string[];
} {
  const files = new Map<string, string>(Object.entries(initialFiles));
  const dirs = new Set<string>();
  const writes: string[] = [];
  const removes: string[] = [];

  const adapter: AnnotationVaultAdapter = {
    async exists(p: string): Promise<boolean> {
      return files.has(p) || dirs.has(p);
    },
    async read(p: string): Promise<string> {
      if (!files.has(p)) {
        throw new Error("ENOENT: " + p);
      }
      return files.get(p) as string;
    },
    async write(p: string, data: string): Promise<void> {
      if (writeError && !p.includes("/plugins/readable-md/annotations/")) {
        throw writeError;
      }
      writes.push(p);
      files.set(p, data);
    },
    async mkdir(p: string): Promise<void> {
      dirs.add(p);
    },
    async remove(p: string): Promise<void> {
      removes.push(p);
      files.delete(p);
    },
  };

  return { adapter, files, dirs, writes, removes };
}

function makeDoc(notePath: string, comment = "修改说明"): AnnotationDocument {
  return {
    notePath,
    items: [
      {
        index: 1,
        intent: "MODIFY",
        lineStart: 4,
        lineEnd: 6,
        sectionPath: "背景",
        targetKind: "text",
        quote: "原句",
        comment,
      },
    ],
  };
}

describe("Phase 5 Storage Path Helpers & 22-Key Settings Schema", () => {
  it("normalizes paths, detects *.annotations.md sidecars, and builds collision-free fallback filenames", () => {
    expect(normalizeVaultPath("./docs\\sub//note.md")).toBe("docs/sub/note.md");
    expect(isAnnotationSidecarPath("docs/foo.annotations.md")).toBe(true);
    expect(isAnnotationSidecarPath("docs/foo.ANNOTATIONS.MD")).toBe(true);
    expect(isAnnotationSidecarPath("docs/foo.md")).toBe(false);
    expect(buildSidecarAnnotationPath("docs/架构设计.md")).toBe(
      "docs/架构设计.annotations.md"
    );

    const a = encodeFallbackAnnotationFilename("a/b.md");
    const b = encodeFallbackAnnotationFilename("a_b.md");
    const c = encodeFallbackAnnotationFilename("a__b.md");
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
    expect(b).not.toBe(c);
    expect(a).toMatch(/^a__b--[0-9a-f]{8}\.annotations\.md$/);

    expect(buildPluginDirAnnotationPath(".obsidian-mobile", "docs/note.md")).toMatch(
      /^\.obsidian-mobile\/plugins\/readable-md\/annotations\/docs__note--[0-9a-f]{8}\.annotations\.md$/
    );

    expect(isWritePermissionError(Object.assign(new Error("denied"), { code: "EACCES" }))).toBe(true);
    expect(isWritePermissionError(Object.assign(new Error("ro"), { code: "EROFS" }))).toBe(true);
    expect(isWritePermissionError(new Error("Read-only file system"))).toBe(true);
    expect(isWritePermissionError(new Error("disk full"))).toBe(false);
  });

  it("merges and sanitizes all 22 synced settings keys + version without leaking ephemeral review mode", () => {
    expect(Object.keys(DEFAULT_SETTINGS)).toHaveLength(23); // 22 keys + version

    const merged = mergeSettings({
      enableAnnotationSuite: false,
      annotationStorageMode: "plugin-dir",
      showAnnotationIndicator: false,
      reviewAnnotationMode: true,
    });
    expect(merged.enableAnnotationSuite).toBe(false);
    expect(merged.annotationStorageMode).toBe("plugin-dir");
    expect(merged.showAnnotationIndicator).toBe(false);
    expect("reviewAnnotationMode" in merged).toBe(false);

    const invalid = mergeSettings({
      enableAnnotationSuite: "yes",
      annotationStorageMode: "cloud-sync",
      showAnnotationIndicator: 1,
    });
    expect(invalid.enableAnnotationSuite).toBe(true);
    expect(invalid.annotationStorageMode).toBe("sidecar-first");
    expect(invalid.showAnnotationIndicator).toBe(true);
  });
});

describe("Phase 5 AnnotationStorageService (A2 / D-010 / R1)", () => {
  it("writes sidecar-first next to <note>.md, never mutates <note>.md, and auto-deletes on empty", async () => {
    const sourceContent = "# 原始文档\n\n绝对不能修改的内容。";
    const mem = createMemoryAdapter({ "docs/plan.md": sourceContent });
    const service = new AnnotationStorageService({
      configDir: ".obsidian",
      adapter: mem.adapter,
    });

    const saved = await service.save(makeDoc("docs/plan.md"), "sidecar-first");
    expect(saved?.storage).toEqual({
      notePath: "docs/plan.md",
      targetPath: "docs/plan.annotations.md",
      route: "sidecar",
      reason: "default-sidecar",
    });
    expect(saved?.fellBackFromSidecar).toBe(false);
    expect(mem.writes).toEqual(["docs/plan.annotations.md"]);
    expect(mem.files.get("docs/plan.md")).toBe(sourceContent);

    const loaded = await service.load("docs/plan.md", "sidecar-first");
    expect(loaded?.doc.items).toHaveLength(1);
    expect(loaded?.doc.items[0].comment).toBe("修改说明");

    // Empty save physically deletes sidecar file while source remains untouched
    const cleared = await service.save({ notePath: "docs/plan.md", items: [] }, "sidecar-first");
    expect(cleared?.deleted).toBe(true);
    expect(mem.files.has("docs/plan.annotations.md")).toBe(false);
    expect(mem.files.get("docs/plan.md")).toBe(sourceContent);
  });

  it("auto-routes to plugin-dir ONLY when BOTH dual notesync-mirror sentinels exist (single sentinel stays sidecar)", async () => {
    const single = createMemoryAdapter({
      "00_最近更新.md": "# index",
      "notes/a.md": "# a",
    });
    const singleService = new AnnotationStorageService({
      configDir: ".obsidian",
      adapter: single.adapter,
    });
    expect(await singleService.isMirrorVault()).toBe(false);
    const singleRoute = await singleService.resolveRoute("notes/a.md", "sidecar-first");
    expect(singleRoute?.route).toBe("sidecar");
    expect(singleRoute?.reason).toBe("default-sidecar");

    const dual = createMemoryAdapter({
      "00_最近更新.md": "# index",
      "00_目录总览.md": "# toc",
      "notes/a.md": "# a",
    });
    const dualService = new AnnotationStorageService({
      configDir: ".obsidian-mobile",
      adapter: dual.adapter,
    });
    expect(await dualService.isMirrorVault()).toBe(true);
    const saved = await dualService.save(makeDoc("notes/a.md"), "sidecar-first");
    expect(saved?.storage.route).toBe("plugin-dir");
    expect(saved?.storage.reason).toBe("mirror-vault-detected");
    expect(saved?.storage.targetPath.startsWith(".obsidian-mobile/plugins/readable-md/annotations/")).toBe(true);
    expect(dual.files.has("notes/a.annotations.md")).toBe(false);
    expect(dual.files.get("notes/a.md")).toBe("# a");
  });

  it("supports explicit plugin-dir mode and EACCES/EROFS fallback with auto-cleanup", async () => {
    const eacces = Object.assign(new Error("permission denied"), { code: "EACCES" });
    const ro = createMemoryAdapter({ "ro/doc.md": "# readonly" }, eacces);
    const roService = new AnnotationStorageService({
      configDir: ".obsidian-mobile",
      adapter: ro.adapter,
    });

    const saved = await roService.save(makeDoc("ro/doc.md"), "sidecar-first");
    expect(saved?.fellBackFromSidecar).toBe(true);
    expect(saved?.storage.route).toBe("plugin-dir");
    expect(saved?.storage.reason).toBe("write-permission-fallback");
    expect(ro.files.has("ro/doc.annotations.md")).toBe(false);
    expect(ro.files.get("ro/doc.md")).toBe("# readonly");

    // Subsequent load picks up the fallback file transparently
    const loaded = await roService.load("ro/doc.md", "sidecar-first");
    expect(loaded?.storage.reason).toBe("write-permission-fallback");
    expect(loaded?.doc.items).toHaveLength(1);

    // Clearing removes fallback file too
    const cleared = await roService.save({ notePath: "ro/doc.md", items: [] }, "sidecar-first");
    expect(cleared?.deleted).toBe(true);
    expect(ro.files.has(saved?.storage.targetPath as string)).toBe(false);

    // Explicit plugin-dir mode ignores writable vault root
    const explicit = createMemoryAdapter({ "notes/b.md": "# b" });
    const explicitService = new AnnotationStorageService({
      configDir: ".obsidian",
      adapter: explicit.adapter,
    });
    const exRoute = await explicitService.resolveRoute("notes/b.md", "plugin-dir");
    expect(exRoute?.route).toBe("plugin-dir");
    expect(exRoute?.reason).toBe("user-setting-plugin-dir");
  });

  it("rejects self-annotation on *.annotations.md and rethrows non-permission write errors", async () => {
    const mem = createMemoryAdapter({ "docs/x.annotations.md": "# sidecar" });
    const service = new AnnotationStorageService({
      configDir: ".obsidian",
      adapter: mem.adapter,
    });

    expect(await service.resolveRoute("docs/x.annotations.md", "sidecar-first")).toBeNull();
    expect(await service.load("docs/x.annotations.md", "sidecar-first")).toBeNull();
    expect(await service.save(makeDoc("docs/x.annotations.md"), "sidecar-first")).toBeNull();
    expect(mem.writes).toEqual([]);

    const enospc = new Error("ENOSPC: no space left on device");
    const full = createMemoryAdapter({ "docs/y.md": "# y" }, enospc);
    const fullService = new AnnotationStorageService({
      configDir: ".obsidian",
      adapter: full.adapter,
    });
    await expect(fullService.save(makeDoc("docs/y.md"), "sidecar-first")).rejects.toThrow("ENOSPC");

    // Invalidate cache refreshes dual-sentinel detection
    const invalidateSpy = vi.spyOn(full.adapter, "exists");
    fullService.invalidateMirrorCache();
    await fullService.isMirrorVault();
    await fullService.isMirrorVault();
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    fullService.invalidateMirrorCache();
    await fullService.isMirrorVault();
    expect(invalidateSpy).toHaveBeenCalledTimes(2);
  });
});
