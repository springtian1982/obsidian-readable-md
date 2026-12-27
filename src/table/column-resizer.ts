import {
  COL_RESIZE_HIT_PX,
  COL_RESIZE_SORT_SUPPRESS_MS,
  LP_RESIZER_TOP_CLEARANCE_PX,
  MANUAL_COL_MIN_PX,
} from "../constants";
import type {
  AdjacentColumnResizeResult,
  ColumnResizeSnapshot,
  ColumnResizerCallbacks,
  LpSeamHandlePosition,
  ManualResizeState,
  PipelineMode,
} from "../types";

const RESIZER_CLS = "rmd-col-resizer";
const LP_LAYER_CLS = "rmd-lp-resizer-layer";
const MANUAL_CLS = "rmd-manual-resized";
const SEAM_ATTR = "data-rmd-seam";

const manualStates = new WeakMap<HTMLTableElement, ManualResizeState>();
const activeDragging = new WeakSet<HTMLTableElement>();
const lastEndedAt = new WeakMap<HTMLTableElement, number>();

interface LpOverlayEntry {
  c: ColumnResizerCallbacks;
  l: HTMLElement | null;
  w: HTMLElement | null;
  a: (() => void) | null;
  s: (() => void) | null;
}
const lpOverlays = new WeakMap<HTMLElement, LpOverlayEntry>();

const noNeg0 = (n: number): number => (n === 0 ? 0 : n);
const fin = Number.isFinite;
const halt = (ev: Event): void => {
  ev.stopPropagation();
  ev.preventDefault();
};
const detachEl = (el: Element | null): void => {
  if (el && el.parentElement) el.parentElement.removeChild(el);
};
const clearEl = (el: Element): void => {
  while (el.firstChild) el.removeChild(el.firstChild);
};
const makeHidden = (tag: string, cls: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = cls;
  el.setAttribute("aria-hidden", "true");
  return el;
};
const guardMutate = (cb: ColumnResizerCallbacks, fn: () => void): void => {
  if (cb.onBeforeOverlayMutate) cb.onBeforeOverlayMutate();
  try {
    fn();
  } finally {
    if (cb.onAfterOverlayMutate) cb.onAfterOverlayMutate();
  }
};
const ptrCap = (h: HTMLElement, id: number | null, grab: boolean): void => {
  if (id === null) return;
  const fn = grab ? h.setPointerCapture : h.releasePointerCapture;
  if (typeof fn === "function") {
    try {
      fn.call(h, id);
    } catch {
      // Ignore synthetic events without active pointer id.
    }
  }
};
const winDragEvs = (
  add: boolean,
  hasPtr: boolean,
  mv: EventListener,
  end: EventListener
): void => {
  const m = add ? "addEventListener" : "removeEventListener";
  window[m](hasPtr ? "pointermove" : "mousemove", mv);
  window[m](hasPtr ? "pointerup" : "mouseup", end);
  if (hasPtr) window[m]("pointercancel", end);
  window[m]("blur", end);
};
const findDirect = (parent: Element, cls: string, seam?: number): HTMLElement | null => {
  for (let i = 0; i < parent.children.length; i++) {
    const el = parent.children[i] as HTMLElement;
    if (el.classList.contains(cls) && (seam === undefined || el.getAttribute(SEAM_ATTR) === String(seam))) {
      return el;
    }
  }
  return null;
};
const getHeaderRow = (t: HTMLTableElement): HTMLTableRowElement | null =>
  (t.tHead && t.tHead.rows[0]) || t.rows[0] || null;

function getDirectCols(table: HTMLTableElement): HTMLTableColElement[] {
  const cols: HTMLTableColElement[] = [];
  for (let i = 0; i < table.children.length; i++) {
    const cg = table.children[i];
    if (cg.tagName.toUpperCase() === "COLGROUP") {
      for (let j = 0; j < cg.children.length; j++) {
        if (cg.children[j].tagName.toUpperCase() === "COL") {
          cols.push(cg.children[j] as HTMLTableColElement);
        }
      }
      break;
    }
  }
  return cols;
}

