import { MarkdownView, Notice } from "obsidian";
import type { App, Editor, Menu } from "obsidian";
import type { BreakoutLayoutManager } from "../table/breakout";
import { copyTextToClipboard } from "../table/micro-actions";
import type {
  AnnotationDocument,
  AnnotationIntent,
  AnnotationVaultAdapter,
  AnnotationVaultHost,
  ReadableMdSettings,
  ResolvedAnnotationAnchor,
  ResolvedAnnotationStorage,
} from "../types";
import { resolveAnnotationAnchorFromSource } from "./anchor-resolver";
import { createAnnotationDrawer } from "./annotation-drawer";
import type { AnnotationDrawerHandle } from "./annotation-drawer";
import { buildAiRevisionPrompt, sortAnnotationsCanonical } from "./markdown-codec";
import { QuickAnnotationModal } from "./quick-annotation-modal";
import { createReadingAnnotator } from "./reading-annotator";
import type { ReadingAnnotatorHandle } from "./reading-annotator";
import {
  AnnotationStorageService,
  isAnnotationSidecarPath,
  normalizeVaultPath,
} from "./storage";

interface LeafEntry {
  previewEl: HTMLElement;
  notePath: string;
  doc: AnnotationDocument;
  storage: ResolvedAnnotationStorage | null;
  annotator: ReadingAnnotatorHandle;
  drawer: AnnotationDrawerHandle;
  drawerOpen: boolean;
  seq: number;
}

export interface AnnotationControllerOptions {
  app: App;
  getSettings: () => ReadableMdSettings;
  breakoutManager: BreakoutLayoutManager;
  onZoomDiagram: (svg: SVGSVGElement, title: string) => void;
}

export interface AnnotationControllerHandle {
  isReviewMode: () => boolean;
  syncView: (view: MarkdownView) => void;
  tryHandleMermaidClick: (svg: SVGSVGElement, title: string, ev?: Event) => boolean;
  handleEditorMenu: (menu: Menu, editor: Editor, view: MarkdownView) => void;
  toggleReviewMode: () => void;
  toggleDrawer: () => void;
  addAnnotationForActiveView: () => Promise<void>;
  copyAiPromptForActiveView: () => Promise<void>;
  clearActiveDocumentAnnotations: () => Promise<void>;
  onSettingsChanged: () => void;
  destroy: () => void;
}

function buildVaultHost(app: App): AnnotationVaultHost | null {
  const v = (app as unknown as { vault?: { configDir?: string; adapter?: Partial<AnnotationVaultAdapter> } }).vault;
  const a = v && v.adapter;
  if (!a || !a.exists || !a.read || !a.write || !a.mkdir || !a.remove) return null;
  return {
    configDir: v!.configDir,
    adapter: {
      exists: (p) => a.exists!(p),
      read: (p) => a.read!(p),
      write: (p, d) => a.write!(p, d),
      mkdir: (p) => a.mkdir!(p),
      remove: (p) => a.remove!(p),
    },
  };
}

