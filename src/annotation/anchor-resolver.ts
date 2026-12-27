import { extractCellVisibleText } from "../table/sizer";
import type {
  AnnotationAnchorHint,
  ResolvedAnnotationAnchor,
} from "../types";

export interface HeadingEntry {
  line: number;
  level: number;
  title: string;
  sectionPath: string;
}

interface FenceState {
  char: "`" | "~" | null;
  len: number;
}

const ATX_HEADING_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/;
const FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const FRONTMATTER_START_RE = /^---[ \t]*$/;
const FRONTMATTER_END_RE = /^(?:---|\.\.\.)[ \t]*$/;
const SEP_CELL_RE = /^\s*:?-{1,}:?\s*$/;

function normalizeLines(markdownText: string): string[] {
  return (markdownText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");
}

function updateFenceState(line: string, state: FenceState): FenceState {
  if (state.char === null) {
    const open = FENCE_OPEN_RE.exec(line);
    if (!open) return state;
    const marker = open[1];
    const info = open[2] || "";
    if (marker[0] === "`" && info.indexOf("`") !== -1) {
      return state;
    }
    return { char: marker[0] as "`" | "~", len: marker.length };
  }
  const close = FENCE_CLOSE_RE.exec(line);
  if (close && close[1][0] === state.char && close[1].length >= state.len) {
    return { char: null, len: 0 };
  }
  return state;
}

function stripLinksAndMarkers(raw: string): string {
  return raw
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\\\|/g, "|")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeMatchText(raw: string): string {
  return stripLinksAndMarkers(raw).toLowerCase();
}

function clampLine(line: number, maxLine: number): number {
  if (maxLine <= 0) return 1;
  if (line < 1) return 1;
  if (line > maxLine) return maxLine;
  return line;
}

function findFrontmatterEndIndex(lines: string[]): number {
  if (lines.length === 0 || !FRONTMATTER_START_RE.test(lines[0])) {
    return -1;
  }
  for (let i = 1; i < lines.length; i++) {
    if (FRONTMATTER_END_RE.test(lines[i])) {
      return i;
    }
  }
  return -1;
}

function isLineInsideFence(lines: string[], targetIdx: number): boolean {
  let fence: FenceState = { char: null, len: 0 };
  for (let i = 0; i <= targetIdx && i < lines.length; i++) {
    const wasInFence = fence.char !== null;
    fence = updateFenceState(lines[i], fence);
    if (i === targetIdx) {
      return wasInFence || fence.char !== null;
    }
  }
  return false;
}

function splitMarkdownPipeRow(line: string): { cells: string[]; hasPipe: boolean } {
  const trimmed = line.trim();
  const rawCells: string[] = [];
  let buf = "";
  let inCode = false;
  let hasPipe = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|") {
      buf += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      buf += ch;
      continue;
    }
    if (ch === "|" && !inCode) {
      hasPipe = true;
      rawCells.push(buf);
      buf = "";
      continue;
    }
    buf += ch;
  }
  rawCells.push(buf);

  if (!hasPipe) {
    return { cells: [], hasPipe: false };
  }
  if (rawCells.length > 0 && rawCells[0].trim() === "" && trimmed.charAt(0) === "|") {
    rawCells.shift();
  }
  if (
    rawCells.length > 0 &&
    rawCells[rawCells.length - 1].trim() === "" &&
    trimmed.charAt(trimmed.length - 1) === "|"
  ) {
    rawCells.pop();
  }
  return {
    cells: rawCells.map((c) => c.trim()),
    hasPipe: true,
  };
}

function isPipeSeparatorRow(line: string): boolean {
  const parsed = splitMarkdownPipeRow(line);
  if (!parsed.hasPipe || parsed.cells.length === 0) return false;
  for (let i = 0; i < parsed.cells.length; i++) {
    if (!SEP_CELL_RE.test(parsed.cells[i])) {
      return false;
    }
  }
  return true;
}

interface PipeTableBounds {
  headerIdx: number;
  sepIdx: number;
  endIdx: number;
  headers: string[];
}

