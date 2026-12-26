import type { SortDirection, TableSortState } from "../types";
import { extractCellVisibleText } from "./sizer";

export interface SortKey {
  kind: "empty" | "date" | "number" | "text";
  num: number;
  str: string;
}

const PLACEHOLDER_RE = /^(?:-|—|–|n\/a|na|无|\/)$/i;

const ISO_DATE_RE =
  /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

const NUMERIC_SORT_RE =
  /^([+\-±≈~<>≤≥])?\s*[$¥€£]?\s*((?:\d{1,3}(?:[,_]\d{3})+|\d+)(?:\.\d+)?)\s*(%|‰|ns|μs|us|ms|s|m|h|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|px|pt|x|×|fps|bps|W|Hz|元|万|亿)?$/i;

const UNIT_MULTIPLIERS: Record<string, number> = {
  "%": 1,
  "‰": 0.1,
  ns: 1e-9,
  "μs": 1e-6,
  us: 1e-6,
  ms: 1e-3,
  s: 1,
  m: 60,
  h: 3600,
  b: 1,
  kb: 1e3,
  mb: 1e6,
  gb: 1e9,
  tb: 1e12,
  kib: 1024,
  mib: 1048576,
  gib: 1073741824,
  tib: 1099511627776,
  "万": 1e4,
  "亿": 1e8,
};

let cachedCollator: Intl.Collator | null | undefined;

function compareText(a: string, b: string): number {
  if (cachedCollator === undefined) {
    try {
      cachedCollator = new Intl.Collator("zh-Hans-CN", {
        numeric: true,
        sensitivity: "base",
      });
    } catch {
      cachedCollator = null;
    }
  }
  return cachedCollator ? cachedCollator.compare(a, b) : a.localeCompare(b, "zh-CN");
}

function kindRank(kind: SortKey["kind"]): number {
  if (kind === "number") return 0;
  if (kind === "date") return 1;
  return 2;
}

export function parseSortKey(rawVisibleText: string): SortKey {
  const str = rawVisibleText.trim();
  if (!str || PLACEHOLDER_RE.test(str)) {
    return { kind: "empty", num: 0, str: "" };
  }

  const dateMatch = ISO_DATE_RE.exec(str);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const hour = dateMatch[4] ? Number(dateMatch[4]) : 0;
    const min = dateMatch[5] ? Number(dateMatch[5]) : 0;
    const sec = dateMatch[6] ? Number(dateMatch[6]) : 0;
    const dt = new Date(Date.UTC(year, month - 1, day, hour, min, sec));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return { kind: "date", num: dt.getTime(), str };
    }
  }

  const numMatch = NUMERIC_SORT_RE.exec(str);
  if (numMatch) {
    const sign = numMatch[1] === "-" ? -1 : 1;
    const rawNum = Number(numMatch[2].replace(/[,_]/g, ""));
    if (Number.isFinite(rawNum)) {
      const unitKey = numMatch[3] ? numMatch[3].toLowerCase() : "";
      const mult =
        unitKey && Object.prototype.hasOwnProperty.call(UNIT_MULTIPLIERS, unitKey)
          ? UNIT_MULTIPLIERS[unitKey]
          : 1;
      return { kind: "number", num: sign * rawNum * mult, str };
    }
  }

  return { kind: "text", num: 0, str };
}

function compareSortKeys(a: SortKey, b: SortKey, direction: "asc" | "desc"): number {
  if (a.kind === "empty" && b.kind === "empty") return 0;
  if (a.kind === "empty") return 1;
  if (b.kind === "empty") return -1;

  const mul = direction === "asc" ? 1 : -1;
  if (a.kind !== b.kind) {
    return (kindRank(a.kind) - kindRank(b.kind)) * mul;
  }
  if (a.kind === "number" || a.kind === "date") {
    return a.num === b.num ? 0 : (a.num < b.num ? -1 : 1) * mul;
  }
  return compareText(a.str, b.str) * mul;
}

/**
 * Pure in-memory tri-state Reading View sort (none -> asc -> desc -> none).
 * Reuses extractCellVisibleText() from sizer.ts (L-009) and preserves originalOrder.
 */
