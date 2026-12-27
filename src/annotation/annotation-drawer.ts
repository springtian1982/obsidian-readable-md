import {
  ANNOTATION_DRAWER_DESKTOP_MIN_PX,
  ANNOTATION_INTENT_LABELS,
  ANNOTATION_INTENTS,
} from "../constants";
import { copyTextToClipboard } from "../table/micro-actions";
import type {
  AnnotationDocument,
  AnnotationIntent,
  AnnotationItem,
  ResolvedAnnotationStorage,
} from "../types";
import { buildAiRevisionPrompt } from "./markdown-codec";
import { clr, fmtLoc, mk, mkBadge, mkBtn, mkIntentChips } from "./reading-annotator";

export interface AnnotationDrawerCallbacks {
  onClose: () => void;
  onToggleReviewMode: () => void;
  onSelectCard: (index: number, lineStart: number) => void;
  onEditItem: (index: number, intent: AnnotationIntent, comment: string) => Promise<void>;
  onDeleteItem: (index: number) => Promise<void>;
  onClearAll: () => Promise<void>;
  onLayoutToggle: () => void;
}

export interface AnnotationDrawerHandle {
  update: (state: {
    open: boolean;
    reviewMode: boolean;
    doc: AnnotationDocument;
    storage: ResolvedAnnotationStorage | null;
  }) => void;
  focusCard: (index: number) => void;
  destroy: () => void;
}