function findPipeTableInRange(
  lines: string[],
  startIdx: number,
  endIdx: number
): PipeTableBounds | null {
  for (let i = startIdx + 1; i <= endIdx; i++) {
    if (!isPipeSeparatorRow(lines[i])) continue;
    const headerParsed = splitMarkdownPipeRow(lines[i - 1]);
    if (!headerParsed.hasPipe || headerParsed.cells.length === 0) continue;
    let tableEnd = i;
    while (tableEnd + 1 <= endIdx) {
      const nextLine = lines[tableEnd + 1];
      if (!nextLine.trim() || !splitMarkdownPipeRow(nextLine).hasPipe) break;
      tableEnd += 1;
    }
    return {
      headerIdx: i - 1,
      sepIdx: i,
      endIdx: tableEnd,
      headers: headerParsed.cells.map((c) => stripLinksAndMarkers(c)),
    };
  }
  return null;
}

function findEnclosingPipeTable(
  lines: string[],
  targetIdx: number
): PipeTableBounds | null {
  if (targetIdx < 0 || targetIdx >= lines.length) return null;
  if (!splitMarkdownPipeRow(lines[targetIdx]).hasPipe) return null;
  let startIdx = targetIdx;
  while (startIdx > 0 && lines[startIdx - 1].trim() && splitMarkdownPipeRow(lines[startIdx - 1]).hasPipe) {
    startIdx -= 1;
  }
  let endIdx = targetIdx;
  while (
    endIdx + 1 < lines.length &&
    lines[endIdx + 1].trim() &&
    splitMarkdownPipeRow(lines[endIdx + 1]).hasPipe
  ) {
    endIdx += 1;
  }
  return findPipeTableInRange(lines, startIdx, endIdx);
}

function truncateLabel(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  return clean.length > maxLen ? clean.slice(0, maxLen) : clean;
}

function matchTableRowInBounds(
  lines: string[],
  bounds: PipeTableBounds,
  hint: AnnotationAnchorHint
): [number, number] | null {
  const normRowLabel = normalizeMatchText(hint.tableRowLabel || "");
  const normColHeader = normalizeMatchText(hint.tableColHeader || "");
  const normSelected = normalizeMatchText(hint.selectedText || "");

  if (normRowLabel === "表头") {
    return [bounds.headerIdx + 1, bounds.headerIdx + 1];
  }

  let preferredColIdx = -1;
  if (normColHeader) {
    for (let h = 0; h < bounds.headers.length; h++) {
      if (normalizeMatchText(bounds.headers[h]) === normColHeader) {
        preferredColIdx = h;
        break;
      }
    }
  }

  let bestIdx = -1;
  let bestScore = 0;
  let bodyIdx = 0;

  for (let r = bounds.sepIdx + 1; r <= bounds.endIdx; r++) {
    const parsed = splitMarkdownPipeRow(lines[r]);
    if (!parsed.hasPipe) continue;
    const normCells = parsed.cells.map((c) => normalizeMatchText(c));
    const col0 = normCells.length > 0 ? normCells[0] : "";
    const rowMatched =
      normRowLabel.length > 0 &&
      (col0 === normRowLabel ||
        col0.slice(0, 32) === normRowLabel ||
        col0.indexOf(normRowLabel) === 0);

    let preferredCellMatch = false;
    if (normSelected && preferredColIdx >= 0 && preferredColIdx < normCells.length) {
      preferredCellMatch = normCells[preferredColIdx].indexOf(normSelected) !== -1;
    }

    let anyCellMatch = false;
    if (normSelected) {
      for (let c = 0; c < normCells.length; c++) {
        if (normCells[c].indexOf(normSelected) !== -1) {
          anyCellMatch = true;
          break;
        }
      }
    }

    let score = 0;
    if (rowMatched && preferredCellMatch) score = 4;
    else if (rowMatched && anyCellMatch) score = 3;
    else if (rowMatched) score = 2;
    else if (preferredCellMatch) score = 1;
    else if (anyCellMatch) score = 0.5;

    if (
      score > bestScore ||
      (score > 0 &&
        score === bestScore &&
        hint.tableRowIndex !== undefined &&
        bodyIdx === hint.tableRowIndex)
    ) {
      bestScore = score;
      bestIdx = r;
    }
    bodyIdx += 1;
  }

  if (bestIdx >= 0) {
    return [bestIdx + 1, bestIdx + 1];
  }
  return null;
}