function applyW(el: HTMLElement | undefined, w: number | null): void {
  if (!el) return;
  if (w === null) {
    el.style.removeProperty("width");
    el.style.removeProperty("min-width");
  } else {
    el.style.width = w + "px";
    el.style.minWidth = "0px";
  }
}

/** Pure zero-coupling adjacent-pair resize preserving pair sum & non-adjacent invariance. */
export function computeAdjacentColumnResize(
  snapshot: ColumnResizeSnapshot,
  seamIndex: number,
  rawDx: number,
  minColPx: number = MANUAL_COL_MIN_PX
): AdjacentColumnResizeResult | null {
  const ws = snapshot.colWidthsPx;
  if (ws.length < 2 || !Number.isInteger(seamIndex) || seamIndex < 0 || seamIndex >= ws.length - 1 || !fin(rawDx) || !fin(minColPx) || minColPx < 0) {
    return null;
  }
  const wL = ws[seamIndex];
  const wR = ws[seamIndex + 1];
  if (!fin(wL) || !fin(wR) || wL < 0 || wR < 0) return null;

  const pairSum = wL + wR;
  const minL = Math.min(minColPx, wL);
  const minR = Math.min(minColPx, wR);
  const minDx = minL - wL;
  const maxDx = wR - minR;
  const clampedDx = noNeg0(rawDx < minDx ? minDx : rawDx > maxDx ? maxDx : rawDx);

  let leftWidthPx = wL;
  let rightWidthPx = wR;
  if (clampedDx !== 0) {
    leftWidthPx = Math.max(minL, Math.min(pairSum - minR, Math.round((wL + clampedDx) * 100) / 100));
    rightWidthPx = noNeg0(pairSum - leftWidthPx);
  }
  const nextWidthsPx = ws.slice();
  nextWidthsPx[seamIndex] = leftWidthPx;
  nextWidthsPx[seamIndex + 1] = rightWidthPx;
  return { seamIndex, clampedDx, nextWidthsPx, leftWidthPx, rightWidthPx, tableOuterWidthPx: snapshot.tableOuterWidthPx };
}

/** Pure coordinate computation for CM6 Live Preview external seam handles. */
export function computeLpSeamPositions(
  widgetRect: { left: number; top: number },
  wrapperRect: { left: number; right: number },
  headerCellRects: ReadonlyArray<{ right: number; top: number; height: number }>,
  hitWidthPx: number = COL_RESIZE_HIT_PX,
  topClearancePx: number = LP_RESIZER_TOP_CLEARANCE_PX
): LpSeamHandlePosition[] {
  const out: LpSeamHandlePosition[] = [];
  for (let i = 0; i < headerCellRects.length - 1; i++) {
    const c = headerCellRects[i];
    out.push({
      seamIndex: i,
      leftPx: noNeg0(Math.round(c.right - widgetRect.left - hitWidthPx / 2)),
      topPx: noNeg0(Math.round(c.top - widgetRect.top + topClearancePx)),
      heightPx: Math.max(16, Math.round(c.height - topClearancePx)),
      visible: c.height > 0 && c.right >= wrapperRect.left + 4 && c.right <= wrapperRect.right - 4,
    });
  }
  return out;
}

/** Returns true while dragging or within the post-drag T6 sort suppression window. */
export function isWithinSortSuppressWindow(
  lastEndedAtMs: number | undefined,
  nowMs: number,
  isDragging: boolean,
  windowMs: number = COL_RESIZE_SORT_SUPPRESS_MS
): boolean {
  if (isDragging) return true;
  if (lastEndedAtMs === undefined) return false;
  const elapsed = nowMs - lastEndedAtMs;
  return elapsed >= 0 && elapsed < windowMs;
}

export function getManualResizeState(table: HTMLTableElement): ManualResizeState | undefined {
  const s = manualStates.get(table);
  return s ? { colCount: s.colCount, colWidthsPx: s.colWidthsPx.slice(), tableOuterWidthPx: s.tableOuterWidthPx } : undefined;
}

export function getManualLockedTableWidth(table: HTMLTableElement): number | null {
  const s = table.classList.contains(MANUAL_CLS) ? manualStates.get(table) : undefined;
  return s && s.tableOuterWidthPx > 0 ? s.tableOuterWidthPx : null;
}

