import {
  ANNOTATION_INTENT_HINTS,
  ANNOTATION_INTENT_LABELS,
  ANNOTATION_INTENTS,
} from "../constants";
import { extractCellVisibleText } from "../table/sizer";
import type {
  AnnotationAnchorHint,
  AnnotationIntent,
  AnnotationItem,
  ResolvedAnnotationAnchor,
  ResolvedAnnotationStorage,
} from "../types";
import {
  extractMermaidTargetAnchor,
  extractTableCellAnchor,
} from "./anchor-resolver";
import { formatLineRange } from "./markdown-codec";

const SKIP_SEL =
  ".katex,.katex-mathml,svg,button,.rmd-col-resizer,.rmd-hover-actions,.rmd-ann-bubble,.rmd-ann-popover";
const MERMAID_SEL = "g.node,g.cluster,g.actor";
const UI_SEL =
  ".rmd-ann-bubble,.rmd-ann-popover,.rmd-ann-drawer,.rmd-ann-pill,.rmd-hover-actions,.rmd-col-resizer,.block-language-mermaid svg,.mermaid svg";

export interface ReadingAnnotatorCallbacks {
  resolveAnchor: (hint: AnnotationAnchorHint) => Promise<ResolvedAnnotationAnchor>;
  onCreateAnnotation: (
    intent: AnnotationIntent,
    anchor: ResolvedAnnotationAnchor,
    comment: string
  ) => Promise<void>;
  onToggleReviewMode: () => void;
  onToggleDrawer: () => void;
  onFocusAnnotation: (index: number) => void;
  onZoomDiagram: (svg: SVGSVGElement, title: string) => void;
}

export interface ReadingAnnotatorHandle {
  updateState: (state: {
    enabled: boolean;
    showIndicator: boolean;
    reviewMode: boolean;
    drawerOpen: boolean;
    items: AnnotationItem[];
  }) => void;
  handleMermaidClick: (svg: SVGSVGElement, title: string, ev?: Event) => boolean;
  scrollToAnnotation: (index: number, lineStart?: number) => void;
  clearInlineMarkers: () => void;
  destroy: () => void;
}

export function mk<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
  parent?: Element
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

export function mkBtn(
  cls: string,
  text: string,
  parent: Element,
  onClick?: (e: MouseEvent) => void,
  aria?: string
): HTMLButtonElement {
  const b = mk("button", cls, text, parent);
  b.type = "button";
  if (aria) b.setAttribute("aria-label", aria);
  if (onClick) b.addEventListener("click", onClick);
  return b;
}

export function clr(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function rmIntents(el: Element): void {
  for (let i = 0; i < ANNOTATION_INTENTS.length; i++) {
    el.classList.remove("rmd-ann-intent-" + ANNOTATION_INTENTS[i]);
  }
}

export function fmtLoc(a: {
  lineStart: number;
  lineEnd: number;
  sectionPath?: string;
  targetKind: string;
  tableRowLabel?: string;
  tableColHeader?: string;
  mermaidNodeLabel?: string;
}): string {
  const p: string[] = [];
  const lr = formatLineRange(a.lineStart, a.lineEnd);
  if (lr) p.push(lr);
  if (a.sectionPath) p.push("§" + a.sectionPath);
  if (a.targetKind === "table-cell") {
    p.push("表格(" + (a.tableRowLabel || "行") + " / " + (a.tableColHeader || "列") + ")");
  } else if (a.targetKind === "mermaid-node") {
    p.push("Mermaid(" + (a.mermaidNodeLabel || "节点") + ")");
  } else if (a.targetKind === "mermaid-diagram") {
    p.push("Mermaid(整体)");
  }
  return p.join(" · ");
}

export function mkBadge(storage: ResolvedAnnotationStorage | null, parent: Element): HTMLSpanElement {
  const plugin = Boolean(storage && storage.route === "plugin-dir");
  const label = !plugin
    ? "同目录 .annotations.md"
    : storage && storage.reason === "mirror-vault-detected"
      ? "插件目录·镜像保护"
      : storage && storage.reason === "write-permission-fallback"
        ? "插件目录·只读回退"
        : "插件目录存储";
  const sp = mk(
    "span",
    "rmd-ann-storage-badge " + (plugin ? "rmd-ann-storage-badge--plugin" : "rmd-ann-storage-badge--sidecar"),
    label,
    parent
  );
  if (storage) sp.title = storage.targetPath;
  return sp;
}

export function mkIntentChips(
  parent: Element,
  initial: AnnotationIntent,
  onPick: (intent: AnnotationIntent) => void
): HTMLDivElement {
  const wrap = mk("div", "rmd-a-chips", undefined, parent);
  const btns: HTMLButtonElement[] = [];
  let cur = initial;
  const sync = (): void => {
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("is-active", ANNOTATION_INTENTS[i] === cur);
    }
  };
  for (let i = 0; i < ANNOTATION_INTENTS.length; i++) {
    const it = ANNOTATION_INTENTS[i];
    const b = mkBtn("rmd-ann-chip rmd-ann-intent-" + it, ANNOTATION_INTENT_LABELS[it], wrap, () => {
      cur = it;
      sync();
      onPick(it);
    });
    b.title = ANNOTATION_INTENT_HINTS[it];
    btns.push(b);
  }
  sync();
  return wrap;
}