function findTextRangeInLines(
  lines: string[],
  startIdx: number,
  endIdx: number,
  rawNeedle: string
): [number, number] | null {
  const needle = normalizeMatchText(rawNeedle);
  if (!needle) return null;

  const normLines: string[] = [];
  for (let i = startIdx; i <= endIdx; i++) {
    const nl = normalizeMatchText(lines[i]);
    normLines.push(nl);
    if (nl.indexOf(needle) !== -1) {
      return [i + 1, i + 1];
    }
  }

  // Multi-line contiguous match (shortest window first, capped at 12 lines)
  const maxSpan = Math.min(12, normLines.length);
  for (let span = 2; span <= maxSpan; span++) {
    for (let offset = 0; offset <= normLines.length - span; offset++) {
      const joined = normLines
        .slice(offset, offset + span)
        .filter((s) => s.length > 0)
        .join(" ");
      if (joined.indexOf(needle) !== -1) {
        return [startIdx + offset + 1, startIdx + offset + span];
      }
      const joinedTight = normLines.slice(offset, offset + span).join("");
      if (joinedTight.indexOf(needle) !== -1) {
        return [startIdx + offset + 1, startIdx + offset + span];
      }
    }
  }
  return null;
}

function deriveTableAnchorFromSourceLine(
  lines: string[],
  bounds: PipeTableBounds,
  lineIdx: number,
  selectedText: string
): { tableRowLabel: string; tableColHeader: string } {
  const parsed = splitMarkdownPipeRow(lines[lineIdx]);
  const normSel = normalizeMatchText(selectedText);
  let colIdx = 0;
  if (normSel && parsed.cells.length > 0) {
    for (let c = 0; c < parsed.cells.length; c++) {
      if (normalizeMatchText(parsed.cells[c]).indexOf(normSel) !== -1) {
        colIdx = c;
        break;
      }
    }
  }
  const colHeader =
    colIdx < bounds.headers.length && bounds.headers[colIdx]
      ? bounds.headers[colIdx]
      : "第" + (colIdx + 1) + "列";
  let rowLabel = "表头";
  if (lineIdx > bounds.sepIdx) {
    const first = parsed.cells.length > 0 ? stripLinksAndMarkers(parsed.cells[0]) : "";
    rowLabel = first
      ? truncateLabel(first, 32)
      : "第" + (lineIdx - bounds.sepIdx) + "行";
  }
  return { tableRowLabel: rowLabel, tableColHeader: colHeader };
}

export class SectionHierarchyTracker {
  private stack: Array<{ level: number; title: string }> = [];

  push(level: number, rawTitle: string): string {
    const clamped = level < 1 ? 1 : level > 6 ? 6 : Math.round(level);
    const title = stripLinksAndMarkers(rawTitle);
    if (clamped === 1) {
      this.stack = [{ level: 1, title }];
    } else {
      while (
        this.stack.length > 0 &&
        this.stack[this.stack.length - 1].level >= clamped
      ) {
        this.stack.pop();
      }
      this.stack.push({ level: clamped, title });
    }
    return this.getPath();
  }

  getPath(): string {
    const parts: string[] = [];
    for (let i = 0; i < this.stack.length; i++) {
      if (this.stack[i].title) parts.push(this.stack[i].title);
    }
    return parts.join(" > ");
  }

  reset(): void {
    this.stack = [];
  }
}

export function indexMarkdownHeadings(markdownText: string): HeadingEntry[] {
  const lines = normalizeLines(markdownText);
  const headings: HeadingEntry[] = [];
  const tracker = new SectionHierarchyTracker();
  const fmEnd = findFrontmatterEndIndex(lines);
  let fence: FenceState = { char: null, len: 0 };

  for (let i = fmEnd + 1; i < lines.length; i++) {
    const line = lines[i];
    const wasInFence = fence.char !== null;
    fence = updateFenceState(line, fence);
    if (wasInFence || fence.char !== null) continue;

    const match = ATX_HEADING_RE.exec(line);
    if (!match) continue;
    const level = match[1].length;
    const title = stripLinksAndMarkers(match[2]);
    const sectionPath = tracker.push(level, title);
    headings.push({ line: i + 1, level, title, sectionPath });
  }

  return headings;
}