export function wasTableRecentlyResized(table: HTMLTableElement): boolean {
  return isWithinSortSuppressWindow(lastEndedAt.get(table), Date.now(), activeDragging.has(table));
}

/** Stamps .rmd-manual-resized, locks table outer width, and writes fixed column widths. */
export function applyManualWidthsToTable(
  table: HTMLTableElement,
  state: ManualResizeState,
  mode: PipelineMode
): void {
  const row = getHeaderRow(table);
  if (!row) return;
  table.classList.add(MANUAL_CLS);
  table.style.width = table.style.minWidth = state.tableOuterWidthPx + "px";
  const cols = mode === "reading" ? getDirectCols(table) : [];
  for (let c = 0; c < state.colWidthsPx.length; c++) {
    applyW(cols[c], state.colWidthsPx[c]);
    applyW(row.cells[c] as HTMLElement | undefined, state.colWidthsPx[c]);
  }
  manualStates.set(table, {
    colCount: state.colCount,
    colWidthsPx: state.colWidthsPx.slice(),
    tableOuterWidthPx: state.tableOuterWidthPx,
  });
}

/** Clears manual resize lock and inline pixel widths so auto sizing can re-apply. */
export function resetManualColumnResize(table: HTMLTableElement, mode: PipelineMode): void {
  table.classList.remove(MANUAL_CLS);
  manualStates.delete(table);
  applyW(table, null);
  const row = getHeaderRow(table);
  if (row) {
    for (let c = 0; c < row.cells.length; c++) applyW(row.cells[c] as HTMLElement, null);
  }
  if (mode === "reading") {
    const cols = getDirectCols(table);
    for (let c = 0; c < cols.length; c++) applyW(cols[c], null);
  }
}

function createHandle(seamIndex: number): HTMLElement {
  const h = makeHidden("span", RESIZER_CLS);
  h.setAttribute(SEAM_ATTR, String(seamIndex));
  h.appendChild(makeHidden("span", "rmd-col-resizer-grip"));
  return h;
}

function isFocusedWithin(el: HTMLElement): boolean {
  try {
    return el.matches(":focus-within");
  } catch {
    return Boolean(document.activeElement && el.contains(document.activeElement));
  }
}

function bindHandle(
  handle: HTMLElement,
  table: HTMLTableElement,
  seam: number,
  mode: PipelineMode,
  cb: ColumnResizerCallbacks,
  setAbort: (fn: (() => void) | null) => void,
  onFrame?: (dx: number, startLeft: number) => void
): () => void {
  const hasPtr = typeof PointerEvent !== "undefined";
  const downEv = hasPtr ? "pointerdown" : "mousedown";

  const onDblClick = (ev: Event): void => {
    halt(ev);
    lastEndedAt.set(table, Date.now());
    resetManualColumnResize(table, mode);
    if (cb.onReset) cb.onReset();
  };

  const onDown = (ev: Event): void => {
    const me = ev as MouseEvent;
    if (me.button !== 0) return;
    const row = getHeaderRow(table);
    if (!row || seam >= row.cells.length - 1) return;

    const colCount = row.cells.length;
    const colWidthsPx: number[] = [];
    let sum = 0;
    for (let c = 0; c < colCount; c++) {
      const w = row.cells[c].getBoundingClientRect().width;
      if (!fin(w) || w <= 0) return;
      colWidthsPx.push(w);
      sum += w;
    }

    halt(ev);
    const tblW = table.getBoundingClientRect().width;
    const snap: ColumnResizeSnapshot = { colWidthsPx, tableOuterWidthPx: fin(tblW) && tblW > 0 ? tblW : sum };
    const startX = me.clientX;
    const startLeft = parseFloat(handle.style.left) || 0;
    const ptrId = hasPtr ? (ev as PointerEvent).pointerId : null;
    const cols = mode === "reading" ? getDirectCols(table) : [];

    applyManualWidthsToTable(table, { colCount, colWidthsPx, tableOuterWidthPx: snap.tableOuterWidthPx }, mode);
    document.body.classList.add("rmd-is-col-resizing");
    handle.classList.add("is-dragging");
    activeDragging.add(table);
    ptrCap(handle, ptrId, true);

    let ended = false;
    const onMove = (mv: Event): void => {
      if (ended) return;
      const res = computeAdjacentColumnResize(snap, seam, (mv as MouseEvent).clientX - startX);
      if (!res) return;
      applyW(cols[seam], res.leftWidthPx);
      applyW(cols[seam + 1], res.rightWidthPx);
      applyW(row.cells[seam] as HTMLElement, res.leftWidthPx);
      applyW(row.cells[seam + 1] as HTMLElement, res.rightWidthPx);
      manualStates.set(table, { colCount, colWidthsPx: res.nextWidthsPx, tableOuterWidthPx: res.tableOuterWidthPx });
      if (seam === 0 && cb.onStickyCol0Resize) cb.onStickyCol0Resize(Math.round(res.leftWidthPx));
      if (onFrame) onFrame(res.clampedDx, startLeft);
    };

    const finish = (): void => {
      if (ended) return;
      ended = true;
      setAbort(null);
      winDragEvs(false, hasPtr, onMove, finish);
      ptrCap(handle, ptrId, false);
      document.body.classList.remove("rmd-is-col-resizing");
      handle.classList.remove("is-dragging");
      activeDragging.delete(table);
      lastEndedAt.set(table, Date.now());
      if (cb.onDragEnd) cb.onDragEnd();
    };

    setAbort(finish);
    winDragEvs(true, hasPtr, onMove, finish);
  };

  handle.addEventListener(downEv, onDown);
  handle.addEventListener("click", halt);
  handle.addEventListener("dblclick", onDblClick);
  return () => {
    handle.removeEventListener(downEv, onDown);
    handle.removeEventListener("click", halt);
    handle.removeEventListener("dblclick", onDblClick);
  };
}