const ws = (s: string): string => s.replace(/\s+/g, " ").trim();
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

function lineBounds(el: Element | null, root: Element): { s: number; e: number } | null {
  for (let c = el; c && c !== root; c = c.parentElement) {
    const sr = c.getAttribute("data-rmd-line-start");
    if (sr) {
      const s = parseInt(sr, 10);
      const e = parseInt(c.getAttribute("data-rmd-line-end") || sr, 10);
      if (s > 0) return { s, e: e >= s ? e : s };
    }
  }
  return null;
}

function nearHeading(el: Element | null, root: Element): string | undefined {
  for (let d = 0, c = el; d < 3 && c && c !== root; d++, c = c.parentElement) {
    for (let sb = c.previousElementSibling; sb; sb = sb.previousElementSibling) {
      if (/^H[1-6]$/i.test(sb.tagName)) {
        const t = (sb.textContent || "").trim();
        if (t) return t;
      }
      const hs = sb.querySelectorAll("h1,h2,h3,h4,h5,h6");
      if (hs.length) {
        const t = (hs[hs.length - 1].textContent || "").trim();
        if (t) return t;
      }
    }
  }
  return undefined;
}

function bestBlock(root: Element, line: number): Element | null {
  if (line <= 0) return null;
  const els = root.querySelectorAll("[data-rmd-line-start]");
  let best: Element | null = null;
  let span = Infinity;
  for (let i = 0; i < els.length; i++) {
    const s = parseInt(els[i].getAttribute("data-rmd-line-start") || "", 10);
    const e = parseInt(els[i].getAttribute("data-rmd-line-end") || String(s), 10);
    if (line >= s && line <= e && e - s < span) {
      span = e - s;
      best = els[i];
    }
  }
  return best;
}

function wrapText(block: Element, needle: string, intent: AnnotationIntent, idx: number): boolean {
  const q = ws(needle).split("\n")[0];
  if (!q) return false;
  const wk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let n = wk.nextNode(); n; n = wk.nextNode()) {
    const pos = (n.nodeValue || "").indexOf(q);
    if (pos < 0) continue;
    let skip = false;
    for (let p = n.parentElement; p && p !== block; p = p.parentElement) {
      if (p.matches(SKIP_SEL) || p.classList.contains("rmd-ann-mark")) {
        skip = true;
        break;
      }
    }
    if (skip) continue;
    const tn = pos > 0 ? (n as Text).splitText(pos) : (n as Text);
    if (tn.nodeValue && tn.nodeValue.length > q.length) tn.splitText(q.length);
    const m = mk("mark", "rmd-ann-mark rmd-ann-intent-" + intent);
    m.setAttribute("data-rmd-ann-idx", String(idx));
    if (tn.parentNode) {
      tn.parentNode.insertBefore(m, tn);
      m.appendChild(tn);
      return true;
    }
  }
  return false;
}