export function resolveSectionPathAtLine(
  headings: readonly HeadingEntry[],
  lineNumber: number
): string {
  if (!Number.isFinite(lineNumber) || lineNumber <= 0 || headings.length === 0) {
    return "";
  }
  let found = "";
  for (let i = 0; i < headings.length; i++) {
    if (headings[i].line <= lineNumber) {
      found = headings[i].sectionPath;
    } else {
      break;
    }
  }
  return found;
}

export function resolveAnnotationAnchorFromSource(
  markdownText: string,
  hint: AnnotationAnchorHint
): ResolvedAnnotationAnchor {
  const lines = normalizeLines(markdownText);
  const maxLine = Math.max(1, lines.length);
  const headings = indexMarkdownHeadings(markdownText);
  const quote = (hint.selectedText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();

  let targetKind = hint.targetKind;
  let tableRowLabel = hint.tableRowLabel;
  let tableColHeader = hint.tableColHeader;
  const mermaidNodeLabel = hint.mermaidNodeLabel;
  let lineStart = 1;
  let lineEnd = 1;

  if (hint.explicitLineStart !== undefined && hint.explicitLineStart > 0) {
    lineStart = clampLine(hint.explicitLineStart, maxLine);
    lineEnd = clampLine(hint.explicitLineEnd || lineStart, maxLine);
    if (lineEnd < lineStart) lineEnd = lineStart;

    if (targetKind === "text" && !isLineInsideFence(lines, lineStart - 1)) {
      const bounds = findEnclosingPipeTable(lines, lineStart - 1);
      if (bounds) {
        const tableInfo = deriveTableAnchorFromSourceLine(
          lines,
          bounds,
          lineStart - 1,
          hint.selectedText
        );
        targetKind = "table-cell";
        tableRowLabel = tableInfo.tableRowLabel;
        tableColHeader = tableInfo.tableColHeader;
      }
    }
  } else if (hint.blockLineStart !== undefined && hint.blockLineStart > 0) {
    const bStart = clampLine(hint.blockLineStart, maxLine);
    const bEnd = Math.max(bStart, clampLine(hint.blockLineEnd || bStart, maxLine));
    if (targetKind === "table-cell") {
      const bounds = findPipeTableInRange(lines, bStart - 1, bEnd - 1);
      const matched = bounds ? matchTableRowInBounds(lines, bounds, hint) : null;
      if (matched) {
        lineStart = matched[0];
        lineEnd = matched[1];
      } else {
        lineStart = bStart;
        lineEnd = bEnd;
      }
    } else if (targetKind === "mermaid-node" || targetKind === "mermaid-diagram") {
      lineStart = bStart;
      lineEnd = bEnd;
    } else {
      const narrowed = findTextRangeInLines(
        lines,
        bStart - 1,
        bEnd - 1,
        hint.selectedText
      );
      if (narrowed) {
        lineStart = narrowed[0];
        lineEnd = narrowed[1];
      } else {
        lineStart = bStart;
        lineEnd = bEnd;
      }
    }
  } else {
    let matched: [number, number] | null = null;
    let headingFallbackLine = 0;
    if (hint.nearestHeadingText) {
      const normHead = normalizeMatchText(hint.nearestHeadingText);
      for (let h = 0; h < headings.length; h++) {
        if (normalizeMatchText(headings[h].title) === normHead) {
          headingFallbackLine = headings[h].line;
          let secEnd = lines.length - 1;
          for (let k = h + 1; k < headings.length; k++) {
            if (headings[k].level <= headings[h].level) {
              secEnd = headings[k].line - 2;
              break;
            }
          }
          matched = findTextRangeInLines(
            lines,
            headings[h].line - 1,
            Math.max(headings[h].line - 1, secEnd),
            hint.selectedText
          );
          break;
        }
      }
    }
    if (!matched) {
      matched = findTextRangeInLines(lines, 0, lines.length - 1, hint.selectedText);
    }
    if (matched) {
      lineStart = matched[0];
      lineEnd = matched[1];
    } else if (headingFallbackLine > 0) {
      lineStart = headingFallbackLine;
      lineEnd = headingFallbackLine;
    }
  }

  const sectionPath = resolveSectionPathAtLine(headings, lineStart);
  const result: ResolvedAnnotationAnchor = {
    lineStart,
    lineEnd,
    sectionPath,
    targetKind,
    quote,
  };
  if (tableRowLabel !== undefined) result.tableRowLabel = tableRowLabel;
  if (tableColHeader !== undefined) result.tableColHeader = tableColHeader;
  if (mermaidNodeLabel !== undefined) result.mermaidNodeLabel = mermaidNodeLabel;
  return result;
}

export function extractTableCellAnchor(cell: HTMLTableCellElement): {
  tableRowLabel: string;
  tableColHeader: string;
  tableRowIndex: number;
} {
  const table = cell.closest("table");
  const colIndex = cell.cellIndex >= 0 ? cell.cellIndex : 0;
  let headerRow: HTMLTableRowElement | null = null;
  if (table) {
    if (table.tHead && table.tHead.rows.length > 0) {
      headerRow = table.tHead.rows[table.tHead.rows.length - 1];
    } else if (table.rows.length > 0) {
      headerRow = table.rows[0];
    }
  }

  let colHeader = "第" + (colIndex + 1) + "列";
  if (headerRow && colIndex < headerRow.cells.length) {
    const headerText = extractCellVisibleText(headerRow.cells[colIndex]);
    if (headerText) colHeader = headerText;
  }

  const row = cell.parentElement as HTMLTableRowElement | null;
  const parentSection = row ? row.parentElement : null;
  const isHeaderCell =
    (parentSection && parentSection.tagName.toUpperCase() === "THEAD") ||
    (row !== null && row === headerRow && cell.tagName.toUpperCase() === "TH");

  if (isHeaderCell) {
    return {
      tableRowLabel: "表头",
      tableColHeader: colHeader,
      tableRowIndex: -1,
    };
  }

  let bodyRowIndex = 0;
  if (table && row) {
    let found = false;
    let cursor = 0;
    for (let b = 0; b < table.tBodies.length; b++) {
      const rows = table.tBodies[b].rows;
      for (let r = 0; r < rows.length; r++) {
        if (rows[r] === row) {
          bodyRowIndex = cursor;
          found = true;
          break;
        }
        cursor += 1;
      }
      if (found) break;
    }
    if (!found && row.rowIndex > 0) {
      bodyRowIndex = headerRow ? row.rowIndex - 1 : row.rowIndex;
    }
  }

  let rowLabel = "第" + (bodyRowIndex + 1) + "行";
  if (row && row.cells.length > 0) {
    const firstText = extractCellVisibleText(row.cells[0]);
    if (firstText) rowLabel = truncateLabel(firstText, 32);
  }

  return {
    tableRowLabel: rowLabel,
    tableColHeader: colHeader,
    tableRowIndex: bodyRowIndex,
  };
}

function readMermaidGroupLabel(group: Element): string {
  const prioritySelectors = [".nodeLabel", ".cluster-label", "foreignObject"];
  for (let i = 0; i < prioritySelectors.length; i++) {
    const el = group.querySelector(prioritySelectors[i]);
    if (el && el.textContent) {
      const text = el.textContent.replace(/\s+/g, " ").trim();
      if (text) return truncateLabel(text, 40);
    }
  }
  const texts = group.querySelectorAll("text");
  const parts: string[] = [];
  for (let i = 0; i < texts.length; i++) {
    const val = texts[i].textContent ? texts[i].textContent.trim() : "";
    if (val) parts.push(val);
  }
  return truncateLabel(parts.join(" "), 40);
}

export function extractMermaidTargetAnchor(
  svg: SVGSVGElement,
  clickTarget: EventTarget | null
): {
  targetKind: "mermaid-node" | "mermaid-diagram";
  mermaidNodeLabel?: string;
  quote: string;
} {
  let node: Node | null = clickTarget && typeof (clickTarget as Node).nodeType === "number"
    ? (clickTarget as Node)
    : null;

  while (node && node !== svg) {
    if (node.nodeType === 1) {
      const el = node as Element;
      if (
        el.tagName.toLowerCase() === "g" &&
        (el.classList.contains("node") ||
          el.classList.contains("cluster") ||
          el.classList.contains("actor"))
      ) {
        const label = readMermaidGroupLabel(el);
        if (label) {
          return {
            targetKind: "mermaid-node",
            mermaidNodeLabel: label,
            quote: label,
          };
        }
      }
    }
    node = node.parentNode;
  }

  return {
    targetKind: "mermaid-diagram",
    quote: "[Mermaid 整体图表]",
  };
}
