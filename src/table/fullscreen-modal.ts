import { Modal } from "obsidian";
import type { App } from "obsidian";
import { STICKY_FIRST_COL_MAX_PX } from "../constants";
import type { TableSizingResult, TableSortState } from "../types";
import {
  attachReadingColumnResizers,
  syncStickySeamAnchor,
  wasTableRecentlyResized,
} from "./column-resizer";
import {
  copyTextToClipboard,
  cycleTableSort,
  serializeTableToTsv,
} from "./micro-actions";

const COPY_RESET_MS = 1500;

function clearChildren(el: HTMLElement): void {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function buildClonedSortState(
  sourceTable: HTMLTableElement,
  clonedTable: HTMLTableElement,
  activeSort: TableSortState | null
): TableSortState | null {
  if (!activeSort || !sourceTable.tBodies[0] || !clonedTable.tBodies[0]) {
    return null;
  }
  const srcRows = Array.from(sourceTable.tBodies[0].rows);
  const dstRows = clonedTable.tBodies[0].rows;
  const originalOrder: HTMLTableRowElement[] = [];
  for (let i = 0; i < activeSort.originalOrder.length; i++) {
    const idx = srcRows.indexOf(activeSort.originalOrder[i]);
    if (idx >= 0 && dstRows[idx]) {
      originalOrder.push(dstRows[idx]);
    }
  }
  if (originalOrder.length !== dstRows.length) {
    return null;
  }
  return {
    columnIndex: activeSort.columnIndex,
    direction: activeSort.direction,
    originalOrder,
  };
}

function restoreModalAutoWidths(table: HTMLTableElement, s: TableSizingResult | null): void {
  if (!s) return;
  if (s.colCount > 1) table.style.minWidth = s.tableMinWidthPx + "px";
  else table.style.removeProperty("min-width");
  const cg = Array.from(table.children).find((el) => el.tagName === "COLGROUP");
  const cols = cg ? cg.children : [];
  const row = (table.tHead && table.tHead.rows[0]) || table.rows[0];
  for (let c = 0; c < s.colSpecs.length; c++) {
    const sp = s.colSpecs[c];
    const col = cols[c] as HTMLElement | undefined;
    if (col) { col.style.width = sp.widthPct + "%"; col.style.minWidth = sp.minPx + "px"; }
    const th = row && (row.cells[c] as HTMLElement | undefined);
    if (th) th.style.minWidth = sp.minPx + "px";
  }
}

/**
 * T6 Fullscreen 2D Table Inspection Modal.
 * Enforces Seam Lock #1 (outer min(94vw, max(720px, --rmd-modal-target-w))) and zero stat badges.
 */
export class FullscreenTableModal extends Modal {
  private readonly sourceTable: HTMLTableElement;
  private readonly modalTitle: string;
  private readonly sizingResult: TableSizingResult | null;
  private readonly activeSortState: TableSortState | null;
  private readonly enableSort: boolean;
  private readonly stickyFirstColumn: boolean;
  private readonly enableManualColumnResize: boolean;
  private readonly disposers: Array<() => void> = [];
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    app: App,
    sourceTable: HTMLTableElement,
    title: string,
    sizingResult: TableSizingResult | null,
    activeSortState: TableSortState | null,
    opts: {
      enableSort: boolean;
      stickyFirstColumn: boolean;
      enableManualColumnResize: boolean;
    }
  ) {
    super(app);
    this.sourceTable = sourceTable;
    this.modalTitle = title.trim() || "表格全屏检视";
    this.sizingResult = sizingResult;
    this.activeSortState = activeSortState;
    this.enableSort = opts.enableSort;
    this.stickyFirstColumn = opts.stickyFirstColumn;
    this.enableManualColumnResize = opts.enableManualColumnResize;
  }

  onOpen(): void {
    const { modalEl, contentEl } = this;
    modalEl.classList.add("rmd-fullscreen-modal");
    const targetW =
      this.sizingResult && this.sizingResult.totalIdealPx > 0
        ? Math.round(this.sizingResult.totalIdealPx) + 64
        : 1200;
    modalEl.style.setProperty("--rmd-modal-target-w", `${targetW}px`);

    clearChildren(contentEl);
    contentEl.classList.add("rmd-modal-content");

    const header = document.createElement("div");
    header.className = "rmd-modal-header";

    const titleEl = document.createElement("div");
    titleEl.className = "rmd-modal-title";
    titleEl.textContent = this.modalTitle;
    header.appendChild(titleEl);

    const actions = document.createElement("div");
    actions.className = "rmd-modal-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "rmd-modal-btn rmd-modal-btn--text rmd-modal-tsv-btn";
    copyBtn.textContent = "复制 TSV";
    copyBtn.setAttribute("aria-label", "复制为 TSV");

    const escHint = document.createElement("span");
    escHint.className = "rmd-esc-hint";
    escHint.textContent = "Esc";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "rmd-modal-btn";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "关闭全屏检视");
    closeBtn.title = "关闭全屏检视 (Esc)";

    actions.appendChild(copyBtn);
    actions.appendChild(escHint);
    actions.appendChild(closeBtn);
    header.appendChild(actions);

    const body = document.createElement("div");
    body.className = "rmd-modal-body";

    const cloned = this.sourceTable.cloneNode(true) as HTMLTableElement;
    cloned.removeAttribute("data-rmd-processed");
    const stale = cloned.querySelectorAll(".rmd-hover-actions, .rmd-col-resizer");
    for (let i = 0; i < stale.length; i++) {
      const p = stale[i];
      if (p.parentNode) p.parentNode.removeChild(p);
    }

    const hasSpan =
      cloned.classList.contains("rmd-table-spanned") ||
      Boolean(this.sizingResult && this.sizingResult.hasSpan);
    const hasHeader =
      Boolean(cloned.tHead && cloned.tHead.rows.length > 0) ||
      Boolean(this.sizingResult && this.sizingResult.hasHeader);
    const firstColMinPx =
      this.sizingResult && this.sizingResult.colSpecs[0]
        ? this.sizingResult.colSpecs[0].minPx
        : 0;
    const useStickyCol =
      this.stickyFirstColumn &&
      !hasSpan &&
      firstColMinPx > 0 &&
      firstColMinPx <= STICKY_FIRST_COL_MAX_PX;

    if (
      !cloned.classList.contains("rmd-manual-resized") &&
      this.sizingResult &&
      this.sizingResult.colCount > 1
    ) {
      cloned.style.minWidth = `${this.sizingResult.tableMinWidthPx}px`;
    }
    if (hasHeader) {
      body.classList.add("rmd-sticky-head");
    }
    if (useStickyCol) {
      body.classList.add("rmd-has-sticky-col");
      for (let r = 0; r < cloned.rows.length; r++) {
        const firstCell = cloned.rows[r].cells[0];
        if (firstCell) firstCell.classList.add("rmd-sticky-col");
      }
    }

    const modalSortStates = new WeakMap<HTMLTableElement, TableSortState>();
    const clonedSort = buildClonedSortState(
      this.sourceTable,
      cloned,
      this.activeSortState
    );
    if (clonedSort) {
      modalSortStates.set(cloned, clonedSort);
    }

    if (this.enableSort && !hasSpan && hasHeader) {
      const headerRow =
        cloned.tHead && cloned.tHead.rows[0]
          ? cloned.tHead.rows[0]
          : cloned.rows[0];
      if (headerRow) {
        for (let c = 0; c < headerRow.cells.length; c++) {
          const th = headerRow.cells[c] as HTMLElement;
          th.classList.add("rmd-sortable");
          th.setAttribute("tabindex", "0");
          if (!th.querySelector(".rmd-sort-icon")) {
            const icon = document.createElement("span");
            icon.className = "rmd-sort-icon";
            icon.setAttribute("aria-hidden", "true");
            th.appendChild(icon);
          }
          const colIdx = c;
          const runSort = (): void => {
            if (wasTableRecentlyResized(cloned)) return;
            cycleTableSort(cloned, colIdx, modalSortStates);
          };
          const onKey = (ev: Event): void => {
            const ke = ev as KeyboardEvent;
            if (ke.key === "Enter" || ke.key === " ") {
              ke.preventDefault();
              runSort();
            }
          };
          this.listen(th, "click", runSort);
          this.listen(th, "keydown", onKey);
        }
      }
    }

    if (this.enableManualColumnResize && !hasSpan && hasHeader) {
      this.disposers.push(
        attachReadingColumnResizers(cloned, {
          onReset: () => restoreModalAutoWidths(cloned, this.sizingResult),
        })
      );
      syncStickySeamAnchor(cloned, useStickyCol);
    }

    body.appendChild(cloned);
    contentEl.appendChild(header);
    contentEl.appendChild(body);

    this.listen(copyBtn, "click", () => {
      void copyTextToClipboard(serializeTableToTsv(cloned)).then((ok) => {
        if (!ok) return;
        copyBtn.textContent = "✓ 已复制";
        copyBtn.classList.add("is-copied");
        if (this.copyTimer !== null) clearTimeout(this.copyTimer);
        this.copyTimer = setTimeout(() => {
          this.copyTimer = null;
          copyBtn.textContent = "复制 TSV";
          copyBtn.classList.remove("is-copied");
        }, COPY_RESET_MS);
      });
    });
    this.listen(closeBtn, "click", () => this.close());
  }

  onClose(): void {
    if (this.copyTimer !== null) {
      clearTimeout(this.copyTimer);
      this.copyTimer = null;
    }
    while (this.disposers.length > 0) {
      const dispose = this.disposers.pop();
      if (dispose) dispose();
    }
    clearChildren(this.contentEl);
    this.contentEl.classList.remove("rmd-modal-content");
    this.modalEl.classList.remove("rmd-fullscreen-modal");
    this.modalEl.style.removeProperty("--rmd-modal-target-w");
  }

  private listen(el: EventTarget, type: string, handler: EventListener): void {
    el.addEventListener(type, handler);
    this.disposers.push(() => {
      el.removeEventListener(type, handler);
    });
  }
}
