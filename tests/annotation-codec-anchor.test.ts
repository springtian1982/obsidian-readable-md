import { describe, expect, it } from "vitest";
import {
  SectionHierarchyTracker,
  extractMermaidTargetAnchor,
  extractTableCellAnchor,
  indexMarkdownHeadings,
  resolveAnnotationAnchorFromSource,
  resolveSectionPathAtLine,
} from "../src/annotation/anchor-resolver";
import {
  buildAiRevisionPrompt,
  formatItemHeading,
  formatLineRange,
  parseAnnotationsMarkdown,
  serializeAnnotationsMarkdown,
  sortAnnotationsCanonical,
} from "../src/annotation/markdown-codec";
import type { AnnotationDocument, AnnotationItem } from "../src/types";

describe("Phase 5 Markdown Codec (A1 / D-012 / ANN-4)", () => {
  it("sorts annotations canonically top-to-bottom and assigns sequential 1..N indexes", () => {
    const items: AnnotationItem[] = [
      {
        index: 9,
        intent: "QUESTION",
        lineStart: 0,
        lineEnd: 0,
        sectionPath: "末尾",
        targetKind: "text",
        quote: "无行号",
        comment: "应排在最后",
      },
      {
        index: 3,
        intent: "MODIFY",
        lineStart: 20,
        lineEnd: 25,
        sectionPath: "B",
        targetKind: "text",
        quote: "b2",
        comment: "c2",
      },
      {
        index: 1,
        intent: "ADD",
        lineStart: 5,
        lineEnd: 5,
        sectionPath: "A",
        targetKind: "text",
        quote: "a1",
        comment: "c1",
      },
      {
        index: 2,
        intent: "DELETE",
        lineStart: 20,
        lineEnd: 21,
        sectionPath: "B",
        targetKind: "text",
        quote: "b1",
        comment: "应排在 20-25 之前",
      },
    ];

    const sorted = sortAnnotationsCanonical(items);
    expect(sorted.map((it) => it.quote)).toEqual(["a1", "b1", "b2", "无行号"]);
    expect(sorted.map((it) => it.index)).toEqual([1, 2, 3, 4]);
    expect(formatLineRange(0, 0)).toBe("");
    expect(formatLineRange(12, 12)).toBe("L12");
    expect(formatLineRange(12, 18)).toBe("L12-L18");
  });

  it("returns empty string for empty AnnotationDocument and round-trips all 6 intents & target kinds", () => {
    expect(serializeAnnotationsMarkdown({ notePath: "a.md", items: [] })).toBe("");
    expect(buildAiRevisionPrompt({ notePath: "a.md", items: [] })).toBe("");

    const doc: AnnotationDocument = {
      notePath: "docs/方案`v1`\\主线.md",
      items: [
        {
          index: 1,
          intent: "MODIFY",
          lineStart: 10,
          lineEnd: 14,
          sectionPath: "v1.0 · 核心设计 > 模块拆解",
          targetKind: "text",
          quote: "第一行\n\n第三行\n> 嵌套引用",
          comment: "建议改为更紧凑的表述。\n---\n注意保留分隔线。",
        },
        {
          index: 2,
          intent: "ADD",
          lineStart: 20,
          lineEnd: 20,
          sectionPath: "v1.0 · 核心设计 > 指标",
          targetKind: "table-cell",
          tableRowLabel: "延迟`P99`\\尾",
          tableColHeader: "目标`ms`\\",
          quote: "12ms",
          comment: "补充压测并发数。",
        },
        {
          index: 3,
          intent: "DELETE",
          lineStart: 30,
          lineEnd: 35,
          sectionPath: "冗余章节",
          targetKind: "mermaid-node",
          mermaidNodeLabel: "旧网关`v0`\\",
          quote: "旧网关`v0`\\",
          comment: "已下线。",
        },
        {
          index: 4,
          intent: "ELABORATE",
          lineStart: 40,
          lineEnd: 46,
          sectionPath: "流程总览",
          targetKind: "mermaid-diagram",
          quote: "[Mermaid 整体图表]",
          comment: "增加异常回滚分支。",
        },
        {
          index: 5,
          intent: "RESTRUCTURE",
          lineStart: 50,
          lineEnd: 58,
          sectionPath: "章节重构",
          targetKind: "text",
          quote: "",
          comment: "> 第一行就是引用块\n\n普通段落",
        },
        {
          index: 6,
          intent: "QUESTION",
          lineStart: 62,
          lineEnd: 62,
          sectionPath: "待确认",
          targetKind: "text",
          quote: "默认值",
          comment: "",
        },
      ],
    };

    const md = serializeAnnotationsMarkdown(doc);
    // Verify canonical empty-quote line emitted before comment starting with "> " (ANN-4)
    expect(md).toContain("## 5. [RESTRUCTURE · 重构] L50-L58 · §章节重构\n>\n\n> 第一行就是引用块");

    const parsed = parseAnnotationsMarkdown(md);
    expect(parsed.notePath).toBe(doc.notePath);
    expect(parsed.items).toEqual(doc.items);
  });

  it("survives adversarial fake headers, backtick/tilde fences, nested backslash-H2, and --- rules (A5-Seam-4 / ANN-4)", () => {
    const adversarialComment = [
      "开头说明",
      "---",
      "## 1. [MODIFY · 修改] L999 · §伪造标题",
      "\\## 2. [DELETE · 删除] L888",
      "\\\\## 普通二级标题",
      "> 评论内部的引用块",
      "> **目标文档**: `evil.md`",
      "````markdown",
      "```",
      "## 3. [ADD · 补充] L777 · §围栏内部伪造",
      "---",
      "```",
      "````",
      "~~~yaml",
      "```",
      "## 4. [QUESTION · 提问] L666",
      "~~~",
      "收尾段落",
    ].join("\n");

    const doc: AnnotationDocument = {
      notePath: "notes/adversarial.md",
      items: [
        {
          index: 1,
          intent: "MODIFY",
          lineStart: 3,
          lineEnd: 8,
          sectionPath: "测试 · 边缘",
          targetKind: "text",
          quote: "原文片段",
          comment: adversarialComment,
        },
        {
          index: 2,
          intent: "QUESTION",
          lineStart: 12,
          lineEnd: 12,
          sectionPath: "",
          targetKind: "text",
          quote: "第二条",
          comment: "正常提问",
        },
      ],
    };

    const md = serializeAnnotationsMarkdown(doc);
    const parsed = parseAnnotationsMarkdown(md);
    expect(parsed.notePath).toBe("notes/adversarial.md");
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0].comment).toBe(adversarialComment);
    expect(parsed.items[1]).toEqual(doc.items[1]);
    expect(formatItemHeading({ ...doc.items[1], lineStart: 0, lineEnd: 0 }, 2)).toBe(
      "## 2. [QUESTION · 提问]"
    );
  });

  it("handles Windows CRLF, trailing backslashes in backtick fields, and buildAiRevisionPrompt routes", () => {
    const doc: AnnotationDocument = {
      notePath: "folder/spec.md",
      items: [
        {
          index: 1,
          intent: "MODIFY",
          lineStart: 7,
          lineEnd: 7,
          sectionPath: "参数",
          targetKind: "table-cell",
          tableRowLabel: "路径\\",
          tableColHeader: "示例`C:\\`",
          quote: "C:\\tmp",
          comment: "改为相对路径",
        },
      ],
    };

    const mdCrlf = serializeAnnotationsMarkdown(doc).replace(/\n/g, "\r\n");
    const parsed = parseAnnotationsMarkdown(mdCrlf);
    expect(parsed.items).toEqual(doc.items);

    const sidecarPrompt = buildAiRevisionPrompt(doc, {
      notePath: "folder/spec.md",
      targetPath: "folder/spec.annotations.md",
      route: "sidecar",
      reason: "default-sidecar",
    });
    expect(sidecarPrompt).toContain("@folder/spec.annotations.md");
    expect(sidecarPrompt).toContain("# AI 审阅批注清单");

    const pluginPrompt = buildAiRevisionPrompt(doc, {
      notePath: "folder/spec.md",
      targetPath: ".obsidian/plugins/readable-md/annotations/folder__spec--12345678.annotations.md",
      route: "plugin-dir",
      reason: "mirror-vault-detected",
    });
    expect(pluginPrompt).toContain("插件目录");
    expect(pluginPrompt).toContain("# AI 审阅批注清单");
  });
});

