import {
  ANNOTATION_SIDECAR_SUFFIX,
  MIRROR_VAULT_SENTINEL_FILES,
} from "../constants";
import type {
  AnnotationDocument,
  AnnotationStorageMode,
  AnnotationVaultHost,
  ResolvedAnnotationStorage,
} from "../types";
import {
  parseAnnotationsMarkdown,
  serializeAnnotationsMarkdown,
} from "./markdown-codec";

const SIDECAR_PATH_RE = /\.annotations\.md$/i;
const FORBIDDEN_FILENAME_CHARS_RE = /[<>:"/\\|?*\x00-\x1f]/g;
const PERMISSION_MSG_RE = /eacces|erofs|eperm|read-only|permission/i;
const MAX_SLUG_LEN = 96;

export function normalizeVaultPath(rawPath: string): string {
  let path = (rawPath || "").replace(/\\/g, "/").trim();
  while (path.slice(0, 2) === "./") {
    path = path.slice(2);
  }
  while (path.charAt(0) === "/") {
    path = path.slice(1);
  }
  return path.replace(/\/{2,}/g, "/");
}

export function isAnnotationSidecarPath(rawPath: string): boolean {
  return SIDECAR_PATH_RE.test(normalizeVaultPath(rawPath));
}

export function buildSidecarAnnotationPath(notePath: string): string {
  const norm = normalizeVaultPath(notePath);
  return norm.replace(/\.md$/i, "") + ANNOTATION_SIDECAR_SUFFIX;
}

function fnv1aHex8(input: string): string {
  const encoded = encodeURIComponent(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < encoded.length; i++) {
    let byte: number;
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

export function encodeFallbackAnnotationFilename(notePath: string): string {
  const norm = normalizeVaultPath(notePath);
  const hash = fnv1aHex8(norm);
  let slug = norm
    .replace(/\.md$/i, "")
    .replace(/\//g, "__")
    .replace(FORBIDDEN_FILENAME_CHARS_RE, "_")
    .replace(/[. ]+$/g, "");
  if (slug.length > MAX_SLUG_LEN) {
    slug = slug.slice(0, MAX_SLUG_LEN).replace(/[. ]+$/g, "");
  }
  if (!slug) {
    slug = "note";
  }
  return slug + "--" + hash + ANNOTATION_SIDECAR_SUFFIX;
}

export function buildPluginDirAnnotationPath(
  configDir: string | undefined,
  notePath: string
): string {
  const cfg = normalizeVaultPath(configDir || ".obsidian") || ".obsidian";
  return (
    cfg +
    "/plugins/readable-md/annotations/" +
    encodeFallbackAnnotationFilename(notePath)
  );
}

export function isWritePermissionError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return typeof err === "string" && PERMISSION_MSG_RE.test(err);
  }
  const rec = err as { code?: unknown; message?: unknown };
  if (
    rec.code === "EACCES" ||
    rec.code === "EROFS" ||
    rec.code === "EPERM"
  ) {
    return true;
  }
  if (typeof rec.message === "string" && PERMISSION_MSG_RE.test(rec.message)) {
    return true;
  }
  return false;
}

export class AnnotationStorageService {
  private readonly host: AnnotationVaultHost;
  private mirrorCached: boolean | null = null;

  constructor(host: AnnotationVaultHost) {
    this.host = host;
  }

  invalidateMirrorCache(): void {
    this.mirrorCached = null;
  }

  async isMirrorVault(): Promise<boolean> {
    if (this.mirrorCached !== null) {
      return this.mirrorCached;
    }
    const adapter = this.host.adapter;
    if (!adapter) {
      return false;
    }
    let hasAll = true;
    for (let i = 0; i < MIRROR_VAULT_SENTINEL_FILES.length; i++) {
      let exists = false;
      try {
        exists = await adapter.exists(MIRROR_VAULT_SENTINEL_FILES[i]);
      } catch (_err) {
        exists = false;
      }
      if (!exists) {
        hasAll = false;
        break;
      }
    }
    this.mirrorCached = hasAll;
    return hasAll;
  }

  async resolveRoute(
    notePath: string,
    mode: AnnotationStorageMode
  ): Promise<ResolvedAnnotationStorage | null> {
    const normNote = normalizeVaultPath(notePath);
    if (!normNote || isAnnotationSidecarPath(normNote)) {
      return null;
    }
    if (mode === "plugin-dir") {
      return {
        notePath: normNote,
        targetPath: buildPluginDirAnnotationPath(this.host.configDir, normNote),
        route: "plugin-dir",
        reason: "user-setting-plugin-dir",
      };
    }
    if (await this.isMirrorVault()) {
      return {
        notePath: normNote,
        targetPath: buildPluginDirAnnotationPath(this.host.configDir, normNote),
        route: "plugin-dir",
        reason: "mirror-vault-detected",
      };
    }
    return {
      notePath: normNote,
      targetPath: buildSidecarAnnotationPath(normNote),
      route: "sidecar",
      reason: "default-sidecar",
    };
  }

  async load(
    notePath: string,
    mode: AnnotationStorageMode
  ): Promise<{ doc: AnnotationDocument; storage: ResolvedAnnotationStorage } | null> {
    const route = await this.resolveRoute(notePath, mode);
    if (!route) return null;
    const adapter = this.host.adapter;
    if (!adapter) {
      return { doc: { notePath: route.notePath, items: [] }, storage: route };
    }
    if (await adapter.exists(route.targetPath)) {
      const raw = await adapter.read(route.targetPath);
      return {
        doc: parseAnnotationsMarkdown(raw, route.notePath),
        storage: route,
      };
    }
    if (route.route === "sidecar") {
      const fallbackPath = buildPluginDirAnnotationPath(
        this.host.configDir,
        route.notePath
      );
      if (await adapter.exists(fallbackPath)) {
        const raw = await adapter.read(fallbackPath);
        return {
          doc: parseAnnotationsMarkdown(raw, route.notePath),
          storage: {
            notePath: route.notePath,
            targetPath: fallbackPath,
            route: "plugin-dir",
            reason: "write-permission-fallback",
          },
        };
      }
    }
    return { doc: { notePath: route.notePath, items: [] }, storage: route };
  }

  async save(
    doc: AnnotationDocument,
    mode: AnnotationStorageMode
  ): Promise<{
    storage: ResolvedAnnotationStorage;
    fellBackFromSidecar: boolean;
    deleted: boolean;
  } | null> {
    const normNote = normalizeVaultPath(doc.notePath);
    if (!normNote || isAnnotationSidecarPath(normNote)) {
      return null;
    }
    const route = await this.resolveRoute(normNote, mode);
    if (!route) return null;

    // Redline R1: hard guard ensuring annotations can NEVER overwrite the source note
    if (route.targetPath === normNote) {
      throw new Error("Refusing to write annotations onto source note: " + normNote);
    }

    const adapter = this.host.adapter;
    if (!adapter) {
      return { storage: route, fellBackFromSidecar: false, deleted: false };
    }

    if (doc.items.length === 0) {
      let deleted = false;
      if (await adapter.exists(route.targetPath)) {
        await adapter.remove(route.targetPath);
        deleted = true;
      }
      if (route.route === "sidecar") {
        const fallbackPath = buildPluginDirAnnotationPath(
          this.host.configDir,
          normNote
        );
        if (fallbackPath !== normNote && (await adapter.exists(fallbackPath))) {
          await adapter.remove(fallbackPath);
          deleted = true;
        }
      }
      return { storage: route, fellBackFromSidecar: false, deleted };
    }

    const payload = serializeAnnotationsMarkdown({
      notePath: normNote,
      items: doc.items,
    });

    try {
      await this.ensureParentDir(route.targetPath);
      await adapter.write(route.targetPath, payload);
      return { storage: route, fellBackFromSidecar: false, deleted: false };
    } catch (err) {
      if (route.route === "sidecar" && isWritePermissionError(err)) {
        const fallbackPath = buildPluginDirAnnotationPath(
          this.host.configDir,
          normNote
        );
        if (fallbackPath === normNote) {
          throw new Error(
            "Refusing to write fallback annotations onto source note: " + normNote
          );
        }
        const fallbackStorage: ResolvedAnnotationStorage = {
          notePath: normNote,
          targetPath: fallbackPath,
          route: "plugin-dir",
          reason: "write-permission-fallback",
        };
        await this.ensureParentDir(fallbackPath);
        await adapter.write(fallbackPath, payload);
        return {
          storage: fallbackStorage,
          fellBackFromSidecar: true,
          deleted: false,
        };
      }
      throw err;
    }
  }

  private async ensureParentDir(filePath: string): Promise<void> {
    const adapter = this.host.adapter;
    if (!adapter) return;
    const norm = normalizeVaultPath(filePath);
    const parts = norm.split("/");
    if (parts.length <= 1) return;
    let current = "";
    for (let i = 0; i < parts.length - 1; i++) {
      current = current ? current + "/" + parts[i] : parts[i];
      if (!(await adapter.exists(current))) {
        await adapter.mkdir(current);
      }
    }
  }
}