export function createAnnotationController(
  opts: AnnotationControllerOptions
): AnnotationControllerHandle {
  const host = buildVaultHost(opts.app);
  const store = host ? new AnnotationStorageService(host) : null;
  const leaves = new Map<HTMLElement, LeafEntry>();
  let reviewMode = false;

  const mode = () => opts.getSettings().annotationStorageMode;
  const activeView = (): MarkdownView | null =>
    opts.app.workspace && opts.app.workspace.getActiveViewOfType
      ? opts.app.workspace.getActiveViewOfType(MarkdownView)
      : null;

  const activeEntry = (): LeafEntry | null => {
    const av = activeView();
    const ce = av ? (av as { containerEl?: HTMLElement }).containerEl : null;
    const rve = ce ? (ce.querySelector(".markdown-reading-view") as HTMLElement | null) : null;
    if (rve && leaves.has(rve)) return leaves.get(rve) || null;
    let first: LeafEntry | null = null;
    leaves.forEach((e) => { if (!first) first = e; });
    return first;
  };

  const readSrc = async (p: string): Promise<string> => {
    if (!host || !host.adapter) return "";
    try { return await host.adapter.read(p); } catch { return ""; }
  };

  const push = (e: LeafEntry): void => {
    const st = opts.getSettings();
    const on = st.enableAnnotationSuite;
    e.annotator.updateState({
      enabled: on,
      showIndicator: st.showAnnotationIndicator,
      reviewMode: on && reviewMode,
      drawerOpen: on && e.drawerOpen,
      items: e.doc.items,
    });
    e.drawer.update({ open: on && e.drawerOpen, reviewMode: on && reviewMode, doc: e.doc, storage: e.storage });
  };

  const loadDoc = async (p: string): Promise<AnnotationDocument> => {
    let hit: AnnotationDocument | null = null;
    leaves.forEach((e) => { if (e.notePath === p && !hit) hit = e.doc; });
    if (hit) return hit;
    const loaded = store ? await store.load(p, mode()) : null;
    return loaded ? loaded.doc : { notePath: p, items: [] };
  };

  const persist = async (doc: AnnotationDocument): Promise<void> => {
    let saved: ResolvedAnnotationStorage | null = null;
    if (store) {
      const r = await store.save(doc, mode());
      if (r) {
        saved = r.storage;
        if (r.fellBackFromSidecar) new Notice("同目录只读，批注已自动转存至插件目录");
      }
    }
    leaves.forEach((e) => {
      if (e.notePath === doc.notePath) { e.doc = doc; if (saved) e.storage = saved; push(e); }
    });
  };

  const append = async (p: string, intent: AnnotationIntent, a: ResolvedAnnotationAnchor, comment: string): Promise<void> => {
    const base = await loadDoc(p);
    await persist({
      notePath: p,
      items: sortAnnotationsCanonical(base.items.concat([{
        index: base.items.length + 1, intent, lineStart: a.lineStart, lineEnd: a.lineEnd,
        sectionPath: a.sectionPath, targetKind: a.targetKind, tableRowLabel: a.tableRowLabel,
        tableColHeader: a.tableColHeader, mermaidNodeLabel: a.mermaidNodeLabel, quote: a.quote, comment,
      }])),
    });
  };

  const reload = async (e: LeafEntry): Promise<void> => {
    if (!store) return;
    const s = ++e.seq, p = e.notePath;
    const loaded = await store.load(p, mode());
    if (s !== e.seq || e.notePath !== p || !loaded) return;
    e.doc = loaded.doc; e.storage = loaded.storage; push(e);
  };

  const detach = (rve: HTMLElement): void => {
    const e = leaves.get(rve);
    if (!e) return;
    e.annotator.destroy(); e.drawer.destroy(); leaves.delete(rve);
  };

  const toggleReviewMode = (): void => {
    if (!opts.getSettings().enableAnnotationSuite) { new Notice("AI 审阅批注套件已关闭"); return; }
    reviewMode = !reviewMode;
    leaves.forEach(push);
    new Notice(reviewMode ? "已开启审阅批注模式" : "已关闭审阅批注模式（纯净阅读）");
  };

  const openQuick = async (editor: Editor, p: string): Promise<void> => {
    // ANN-2: convert 0-based EditorPosition.line to 1-indexed L<start>-L<end>
    const f = editor.getCursor("from"), t = editor.getCursor("to");
    const ls = f.line + 1, le = t.ch === 0 && t.line > f.line ? t.line : t.line + 1;
    const raw = editor.getSelection ? editor.getSelection().trim() : "";
    const selectedText = raw || (editor.getLine ? (editor.getLine(f.line) || "").trim() : "");
    const src = editor.getValue ? editor.getValue() : await readSrc(p);
    const anchor = resolveAnnotationAnchorFromSource(src, {
      selectedText, targetKind: "text", explicitLineStart: ls, explicitLineEnd: le,
    });
    const storage = store ? await store.resolveRoute(p, mode()) : null;
    new QuickAnnotationModal(opts.app, {
      anchor, storage, onSave: (it, c) => append(p, it, anchor, c),
    }).open();
  };

  const clearNote = async (p: string): Promise<void> => {
    await persist({ notePath: p, items: [] });
    new Notice("已清空并移除当前文档批注文件");
  };

  return {
    isReviewMode: () => reviewMode,
    syncView(view) {
      const ce = (view as { containerEl?: HTMLElement }).containerEl;
      if (!ce) return;
      const rve = ce.querySelector(".markdown-reading-view") as HTMLElement | null;
      const pv = ce.querySelector(".markdown-preview-view") as HTMLElement | null;
      if (!rve || !pv) return;
      const p = view.file && view.file.path ? normalizeVaultPath(view.file.path) : "";
      if (!p || isAnnotationSidecarPath(p) || pv.closest(".print")) { detach(rve); return; }
      let e = leaves.get(rve);
      if (!e) {
        const ne: LeafEntry = {
          previewEl: pv, notePath: p, doc: { notePath: p, items: [] }, storage: null,
          drawerOpen: false, seq: 0,
          annotator: null as unknown as ReadingAnnotatorHandle,
          drawer: null as unknown as AnnotationDrawerHandle,
        };
        ne.annotator = createReadingAnnotator(rve, pv, {
          resolveAnchor: async (h) => resolveAnnotationAnchorFromSource(await readSrc(ne.notePath), h),
          onCreateAnnotation: (it, a, c) => append(ne.notePath, it, a, c),
          onToggleReviewMode: toggleReviewMode,
          onToggleDrawer: () => { ne.drawerOpen = !ne.drawerOpen; push(ne); },
          onFocusAnnotation: (idx) => { ne.drawerOpen = true; push(ne); ne.drawer.focusCard(idx); },
          onZoomDiagram: opts.onZoomDiagram,
        });
        ne.drawer = createAnnotationDrawer(rve, {
          onClose: () => { ne.drawerOpen = false; push(ne); },
          onToggleReviewMode: toggleReviewMode,
          onSelectCard: (idx, ls) => ne.annotator.scrollToAnnotation(idx, ls),
          onEditItem: async (idx, it, c) => {
            const b = await loadDoc(ne.notePath);
            await persist({ notePath: ne.notePath, items: sortAnnotationsCanonical(b.items.map((x) => x.index === idx ? { ...x, intent: it, comment: c } : x)) });
          },
          onDeleteItem: async (idx) => {
            const b = await loadDoc(ne.notePath);
            await persist({ notePath: ne.notePath, items: sortAnnotationsCanonical(b.items.filter((x) => x.index !== idx)) });
          },
          onClearAll: () => clearNote(ne.notePath),
          onLayoutToggle: () => opts.breakoutManager.refreshLeaf(ne.previewEl, true),
        });
        leaves.set(rve, ne);
        void reload(ne);
        return;
      }
      const changed = e.notePath !== p;
      e.notePath = p; e.previewEl = pv;
      if (changed) { e.doc = { notePath: p, items: [] }; e.storage = null; push(e); void reload(e); }
      else push(e);
    },
    tryHandleMermaidClick(svg, title, ev) {
      const rve = svg.closest(".markdown-reading-view") as HTMLElement | null;
      const e = rve ? leaves.get(rve) : undefined;
      return e ? e.annotator.handleMermaidClick(svg, title, ev) : false;
    },
    handleEditorMenu(menu, editor, view) {
      if (!opts.getSettings().enableAnnotationSuite || !menu || !menu.addItem) return;
      const p = view.file && view.file.path ? normalizeVaultPath(view.file.path) : "";
      if (!p || isAnnotationSidecarPath(p)) return;
      menu.addItem((item) => {
        item.setTitle("添加 AI 审阅批注").setIcon("message-square-plus").onClick(() => void openQuick(editor, p));
      });
    },
    toggleReviewMode,
    toggleDrawer() {
      const e = activeEntry();
      if (!e) { new Notice("请在阅读视图中打开批注面板"); return; }
      e.drawerOpen = !e.drawerOpen; push(e);
    },
    async addAnnotationForActiveView() {
      if (!opts.getSettings().enableAnnotationSuite) return;
      const v = activeView();
      const p = v && v.file && v.file.path ? normalizeVaultPath(v.file.path) : "";
      if (!p || isAnnotationSidecarPath(p)) return;
      if (v!.editor && typeof v!.editor.getCursor === "function") { await openQuick(v!.editor, p); return; }
      const sel = window.getSelection();
      const anchor = resolveAnnotationAnchorFromSource(await readSrc(p), {
        selectedText: sel ? sel.toString().trim() : "", targetKind: "text",
      });
      const storage = store ? await store.resolveRoute(p, mode()) : null;
      new QuickAnnotationModal(opts.app, { anchor, storage, onSave: (it, c) => append(p, it, anchor, c) }).open();
    },
    async copyAiPromptForActiveView() {
      const e = activeEntry();
      let doc: AnnotationDocument | null = e ? e.doc : null;
      let st: ResolvedAnnotationStorage | null = e ? e.storage : null;
      if (!doc && store) {
        const v = activeView();
        const p = v && v.file && v.file.path ? normalizeVaultPath(v.file.path) : "";
        if (p && !isAnnotationSidecarPath(p)) {
          const l = await store.load(p, mode());
          if (l) { doc = l.doc; st = l.storage; }
        }
      }
      if (!doc || !doc.items.length) { new Notice("当前文档暂无批注"); return; }
      new Notice((await copyTextToClipboard(buildAiRevisionPrompt(doc, st))) ? "已复制 AI 修订指令包" : "复制失败");
    },
    async clearActiveDocumentAnnotations() {
      const e = activeEntry();
      const v = activeView();
      const p = e ? e.notePath : v && v.file && v.file.path ? normalizeVaultPath(v.file.path) : "";
      if (p && !isAnnotationSidecarPath(p)) await clearNote(p);
    },
    onSettingsChanged() {
      const on = opts.getSettings().enableAnnotationSuite;
      if (!on) reviewMode = false;
      leaves.forEach((e) => {
        if (!on) e.drawerOpen = false;
        push(e);
        if (store) void store.resolveRoute(e.notePath, mode()).then((s) => { e.storage = s; push(e); });
      });
    },
    destroy() {
      leaves.forEach((e) => { e.annotator.destroy(); e.drawer.destroy(); });
      leaves.clear();
    },
  };
}