export function cycleTableSort(
  table: HTMLTableElement,
  colIndex: number,
  stateMap: WeakMap<HTMLTableElement, TableSortState>
): TableSortState | null {
  if (
    colIndex < 0 ||
    table.classList.contains("rmd-table-spanned") ||
    table.classList.contains("dataview") ||
    table.tBodies.length === 0
  ) {
    return null;
  }

  const tbody = table.tBodies[0];
  if (!tbody || tbody.rows.length === 0) return null;

  const prev = stateMap.get(table);
  const originalOrder = prev ? prev.originalOrder : Array.from(tbody.rows);

  let direction: SortDirection = "asc";
  if (prev && prev.columnIndex === colIndex) {
    direction =
      prev.direction === "none"
        ? "asc"
        : prev.direction === "asc"
          ? "desc"
          : "none";
  }

  let orderedRows: HTMLTableRowElement[];
  if (direction === "none") {
    orderedRows = originalOrder.slice();
  } else {
    const decorated = originalOrder.map((row, origIdx) => {
      const cell = row.cells[colIndex];
      const text = cell ? extractCellVisibleText(cell) : "";
      return { row, origIdx, key: parseSortKey(text) };
    });
    const activeDir = direction;
    decorated.sort((a, b) => {
      const cmp = compareSortKeys(a.key, b.key, activeDir);
      return cmp !== 0 ? cmp : a.origIdx - b.origIdx;
    });
    orderedRows = decorated.map((item) => item.row);
  }

  const frag = document.createDocumentFragment();
  for (let i = 0; i < orderedRows.length; i++) {
    frag.appendChild(orderedRows[i]);
  }
  while (tbody.firstChild) {
    tbody.removeChild(tbody.firstChild);
  }
  tbody.appendChild(frag);

  if (table.tHead && table.tHead.rows.length > 0) {
    const headerCells = table.tHead.rows[table.tHead.rows.length - 1].cells;
    for (let i = 0; i < headerCells.length; i++) {
      const th = headerCells[i];
      th.removeAttribute("aria-sort");
      const icon = th.querySelector(".rmd-sort-icon");
      if (icon) icon.textContent = "";
    }
    const activeTh = headerCells[colIndex];
    if (activeTh && direction !== "none") {
      activeTh.setAttribute(
        "aria-sort",
        direction === "asc" ? "ascending" : "descending"
      );
      const icon = activeTh.querySelector(".rmd-sort-icon");
      if (icon) icon.textContent = direction === "asc" ? "↑" : "↓";
    }
  }

  const nextState: TableSortState = {
    columnIndex: colIndex,
    direction,
    originalOrder,
  };
  stateMap.set(table, nextState);
  return nextState;
}

/**
 * Serializes a table to clean TSV reusing extractCellVisibleText() (L-009 / L-011).
 * Unescapes \| -> | and collapses embedded [\r\n\t]+ to single spaces.
 */
export function serializeTableToTsv(table: HTMLTableElement): string {
  const rowList: HTMLTableRowElement[] = [];
  if (table.tHead) {
    for (let i = 0; i < table.tHead.rows.length; i++) {
      rowList.push(table.tHead.rows[i]);
    }
  }
  for (let b = 0; b < table.tBodies.length; b++) {
    const bodyRows = table.tBodies[b].rows;
    for (let r = 0; r < bodyRows.length; r++) {
      rowList.push(bodyRows[r]);
    }
  }

  const lines: string[] = [];
  for (let r = 0; r < rowList.length; r++) {
    const cells = rowList[r].cells;
    const cols: string[] = [];
    for (let c = 0; c < cells.length; c++) {
      const text = extractCellVisibleText(cells[c])
        .replace(/\\\|/g, "|")
        .replace(/[\r\n\t]+/g, " ")
        .trim();
      cols.push(text);
    }
    lines.push(cols.join("\t"));
  }
  return lines.join("\n");
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to Chromium-85-safe textarea fallback
    }
  }

  if (typeof document === "undefined" || !document.body) {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "readonly");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";

  document.body.appendChild(textarea);
  try {
    textarea.select();
    return Boolean(
      typeof document.execCommand === "function" &&
        document.execCommand("copy")
    );
  } catch {
    return false;
  } finally {
    if (textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}