/** Dynamically swaps seam 0 between th[0] (when sticky col 0 is active) and th[1]. */
export function syncStickySeamAnchor(table: HTMLTableElement, isStickyCol0: boolean): void {
  const row = getHeaderRow(table);
  if (!row || row.cells.length < 2) return;
  const h = findDirect(row.cells[0], RESIZER_CLS, 0) || findDirect(row.cells[1], RESIZER_CLS, 0);
  if (!h) return;
  const target = isStickyCol0 ? row.cells[0] : row.cells[1];
  h.classList.toggle("rmd-col-resizer--right", isStickyCol0);
  if (h.parentElement !== target) target.appendChild(h);
}

/** Mounts invisible header seam handles for Reading View and Fullscreen Modal (z-index: 6). */
export function attachReadingColumnResizers(
  table: HTMLTableElement,
  callbacks: ColumnResizerCallbacks = {}
): () => void {
  const row = getHeaderRow(table);
  if (!row || row.cells.length < 2) return () => {};

  for (let c = 0; c < row.cells.length; c++) {
    let old = findDirect(row.cells[c], RESIZER_CLS);
    while (old) {
      row.cells[c].removeChild(old);
      old = findDirect(row.cells[c], RESIZER_CLS);
    }
  }

  let abort: (() => void) | null = null;
  const unbinds: Array<() => void> = [];
  const handles: HTMLElement[] = [];
  for (let i = 0; i < row.cells.length - 1; i++) {
    const h = createHandle(i);
    row.cells[i + 1].appendChild(h);
    handles.push(h);
    unbinds.push(bindHandle(h, table, i, "reading", callbacks, (fn) => { abort = fn; }));
  }
  syncStickySeamAnchor(table, row.cells[0].classList.contains("rmd-sticky-col"));

  return () => {
    if (abort) abort();
    for (let i = 0; i < unbinds.length; i++) unbinds[i]();
    for (let i = 0; i < handles.length; i++) detachEl(handles[i]);
  };
}

