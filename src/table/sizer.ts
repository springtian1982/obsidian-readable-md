import {
  CJK_FULLWIDTH_CHAR_RE,
  HEADER_WRAP_THRESHOLD_UNITS,
  LONG_TOKEN_MIN_LEN,
  NUMERIC_MATCH_RATIO,
  NUMERIC_MIN_CELLS,
  SAMPLE_MAX_ROWS,
  SINGLE_COL_CAP_PX,
} from "../constants";
import type {
  CellWrapClass,
  ColumnSpec,
  ColumnTier,
  TableSizingResult,
} from "../types";

const SKIPPED_CLASSES: readonly string[] = [
  "katex-mathml",
  "cm-formatting",
  "rmd-sort-icon",
  "rmd-col-resizer",
  "table-col-btn",
  "table-row-btn",
  "table-col-drag-handle",
  "table-row-drag-handle",
];

const NUMERIC_PLACEHOLDER_RE = /^(?:-|—|–|n\/a|na|无|\/|\s*)$/i;

const NUMERIC_VALUE_RE =
  /^[+\-±≈~<>≤≥]?\s*[$¥€£]?\s*(?:\d{1,3}(?:[,_]\d{3})+|\d+)(?:\.\d+)?(?:\s*(?:%|‰|ns|μs|us|ms|s|m|h|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|px|pt|x|×|fps|bps|W|Hz|元|万|亿))?$/i;

const PX_VALUE_RE = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i;

const PX_PER_VISUAL_UNIT = 8.2;
const MAX_MEDIA_WIDTH_PX = 600;

function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

function percentile(sortedNums: number[], p: number): number {
  if (sortedNums.length === 0) return 0;
  const idx = Math.min(
    sortedNums.length - 1,
    Math.max(0, Math.ceil(sortedNums.length * p) - 1)
  );
  return sortedNums[idx];
}

function hasSkippedClass(el: Element): boolean {
  const cl = el.classList;
  for (let i = 0; i < SKIPPED_CLASSES.length; i++) {
    if (cl.contains(SKIPPED_CLASSES[i])) {
      return true;
    }
  }
  return false;
}

function isHiddenElement(el: Element): boolean {
  if (el.hasAttribute("hidden")) {
    return true;
  }
  const style = (el as HTMLElement).style;
  return Boolean(style && style.display === "none");
}

function parsePositivePx(raw: string | null | undefined): number {
  if (!raw) return 0;
  const match = PX_VALUE_RE.exec(raw);
  if (!match) return 0;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseViewBoxWidth(viewBox: string | null): number {
  if (!viewBox) return 0;
  const parts = viewBox.trim().split(/[\s,]+/);
  if (parts.length !== 4) return 0;
  const w = Number(parts[2]);
  return Number.isFinite(w) && w > 0 ? w : 0;
}

function getInlineMediaWidthPx(el: Element): number {
  const attrW = parsePositivePx(el.getAttribute("width"));
  if (attrW > 0) return Math.min(attrW, MAX_MEDIA_WIDTH_PX);

  const style = (el as HTMLElement).style;
  const styleW = parsePositivePx(style ? style.width : null);
  if (styleW > 0) return Math.min(styleW, MAX_MEDIA_WIDTH_PX);

  if (el.tagName.toUpperCase() === "SVG") {
    const vbW = parseViewBoxWidth(el.getAttribute("viewBox"));
    if (vbW > 0) return Math.min(vbW, MAX_MEDIA_WIDTH_PX);
  }

  const offsetW = (el as HTMLElement).offsetWidth;
  if (typeof offsetW === "number" && offsetW > 0) {
    return Math.min(offsetW, MAX_MEDIA_WIDTH_PX);
  }

  return 0;
}

function collectVisibleText(
  node: Node,
  out: string[],
  insideKatexHtml: boolean
): void {
  if (node.nodeType === 3) {
    if (node.nodeValue) {
      out.push(node.nodeValue);
    }
    return;
  }
  if (node.nodeType !== 1) {
    return;
  }

  const el = node as Element;
  if (hasSkippedClass(el) || isHiddenElement(el)) {
    return;
  }

  // L-008: branch on .katex-html BEFORE checking aria-hidden="true"
  const isKatexHtml = el.classList.contains("katex-html");
  if (!isKatexHtml && !insideKatexHtml && el.getAttribute("aria-hidden") === "true") {
    return;
  }

  if (el.tagName.toUpperCase() === "BR") {
    out.push(" ");
    return;
  }

  const nextInsideKatex = insideKatexHtml || isKatexHtml;
  const children = el.childNodes;
  for (let i = 0; i < children.length; i++) {
    collectVisibleText(children[i], out, nextInsideKatex);
  }
}

/**
 * Extracts normalized visible text from a table cell, shared with Phase 3 sort & TSV (L-008 / L-009).
 */
export function extractCellVisibleText(cell: HTMLElement): string {
  const parts: string[] = [];
  collectVisibleText(cell, parts, false);
  return parts.join("").replace(/\s+/g, " ").trim();
}

export function measureVisualUnits(rawText: string): number {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return 0;
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    units += CJK_FULLWIDTH_CHAR_RE.test(text[i]) ? 1.85 : 1.0;
  }
  return units;
}

