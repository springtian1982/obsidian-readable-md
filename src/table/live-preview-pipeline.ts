import {
  HARD_EXCLUDED_TABLE_SELECTOR,
  NESTED_BREAKOUT_BLOCKLIST_SELECTOR,
  SAMPLE_MAX_ROWS,
} from "../constants";
import type { EffectiveConfig, TableSizingResult } from "../types";
import type { BreakoutLayoutManager } from "./breakout";
import {
  applyManualWidthsToTable,
  attachLivePreviewColumnResizers,
  getManualLockedTableWidth,
  getManualResizeState,
  resetManualColumnResize,
  syncLivePreviewSeamHandles,
} from "./column-resizer";
import { analyzeTable, extractCellVisibleText } from "./sizer";

const CELL_CLASSES = [
  "rmd-wrap-th",
  "rmd-col-compact",
  "rmd-col-short",
  "rmd-col-numeric",
];

interface AttachedPane {
  paneEl: HTMLElement;
  contentEl: HTMLElement;
  viewContainerEl: HTMLElement;
  observer: MutationObserver | null;
  widgets: Set<HTMLElement>;
  pendingFocusOut: Set<HTMLElement>;
  focusRafId: number | null;
  onFocusIn: (event: Event) => void;
  onFocusOut: (event: Event) => void;
}

function scheduleRaf(cb: () => void): number {
  if (typeof requestAnimationFrame === "function") {
    return requestAnimationFrame(cb);
  }
  return setTimeout(cb, 0) as unknown as number;
}

function cancelRaf(id: number): void {
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(id);
    return;
  }
  clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
}

function isFocusedWithin(el: HTMLElement): boolean {
  try {
    if (el.matches(":focus-within")) {
      return true;
    }
  } catch {
    // Fallback for engines that reject :focus-within selector matching.
  }
  const active =
    typeof document !== "undefined" ? document.activeElement : null;
  return Boolean(active && el.contains(active));
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function computeTableFingerprint(
  table: HTMLTableElement,
  configRevision: number
): string {
  const rows = table.rows;
  const firstRow = rows[0];
  const colCount = firstRow ? firstRow.cells.length : 0;
  let firstRowText = "";
  if (firstRow) {
    for (let c = 0; c < firstRow.cells.length; c++) {
      firstRowText += extractCellVisibleText(firstRow.cells[c] as HTMLElement) + "|";
    }
  }
  let totalLen = 0;
  const limit = Math.min(rows.length, SAMPLE_MAX_ROWS);
  for (let r = 0; r < limit; r++) {
    const cells = rows[r].cells;
    for (let c = 0; c < cells.length; c++) {
      totalLen += extractCellVisibleText(cells[c] as HTMLElement).length;
    }
  }
  return `${colCount}:${rows.length}:${hashString(firstRowText)}:${totalLen}:${configRevision}`;
}

function getHeaderAndBodyRows(
  table: HTMLTableElement,
  hasHeader: boolean
): { headerRow: HTMLTableRowElement | null; bodyRows: HTMLTableRowElement[] } {
  const hasThead = Boolean(table.tHead && table.tHead.rows.length > 0);
  if (hasThead && table.tHead) {
    const bodyRows: HTMLTableRowElement[] = [];
    for (let s = 0; s < table.tBodies.length; s++) {
      const tbRows = table.tBodies[s].rows;
      for (let r = 0; r < tbRows.length; r++) {
        bodyRows.push(tbRows[r]);
      }
    }
    return { headerRow: table.tHead.rows[0] || null, bodyRows };
  }
  const allRows = table.rows;
  if (allRows.length === 0) {
    return { headerRow: null, bodyRows: [] };
  }
  const bodyRows: HTMLTableRowElement[] = [];
  for (let r = hasHeader ? 1 : 0; r < allRows.length; r++) {
    bodyRows.push(allRows[r]);
  }
  return { headerRow: hasHeader ? allRows[0] : null, bodyRows };
}

function isOverlayMutation(m: MutationRecord): boolean {
  const t = m.target;
  const el = t.nodeType === 1 ? (t as HTMLElement) : t.parentElement;
  if (el && el.closest(".rmd-lp-resizer-layer")) return true;
  const ok = (list: NodeList): boolean => {
    for (let i = 0; i < list.length; i++) {
      const n = list[i] as HTMLElement;
      if (n.nodeType !== 1 || !n.classList.contains("rmd-lp-resizer-layer")) return false;
    }
    return true;
  };
  return (m.addedNodes.length > 0 || m.removedNodes.length > 0) && ok(m.addedNodes) && ok(m.removedNodes);
}

function clearTableInlineSizing(table: HTMLTableElement): void {
  table.style.removeProperty("width");
  table.style.removeProperty("min-width");
  const cells = table.querySelectorAll("th, td");
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i] as HTMLElement;
    cell.style.removeProperty("width");
    cell.style.removeProperty("min-width");
    for (let c = 0; c < CELL_CLASSES.length; c++) {
      cell.classList.remove(CELL_CLASSES[c]);
    }
  }
}