function positionLpHandles(
  widget: HTMLElement,
  table: HTMLTableElement,
  layer: HTMLElement,
  entry?: LpOverlayEntry
): void {
  const row = getHeaderRow(table);
  if (!row || row.cells.length < 2) {
    clearEl(layer);
    return;
  }
  const seamCount = row.cells.length - 1;
  if (entry && layer.children.length !== seamCount) {
    clearEl(layer);
    const wrapped: ColumnResizerCallbacks = {
      onStickyCol0Resize: entry.c.onStickyCol0Resize,
      onDragEnd: () => {
        syncLivePreviewSeamHandles(widget, table);
        if (entry.c.onDragEnd) entry.c.onDragEnd();
      },
      onReset: () => {
        if (entry.c.onReset) entry.c.onReset();
        syncLivePreviewSeamHandles(widget, table);
      },
    };
    for (let i = 0; i < seamCount; i++) {
      const h = createHandle(i);
      layer.appendChild(h);
      bindHandle(h, table, i, "live-preview", wrapped, (fn) => { entry.a = fn; }, (dx, sl) => {
        h.style.left = sl + dx + "px";
      });
    }
  }
  const wRect = widget.getBoundingClientRect();
  const wrapper = (entry && entry.w) || (widget.querySelector(".table-wrapper") as HTMLElement | null);
  const wpRect = wrapper ? wrapper.getBoundingClientRect() : wRect;
  const cellRects: Array<{ right: number; top: number; height: number }> = [];
  for (let c = 0; c < row.cells.length; c++) {
    cellRects.push(row.cells[c].getBoundingClientRect());
  }
  const positions = computeLpSeamPositions(wRect, wpRect, cellRects);
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const h = layer.children[i] as HTMLElement | undefined;
    if (!h) continue;
    h.style.left = p.leftPx + "px";
    h.style.top = p.topPx + "px";
    h.style.height = p.heightPx + "px";
    h.style.display = p.visible ? "" : "none";
  }
}

/** Updates positions of an already-mounted Live Preview external overlay (no-op if unhovered). */
export function syncLivePreviewSeamHandles(widget: HTMLElement, table: HTMLTableElement): void {
  const entry = lpOverlays.get(widget);
  const layer = (entry && entry.l) || findDirect(widget, LP_LAYER_CLS);
  if (!layer) return;
  if (entry) {
    guardMutate(entry.c, () => positionLpHandles(widget, table, layer, entry));
  } else {
    positionLpHandles(widget, table, layer);
  }
}

/** Attaches lazy-on-hover external seam overlay on .cm-table-widget (0 DOM nodes at attach time). */
export function attachLivePreviewColumnResizers(
  widget: HTMLElement,
  table: HTMLTableElement,
  callbacks: ColumnResizerCallbacks = {}
): () => void {
  const enterEv = typeof PointerEvent !== "undefined" ? "pointerenter" : "mouseenter";
  const entry: LpOverlayEntry = { c: callbacks, l: null, w: null, a: null, s: null };
  lpOverlays.set(widget, entry);

  const ensure = (): void => {
    if (entry.a || activeDragging.has(table) || !widget.contains(table)) return;
    if (isFocusedWithin(widget) || widget.classList.contains("rmd-lp-editing")) return;
    const row = getHeaderRow(table);
    if (!row || row.cells.length < 2) return;

    if (!entry.l || entry.l.parentElement !== widget) {
      guardMutate(callbacks, () => {
        const layer = makeHidden("div", LP_LAYER_CLS);
        widget.appendChild(layer);
        entry.l = layer;
      });
      const wp = widget.querySelector(".table-wrapper") as HTMLElement | null;
      if (wp && wp !== entry.w) {
        if (entry.w && entry.s) entry.w.removeEventListener("scroll", entry.s);
        entry.w = wp;
        entry.s = () => syncLivePreviewSeamHandles(widget, table);
        wp.addEventListener("scroll", entry.s, { passive: true });
      }
    }
    syncLivePreviewSeamHandles(widget, table);
  };

  widget.addEventListener(enterEv, ensure);
  widget.addEventListener("mousemove", ensure);

  return () => {
    widget.removeEventListener(enterEv, ensure);
    widget.removeEventListener("mousemove", ensure);
    if (entry.a) entry.a();
    if (entry.w && entry.s) entry.w.removeEventListener("scroll", entry.s);
    if (entry.l && entry.l.parentElement) {
      guardMutate(callbacks, () => detachEl(entry.l));
    }
    lpOverlays.delete(widget);
  };
}
