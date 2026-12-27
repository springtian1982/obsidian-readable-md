import { ANNOTATION_INTENT_LABELS } from "../constants";
import type {
  AnnotationDocument,
  AnnotationIntent,
  AnnotationItem,
  AnnotationTargetKind,
  ResolvedAnnotationStorage,
} from "../types";

const ITEM_HEADER_RE =
  /^## (\d+)\. \[(MODIFY|ADD|DELETE|ELABORATE|RESTRUCTURE|QUESTION)\s*·\s*[^\]]+\](?:\s+(.*))?$/;
const NOTE_PATH_LINE_RE =
  /^> \*\*目标文档\*\*:\s*`((?:\\[\\`]|[^`])*)`\s*$/;
const LEADING_LINE_RANGE_RE = /^L(\d+)(?:-L?(\d+))?(?:\s*·\s*|$)/;
const TRAILING_TABLE_RE =
  /(?: · )?表格\(行:\s*`((?:\\[\\`]|[^`])*)`,\s*列:\s*`((?:\\[\\`]|[^`])*)`\)$/;
const TRAILING_MERMAID_NODE_RE =
  /(?: · )?Mermaid\(节点:\s*`((?:\\[\\`]|[^`])*)`\)$/;
const TRAILING_MERMAID_DIAGRAM_RE = /(?: · )?Mermaid\(整体图表\)$/;
const FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const ESCAPE_H2_RE = /^(\\*)## /;
const UNESCAPE_H2_RE = /^(\\+)## /;

interface FenceState {
  char: "`" | "~" | null;
  len: number;
}

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function escapeBacktickField(raw: string): string {
  return normalizeNewlines(raw)
    .replace(/\n/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`");
}

function unescapeBacktickField(escaped: string): string {
  let out = "";
  for (let i = 0; i < escaped.length; i++) {
    const ch = escaped[i];
    if (ch === "\\" && i + 1 < escaped.length) {
      const next = escaped[i + 1];
      if (next === "\\" || next === "`") {
        out += next;
        i += 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function sanitizeHeadingField(raw: string): string {
  return normalizeNewlines(raw).replace(/\n/g, " ").trim();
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

function escapeCommentLines(comment: string): string[] {
  const lines = normalizeNewlines(comment).split("\n");
  const out: string[] = [];
  let fence: FenceState = { char: null, len: 0 };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const wasInFence = fence.char !== null;
    fence = updateFenceState(line, fence);
    // ANN-4: bijective ^(\\*)(## ) escaping strictly outside CommonMark code fences
    out.push(wasInFence ? line : line.replace(ESCAPE_H2_RE, "$1\\## "));
  }
  return out;
}

function unescapeCommentLines(lines: string[]): string {
  const out: string[] = [];
  let fence: FenceState = { char: null, len: 0 };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const wasInFence = fence.char !== null;
    fence = updateFenceState(line, fence);
    out.push(
      wasInFence
        ? line
        : line.replace(UNESCAPE_H2_RE, (_m, slashes: string) => slashes.slice(1) + "## ")
    );
  }
  return out.join("\n");
}

function cloneItem(item: AnnotationItem, index: number): AnnotationItem {
  const next: AnnotationItem = {
    index,
    intent: item.intent,
    lineStart: item.lineStart,
    lineEnd: item.lineEnd,
    sectionPath: item.sectionPath,
    targetKind: item.targetKind,
    quote: item.quote,
    comment: item.comment,
  };
  if (item.tableRowLabel !== undefined) next.tableRowLabel = item.tableRowLabel;
  if (item.tableColHeader !== undefined) next.tableColHeader = item.tableColHeader;
  if (item.mermaidNodeLabel !== undefined) next.mermaidNodeLabel = item.mermaidNodeLabel;
  return next;
}

export function sortAnnotationsCanonical(
  items: readonly AnnotationItem[]
): AnnotationItem[] {
  const keyed = items.map((item, origIdx) => ({ item, origIdx }));
  keyed.sort((a, b) => {
    const aStart = a.item.lineStart > 0 ? a.item.lineStart : 1e9;
    const bStart = b.item.lineStart > 0 ? b.item.lineStart : 1e9;
    if (aStart !== bStart) return aStart - bStart;
    const aEnd = a.item.lineEnd > 0 ? a.item.lineEnd : 1e9;
    const bEnd = b.item.lineEnd > 0 ? b.item.lineEnd : 1e9;
    if (aEnd !== bEnd) return aEnd - bEnd;
    return a.origIdx - b.origIdx;
  });
  const result: AnnotationItem[] = [];
  for (let i = 0; i < keyed.length; i++) {
    result.push(cloneItem(keyed[i].item, i + 1));
  }
  return result;
}

export function formatLineRange(lineStart: number, lineEnd: number): string {
  if (!Number.isFinite(lineStart) || lineStart <= 0) return "";
  const start = Math.round(lineStart);
  const end = Number.isFinite(lineEnd) ? Math.round(lineEnd) : start;
  return end <= start ? "L" + start : "L" + start + "-L" + end;
}

export function formatItemHeading(item: AnnotationItem, seqNum: number): string {
  const label = ANNOTATION_INTENT_LABELS[item.intent];
  const parts: string[] = [];
  const range = formatLineRange(item.lineStart, item.lineEnd);
  if (range) parts.push(range);
  const section = sanitizeHeadingField(item.sectionPath);
  if (section) parts.push("§" + section);
  if (item.targetKind === "table-cell") {
    parts.push(
      "表格(行: `" +
        escapeBacktickField(item.tableRowLabel || "") +
        "`, 列: `" +
        escapeBacktickField(item.tableColHeader || "") +
        "`)"
    );
  } else if (item.targetKind === "mermaid-node") {
    parts.push(
      "Mermaid(节点: `" + escapeBacktickField(item.mermaidNodeLabel || "") + "`)"
    );
  } else if (item.targetKind === "mermaid-diagram") {
    parts.push("Mermaid(整体图表)");
  }
  const head = "## " + seqNum + ". [" + item.intent + " · " + label + "]";
  return parts.length > 0 ? head + " " + parts.join(" · ") : head;
}

export function serializeAnnotationsMarkdown(doc: AnnotationDocument): string {
  if (!doc.items || doc.items.length === 0) {
    return "";
  }
  const sorted = sortAnnotationsCanonical(doc.items);
  const lines: string[] = [
    "# AI 审阅批注清单",
    "",
    "> **目标文档**: `" + escapeBacktickField(doc.notePath || "") + "`",
    "> **执行指令**: 请按以下清单从上到下逐条修订目标文档（保留未提及内容不变）；`QUESTION` 项请先给出简明回复与建议方案。",
  ];

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    lines.push("");
    lines.push(formatItemHeading(item, i + 1));

    // ANN-4: always emit at least one ">" quote line so leading "> " comment never shifts into quote
    const normQuote = normalizeNewlines(item.quote || "");
    const quoteLines = normQuote === "" ? [""] : normQuote.split("\n");
    for (let q = 0; q < quoteLines.length; q++) {
      const ql = quoteLines[q];
      lines.push(ql === "" ? ">" : "> " + ql);
    }

    const normComment = normalizeNewlines(item.comment || "");
    if (normComment.length > 0) {
      lines.push("");
      const escaped = escapeCommentLines(normComment);
      for (let c = 0; c < escaped.length; c++) {
        lines.push(escaped[c]);
      }
    }
  }

  return lines.join("\n") + "\n";
}

function parseItemHeaderMeta(meta: string): {
  lineStart: number;
  lineEnd: number;
  sectionPath: string;
  targetKind: AnnotationTargetKind;
  tableRowLabel?: string;
  tableColHeader?: string;
  mermaidNodeLabel?: string;
} {
  let rest = (meta || "").trim();
  let lineStart = 0;
  let lineEnd = 0;
  let targetKind: AnnotationTargetKind = "text";
  let tableRowLabel: string | undefined;
  let tableColHeader: string | undefined;
  let mermaidNodeLabel: string | undefined;

  const lineMatch = LEADING_LINE_RANGE_RE.exec(rest);
  if (lineMatch) {
    lineStart = Number(lineMatch[1]);
    lineEnd = lineMatch[2] ? Math.max(lineStart, Number(lineMatch[2])) : lineStart;
    rest = rest.slice(lineMatch[0].length);
  }

  const tableMatch = TRAILING_TABLE_RE.exec(rest);
  if (tableMatch) {
    targetKind = "table-cell";
    tableRowLabel = unescapeBacktickField(tableMatch[1]);
    tableColHeader = unescapeBacktickField(tableMatch[2]);
    rest = rest.slice(0, tableMatch.index);
  } else {
    const nodeMatch = TRAILING_MERMAID_NODE_RE.exec(rest);
    if (nodeMatch) {
      targetKind = "mermaid-node";
      mermaidNodeLabel = unescapeBacktickField(nodeMatch[1]);
      rest = rest.slice(0, nodeMatch.index);
    } else {
      const diagMatch = TRAILING_MERMAID_DIAGRAM_RE.exec(rest);
      if (diagMatch) {
        targetKind = "mermaid-diagram";
        rest = rest.slice(0, diagMatch.index);
      }
    }
  }

  rest = rest.trim();
  const sectionPath = rest.charAt(0) === "§" ? rest.slice(1).trim() : rest;

  const parsed: {
    lineStart: number;
    lineEnd: number;
    sectionPath: string;
    targetKind: AnnotationTargetKind;
    tableRowLabel?: string;
    tableColHeader?: string;
    mermaidNodeLabel?: string;
  } = { lineStart, lineEnd, sectionPath, targetKind };
  if (tableRowLabel !== undefined) parsed.tableRowLabel = tableRowLabel;
  if (tableColHeader !== undefined) parsed.tableColHeader = tableColHeader;
  if (mermaidNodeLabel !== undefined) parsed.mermaidNodeLabel = mermaidNodeLabel;
  return parsed;
}

export function parseAnnotationsMarkdown(
  markdown: string,
  fallbackNotePath = ""
): AnnotationDocument {
  const normalized = normalizeNewlines(markdown || "");
  if (!normalized.trim()) {
    return { notePath: fallbackNotePath, items: [] };
  }

  const lines = normalized.split("\n");
  let notePath = fallbackNotePath;
  const blocks: Array<{ intent: AnnotationIntent; meta: string; body: string[] }> = [];
  let fence: FenceState = { char: null, len: 0 };
  let current: { intent: AnnotationIntent; meta: string; body: string[] } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const wasInFence = fence.char !== null;
    if (!wasInFence && current === null) {
      const npMatch = NOTE_PATH_LINE_RE.exec(line);
      if (npMatch) {
        notePath = unescapeBacktickField(npMatch[1]);
        continue;
      }
    }

    if (!wasInFence) {
      const headerMatch = ITEM_HEADER_RE.exec(line);
      if (headerMatch) {
        current = {
          intent: headerMatch[2] as AnnotationIntent,
          meta: headerMatch[3] || "",
          body: [],
        };
        blocks.push(current);
        continue;
      }
    }

    fence = updateFenceState(line, fence);
    if (current !== null) {
      current.body.push(line);
    }
  }

  const items: AnnotationItem[] = [];
  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b];
    const meta = parseItemHeaderMeta(block.meta);
    const quoteLines: string[] = [];
    let idx = 0;
    while (idx < block.body.length && block.body[idx].charAt(0) === ">") {
      quoteLines.push(block.body[idx].replace(/^> ?/, ""));
      idx += 1;
    }

    // Skip single blank separator line between quote block and comment body
    if (idx < block.body.length && block.body[idx] === "") {
      idx += 1;
    }

    let end = block.body.length;
    while (end > idx && block.body[end - 1] === "") {
      end -= 1;
    }

    const commentLines = block.body.slice(idx, end);
    const item: AnnotationItem = {
      index: b + 1,
      intent: block.intent,
      lineStart: meta.lineStart,
      lineEnd: meta.lineEnd,
      sectionPath: meta.sectionPath,
      targetKind: meta.targetKind,
      quote: quoteLines.join("\n"),
      comment: commentLines.length > 0 ? unescapeCommentLines(commentLines) : "",
    };
    if (meta.tableRowLabel !== undefined) item.tableRowLabel = meta.tableRowLabel;
    if (meta.tableColHeader !== undefined) item.tableColHeader = meta.tableColHeader;
    if (meta.mermaidNodeLabel !== undefined) item.mermaidNodeLabel = meta.mermaidNodeLabel;
    items.push(item);
  }

  return { notePath, items };
}

export function buildAiRevisionPrompt(
  doc: AnnotationDocument,
  storage?: ResolvedAnnotationStorage | null
): string {
  const checklist = serializeAnnotationsMarkdown(doc);
  if (!checklist) return "";
  const safeNote = escapeBacktickField(doc.notePath || "");
  if (storage && storage.route === "sidecar") {
    return (
      "请按审阅批注文件 @" +
      storage.targetPath +
      " 修订目标文档 `" +
      safeNote +
      "`：\n\n" +
      checklist
    );
  }
  if (storage && storage.route === "plugin-dir") {
    return (
      "请按以下审阅批注修订目标文档 `" +
      safeNote +
      "`（批注存储于插件目录 `" +
      escapeBacktickField(storage.targetPath) +
      "`）：\n\n" +
      checklist
    );
  }
  return checklist;
}