describe("Phase 5 Anchor Resolver (A1 / A5-Seam-5)", () => {
  it("tracks H1-H6 breadcrumbs while skipping YAML frontmatter and fenced code blocks", () => {
    const md = [
      "---",
      "title: 测试文档",
      "# 不是标题",
      "---",
      "# 总体设计",
      "```markdown",
      "## 代码块内的伪标题",
      "```",
      "## 架构分层",
      "### [[core/engine|核心引擎]]",
      "正文",
      "~~~md",
      "### 波浪号围栏伪标题",
      "~~~",
      "## 运维方案",
      "#### [部署清单](https://example.com) ###",
    ].join("\n");

    const headings = indexMarkdownHeadings(md);
    expect(headings.map((h) => ({ line: h.line, path: h.sectionPath }))).toEqual([
      { line: 5, path: "总体设计" },
      { line: 9, path: "总体设计 > 架构分层" },
      { line: 10, path: "总体设计 > 架构分层 > 核心引擎" },
      { line: 15, path: "总体设计 > 运维方案" },
      { line: 16, path: "总体设计 > 运维方案 > 部署清单" },
    ]);

    expect(resolveSectionPathAtLine(headings, 4)).toBe("");
    expect(resolveSectionPathAtLine(headings, 11)).toBe("总体设计 > 架构分层 > 核心引擎");
    expect(resolveSectionPathAtLine(headings, 16)).toBe("总体设计 > 运维方案 > 部署清单");

    const tracker = new SectionHierarchyTracker();
    expect(tracker.push(1, "A")).toBe("A");
    expect(tracker.push(3, "C")).toBe("A > C");
    expect(tracker.push(2, "B")).toBe("A > B");
    expect(tracker.push(1, "New")).toBe("New");
    tracker.reset();
    expect(tracker.getPath()).toBe("");
  });

  it("recovers exact source row line for T6-sorted tables and auto-upgrades CM6 pipe-table selections", () => {
    const md = [
      "# 性能基准",
      "",
      "## 延迟表",
      "",
      "| 服务 | P99 延迟 | 备注 |",
      "| :--- | ---: | :--- |",
      "| 网关 | 12ms | 正常 |",
      "| 检索 | 85ms | 偏高 |",
      "| 网关 | 44ms | 备份节点 |",
      "",
      "多行段落第一句",
      "紧接第二句用于跨行匹配。",
      "",
      "```bash",
      "| a | b |",
      "| - | - |",
      "| 1 | 2 |",
      "```",
    ].join("\n");

    // T6 sorted moved "检索" to DOM row 0, "网关(44ms)" to DOM row 1 — resolver still pins exact source lines!
    const sortedSearchRow = resolveAnnotationAnchorFromSource(md, {
      selectedText: "85ms",
      targetKind: "table-cell",
      blockLineStart: 5,
      blockLineEnd: 9,
      tableRowLabel: "检索",
      tableColHeader: "P99 延迟",
      tableRowIndex: 0,
    });
    expect(sortedSearchRow.lineStart).toBe(8);
    expect(sortedSearchRow.lineEnd).toBe(8);
    expect(sortedSearchRow.sectionPath).toBe("性能基准 > 延迟表");

    // Duplicate rowLabel "网关" disambiguated by selectedText "44ms"
    const dupRow = resolveAnnotationAnchorFromSource(md, {
      selectedText: "44ms",
      targetKind: "table-cell",
      blockLineStart: 5,
      blockLineEnd: 9,
      tableRowLabel: "网关",
      tableColHeader: "P99 延迟",
      tableRowIndex: 0,
    });
    expect(dupRow.lineStart).toBe(9);
    expect(dupRow.lineEnd).toBe(9);

    // CM6 explicit line inside pipe table auto-upgrades text -> table-cell
    const cm6Table = resolveAnnotationAnchorFromSource(md, {
      selectedText: "偏高",
      targetKind: "text",
      explicitLineStart: 8,
      explicitLineEnd: 8,
    });
    expect(cm6Table.targetKind).toBe("table-cell");
    expect(cm6Table.tableRowLabel).toBe("检索");
    expect(cm6Table.tableColHeader).toBe("备注");
    expect(cm6Table.sectionPath).toBe("性能基准 > 延迟表");

    // Fenced code containing pipe syntax must NOT falsely upgrade to table-cell
    const cm6Fence = resolveAnnotationAnchorFromSource(md, {
      selectedText: "1",
      targetKind: "text",
      explicitLineStart: 17,
      explicitLineEnd: 17,
    });
    expect(cm6Fence.targetKind).toBe("text");

    // Multi-line prose narrowing inside block
    const multiLine = resolveAnnotationAnchorFromSource(md, {
      selectedText: "多行段落第一句 紧接第二句",
      targetKind: "text",
      blockLineStart: 10,
      blockLineEnd: 13,
    });
    expect(multiLine.lineStart).toBe(11);
    expect(multiLine.lineEnd).toBe(12);

    // Full-doc fallback guided by nearestHeadingText
    const fallback = resolveAnnotationAnchorFromSource(md, {
      selectedText: "紧接第二句用于跨行匹配",
      targetKind: "text",
      nearestHeadingText: "延迟表",
    });
    expect(fallback.lineStart).toBe(12);
    expect(fallback.lineEnd).toBe(12);
  });

  it("extracts table cell anchors cleanly via extractCellVisibleText (L-009) and Mermaid node/diagram anchors", () => {
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const hRow = document.createElement("tr");
    const th0 = document.createElement("th");
    th0.textContent = "模块";
    const th1 = document.createElement("th");
    th1.textContent = "延迟";
    const sortIcon = document.createElement("span");
    sortIcon.className = "rmd-sort-icon";
    sortIcon.textContent = "↓";
    const resizer = document.createElement("span");
    resizer.className = "rmd-col-resizer";
    resizer.textContent = "||";
    th1.appendChild(sortIcon);
    th1.appendChild(resizer);
    hRow.appendChild(th0);
    hRow.appendChild(th1);
    thead.appendChild(hRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    const bRow = document.createElement("tr");
    const td0 = document.createElement("td");
    td0.textContent = "核心解析引擎这是一个非常长的第一列标签用来验证三十二个字符的截断逻辑是否准确";
    const td1 = document.createElement("td");
    td1.textContent = "12ms";
    bRow.appendChild(td0);
    bRow.appendChild(td1);
    tbody.appendChild(bRow);
    table.appendChild(tbody);

    const bodyAnchor = extractTableCellAnchor(td1);
    expect(bodyAnchor.tableColHeader).toBe("延迟");
    expect(bodyAnchor.tableRowIndex).toBe(0);
    expect(bodyAnchor.tableRowLabel.length).toBe(32);

    const headerAnchor = extractTableCellAnchor(th1);
    expect(headerAnchor).toEqual({
      tableRowLabel: "表头",
      tableColHeader: "延迟",
      tableRowIndex: -1,
    });

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg") as unknown as SVGSVGElement;
    const nodeG = document.createElementNS(svgNS, "g");
    nodeG.setAttribute("class", "node default");
    const labelSpan = document.createElement("span");
    labelSpan.className = "nodeLabel";
    labelSpan.textContent = "API 网关";
    const fo = document.createElementNS(svgNS, "foreignObject");
    fo.appendChild(labelSpan);
    nodeG.appendChild(fo);
    svg.appendChild(nodeG);

    const bgRect = document.createElementNS(svgNS, "rect");
    svg.appendChild(bgRect);

    expect(extractMermaidTargetAnchor(svg, labelSpan)).toEqual({
      targetKind: "mermaid-node",
      mermaidNodeLabel: "API 网关",
      quote: "API 网关",
    });

    expect(extractMermaidTargetAnchor(svg, bgRect)).toEqual({
      targetKind: "mermaid-diagram",
      quote: "[Mermaid 整体图表]",
    });
  });
});