export function createReadingAnnotator(
  hostEl: HTMLElement,
  previewEl: HTMLElement,
  cb: ReadingAnnotatorCallbacks
): ReadingAnnotatorHandle {
  hostEl.classList.add("rmd-ann-host");

  let pill: HTMLDivElement | null = null;
  let pillBtn: HTMLButtonElement | null = null;
  let pillSep: HTMLSpanElement | null = null;
  let pillDrawerBtn: HTMLButtonElement | null = null;
  let bubble: HTMLDivElement | null = null;
  let popover: HTMLDivElement | null = null;
  let enabled = true;
  let showInd = true;
  let review = false;
  let drawerOpen = false;
  let items: AnnotationItem[] = [];
  let selTimer: number | null = null;
  let pulseTimer: number | null = null;
  let pulsed: Element | null = null;
  let seq = 0;

  const rmEl = (el: Element | null): void => {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  };
  const closeBubble = (): void => { rmEl(bubble); bubble = null; };
  const closeAll = (): void => { closeBubble(); rmEl(popover); popover = null; };

  const place = (el: HTMLElement, rect: DOMRect): void => {
    const hr = hostEl.getBoundingClientRect();
    const hw = hr.width || hostEl.clientWidth || 700;
    const hh = hr.height || hostEl.clientHeight || 500;
    const ew = el.offsetWidth || 300;
    const eh = el.offsetHeight || 36;
    const rt = rect.top - hr.top;
    el.style.top = Math.round(clamp(rt >= eh + 12 ? rt - eh - 8 : rect.bottom - hr.top + 8, 8, Math.max(8, hh - eh - 8))) + "px";
    el.style.left = Math.round(clamp(rect.left - hr.left, 8, Math.max(8, hw - ew - 8))) + "px";
  };

  const openPopover = (rect: DOMRect, anchor: ResolvedAnnotationAnchor, init: AnnotationIntent): void => {
    closeBubble();
    let intent = init;
    const pop = mk("div", "rmd-ann-popover");
    const top = mk("div", "rmd-a-top", undefined, pop);
    const prev = mk("div", "rmd-a-prev rmd-ann-intent-" + intent);
    mkIntentChips(top, intent, (it) => {
      intent = it;
      rmIntents(prev);
      prev.classList.add("rmd-ann-intent-" + it);
    });
    mkBtn("rmd-a-x", "×", top, closeAll, "关闭批注框");
    const q = ws(anchor.quote);
    prev.textContent = [fmtLoc({ ...anchor, sectionPath: undefined }), q.length > 60 ? q.slice(0, 60) + "…" : q].filter(Boolean).join(" · ");
    pop.appendChild(prev);
    const ta = mk("textarea", "rmd-ann-textarea", undefined, pop);
    ta.rows = 3;
    ta.placeholder = "输入给 AI 的修改指令（Ctrl+Enter 保存）...";
    let busy = false;
    const save = async (): Promise<void> => {
      if (busy) return;
      busy = true;
      await cb.onCreateAnnotation(intent, anchor, ta.value.trim());
      closeAll();
      const s = window.getSelection();
      if (s && s.removeAllRanges) s.removeAllRanges();
    };
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); closeAll(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void save(); }
    });
    const foot = mk("div", "rmd-a-foot", undefined, pop);
    mk("span", "rmd-a-hint", "Ctrl+Enter 保存", foot);
    const btns = mk("div", "rmd-a-btns", undefined, foot);
    mkBtn("rmd-a-btn", "取消", btns, closeAll);
    mkBtn("rmd-a-btn rmd-a-pri", "保存批注", btns, () => void save());
    pop.style.left = "8px";
    pop.style.top = "8px";
    hostEl.appendChild(pop);
    popover = pop;
    place(pop, rect);
    ta.focus();
  };

  const openBubble = (rect: DOMRect, anchor: ResolvedAnnotationAnchor, zoom?: { svg: SVGSVGElement; title: string }): void => {
    closeAll();
    const b = mk("div", "rmd-ann-bubble");
    const keepSel = (e: Event): void => { e.preventDefault(); e.stopPropagation(); };
    for (let i = 0; i < ANNOTATION_INTENTS.length; i++) {
      const it = ANNOTATION_INTENTS[i];
      const btn = mkBtn("rmd-ann-intent-btn rmd-ann-intent-" + it, ANNOTATION_INTENT_LABELS[it], b, (e) => {
        e.stopPropagation();
        openPopover(rect, anchor, it);
      });
      btn.title = ANNOTATION_INTENT_HINTS[it];
      btn.addEventListener("mousedown", keepSel);
    }
    if (zoom) {
      mk("span", "rmd-a-sep", undefined, b);
      const zb = mkBtn("rmd-ann-zoom-btn", "⤢ 放大", b, (e) => {
        e.stopPropagation();
        closeAll();
        cb.onZoomDiagram(zoom.svg, zoom.title);
      });
      zb.addEventListener("mousedown", keepSel);
    }
    b.style.left = "8px";
    b.style.top = "8px";
    hostEl.appendChild(b);
    bubble = b;
    place(b, rect);
  };

  const clearMarkers = (): void => {
    const ms = previewEl.querySelectorAll("mark.rmd-ann-mark");
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i], p = m.parentNode;
      if (!p) continue;
      while (m.firstChild) p.insertBefore(m.firstChild, m);
      p.removeChild(m);
      if (p.normalize) p.normalize();
    }
    const els = previewEl.querySelectorAll(".rmd-ann-cell-marked,.rmd-ann-block-marked,.rmd-ann-mermaid-marked,.rmd-ann-mermaid-node-marked,.rmd-ann-pulse");
    for (let i = 0; i < els.length; i++) {
      els[i].classList.remove("rmd-ann-cell-marked", "rmd-ann-block-marked", "rmd-ann-mermaid-marked", "rmd-ann-mermaid-node-marked", "rmd-ann-pulse");
      rmIntents(els[i]);
      els[i].removeAttribute("data-rmd-ann-idx");
    }
    pulsed = null;
  };

  const findCell = (it: AnnotationItem): HTMLTableCellElement | null => {
    const sc = bestBlock(previewEl, it.lineStart) || previewEl;
    const tbls = sc.matches("table") ? [sc] : Array.from(sc.querySelectorAll("table"));
    const list = tbls.length ? tbls : Array.from(previewEl.querySelectorAll("table"));
    const wr = ws(it.tableRowLabel || ""), wc = ws(it.tableColHeader || ""), wq = ws(it.quote || "");
    let fb: HTMLTableCellElement | null = null;
    for (let t = 0; t < list.length; t++) {
      const cs = list[t].querySelectorAll("td,th");
      for (let c = 0; c < cs.length; c++) {
        const cell = cs[c] as HTMLTableCellElement;
        if (cell.closest(".bases-view,.bases-table-view")) continue;
        const info = extractTableCellAnchor(cell);
        if (wr && wc && ws(info.tableRowLabel) === wr && ws(info.tableColHeader) === wc) return cell;
        if (!fb && wq && ws(extractCellVisibleText(cell)).indexOf(wq) >= 0) fb = cell;
      }
    }
    return fb;
  };

  const findMermaid = (line: number): Element | null => {
    const raw = previewEl.querySelectorAll(".block-language-mermaid, .mermaid");
    if (!raw.length) return null;
    const seen = new Set<Element>();
    const bs: Element[] = [];
    for (let i = 0; i < raw.length; i++) {
      const outer = raw[i].closest(".block-language-mermaid") || raw[i];
      if (!seen.has(outer)) { seen.add(outer); bs.push(outer); }
    }
    let best: Element | null = null, span = Infinity;
    for (let i = 0; i < bs.length; i++) {
      const b = lineBounds(bs[i], previewEl);
      if (b && line >= b.s && line <= b.e && b.e - b.s < span) { span = b.e - b.s; best = bs[i]; }
    }
    return best || bs[0];
  };

  const syncUi = (): void => {
    const isPrint = Boolean(previewEl.closest(".print"));
    hostEl.classList.toggle("rmd-review-mode-active", enabled && review);
    if (!enabled || !showInd || isPrint) {
      rmEl(pill);
      pill = pillBtn = pillSep = pillDrawerBtn = null;
    } else {
      if (!pill) {
        pill = mk("div", "rmd-ann-pill", undefined, hostEl);
        pillBtn = mkBtn("rmd-ann-pill-btn", "", pill, (e) => { e.stopPropagation(); cb.onToggleReviewMode(); });
        pillSep = mk("span", "rmd-a-sep", undefined, pill);
        pillDrawerBtn = mkBtn("rmd-ann-pill-drawer-btn", "清单", pill, (e) => { e.stopPropagation(); cb.onToggleDrawer(); }, "打开批注清单");
      }
      const n = items.length;
      pillBtn!.textContent = (review ? "✎ 审阅中" : "✎ 批注") + (n > 0 ? " (" + n + ")" : "");
      pillBtn!.setAttribute("aria-pressed", review ? "true" : "false");
      const showD = n > 0 || review;
      pillSep!.style.display = pillDrawerBtn!.style.display = showD ? "" : "none";
      pill.classList.toggle("is-active", review);
      pill.classList.toggle("has-items", n > 0);
    }

    clearMarkers();
    if (!enabled || (!review && !drawerOpen) || isPrint) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], cls = "rmd-ann-intent-" + it.intent;
      if (it.targetKind === "table-cell") {
        const cell = findCell(it);
        if (cell) { cell.classList.add("rmd-ann-cell-marked", cls); cell.setAttribute("data-rmd-ann-idx", String(it.index)); }
      } else if (it.targetKind === "mermaid-node" || it.targetKind === "mermaid-diagram") {
        const blk = findMermaid(it.lineStart);
        if (!blk) continue;
        let hit: Element | null = null;
        if (it.targetKind === "mermaid-node" && it.mermaidNodeLabel) {
          const want = ws(it.mermaidNodeLabel), ns = blk.querySelectorAll(MERMAID_SEL);
          for (let j = 0; j < ns.length; j++) {
            const t = ws(ns[j].textContent || "");
            if (t && (t === want || t.indexOf(want) >= 0 || want.indexOf(t) >= 0)) { hit = ns[j]; break; }
          }
        }
        (hit || blk).classList.add(hit ? "rmd-ann-mermaid-node-marked" : "rmd-ann-mermaid-marked", cls);
        (hit || blk).setAttribute("data-rmd-ann-idx", String(it.index));
      } else {
        const blk = bestBlock(previewEl, it.lineStart);
        if (blk && !(it.quote && wrapText(blk, it.quote, it.intent, it.index))) {
          blk.classList.add("rmd-ann-block-marked", cls);
          blk.setAttribute("data-rmd-ann-idx", String(it.index));
        }
      }
    }
  };

  const onSel = (ev: Event): void => {
    if (!enabled || !review || previewEl.closest(".print")) return;
    if (ev.target instanceof Element && ev.target.closest(UI_SEL)) return;
    if (selTimer !== null) window.clearTimeout(selTimer);
    selTimer = window.setTimeout(() => {
      selTimer = null;
      if (!enabled || !review || popover) return;
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) { closeBubble(); return; }
      const text = sel.toString().trim();
      if (!text) { closeBubble(); return; }
      const rng = sel.getRangeAt(0);
      const anc = rng.commonAncestorContainer instanceof Element ? rng.commonAncestorContainer : rng.commonAncestorContainer.parentElement;
      if (!anc || !previewEl.contains(anc)) return;
      const st = rng.startContainer instanceof Element ? rng.startContainer : rng.startContainer.parentElement;
      const cell = st ? (st.closest("td,th") as HTMLTableCellElement | null) : null;
      const inTbl = Boolean(cell && !cell.closest(".bases-view,.bases-table-view") && previewEl.contains(cell));
      const b = lineBounds(st || anc, previewEl);
      const hint: AnnotationAnchorHint = {
        selectedText: text,
        targetKind: inTbl ? "table-cell" : "text",
        blockLineStart: b ? b.s : undefined,
        blockLineEnd: b ? b.e : undefined,
        nearestHeadingText: nearHeading(st || anc, previewEl),
      };
      if (inTbl && cell) Object.assign(hint, extractTableCellAnchor(cell));
      const rect = rng.getBoundingClientRect();
      const mySeq = ++seq;
      void cb.resolveAnchor(hint).then((res) => {
        if (mySeq === seq && review && enabled) openBubble(rect, res);
      });
    }, 40);
  };

  const onClick = (ev: Event): void => {
    if (!enabled || (!review && !drawerOpen)) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return;
    const hit = ev.target instanceof Element ? ev.target.closest("[data-rmd-ann-idx]") : null;
    const idx = hit ? parseInt(hit.getAttribute("data-rmd-ann-idx") || "", 10) : 0;
    if (idx > 0) cb.onFocusAnnotation(idx);
  };

  const onKey = (ev: Event): void => {
    if ((ev as KeyboardEvent).key === "Escape" && (bubble || popover)) closeAll();
  };

  previewEl.addEventListener("mouseup", onSel);
  previewEl.addEventListener("keyup", onSel);
  previewEl.addEventListener("scroll", closeBubble, { passive: true });
  previewEl.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  syncUi();

  return {
    updateState(s) {
      enabled = s.enabled;
      showInd = s.showIndicator;
      review = s.reviewMode;
      drawerOpen = s.drawerOpen;
      items = s.items;
      if (!enabled || !review) closeAll();
      syncUi();
    },
    handleMermaidClick(svg, title, ev) {
      if (!enabled || !review || previewEl.closest(".print")) return false;
      if (selTimer !== null) { window.clearTimeout(selTimer); selTimer = null; }
      const tgt = ev ? ev.target : null;
      const m = extractMermaidTargetAnchor(svg, tgt);
      const b = lineBounds(svg, previewEl);
      const el = tgt instanceof Element ? tgt.closest(MERMAID_SEL) || svg : svg;
      const rect = el.getBoundingClientRect();
      const mySeq = ++seq;
      void cb.resolveAnchor({
        selectedText: m.quote,
        targetKind: m.targetKind,
        blockLineStart: b ? b.s : undefined,
        blockLineEnd: b ? b.e : undefined,
        mermaidNodeLabel: m.mermaidNodeLabel,
        nearestHeadingText: nearHeading(svg, previewEl),
      }).then((res) => {
        if (mySeq === seq && review && enabled) openBubble(rect, res, { svg, title });
      });
      return true;
    },
    scrollToAnnotation(index, lineStart) {
      const target =
        previewEl.querySelector('[data-rmd-ann-idx="' + index + '"]') ||
        (lineStart ? bestBlock(previewEl, lineStart) : null);
      if (!target) return;
      if ((target as HTMLElement).scrollIntoView) {
        (target as HTMLElement).scrollIntoView({ block: "center", behavior: "auto" });
      }
      if (pulsed) pulsed.classList.remove("rmd-ann-pulse");
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      target.classList.add("rmd-ann-pulse");
      pulsed = target;
      pulseTimer = window.setTimeout(() => {
        if (pulsed) { pulsed.classList.remove("rmd-ann-pulse"); pulsed = null; }
        pulseTimer = null;
      }, 1200);
    },
    clearInlineMarkers: clearMarkers,
    destroy() {
      if (selTimer !== null) window.clearTimeout(selTimer);
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      closeAll();
      clearMarkers();
      rmEl(pill);
      previewEl.removeEventListener("mouseup", onSel);
      previewEl.removeEventListener("keyup", onSel);
      previewEl.removeEventListener("scroll", closeBubble);
      previewEl.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      hostEl.classList.remove("rmd-ann-host", "rmd-review-mode-active");
    },
  };
}