function collectTextAndMediaUnits(
  node: Node,
  plainParts: string[],
  state: { mediaUnits: number }
): void {
  if (node.nodeType === 3) {
    if (node.nodeValue) {
      plainParts.push(node.nodeValue);
    }
    return;
  }
  if (node.nodeType !== 1) {
    return;
  }

  const el = node as Element;
  if (hasSkippedClass(el) || isHiddenElement(el)) {
    return;
  }

  // L-008: handle .katex-html BEFORE skipping aria-hidden="true"
  if (el.classList.contains("katex-html")) {
    const offsetW = (el as HTMLElement).offsetWidth;
    if (typeof offsetW === "number" && offsetW > 0) {
      state.mediaUnits += offsetW / PX_PER_VISUAL_UNIT;
    } else {
      const katexParts: string[] = [];
      collectVisibleText(el, katexParts, true);
      state.mediaUnits +=
        measureVisualUnits(katexParts.join("")) * 1.15;
    }
    return;
  }

  if (el.getAttribute("aria-hidden") === "true") {
    return;
  }

  const tag = el.tagName.toUpperCase();
  if (tag === "BR") {
    plainParts.push(" ");
    return;
  }

  if (tag === "IMG" || tag === "SVG") {
    const widthPx = getInlineMediaWidthPx(el);
    if (widthPx > 0) {
      state.mediaUnits += widthPx / PX_PER_VISUAL_UNIT;
    }
    return;
  }

  const children = el.childNodes;
  for (let i = 0; i < children.length; i++) {
    collectTextAndMediaUnits(children[i], plainParts, state);
  }
}

export function measureCellVisualUnits(cell: HTMLElement): number {
  const plainParts: string[] = [];
  const state = { mediaUnits: 0 };
  collectTextAndMediaUnits(cell, plainParts, state);
  return measureVisualUnits(plainParts.join("")) + state.mediaUnits;
}

function hasLongVisibleCode(node: Node, insideKatexHtml: boolean): boolean {
  if (node.nodeType !== 1) {
    return false;
  }
  const el = node as Element;
  if (hasSkippedClass(el) || isHiddenElement(el)) {
    return false;
  }
  const isKatexHtml = el.classList.contains("katex-html");
  if (!isKatexHtml && !insideKatexHtml && el.getAttribute("aria-hidden") === "true") {
    return false;
  }
  if (el.tagName.toUpperCase() === "CODE") {
    const codeText = extractCellVisibleText(el as HTMLElement);
    if (codeText.length >= LONG_TOKEN_MIN_LEN) {
      return true;
    }
  }
  const nextInsideKatex = insideKatexHtml || isKatexHtml;
  const children = el.childNodes;
  for (let i = 0; i < children.length; i++) {
    if (hasLongVisibleCode(children[i], nextInsideKatex)) {
      return true;
    }
  }
  return false;
}