/**
 * Lossless CM6 Live Preview pipeline (Seam Lock #3 + L-010):
 * - Zero <colgroup>, zero wrapper around table.table-editor, zero mutation inside .table-cell-wrapper
 * - Strict :focus-within freeze + single-rAF focusout refresh
 * - Uses distinct .rmd-lp-table-host marker (never .rmd-table-host or 75vh clamp)
 */
export class LivePreviewTablePipeline {
  private readonly breakoutManager: BreakoutLayoutManager;
  private readonly getConfig: () => EffectiveConfig;
  private readonly panes = new Map<HTMLElement, AttachedPane>();
  private readonly inProgress = new WeakSet<HTMLElement>();
  private readonly fingerprints = new WeakMap<HTMLElement, string>();
  private readonly sizingCache = new WeakMap<HTMLTableElement, TableSizingResult>();
  private readonly resizers = new Map<
    HTMLElement,
    { table: HTMLTableElement; dispose: () => void }
  >();
  private configRevision = 0;

  constructor(
    breakoutManager: BreakoutLayoutManager,
    getConfig: () => EffectiveConfig
  ) {
    this.breakoutManager = breakoutManager;
    this.getConfig = getConfig;
  }

  attachPane(paneEl: HTMLElement, viewContainerEl?: HTMLElement): void {
    const existing = this.panes.get(paneEl);
    if (existing) {
      this.scanPane(existing, false);
      return;
    }

    const contentEl =
      (paneEl.querySelector(".cm-content") as HTMLElement | null) || paneEl;
    const container =
      viewContainerEl ||
      (paneEl.closest(".markdown-source-view") as HTMLElement | null) ||
      paneEl;

    const entry: AttachedPane = {
      paneEl,
      contentEl,
      viewContainerEl: container,
      observer: null,
      widgets: new Set<HTMLElement>(),
      pendingFocusOut: new Set<HTMLElement>(),
      focusRafId: null,
      onFocusIn: (event: Event): void => {
        const target = event.target as HTMLElement | null;
        if (!target || typeof target.closest !== "function") return;
        const widget = target.closest(
          ".cm-embed-block.cm-table-widget.rmd-lp-table-host"
        ) as HTMLElement | null;
        if (!widget || !entry.contentEl.contains(widget)) return;
        this.lockWidgetWidthsForEditing(widget);
      },
      onFocusOut: (event: Event): void => {
        const target = event.target as HTMLElement | null;
        if (!target || typeof target.closest !== "function") return;
        const widget = target.closest(
          ".cm-embed-block.cm-table-widget"
        ) as HTMLElement | null;
        if (!widget || !entry.contentEl.contains(widget)) return;
        this.scheduleFocusOutRefresh(entry, widget);
      },
    };

    entry.contentEl.addEventListener("focusin", entry.onFocusIn);
    entry.contentEl.addEventListener("focusout", entry.onFocusOut);

    if (typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver((mutations) => {
        let shouldScan = false;
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type !== "childList" || isOverlayMutation(m)) continue;
          const targetNode = m.target as Node;
          const ownerEl =
            targetNode.nodeType === 1
              ? (targetNode as HTMLElement)
              : targetNode.parentElement;
          const widget = ownerEl
            ? (ownerEl.closest(".cm-embed-block.cm-table-widget") as HTMLElement | null)
            : null;
          if (widget && (this.inProgress.has(widget) || isFocusedWithin(widget))) {
            continue;
          }
          shouldScan = true;
          break;
        }
        if (shouldScan) {
          this.scanPane(entry, false);
        }
      });
      observer.observe(entry.contentEl, { childList: true, subtree: true });
      entry.observer = observer;
    }

    this.panes.set(paneEl, entry);
    this.scanPane(entry, false);
  }

  detachPane(paneEl: HTMLElement): void {
    const entry = this.panes.get(paneEl);
    if (!entry) return;

    if (entry.observer) {
      entry.observer.disconnect();
      entry.observer = null;
    }
    entry.contentEl.removeEventListener("focusin", entry.onFocusIn);
    entry.contentEl.removeEventListener("focusout", entry.onFocusOut);
    if (entry.focusRafId !== null) {
      cancelRaf(entry.focusRafId);
      entry.focusRafId = null;
    }
    entry.pendingFocusOut.clear();
    entry.widgets.forEach((widget) => {
      this.disposeResizer(widget);
      this.breakoutManager.unregisterTarget(entry.paneEl, widget);
      widget.classList.remove("rmd-lp-table-host", "rmd-lp-editing");
      const table = widget.querySelector(
        "table.table-editor"
      ) as HTMLTableElement | null;
      if (table) {
        resetManualColumnResize(table, "live-preview");
        clearTableInlineSizing(table);
      }
    });
    entry.widgets.clear();
    this.panes.delete(paneEl);
  }

  refreshAll(): void {
    this.configRevision += 1;
    const allPanes = Array.from(this.panes.values());
    for (let i = 0; i < allPanes.length; i++) {
      const entry = allPanes[i];
      if (!entry.paneEl.isConnected) {
        this.detachPane(entry.paneEl);
        continue;
      }
      this.scanPane(entry, true, false);
    }
  }

  destroy(): void {
    const allPaneEls = Array.from(this.panes.keys());
    for (let i = 0; i < allPaneEls.length; i++) {
      this.detachPane(allPaneEls[i]);
    }
  }

  /**
   * Locks rendered pixel widths on focusin so table-layout: fixed prevents
   * keystroke column jitter while editing inside CM6 table cells (BD-P1-01).
   */
  private lockWidgetWidthsForEditing(widget: HTMLElement): void {
    if (widget.classList.contains("rmd-lp-editing")) {
      return;
    }
    const table = widget.querySelector(
      "table.table-editor"
    ) as HTMLTableElement | null;
    if (!table || typeof table.getBoundingClientRect !== "function") {
      return;
    }
    const tableW = table.getBoundingClientRect().width;
    if (tableW <= 0) {
      return;
    }
    const firstRow = table.rows[0];
    const cellWidths: number[] = [];
    let hasFirstRowColSpan = false;
    if (firstRow) {
      for (let c = 0; c < firstRow.cells.length; c++) {
        const cell = firstRow.cells[c];
        if (cell.colSpan > 1) {
          hasFirstRowColSpan = true;
          break;
        }
        cellWidths.push(cell.getBoundingClientRect().width);
      }
    }

    this.inProgress.add(widget);
    try {
      table.style.width = `${tableW}px`;
      if (firstRow && !hasFirstRowColSpan) {
        for (let c = 0; c < cellWidths.length; c++) {
          if (cellWidths[c] > 0) {
            (firstRow.cells[c] as HTMLElement).style.width = `${cellWidths[c]}px`;
          }
        }
      }
      widget.classList.add("rmd-lp-editing");
    } finally {
      this.inProgress.delete(widget);
    }
  }

  private disposeResizer(widget: HTMLElement): void {
    const rec = this.resizers.get(widget);
    if (rec) {
      rec.dispose();
      this.resizers.delete(widget);
    }
  }

  private scheduleFocusOutRefresh(
    entry: AttachedPane,
    widget: HTMLElement
  ): void {
    entry.pendingFocusOut.add(widget);
    if (entry.focusRafId !== null) return;
    let firedSync = false;
    const id = scheduleRaf(() => {
      firedSync = true;
      entry.focusRafId = null;
      const toCheck = Array.from(entry.pendingFocusOut);
      entry.pendingFocusOut.clear();
      for (let i = 0; i < toCheck.length; i++) {
        const w = toCheck[i];
        if (!w.isConnected || isFocusedWithin(w)) continue;
        w.classList.remove("rmd-lp-editing");
        const tbl = w.querySelector(
          "table.table-editor"
        ) as HTMLTableElement | null;
        if (tbl && !getManualResizeState(tbl)) {
          tbl.style.removeProperty("width");
        }
        this.processWidget(entry, w, true, true);
        if (tbl) syncLivePreviewSeamHandles(w, tbl);
      }
    });
    if (!firedSync) {
      entry.focusRafId = id;
    }
  }

  private scanPane(
    entry: AttachedPane,
    force: boolean,
    preserveManual = true
  ): void {
    // Drop disconnected widgets
    entry.widgets.forEach((widget) => {
      if (!widget.isConnected) {
        this.disposeResizer(widget);
        this.breakoutManager.unregisterTarget(entry.paneEl, widget);
        entry.widgets.delete(widget);
      }
    });

    const found = entry.contentEl.querySelectorAll(
      ".cm-embed-block.cm-table-widget"
    );
    for (let i = 0; i < found.length; i++) {
      this.processWidget(entry, found[i] as HTMLElement, force, preserveManual);
    }
  }

  private processWidget(
    entry: AttachedPane,
    widget: HTMLElement,
    force: boolean,
    preserveManual = true
  ): void {
    if (widget.closest(HARD_EXCLUDED_TABLE_SELECTOR)) {
      return;
    }
    if (this.inProgress.has(widget) || isFocusedWithin(widget)) {
      return;
    }

    const table = widget.querySelector(
      "table.table-editor"
    ) as HTMLTableElement | null;
    if (!table) {
      return;
    }

    const config = this.getConfig();
    if (!config.settings.enableSmartTableSizing) {
      this.disposeResizer(widget);
      resetManualColumnResize(table, "live-preview");
      clearTableInlineSizing(table);
      this.breakoutManager.unregisterTarget(entry.paneEl, widget);
      widget.classList.remove("rmd-lp-table-host", "rmd-lp-editing");
      this.fingerprints.delete(widget);
      this.sizingCache.delete(table);
      entry.widgets.delete(widget);
      return;
    }

    const fingerprint = computeTableFingerprint(table, this.configRevision);
    if (!force && this.fingerprints.get(widget) === fingerprint) {
      return;
    }

    let canResize = false;
    this.inProgress.add(widget);
    try {
      const result = analyzeTable(table, {
        enableNumericAutoAlign: config.settings.enableNumericAutoAlign,
      });
      if (!result) {
        return;
      }

      const savedManual = preserveManual ? getManualResizeState(table) : undefined;
      const keepManual = Boolean(
        savedManual && !result.hasSpan && savedManual.colCount === result.colCount
      );
      if (!keepManual) {
        resetManualColumnResize(table, "live-preview");
      }
      clearTableInlineSizing(table);
      this.sizingCache.set(table, result);

      if (!keepManual && result.colCount > 1) {
        table.style.minWidth = `${result.tableMinWidthPx}px`;
      }

      if (result.hasSpan) {
        const ths = table.querySelectorAll("th");
        for (
          let i = 0;
          i < ths.length && i < result.spannedHeaderFloors.length;
          i++
        ) {
          const floor = result.spannedHeaderFloors[i];
          const th = ths[i] as HTMLElement;
          th.style.minWidth = `${floor.minPx}px`;
          if (floor.wrapHeader) {
            th.classList.add("rmd-wrap-th");
          }
        }
      } else {
        if (keepManual && savedManual) {
          applyManualWidthsToTable(table, savedManual, "live-preview");
        } else {
          const firstRow = table.rows[0];
          if (firstRow) {
            for (let c = 0; c < result.colSpecs.length; c++) {
              const spec = result.colSpecs[c];
              const firstCell = firstRow.cells[c] as HTMLElement | undefined;
              if (firstCell) {
                firstCell.style.width = `${spec.widthPct}%`;
                firstCell.style.minWidth = `${spec.minPx}px`;
              }
            }
          }
        }
        const { headerRow, bodyRows } = getHeaderAndBodyRows(
          table,
          result.hasHeader
        );
        for (let c = 0; c < result.colSpecs.length; c++) {
          const spec = result.colSpecs[c];
          if (headerRow) {
            const th = headerRow.cells[c] as HTMLElement | undefined;
            if (th) {
              if (spec.wrapHeader) th.classList.add("rmd-wrap-th");
              if (spec.isNumeric) th.classList.add("rmd-col-numeric");
            }
          }
          for (let r = 0; r < bodyRows.length; r++) {
            const td = bodyRows[r].cells[c] as HTMLElement | undefined;
            if (!td) continue;
            if (spec.cellClass) td.classList.add(spec.cellClass);
            if (spec.isNumeric) td.classList.add("rmd-col-numeric");
          }
        }
      }

      canResize =
        config.settings.enableManualColumnResize &&
        !result.hasSpan &&
        result.hasHeader &&
        result.colCount >= 2;

      // L-010: distinct marker class isolates Live Preview from Reading View .rmd-table-host
      widget.classList.add("rmd-lp-table-host");
      this.fingerprints.set(widget, fingerprint);
      entry.widgets.add(widget);

      const isNested = Boolean(
        widget.closest(NESTED_BREAKOUT_BLOCKLIST_SELECTOR)
      );
      const proseEl =
        (widget.closest(".cm-content") as HTMLElement | null) || entry.paneEl;

      this.breakoutManager.registerTarget(entry.paneEl, {
        targetEl: widget,
        proseEl,
        viewContainerEl: entry.viewContainerEl,
        pipelineMode: "live-preview",
        isNested,
        getContext: () => {
          const cfg = this.getConfig();
          const sizing = this.sizingCache.get(table);
          const lockedW = getManualLockedTableWidth(table);
          return {
            desiredWidthPx: lockedW !== null ? lockedW : sizing ? sizing.totalIdealPx : 0,
            tableMinWidthPx: lockedW !== null ? lockedW : sizing ? sizing.tableMinWidthPx : 0,
            bodyRowCount: sizing ? sizing.bodyRowCount : 0,
            hasSpan: sizing ? sizing.hasSpan : false,
            firstColMinPx:
              sizing && sizing.colSpecs[0] ? sizing.colSpecs[0].minPx : 0,
            breakoutEnabled: cfg.breakoutEnabled,
            stickyHeaderMode: cfg.settings.stickyHeaderMode,
            tallMatrixRowThreshold: cfg.settings.tallMatrixRowThreshold,
            stickyFirstColumnOnOverflow:
              cfg.settings.stickyFirstColumnOnOverflow,
          };
        },
      });
    } finally {
      this.inProgress.delete(widget);
    }

    if (!canResize) {
      this.disposeResizer(widget);
    } else {
      const existingRec = this.resizers.get(widget);
      if (!existingRec || existingRec.table !== table) {
        this.disposeResizer(widget);
        const dispose = attachLivePreviewColumnResizers(widget, table, {
          onBeforeOverlayMutate: () => {
            this.inProgress.add(widget);
          },
          onAfterOverlayMutate: () => {
            this.inProgress.delete(widget);
          },
          onReset: () => {
            this.processWidget(entry, widget, true, false);
          },
        });
        this.resizers.set(widget, { table, dispose });
      } else if (!preserveManual) {
        syncLivePreviewSeamHandles(widget, table);
      }
    }
  }
}
