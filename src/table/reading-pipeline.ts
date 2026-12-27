import { MarkdownRenderChild } from "obsidian";
import type { MarkdownPostProcessorContext } from "obsidian";
import {
  DATAVIEW_TABLE_SELECTOR,
  HARD_EXCLUDED_TABLE_SELECTOR,
  NESTED_BREAKOUT_BLOCKLIST_SELECTOR,
} from "../constants";
import type { EffectiveConfig, TableSizingResult, TableSortState } from "../types";
import type { BreakoutLayoutManager } from "./breakout";
import {
  attachReadingColumnResizers,
  getManualLockedTableWidth,
  resetManualColumnResize,
  wasTableRecentlyResized,
} from "./column-resizer";
import {
  applyFreezeAndScrollState,
  attachOverflowShadowListener,
  updateOverflowShadows,
} from "./freeze-scroll";
import {
  copyTextToClipboard,
  cycleTableSort,
  serializeTableToTsv,
} from "./micro-actions";
import { analyzeTable } from "./sizer";

const COLGROUP_ATTR = "data-rmd-colgroup";
const PROCESSED_ATTR = "data-rmd-processed";
const STRIPED_ROW_THRESHOLD = 6;
const COPY_RESET_MS = 1500;
const CELL_CLASSES = [
  "rmd-wrap-th",
  "rmd-col-compact",
  "rmd-col-short",
  "rmd-col-numeric",
];

const tableSizingCache = new WeakMap<HTMLTableElement, TableSizingResult>();

/** Exported for FullscreenTableModal to read totalIdealPx directly. */
export function getTableSizingResult(
  table: HTMLTableElement
): TableSizingResult | undefined {
  return tableSizingCache.get(table);
}

export type OpenFullscreenHandler = (
  table: HTMLTableElement,
  title: string,
  activeSortState: TableSortState | null
) => void;

interface TableRegistration {
  hostEl: HTMLElement;
  scrollEl: HTMLElement;
  tableEl: HTMLTableElement;
  paneEl: HTMLElement | null;
  disposeShadow: (() => void) | null;
  disposeResizer: (() => void) | null;
  disposeSort: Array<() => void>;
  pillEl: HTMLElement | null;
  disposePill: Array<() => void>;
  copyTimer: ReturnType<typeof setTimeout> | null;
  deferredRafId: number | null;
  isNested: boolean;
  skipBreakout: boolean;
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

function resolveTableTitle(hostEl: HTMLElement): string {
  let cursor: HTMLElement | null = hostEl;
  for (let depth = 0; depth < 3 && cursor; depth++) {
    let sibling = cursor.previousElementSibling;
    while (sibling) {
      if (/^H[1-4]$/i.test(sibling.tagName)) {
        const text = (sibling.textContent || "").trim();
        if (text) return text;
      }
      const nested = sibling.querySelectorAll("h1, h2, h3, h4");
      if (nested.length > 0) {
        const text = (nested[nested.length - 1].textContent || "").trim();
        if (text) return text;
      }
      sibling = sibling.previousElementSibling;
    }
    cursor = cursor.parentElement;
  }
  return "表格全屏检视";
}

function clearCellClasses(table: HTMLTableElement): void {
  const cells = table.querySelectorAll("th, td");
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i] as HTMLElement;
    for (let c = 0; c < CELL_CLASSES.length; c++) {
      cell.classList.remove(CELL_CLASSES[c]);
    }
    cell.style.removeProperty("min-width");
  }
}