export function hasLongUnbrokenToken(cell: HTMLElement): boolean {
  if (hasLongVisibleCode(cell, false)) {
    return true;
  }
  const visible = extractCellVisibleText(cell);
  if (!visible) return false;
  const tokens = visible.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.length >= LONG_TOKEN_MIN_LEN && !CJK_FULLWIDTH_CHAR_RE.test(tk)) {
      return true;
    }
  }
  return false;
}

function isExplicitlyAligned(cell: HTMLElement | undefined): boolean {
  if (!cell) return false;
  const alignAttr = (cell.getAttribute("align") || "").trim().toLowerCase();
  if (alignAttr === "center" || alignAttr === "right") {
    return true;
  }
  const styleAlign = (cell.style ? cell.style.textAlign : "")
    .trim()
    .toLowerCase();
  return styleAlign === "center" || styleAlign === "right";
}

export function analyzeTable(
  table: HTMLTableElement,
  opts: { enableNumericAutoAlign: boolean }
): TableSizingResult | null {
  const allRows = Array.from(table.rows);
  if (allRows.length === 0) return null;

  const firstRow = allRows[0];
  if (!firstRow || !firstRow.cells || firstRow.cells.length === 0) {
    return null;
  }

  const colCount = firstRow.cells.length;
  const hasThead = Boolean(table.tHead && table.tHead.rows.length > 0);
  const firstRowCells = Array.from(firstRow.cells);
  const firstRowIsHeader =
    hasThead || firstRowCells.every((c) => c.tagName.toUpperCase() === "TH");

  const theadRowCount = hasThead && table.tHead ? table.tHead.rows.length : 0;
  const bodyRows = hasThead
    ? allRows.slice(theadRowCount)
    : firstRowIsHeader
      ? allRows.slice(1)
      : allRows;
  const bodyRowCount = bodyRows.length;

  let hasSpan = false;
  for (let r = 0; r < allRows.length && !hasSpan; r++) {
    const cells = allRows[r].cells;
    for (let c = 0; c < cells.length; c++) {
      if (cells[c].colSpan > 1 || cells[c].rowSpan > 1) {
        hasSpan = true;
        break;
      }
    }
  }

  if (hasSpan) {
    const thNodes = table.querySelectorAll("th");
    const spannedHeaderFloors: Array<{ minPx: number; wrapHeader: boolean }> =
      [];
    let sumFloors = 0;
    for (let i = 0; i < thNodes.length; i++) {
      const u = measureCellVisualUnits(thNodes[i]);
      const floor =
        u > HEADER_WRAP_THRESHOLD_UNITS
          ? {
              minPx: Math.round(clamp(u * 7.5 + 24, 120, 220)),
              wrapHeader: true,
            }
          : {
              minPx: Math.round(Math.max(72, u * 8.8 + 28)),
              wrapHeader: false,
            };
      spannedHeaderFloors.push(floor);
      sumFloors += floor.minPx;
    }
    const totalMinPx = sumFloors > 0 ? sumFloors : SINGLE_COL_CAP_PX;
    return {
      colCount,
      bodyRowCount,
      hasHeader: firstRowIsHeader,
      hasSpan: true,
      colSpecs: [],
      totalMinPx,
      totalIdealPx: totalMinPx,
      tableMinWidthPx:
        colCount === 1 ? Math.min(totalMinPx, SINGLE_COL_CAP_PX) : totalMinPx,
      spannedHeaderFloors,
    };
  }

  const sampledRows = bodyRows.slice(0, SAMPLE_MAX_ROWS);
  const rawSpecs: ColumnSpec[] = [];
  let totalWeight = 0;

  for (let c = 0; c < colCount; c++) {
    const headerCell = firstRowIsHeader ? firstRow.cells[c] : undefined;
    const headerUnits = headerCell ? measureCellVisualUnits(headerCell) : 0;

    const unitSamples: number[] = [];
    let maxUnits = 0;
    let hasLong = false;
    let firstNonEmptyBodyCell: HTMLElement | undefined;
    let nonPlaceholderCount = 0;
    let numericMatchCount = 0;

    for (let r = 0; r < sampledRows.length; r++) {
      const cell = sampledRows[r].cells[c];
      if (!cell) continue;

      const u = measureCellVisualUnits(cell);
      if (u > 0) {
        unitSamples.push(u);
        if (u > maxUnits) maxUnits = u;
        if (!firstNonEmptyBodyCell) {
          firstNonEmptyBodyCell = cell;
        }
      }

      if (!hasLong && hasLongUnbrokenToken(cell)) {
        hasLong = true;
      }

      if (opts.enableNumericAutoAlign) {
        const text = extractCellVisibleText(cell);
        if (text && !NUMERIC_PLACEHOLDER_RE.test(text)) {
          nonPlaceholderCount++;
          if (NUMERIC_VALUE_RE.test(text)) {
            numericMatchCount++;
          }
        }
      }
    }

    unitSamples.sort((a, b) => a - b);
    const p85Units = percentile(unitSamples, 0.85);

    let tier: ColumnTier;
    let minPx: number;
    let weight: number;
    let cellClass: CellWrapClass;

    if (maxUnits <= 12 && headerUnits <= 13) {
      tier = 1;
      const peak = Math.max(headerUnits, maxUnits);
      minPx = Math.round(clamp(peak * 8.8 + 28, 72, 156));
      weight = Math.max(8, peak * 1.1);
      cellClass = maxUnits <= 11 ? "rmd-col-compact" : "rmd-col-short";
    } else if (p85Units <= 24 && maxUnits <= 34) {
      tier = 2;
      minPx = Math.round(
        clamp(Math.max(headerUnits * 8.4, p85Units * 7.2) + 28, 116, 220)
      );
      weight = Math.max(14, p85Units * 1.15);
      cellClass = "rmd-col-short";
    } else if (p85Units <= 54) {
      tier = 3;
      minPx = Math.round(
        clamp(
          Math.max(headerUnits * 8.0, Math.min(p85Units, 34) * 7.0) + 28,
          168,
          270
        )
      );
      weight = clamp(p85Units * 1.05, 22, 46);
      cellClass = "";
    } else {
      tier = 4;
      minPx = 260;
      weight = clamp(p85Units * 0.9, 36, 72);
      cellClass = "";
    }

    if (hasLong && minPx < 168) {
      minPx = 168;
      if (cellClass === "rmd-col-compact") {
        cellClass = "";
      }
    }

    let wrapHeader = false;
    if (headerCell && headerCell.tagName.toUpperCase() === "TH") {
      if (headerUnits > HEADER_WRAP_THRESHOLD_UNITS) {
        wrapHeader = true;
      } else if (headerUnits > 0) {
        minPx = Math.max(minPx, Math.round(Math.min(240, headerUnits * 8.4 + 28)));
      }
    }

    const hasExplicitAlign =
      isExplicitlyAligned(headerCell) ||
      isExplicitlyAligned(firstNonEmptyBodyCell);

    const isNumeric =
      opts.enableNumericAutoAlign &&
      !hasExplicitAlign &&
      nonPlaceholderCount >= NUMERIC_MIN_CELLS &&
      numericMatchCount / nonPlaceholderCount >= NUMERIC_MATCH_RATIO;

    totalWeight += weight;
    rawSpecs.push({
      index: c,
      tier,
      headerUnits,
      p85Units,
      maxUnits,
      minPx,
      weight,
      widthPct: 0,
      cellClass,
      wrapHeader,
      isNumeric,
      hasExplicitAlign,
      hasLongUnbrokenToken: hasLong,
    });
  }

  let totalMinPx = 0;
  let totalIdealPx = 0;
  for (let i = 0; i < rawSpecs.length; i++) {
    const spec = rawSpecs[i];
    spec.widthPct =
      totalWeight > 0 ? Number(((spec.weight / totalWeight) * 100).toFixed(2)) : 0;
    totalMinPx += spec.minPx;
    totalIdealPx += Math.max(spec.minPx, Math.round(spec.weight * 9.5 + 32));
  }

  return {
    colCount,
    bodyRowCount,
    hasHeader: firstRowIsHeader,
    hasSpan: false,
    colSpecs: rawSpecs,
    totalMinPx,
    totalIdealPx,
    tableMinWidthPx:
      colCount === 1 ? Math.min(totalMinPx, SINGLE_COL_CAP_PX) : totalMinPx,
    spannedHeaderFloors: [],
  };
}