export function createAnnotationDrawer(
  hostEl: HTMLElement,
  cb: AnnotationDrawerCallbacks
): AnnotationDrawerHandle {
  const aside = mk("aside", "rmd-ann-drawer", undefined, hostEl);
  aside.setAttribute("aria-label", "AI 审阅批注清单");

  let open = false;
  let review = false;
  let doc: AnnotationDocument = { notePath: "", items: [] };
  let storage: ResolvedAnnotationStorage | null = null;
  let filter: "ALL" | AnnotationIntent = "ALL";
  let activeIdx: number | null = null;
  let editIdx: number | null = null;
  let confirming = false;
  let clearTimer: number | null = null;
  let copyTimer: number | null = null;
  let lastOverlay: boolean | null = null;

  const stopConfirm = (): void => {
    confirming = false;
    if (clearTimer !== null) { window.clearTimeout(clearTimer); clearTimer = null; }
  };

  const applyLayout = (force: boolean): void => {
    if (!open) {
      hostEl.classList.remove("rmd-ann-drawer-open", "rmd-a-flex");
      aside.classList.remove("rmd-ann-drawer--overlay");
      lastOverlay = null;
      if (force) cb.onLayoutToggle();
      return;
    }
    const w = hostEl.clientWidth || hostEl.getBoundingClientRect().width;
    const overlay = w > 0 && w < ANNOTATION_DRAWER_DESKTOP_MIN_PX;
    hostEl.classList.add("rmd-ann-drawer-open");
    hostEl.classList.toggle("rmd-a-flex", !overlay);
    aside.classList.toggle("rmd-ann-drawer--overlay", overlay);
    if (force || lastOverlay !== overlay) {
      lastOverlay = overlay;
      cb.onLayoutToggle();
    }
  };

  const renderCard = (item: AnnotationItem, listEl: Element): void => {
    const cls = "rmd-ann-intent-" + item.intent;
    const card = mk("div", "rmd-ann-card " + cls + (activeIdx === item.index ? " is-active" : ""), undefined, listEl);
    card.setAttribute("data-rmd-card-idx", String(item.index));
    card.addEventListener("click", () => {
      activeIdx = item.index;
      cb.onSelectCard(item.index, item.lineStart);
      const prev = aside.querySelectorAll(".rmd-ann-card.is-active");
      for (let i = 0; i < prev.length; i++) prev[i].classList.remove("is-active");
      card.classList.add("is-active");
    });

    const head = mk("div", "rmd-a-row", undefined, card);
    const meta = mk("div", "rmd-a-btns", undefined, head);
    mk("span", "rmd-a-idx", "#" + item.index, meta);
    mk("span", "rmd-ann-intent-badge " + cls, ANNOTATION_INTENT_LABELS[item.intent], meta);

    const ops = mk("div", "rmd-a-btns", undefined, head);
    mkBtn("rmd-a-btn rmd-a-sm", "编辑", ops, (e) => {
      e.stopPropagation();
      editIdx = editIdx === item.index ? null : item.index;
      render();
    });
    mkBtn("rmd-a-btn rmd-a-sm rmd-a-del", "×", ops, (e) => {
      e.stopPropagation();
      void cb.onDeleteItem(item.index);
    }, "删除批注 #" + item.index);

    const lt = fmtLoc(item);
    if (lt) {
      const loc = mk("div", "rmd-a-loc", lt, card);
      loc.title = lt;
    }
    if (item.quote) mk("div", "rmd-a-q", item.quote, card);

    if (editIdx === item.index) {
      let nextIt = item.intent;
      const ed = mk("div", "rmd-a-ed", undefined, card);
      ed.addEventListener("click", (e) => e.stopPropagation());
      mkIntentChips(ed, nextIt, (it) => { nextIt = it; });
      const ta = mk("textarea", "rmd-ann-textarea", undefined, ed);
      ta.rows = 3;
      ta.value = item.comment;
      const save = async (): Promise<void> => {
        editIdx = null;
        await cb.onEditItem(item.index, nextIt, ta.value.trim());
      };
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); editIdx = null; render(); }
        else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void save(); }
      });
      const f = mk("div", "rmd-a-btns", undefined, ed);
      mkBtn("rmd-a-btn rmd-a-sm", "取消", f, () => { editIdx = null; render(); });
      mkBtn("rmd-a-btn rmd-a-sm rmd-a-pri", "保存", f, () => void save());
    } else if (item.comment) {
      mk("div", "rmd-a-cmt", item.comment, card);
    }
  };

  const render = (): void => {
    clr(aside);
    const items = doc.items;

    const hd = mk("div", "rmd-ann-drawer-header", undefined, aside);
    const r1 = mk("div", "rmd-a-row", undefined, hd);
    mk("span", "rmd-a-title", "AI 批注 (" + items.length + ")", r1);
    mkBtn("rmd-a-x", "×", r1, cb.onClose, "收起批注面板");

    const r2 = mk("div", "rmd-a-row", undefined, hd);
    const rb = mkBtn("rmd-ann-review-toggle" + (review ? " is-active" : ""), review ? "✎ 审阅中" : "✎ 开启审阅", r2, cb.onToggleReviewMode);
    rb.setAttribute("aria-pressed", review ? "true" : "false");
    mkBadge(storage, r2);

    const acts = mk("div", "rmd-a-acts", undefined, aside);
    const cp = mkBtn("rmd-a-btn rmd-a-pri", "复制 AI 指令", acts, async () => {
      if (!items.length || !(await copyTextToClipboard(buildAiRevisionPrompt(doc, storage)))) return;
      cp.textContent = "✓ 已复制";
      cp.classList.add("is-copied");
      if (copyTimer !== null) window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => { cp.textContent = "复制 AI 指令"; cp.classList.remove("is-copied"); copyTimer = null; }, 1500);
    });
    cp.disabled = !items.length;

    const cl = mkBtn("rmd-a-btn rmd-a-del" + (confirming ? " is-confirm" : ""), confirming ? "确认清空?" : "清空", acts, async () => {
      if (!items.length) return;
      if (!confirming) {
        confirming = true;
        cl.textContent = "确认清空?";
        cl.classList.add("is-confirm");
        if (clearTimer !== null) window.clearTimeout(clearTimer);
        clearTimer = window.setTimeout(() => { stopConfirm(); cl.textContent = "清空"; cl.classList.remove("is-confirm"); }, 3000);
        return;
      }
      stopConfirm();
      await cb.onClearAll();
    });
    cl.disabled = !items.length;

    const counts: Record<string, number> = {};
    for (let i = 0; i < items.length; i++) counts[items[i].intent] = (counts[items[i].intent] || 0) + 1;
    const fb = mk("div", "rmd-a-chips", undefined, aside);
    mkBtn("rmd-ann-chip" + (filter === "ALL" ? " is-active" : ""), "全部 (" + items.length + ")", fb, () => { filter = "ALL"; render(); });
    for (let i = 0; i < ANNOTATION_INTENTS.length; i++) {
      const it = ANNOTATION_INTENTS[i];
      mkBtn("rmd-ann-chip rmd-ann-intent-" + it + (filter === it ? " is-active" : ""), ANNOTATION_INTENT_LABELS[it] + " (" + (counts[it] || 0) + ")", fb, () => { filter = it; render(); });
    }

    const listEl = mk("div", "rmd-a-list", undefined, aside);
    const vis = filter === "ALL" ? items : items.filter((it) => it.intent === filter);
    if (!vis.length) {
      mk("div", "rmd-a-empty", items.length ? "当前筛选无匹配批注。" : "暂无批注。点击「开启审阅」后划选正文、表格或 Mermaid 节点即可添加。", listEl);
    } else {
      for (let i = 0; i < vis.length; i++) renderCard(vis[i], listEl);
    }
  };

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { if (open) applyLayout(false); }) : null;
  if (ro) ro.observe(hostEl);
  render();

  return {
    update(s) {
      const changed = open !== s.open;
      open = s.open;
      review = s.reviewMode;
      doc = s.doc;
      storage = s.storage;
      if (!open) { editIdx = null; stopConfirm(); }
      applyLayout(changed);
      render();
    },
    focusCard(idx) {
      activeIdx = idx;
      render();
      const el = aside.querySelector('[data-rmd-card-idx="' + idx + '"]') as HTMLElement | null;
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest", behavior: "auto" });
    },
    destroy() {
      stopConfirm();
      if (copyTimer !== null) window.clearTimeout(copyTimer);
      if (ro) ro.disconnect();
      hostEl.classList.remove("rmd-ann-drawer-open", "rmd-a-flex");
      if (aside.parentNode) aside.parentNode.removeChild(aside);
    },
  };
}