function removeDirectColgroups(
  table: HTMLTableElement,
  onlyPluginOwned: boolean
): void {
  const children = table.children;
  for (let i = children.length - 1; i >= 0; i--) {
    const child = children[i];
    if (child.tagName === "COLGROUP") {
      if (!onlyPluginOwned || child.getAttribute(COLGROUP_ATTR) === "1") {
        table.removeChild(child);
      }
    }
  }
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

function isDataviewTable(table: HTMLTableElement): boolean {
  return (
    table.matches(".dataview.table-view-table") ||
    Boolean(table.closest(".block-language-dataview"))
  );
}

function ensureTwoLayerHost(table: HTMLTableElement): {
  hostEl: HTMLElement;
  scrollEl: HTMLElement;
} {
  const parent = table.parentElement;
  if (
    parent &&
    parent.classList.contains("rmd-table-scroll") &&
    parent.parentElement &&
    parent.parentElement.classList.contains("rmd-table-host")
  ) {
    return { hostEl: parent.parentElement, scrollEl: parent };
  }

  if (parent && parent.classList.contains("el-table")) {
    parent.classList.add("rmd-table-host");
    const scrollEl = document.createElement("div");
    scrollEl.className = "rmd-table-scroll";
    parent.insertBefore(scrollEl, table);
    scrollEl.appendChild(table);
    return { hostEl: parent, scrollEl };
  }

  const hostEl = document.createElement("div");
  hostEl.className = "rmd-table-host";
  const scrollEl = document.createElement("div");
  scrollEl.className = "rmd-table-scroll";
  if (parent) {
    parent.insertBefore(hostEl, table);
  }
  scrollEl.appendChild(table);
  hostEl.appendChild(scrollEl);
  return { hostEl, scrollEl };
}

function applySizingToTable(
  table: HTMLTableElement,
  result: TableSizingResult
): void {
  table.classList.add("rmd-sized");
  table.classList.toggle("rmd-table-headerless", !result.hasHeader);
  table.classList.toggle("rmd-table-spanned", result.hasSpan);
  table.classList.toggle(
    "rmd-table-striped",
    result.bodyRowCount >= STRIPED_ROW_THRESHOLD
  );
  table.classList.toggle("rmd-table-single-col", result.colCount === 1);

  table.style.setProperty("--rmd-table-min-w", `${result.tableMinWidthPx}px`);
  if (result.colCount > 1) {
    table.style.minWidth = `${result.tableMinWidthPx}px`;
  } else {
    table.style.removeProperty("min-width");
  }

  clearCellClasses(table);

  if (result.hasSpan) {
    removeDirectColgroups(table, true);
    const ths = table.querySelectorAll("th");
    for (let i = 0; i < ths.length && i < result.spannedHeaderFloors.length; i++) {
      const floor = result.spannedHeaderFloors[i];
      const th = ths[i] as HTMLElement;
      th.style.minWidth = `${floor.minPx}px`;
      if (floor.wrapHeader) th.classList.add("rmd-wrap-th");
    }
    return;
  }

  removeDirectColgroups(table, false);
  const colgroup = document.createElement("colgroup");
  colgroup.setAttribute(COLGROUP_ATTR, "1");
  for (let i = 0; i < result.colSpecs.length; i++) {
    const spec = result.colSpecs[i];
    const col = document.createElement("col");
    col.style.width = `${spec.widthPct}%`;
    col.style.minWidth = `${spec.minPx}px`;
    colgroup.appendChild(col);
  }
  table.insertBefore(colgroup, table.firstChild);

  const { headerRow, bodyRows } = getHeaderAndBodyRows(table, result.hasHeader);
  for (let c = 0; c < result.colSpecs.length; c++) {
    const spec = result.colSpecs[c];
    if (headerRow) {
      const th = headerRow.cells[c] as HTMLElement | undefined;
      if (th) {
        th.style.minWidth = `${spec.minPx}px`;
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

export class ReadingTablePipeline {
  private readonly breakoutManager: BreakoutLayoutManager;
  private readonly getConfig: () => EffectiveConfig;
  private readonly onOpenFullscreen?: OpenFullscreenHandler;
  private readonly registrations = new Map<HTMLTableElement, TableRegistration>();
  private readonly sortStates = new WeakMap<HTMLTableElement, TableSortState>();
  private readonly dataviewObservers = new Set<MutationObserver>();

  constructor(
    breakoutManager: BreakoutLayoutManager,
    getConfig: () => EffectiveConfig,
    onOpenFullscreen?: OpenFullscreenHandler
  ) {
    this.breakoutManager = breakoutManager;
    this.getConfig = getConfig;
    this.onOpenFullscreen = onOpenFullscreen;
  }

  processContainer(
    el: HTMLElement,
    ctx?: MarkdownPostProcessorContext,
    force = false
  ): void {
    const config = this.getConfig();
    const skipBreakout = Boolean(el.closest(".print"));

    const tables = el.querySelectorAll("table");
    for (let i = 0; i < tables.length; i++) {
      this.processTable(tables[i] as HTMLTableElement, ctx, force, skipBreakout);
    }

    if (config.settings.includeDataviewTables) {
      this.observePendingDataviewBlocks(el, ctx);
    }
  }

  refreshContainer(el: HTMLElement): void {
    this.processContainer(el, undefined, true);
  }

  refreshAll(): void {
    const config = this.getConfig();
    const existing = Array.from(this.registrations.keys());
    for (let i = 0; i < existing.length; i++) {
      const table = existing[i];
      if (!table.isConnected) {
        this.teardownTable(table);
        continue;
      }
      if (
        !config.settings.enableSmartTableSizing ||
        (isDataviewTable(table) && !config.settings.includeDataviewTables)
      ) {
        this.clearTable(table);
        continue;
      }
      resetManualColumnResize(table, "reading");
      this.processTable(table, undefined, true, Boolean(table.closest(".print")));
    }
  }

  destroy(): void {
    this.dataviewObservers.forEach((obs) => obs.disconnect());
    this.dataviewObservers.clear();

    const tables = Array.from(this.registrations.keys());
    for (let i = 0; i < tables.length; i++) {
      this.teardownTable(tables[i]);
    }
    this.registrations.clear();
  }

  private processTable(
    table: HTMLTableElement,
    ctx: MarkdownPostProcessorContext | undefined,
    force: boolean,
    skipBreakout: boolean
  ): void {
    if (table.closest(HARD_EXCLUDED_TABLE_SELECTOR)) {
      return;
    }

    const config = this.getConfig();
    if (isDataviewTable(table) && !config.settings.includeDataviewTables) {
      if (this.registrations.has(table)) this.clearTable(table);
      return;
    }
    if (!config.settings.enableSmartTableSizing) {
      if (this.registrations.has(table)) this.clearTable(table);
      return;
    }

    const alreadyProcessed = table.getAttribute(PROCESSED_ATTR) === "1";
    const existingReg = this.registrations.get(table);
    if (!force && alreadyProcessed && existingReg) {
      return;
    }

    const result = analyzeTable(table, {
      enableNumericAutoAlign: config.settings.enableNumericAutoAlign,
    });
    if (!result) {
      return;
    }

    const { hostEl, scrollEl } = ensureTwoLayerHost(table);
    tableSizingCache.set(table, result);
    applySizingToTable(table, result);
    table.setAttribute(PROCESSED_ATTR, "1");

    const isNested = Boolean(table.closest(NESTED_BREAKOUT_BLOCKLIST_SELECTOR));
    let reg = existingReg;
    if (!reg) {
      reg = {
        hostEl,
        scrollEl,
        tableEl: table,
        paneEl: null,
        disposeShadow: null,
        disposeResizer: null,
        disposeSort: [],
        pillEl: null,
        disposePill: [],
        copyTimer: null,
        deferredRafId: null,
        isNested,
        skipBreakout,
      };
      this.registrations.set(table, reg);

      if (ctx && typeof ctx.addChild === "function") {
        const child = new MarkdownRenderChild(hostEl);
        child.onunload = () => {
          this.teardownTable(table);
        };
        ctx.addChild(child);
      }
    } else {
      reg.hostEl = hostEl;
      reg.scrollEl = scrollEl;
      reg.isNested = isNested;
      reg.skipBreakout = skipBreakout;
    }

    this.syncSortHandlers(reg, result);
    this.syncHoverPill(reg);
    this.syncColumnResizers(reg, result);

    if (!reg.disposeShadow) {
      reg.disposeShadow = attachOverflowShadowListener(
        hostEl,
        scrollEl,
        () => this.getConfig().settings.enableOverflowShadows
      );
    }

    if (!skipBreakout) {
      this.tryAttachBreakout(reg);
    }
  }

  private clearSortHandlers(reg: TableRegistration): void {
    while (reg.disposeSort.length > 0) {
      const fn = reg.disposeSort.pop();
      if (fn) fn();
    }
    const headers = reg.tableEl.querySelectorAll("th");
    for (let i = 0; i < headers.length; i++) {
      const th = headers[i] as HTMLElement;
      th.classList.remove("rmd-sortable");
      th.removeAttribute("tabindex");
      th.removeAttribute("aria-sort");
      const icon = th.querySelector(".rmd-sort-icon");
      if (icon && icon.parentNode) {
        icon.parentNode.removeChild(icon);
      }
    }
  }

  private syncSortHandlers(
    reg: TableRegistration,
    result: TableSizingResult
  ): void {
    this.clearSortHandlers(reg);
    const cfg = this.getConfig();
    if (
      !cfg.settings.enableReadingViewSort ||
      result.hasSpan ||
      isDataviewTable(reg.tableEl) ||
      !result.hasHeader
    ) {
      return;
    }
    const headerRow =
      reg.tableEl.tHead && reg.tableEl.tHead.rows[0]
        ? reg.tableEl.tHead.rows[0]
        : reg.tableEl.rows[0];
    if (!headerRow) return;

    for (let c = 0; c < headerRow.cells.length; c++) {
      const th = headerRow.cells[c] as HTMLElement;
      th.classList.add("rmd-sortable");
      th.setAttribute("tabindex", "0");
      const icon = document.createElement("span");
      icon.className = "rmd-sort-icon";
      icon.setAttribute("aria-hidden", "true");
      th.appendChild(icon);

      const colIdx = c;
      const runSort = (): void => {
        if (wasTableRecentlyResized(reg.tableEl)) return;
        cycleTableSort(reg.tableEl, colIdx, this.sortStates);
      };
      const onKey = (ev: Event): void => {
        const ke = ev as KeyboardEvent;
        if (ke.key === "Enter" || ke.key === " ") {
          ke.preventDefault();
          runSort();
        }
      };
      th.addEventListener("click", runSort);
      th.addEventListener("keydown", onKey);
      reg.disposeSort.push(() => {
        th.removeEventListener("click", runSort);
        th.removeEventListener("keydown", onKey);
      });
    }
  }

  private clearColumnResizers(reg: TableRegistration): void {
    if (reg.disposeResizer) {
      reg.disposeResizer();
      reg.disposeResizer = null;
    }
  }

  private syncColumnResizers(
    reg: TableRegistration,
    result: TableSizingResult
  ): void {
    this.clearColumnResizers(reg);
    const cfg = this.getConfig();
    if (
      !cfg.settings.enableManualColumnResize ||
      result.hasSpan ||
      !result.hasHeader ||
      result.colCount < 2 ||
      reg.skipBreakout
    ) {
      resetManualColumnResize(reg.tableEl, "reading");
      return;
    }
    reg.disposeResizer = attachReadingColumnResizers(reg.tableEl, {
      onStickyCol0Resize: (w) => {
        if (reg.hostEl.classList.contains("rmd-has-sticky-col")) {
          reg.hostEl.style.setProperty("--rmd-sticky-col-w", `${w}px`);
        }
      },
      onDragEnd: () => {
        updateOverflowShadows(
          reg.hostEl,
          reg.scrollEl,
          this.getConfig().settings.enableOverflowShadows
        );
      },
      onReset: () => {
        this.processTable(reg.tableEl, undefined, true, reg.skipBreakout);
        if (reg.paneEl) {
          this.breakoutManager.refreshLeaf(reg.paneEl, true);
        }
      },
    });
  }

  private clearHoverPill(reg: TableRegistration): void {
    if (reg.copyTimer !== null) {
      clearTimeout(reg.copyTimer);
      reg.copyTimer = null;
    }
    while (reg.disposePill.length > 0) {
      const fn = reg.disposePill.pop();
      if (fn) fn();
    }
    if (reg.pillEl && reg.pillEl.parentNode) {
      reg.pillEl.parentNode.removeChild(reg.pillEl);
    }
    reg.pillEl = null;
  }

  private syncHoverPill(reg: TableRegistration): void {
    const wantPill =
      this.getConfig().settings.enableTableFullscreenModal &&
      !reg.isNested &&
      !reg.skipBreakout;
    if (!wantPill) {
      this.clearHoverPill(reg);
      return;
    }
    if (reg.pillEl && reg.pillEl.parentElement === reg.hostEl) {
      return;
    }
    this.clearHoverPill(reg);

    const pill = document.createElement("div");
    pill.className = "rmd-hover-actions";
    pill.setAttribute("role", "toolbar");
    pill.setAttribute("aria-label", "表格快捷操作");

    const expandBtn = document.createElement("button");
    expandBtn.type = "button";
    expandBtn.className = "rmd-hover-btn rmd-btn-expand";
    expandBtn.textContent = "⤢";
    expandBtn.setAttribute("aria-label", "全屏检视表格");
    expandBtn.title = "全屏检视 (Esc 关闭)";

    const sep = document.createElement("span");
    sep.className = "rmd-hover-sep";
    sep.setAttribute("aria-hidden", "true");

    const tsvBtn = document.createElement("button");
    tsvBtn.type = "button";
    tsvBtn.className = "rmd-hover-btn rmd-btn-tsv";
    tsvBtn.textContent = "TSV";
    tsvBtn.setAttribute("aria-label", "复制为 TSV");
    tsvBtn.title = "复制为制表符分隔文本 (TSV)";

    const onExpand = (): void => {
      if (!this.onOpenFullscreen) return;
      this.onOpenFullscreen(
        reg.tableEl,
        resolveTableTitle(reg.hostEl),
        this.sortStates.get(reg.tableEl) || null
      );
    };
    const onTsv = (): void => {
      void copyTextToClipboard(serializeTableToTsv(reg.tableEl)).then((ok) => {
        if (!ok) return;
        tsvBtn.textContent = "✓ 已复制";
        tsvBtn.classList.add("is-copied");
        if (reg.copyTimer !== null) clearTimeout(reg.copyTimer);
        reg.copyTimer = setTimeout(() => {
          reg.copyTimer = null;
          tsvBtn.textContent = "TSV";
          tsvBtn.classList.remove("is-copied");
        }, COPY_RESET_MS);
      });
    };

    expandBtn.addEventListener("click", onExpand);
    tsvBtn.addEventListener("click", onTsv);
    reg.disposePill.push(() => {
      expandBtn.removeEventListener("click", onExpand);
      tsvBtn.removeEventListener("click", onTsv);
    });

    pill.appendChild(expandBtn);
    pill.appendChild(sep);
    pill.appendChild(tsvBtn);
    reg.hostEl.appendChild(pill);
    reg.pillEl = pill;
  }

  private tryAttachBreakout(reg: TableRegistration): void {
    const paneEl = reg.hostEl.closest(".markdown-preview-view") as HTMLElement | null;
    if (!paneEl) {
      if (reg.deferredRafId === null) {
        let firedSync = false;
        const id = scheduleRaf(() => {
          firedSync = true;
          reg.deferredRafId = null;
          if (this.registrations.get(reg.tableEl) === reg && reg.hostEl.isConnected) {
            this.tryAttachBreakout(reg);
          }
        });
        if (!firedSync) {
          reg.deferredRafId = id;
        }
      }
      return;
    }

    reg.paneEl = paneEl;
    const proseEl = reg.isNested
      ? reg.hostEl.parentElement || paneEl
      : (reg.hostEl.closest(".markdown-preview-sizer") as HTMLElement | null) ||
        paneEl;

    this.breakoutManager.registerTarget(paneEl, {
      targetEl: reg.hostEl,
      proseEl,
      viewContainerEl: paneEl,
      pipelineMode: "reading",
      isNested: reg.isNested,
      getContext: () => {
        const cfg = this.getConfig();
        const sizing = tableSizingCache.get(reg.tableEl);
        const lockedW = getManualLockedTableWidth(reg.tableEl);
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
          stickyFirstColumnOnOverflow: cfg.settings.stickyFirstColumnOnOverflow,
        };
      },
      onDecision: (_decision, freeze) => {
        applyFreezeAndScrollState(reg.hostEl, reg.tableEl, freeze);
        updateOverflowShadows(
          reg.hostEl,
          reg.scrollEl,
          this.getConfig().settings.enableOverflowShadows,
          freeze.scrollBranch
        );
      },
    });
  }

  private observePendingDataviewBlocks(
    el: HTMLElement,
    ctx?: MarkdownPostProcessorContext
  ): void {
    if (typeof MutationObserver === "undefined") return;
    const blocks = el.querySelectorAll(DATAVIEW_TABLE_SELECTOR);
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i] as HTMLElement;
      if (block.tagName === "TABLE" || block.querySelector("table")) continue;
      const obs = new MutationObserver(() => {
        const tables = block.querySelectorAll("table");
        if (tables.length > 0) {
          obs.disconnect();
          this.dataviewObservers.delete(obs);
          for (let t = 0; t < tables.length; t++) {
            this.processTable(
              tables[t] as HTMLTableElement,
              ctx,
              false,
              Boolean(block.closest(".print"))
            );
          }
        }
      });
      obs.observe(block, { childList: true, subtree: true });
      this.dataviewObservers.add(obs);

      if (ctx && typeof ctx.addChild === "function") {
        const child = new MarkdownRenderChild(block);
        child.onunload = () => {
          obs.disconnect();
          this.dataviewObservers.delete(obs);
        };
        ctx.addChild(child);
      }
    }
  }

  private clearTable(table: HTMLTableElement): void {
    this.teardownTable(table);
    resetManualColumnResize(table, "reading");
    table.classList.remove(
      "rmd-sized",
      "rmd-table-headerless",
      "rmd-table-spanned",
      "rmd-table-striped",
      "rmd-table-single-col"
    );
    table.removeAttribute(PROCESSED_ATTR);
    table.style.removeProperty("min-width");
    table.style.removeProperty("--rmd-table-min-w");
    removeDirectColgroups(table, true);
    clearCellClasses(table);
    tableSizingCache.delete(table);
  }

  private teardownTable(table: HTMLTableElement): void {
    const reg = this.registrations.get(table);
    if (!reg) return;

    this.clearSortHandlers(reg);
    this.clearHoverPill(reg);
    this.clearColumnResizers(reg);
    if (reg.deferredRafId !== null) {
      cancelRaf(reg.deferredRafId);
      reg.deferredRafId = null;
    }
    if (reg.disposeShadow) {
      reg.disposeShadow();
      reg.disposeShadow = null;
    }
    if (reg.paneEl) {
      this.breakoutManager.unregisterTarget(reg.paneEl, reg.hostEl);
      reg.paneEl = null;
    }
    reg.hostEl.classList.remove(
      "rmd-scroll-none",
      "rmd-scroll-x",
      "rmd-scroll-2d",
      "rmd-sticky-head",
      "rmd-has-sticky-col"
    );
    reg.hostEl.style.removeProperty("--rmd-sticky-col-w");
    this.registrations.delete(table);
  }
}
