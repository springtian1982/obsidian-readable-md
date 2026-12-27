# Phase 5 Implementation Plan — AI-Friendly Single-User Markdown Annotation & Iterative Revision Suite (`A1`–`A4`)

> **Plan Path**: `docs/plans/phase-5-ai-annotations.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Depends On**: [Phase 4 — Manual Header Column Width Splitter (`T7`)](./phase-4-manual-column-resize.md) (`completed & released`)  
> **Feature Coverage**: `A1` (Lossless single-round `<note>.annotations.md` Markdown codec + `SectionHierarchyTracker` heading breadcrumbs + exact `L<start>-L<end>` + semantic table `(rowLabel, colHeader)` + Mermaid node/diagram anchoring + AI revision prompt builder), `A2` (Sidecar-first `<note>.annotations.md` + automatic `notesync-mirror` / `EACCES` / `plugin-dir` fallback + `*.annotations.md` self-annotation guard + auto-delete on empty + 100% zero `.md` mutation), `A3` (Explicit「审阅批注模式」toggle starting `false` for zero-interference pure reading, discreet top-right leaf micro-pill `✎ 批注` / `✎ 批注 (N)`, Reading View 6-intent selection bubble + Mermaid node intercept with secondary `⤢ 放大`, compact input popover, non-polluting inline/cell/Mermaid markers, collapsible in-leaf right drawer `320px` desktop / `<900px` overlay with `BreakoutLayoutManager` re-centering, bidirectional scroll & pulse highlight), `A4` (Zero-bubble CM6 Live Preview `editor-menu` + 5 global commands/hotkeys + `QuickAnnotationModal`), 3 new synced settings (`22` synced keys + `version`), `D-013` dual payload budget (`< 50 KB` Gzip L9 & `< 172 KB` raw UTF-8, amended `#96`), and Playwright `QC-15`–`QC-16`.  
> **Phase Status**: `Step 1 Design: APPROVED (#89, a8cb080)` | `Step 2 Impl: COMPLETED & RELEASED (#103)`

---

## 1. Phase Goal, Scope & Positioning

Phase 5 integrates an **AI-Friendly Single-User Markdown Annotation & Iterative Revision Suite (`A1`–`A4`)** redesigned from first principles (distilling the highest-signal anchoring and review-UX ideas from `/home/springtian/code_projects/Project_KBC` while stripping all multi-user/server/database/React/AntD bloat) directly into `obsidian-readable-md`. It enables a frictionless single-user Obsidian -> AI Agent (`@[<note>.annotations.md]` or 1-click `[ 复制 AI 指令 ]`) iterative refinement loop while upholding all 5 Core Redlines (`R1`–`R5`) and the 4 locked Phase 5 decisions (`D-010`–`D-013`).

### 1.1 Core / Pure Engine / Storage Scope ("Backend" — Zero `obsidian` Imports)
- **Immutable Contracts, Constants & Schema**:
  - `src/types.ts`: Add 3 synced keys (`enableAnnotationSuite`, `annotationStorageMode`, `showAnnotationIndicator`) to `ReadableMdSettings` (`22` synced keys + `version`), plus `AnnotationIntent`, `AnnotationStorageMode`, `AnnotationTargetKind`, `AnnotationStorageRoute`, `AnnotationStorageReason`, `AnnotationItem`, `AnnotationDocument`, `AnnotationAnchorHint`, `ResolvedAnnotationAnchor`, `ResolvedAnnotationStorage`, and `AnnotationVaultHost`.
  - `src/constants.ts`: Add 3 synced defaults to `DEFAULT_SETTINGS`; export `ANNOTATION_INTENTS`, `ANNOTATION_INTENT_LABELS`, `ANNOTATION_INTENT_HINTS`, `ANNOTATION_SIDECAR_SUFFIX`, `MIRROR_VAULT_SENTINEL_FILES`, `ANNOTATION_DRAWER_DESKTOP_MIN_PX`, `ANNOTATION_DRAWER_WIDTH_PX`; update `BUNDLE_RAW_BUDGET_BYTES = 176128` (`< 172 KB`) and `BUNDLE_GZIP_BUDGET_BYTES = 51200` (`< 50 KB`) per amended `D-013` (`#96`).
  - `src/storage/settings-schema.ts`: Sanitize and merge the 3 new synced keys in `mergeSettings()` (never persist ephemeral `reviewAnnotationMode` into `data.json`).
  - `esbuild.config.mjs` & `tests/compat-ratchet.test.ts`: Sync Check 7 and build script ceilings to amended `D-013` (`176128` raw / `51200` Gzip L9) while preserving all 7 checks (`acorn` ES2018, ES2020+ banlist, `DeviceStorageAdapter` isolation, Chromium 85 CSS banlist, `0` runtime dependencies, `minAppVersion: "1.5.0"`).
- **Pure AI Annotation Core (`src/annotation/`, ZERO `obsidian` Imports)**:
  - `src/annotation/markdown-codec.ts` (`A1` / `D-012`): Canonical top-to-bottom sorting (`sortAnnotationsCanonical`), lossless round-trip Markdown serializer (`serializeAnnotationsMarkdown`) & fence-aware parser (`parseAnnotationsMarkdown`), and ready-to-paste AI prompt wrapper (`buildAiRevisionPrompt`).
  - `src/annotation/anchor-resolver.ts` (`A1`): Deterministic `SectionHierarchyTracker` (YAML frontmatter & fenced code skipping, H1–H6 breadcrumb stack), exact sub-block `L<start>-L<end>` matcher (compatible with `T6`-sorted tables), source Markdown pipe-table coordinate detector (for CM6 Live Preview), DOM table cell `(rowLabel, colHeader)` extractor reusing `extractCellVisibleText()` from `src/table/sizer.ts`, and Mermaid `<g class="node">`/`<g class="cluster">` visible label extractor.
  - `src/annotation/storage.ts` (`A2` / `D-010`): `AnnotationStorageService` accepting narrow `AnnotationVaultHost` — sidecar-first `<note-dir>/<note-basename>.annotations.md`, automatic `notesync-mirror` detection (BOTH `00_最近更新.md` AND `00_目录总览.md` at vault root), explicit `plugin-dir` routing, runtime `EACCES`/`EROFS` fallback to `<configDir>/plugins/readable-md/annotations/<safe-slug>--<fnv1a8>.annotations.md` (`.obsidian` & `.obsidian-mobile` safe), `isAnnotationSidecarPath()` self-annotation loop guard, auto-deletion when `items.length === 0`, and hard Redline R1 assertion (`targetPath !== notePath`).
- **Unit & Workflow Test Suites (`+2` suites -> `13/13` total Vitest suites)**:
  - `tests/annotation-codec-anchor.test.ts`: Lossless round-trip fuzz/edge cases (`---`, fenced code blocks containing fake `## 1. [MODIFY · 修改]` headers, multi-line `> ` quotes with blank lines, nested `> ` blockquotes in comments, middots in headings), canonical sort, `SectionHierarchyTracker`, table/Mermaid anchor resolution, and `T6`-sorted table line recovery.
  - `tests/annotation-storage-workflow.test.ts`: Sidecar-first read/write, dual-sentinel `notesync-mirror` detection (and single-sentinel non-trigger!), `plugin-dir` mode, `.obsidian-mobile` support, `EACCES`/`EROFS` fallback, `*.annotations.md` self-annotation rejection, auto-cleanup delete on empty, 22-key schema sanitization, and zero `<note>.md` write verification.
  - `tests/mocks/obsidian.ts`: Lightweight backward-compatible stubs (`Menu` if used, `MarkdownView.file` / `editor`) without breaking any existing 11 test suites.

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Reading View Annotator (`src/annotation/reading-annotator.ts`)**: Discreet top-right leaf micro-pill (`✎ 批注` / `✎ 批注 (N)` / `✎ 审阅中 (N)`), zero-bubble pure-reading default (`reviewAnnotationMode = false`), Review Mode selection listener across prose/headings/lists/blockquotes/callouts/code/`th`/`td`, 6-intent bubble (`mousedown` `preventDefault()` preserving selection), Mermaid SVG / `<g class="node">` click handler with embedded `⤢ 放大` button, anchored compact input popover (`Ctrl/Cmd+Enter` save, `Esc` cancel), and reversible non-polluting inline/cell/Mermaid markers (`.rmd-ann-mark`, `.rmd-ann-cell-marked`, `.rmd-ann-mermaid-marked`, `.rmd-ann-block-marked`, `.rmd-ann-pulse`).
- **Collapsible In-Leaf Drawer (`src/annotation/annotation-drawer.ts`)**: Sibling `<aside class="rmd-ann-drawer">` inside `.markdown-reading-view` (`320px` flex column on `>= 900px` leaf width triggering `BreakoutLayoutManager` re-centering; automatic `.rmd-ann-drawer--overlay` on `< 900px`), storage mode badge (`同目录 .annotations.md` vs `插件目录·镜像保护`), `[ 复制 AI 指令 ]` (reusing `copyTextToClipboard()`), two-step `[ 清空 ]`, 7 intent filter chips, card list with bidirectional scroll-to-target & pulse highlight, inline edit, and delete.
- **CM6 Live Preview Quick Modal & Global Controller (`src/annotation/quick-annotation-modal.ts`, `src/annotation/controller.ts`)**: `QuickAnnotationModal` (`obsidian.Modal`, `width: min(92vw, 560px)`) pre-populated from `editor.getSelection()` + `editor.getCursor("from"|"to")` + `SectionHierarchyTracker` (+ source table coordinates); `AnnotationController` managing leaf lifecycle, `BreakoutLayoutManager` refresh hooks, `WideMediaPipeline` Mermaid click arbitration, `editor-menu` item, and 5 Command Palette commands.
- **Wiring, Settings & Styles (`src/prose/wide-media.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css`)**:
  - `src/prose/wide-media.ts`: Pass optional 3rd `event?: Event` param into `onZoomSvg(svg, title, event)` (100% backwards-compatible with existing `tests/wide-media.test.ts`).
  - `src/settings.ts`: Add Group 4 (`四、AI 审阅批注（零修改原文）`) with 3 Chinese controls.
  - `src/main.ts`: Stamp Reading View `data-rmd-line-start`/`data-rmd-line-end` via `ctx.getSectionInfo(el)`, mount `AnnotationController`, wire `editor-menu` + 5 commands + Mermaid Review Mode arbitration + full teardown in `onunload()` (defensively guarding optional `this.app.vault` for minimal test mocks!).
  - `styles/styles.css`: Add Section 9 (Phase 5 tokens, pill, 6-intent bubble/popover, inline/cell/Mermaid markers, desktop flex + `<900px` overlay drawer, quick modal, E-Ink `L-049` pastel+`#000000`+`2px` overrides, Print `display: none` & mark strip) — 100% unlayered & Chromium 85 clean.
- **Playwright `QC-15`–`QC-16` Visual Gate (`tests/visual/fixtures/phase5-annotations.html`, `tests/visual/phase5-visual.mjs`, `tests/visual/run-visual.mjs`)**: Cumulative headless Chromium verification across Phases 0–5 (`QC-01`–`QC-16` + 9 VPs, `0` errors).

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Inputs from Phases 0–4
- `src/table/sizer.ts`: Shared `extractCellVisibleText()` (`L-009`) — MUST be reused for table `(rowLabel, colHeader)` extraction so `.katex-mathml`, `.rmd-sort-icon`, and `.rmd-col-resizer` never leak into `.annotations.md`.
- `src/table/micro-actions.ts`: Shared `copyTextToClipboard()` — MUST be reused for `[ 复制 AI 指令 ]` and `copy-ai-revision-prompt` command (Chromium 85 fallback included, zero duplicate clipboard code!).
- `src/table/breakout.ts`: `BreakoutLayoutManager.refreshLeaf(previewEl)` — called whenever the collapsible drawer opens/closes so wide tables & Mermaid diagrams stay centered with `0px` page overflow.
- `src/prose/wide-media.ts` & `src/prose/diagram-zoom-modal.ts`: `M1` click-to-zoom pipeline integrated cleanly with Review Mode Mermaid node annotation.
- `tests/compat-ratchet.test.ts` & `tests/device-storage.test.ts` & `tests/live-preview-safety.test.ts`: Existing compatibility, storage isolation, and Live Preview safety safety-nets MUST stay 100% green.

### 2.2 Phase 5 Seam Locks & Engineering Hazards (`A5-Seam-1` – `A5-Seam-6`)

| Seam ID | Hazard / Edge Case | Mandatory Phase 5 Safeguard |
| :--- | :--- | :--- |
| **`A5-Seam-1`** | **Drawer Open + Symmetrical Breakout Collision (Redline R2)** | Mount `.rmd-ann-pill` and `.rmd-ann-drawer` as direct children of `.markdown-reading-view` (siblings of `.markdown-preview-view`, OUTSIDE `.markdown-preview-sizer`). On leaf width `>= 900px`, `.markdown-reading-view.rmd-ann-drawer-open` uses `display: flex; flex-direction: row; overflow: hidden;` so `.markdown-preview-view` shrinks cleanly by `320px` -> triggers `BreakoutLayoutManager` `ResizeObserver` + explicit `refreshLeaf(previewEl)`. On leaf width `< 900px` (split panes, tablets, Boox Portrait, `390px` mobile), switch drawer to `.rmd-ann-drawer--overlay` (`position: absolute; z-index: 8; width: min(320px, 92%)`) so prose width is never crushed. |
| **`A5-Seam-2`** | **Mermaid Click Collision (`M1` Zoom Modal vs `A3` Review Mode)** | Keep a single click handler on `.block-language-mermaid svg` inside `WideMediaPipeline` passing `(svg, title, ev)` to `onZoomSvg`. In `src/main.ts`, delegate first to `annotationController.tryHandleMermaidClick(svg, title, ev)`: when Review Mode is OFF, it returns `false` and `M1` `DiagramZoomModal` opens unchanged; when Review Mode is ON, it extracts `<g class="node">` from `ev?.target`, pops the 6-intent bubble containing a secondary `⤢ 放大` button (which opens `DiagramZoomModal` directly), and returns `true`. |
| **`A5-Seam-3`** | **Table Cell Marker vs `extractCellVisibleText()`, `T6` Sort & `T7` Resizer** | NEVER inject badge text nodes into `<th>`/`<td>` for annotated table cells! Stamp class `.rmd-ann-cell-marked.rmd-ann-intent-<intent>` + `data-rmd-ann-idx="N"` and render the subtle indicator dot via CSS `::after` (`content: ""; pointer-events: none;`). For prose `<mark class="rmd-ann-mark">`, skip `.katex`, `svg`, `button`, `.rmd-col-resizer`, `.rmd-hover-actions`; unwrap `<mark>` cleanly and `parent.normalize()` before re-applying so zero orphaned fragments accumulate; fall back to `.rmd-ann-block-marked` if a quote cannot be safely wrapped. |
| **`A5-Seam-4`** | **Adversarial Round-Trip Markdown Parsing (`D-012`)** | Never split items on `---`. Parse items strictly via top-level heading regex `^## (\d+)\. \[(MODIFY\|ADD\|DELETE\|ELABORATE\|RESTRUCTURE\|QUESTION)\s*·\s*[^\]]+\]\s*(.*)$` **only when `inFence === false`** (tracking ```` ``` ```` and `~~~` code fences). Encode every line of multi-line quotes with `> ` (empty lines inside quote -> `>`) so the leading `>` block is 100% contiguous until the first blank line; any `> ` blockquote appearing after that blank line belongs cleanly to `comment`. Escape a literal column-0 comment line matching `ITEM_HEADER_RE` outside fences as `\## ` and unescape on parse for 100% lossless round-trip! Parse header metadata by extracting leading `L<start>(-L<end>)?` and trailing `表格(...)` / `Mermaid(...)` first so middots `·` inside heading titles (`§...`) never corrupt `sectionPath`. |
| **`A5-Seam-5`** | **Self-Annotation Loop, Minimal `mockApp` Safety & `T6`-Sorted Table Line Mapping** | ① `isAnnotationSidecarPath(p)` matches `/\.annotations\.md$/i` and blocks ALL UI, storage, menu, and command entrypoints on `*.annotations.md` files. ② Guard `this.app.vault && this.app.vault.adapter` in `src/main.ts` so `tests/device-storage.test.ts`'s minimal `mockApp` never throws in `onload()`. ③ When resolving a table cell in Reading View while `T6` sort is active, locate the exact row line inside `[blockLineStart..blockLineEnd]` by matching `rowLabel` + `selectedText` against source Markdown pipe rows rather than blindly trusting DOM `rowIndex`! |
| **`A5-Seam-6`** | **`D-013` Budget Discipline & Chromium 85 / ES2018 Banlist** | Phase 4 stands at `112,233 B` raw / `31,132 B` gz. Under amended `D-013` (`#96`: `< 176,128 B` raw & `< 51,200 B` gz), Phase 5 reuses `copyTextToClipboard()`, `extractCellVisibleText()`, factory closures, data-driven loops over `ANNOTATION_INTENTS`, and compact grouped CSS (`166,509 B` raw / `48,159 B` gz actual). Strictly ban `replaceChildren`, `.at()`, `Object.hasOwn`, `replaceAll`, `structuredClone`, `behavior: "instant"`, `@layer`, `:has()`, `:is()`, `:where()`, `light-dark()`, `inset:`, `overflow-x: clip`, `100vw`, and `container-type`. |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

```mermaid
flowchart LR
    W5A_CORE["Wave 5A-1 (core-eng-ann)\nsrc/types.ts · src/constants.ts\nsrc/storage/settings-schema.ts\nsrc/annotation/markdown-codec.ts\nsrc/annotation/anchor-resolver.ts\nsrc/annotation/storage.ts\nesbuild.config.mjs · tests/compat-ratchet.test.ts\ntests/annotation-codec-anchor.test.ts\ntests/annotation-storage-workflow.test.ts\ntests/mocks/obsidian.ts"]
    W5A_CSS["Wave 5A-2 (ui-eng-ann)\nstyles/styles.css\n(Section 9: tokens, pill, 6-intent bubble,\npopover, markers, drawer, modal,\nE-Ink L-049, Print reset)"]
    W5B_UI["Wave 5B (ui-eng-ann)\nsrc/annotation/reading-annotator.ts\nsrc/annotation/annotation-drawer.ts\nsrc/annotation/quick-annotation-modal.ts\nsrc/annotation/controller.ts\nsrc/prose/wide-media.ts\nsrc/settings.ts · src/main.ts"]
    W5C_QA["Wave 5C (qa-vis-ann)\ntests/visual/fixtures/phase5-annotations.html\ntests/visual/phase5-visual.mjs (QC-15..16)\ntests/visual/run-visual.mjs"]
    GATE["Phase 5 Release Gate (@architect-ann)\n13/13 Vitest + D-013 budget + QC-01..16\n-> @ops-scribe-ann 4-target deploy & push"]

    W5A_CORE --> W5B_UI
    W5A_CSS --> W5B_UI
    W5B_UI --> W5C_QA
    W5C_QA --> GATE
```

### Exclusive File Ownership Lock Table
| Worker | Exclusive Owned Paths in Phase 5 | Must NOT Touch |
| :--- | :--- | :--- |
| **`core-eng-ann`** | `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/annotation/markdown-codec.ts`, `src/annotation/anchor-resolver.ts`, `src/annotation/storage.ts`, `esbuild.config.mjs`, `tests/compat-ratchet.test.ts`, `tests/annotation-codec-anchor.test.ts`, `tests/annotation-storage-workflow.test.ts`, `tests/mocks/obsidian.ts` | `src/annotation/{reading-annotator,annotation-drawer,quick-annotation-modal,controller}.ts`, `src/prose/wide-media.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css`, `tests/visual/**` |
| **`ui-eng-ann`** | `src/annotation/reading-annotator.ts`, `src/annotation/annotation-drawer.ts`, `src/annotation/quick-annotation-modal.ts`, `src/annotation/controller.ts`, `src/prose/wide-media.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css` | `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/annotation/{markdown-codec,anchor-resolver,storage}.ts`, `esbuild.config.mjs`, `tests/**` |
| **`qa-vis-ann`** | `tests/visual/fixtures/phase5-annotations.html`, `tests/visual/phase5-visual.mjs`, `tests/visual/run-visual.mjs` | `src/**`, `styles/styles.css`, `esbuild.config.mjs`, `package.json` (`L-013`) |
| **`ops-scribe-ann`** | `docs/DECISIONS_AND_LESSONS.md`, `.agents/rules/runtime-compat-and-redlines.md`, `docs/plans/phase-5-ai-annotations.md` §6 ledger, `docs/plans/README.md` §4 status, git operations & 4-target vault deployment | `src/**`, `styles/styles.css`, `tests/**` |

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Contracts, Constants, Schema & `D-013` Budget Ratchet (`core-eng-ann`)

1. **`src/types.ts`**:
   - Add types:
     ```ts
     export type AnnotationIntent =
       | "MODIFY"
       | "ADD"
       | "DELETE"
       | "ELABORATE"
       | "RESTRUCTURE"
       | "QUESTION";
     export type AnnotationStorageMode = "sidecar-first" | "plugin-dir";
     export type AnnotationTargetKind =
       | "text"
       | "table-cell"
       | "mermaid-node"
       | "mermaid-diagram";
     export type AnnotationStorageRoute = "sidecar" | "plugin-dir";
     export type AnnotationStorageReason =
       | "default-sidecar"
       | "mirror-vault-detected"
       | "user-setting-plugin-dir"
       | "write-permission-fallback";

     export interface AnnotationItem {
       index: number;
       intent: AnnotationIntent;
       lineStart: number;
       lineEnd: number;
       sectionPath: string;
       targetKind: AnnotationTargetKind;
       tableRowLabel?: string;
       tableColHeader?: string;
       mermaidNodeLabel?: string;
       quote: string;
       comment: string;
     }

     export interface AnnotationDocument {
       notePath: string;
       items: AnnotationItem[];
     }

     export interface AnnotationAnchorHint {
       selectedText: string;
       targetKind: AnnotationTargetKind;
       blockLineStart?: number;
       blockLineEnd?: number;
       explicitLineStart?: number;
       explicitLineEnd?: number;
       tableRowLabel?: string;
       tableColHeader?: string;
       tableRowIndex?: number;
       mermaidNodeLabel?: string;
       nearestHeadingText?: string;
     }

     export interface ResolvedAnnotationAnchor {
       lineStart: number;
       lineEnd: number;
       sectionPath: string;
       targetKind: AnnotationTargetKind;
       tableRowLabel?: string;
       tableColHeader?: string;
       mermaidNodeLabel?: string;
       quote: string;
     }

     export interface ResolvedAnnotationStorage {
       notePath: string;
       targetPath: string;
       route: AnnotationStorageRoute;
       reason: AnnotationStorageReason;
     }

     export interface AnnotationVaultAdapter {
       exists(normalizedPath: string): Promise<boolean>;
       read(normalizedPath: string): Promise<string>;
       write(normalizedPath: string, data: string): Promise<void>;
       mkdir(normalizedPath: string): Promise<void>;
       remove(normalizedPath: string): Promise<void>;
     }

     export interface AnnotationVaultHost {
       configDir?: string;
       adapter?: AnnotationVaultAdapter;
     }
     ```
   - Extend `ReadableMdSettings` (`22` synced keys + `version`):
     - `enableAnnotationSuite: boolean;`
     - `annotationStorageMode: AnnotationStorageMode;`
     - `showAnnotationIndicator: boolean;`
2. **`src/constants.ts`**:
   - Add defaults to `DEFAULT_SETTINGS`: `enableAnnotationSuite: true`, `annotationStorageMode: "sidecar-first"`, `showAnnotationIndicator: true`.
   - Export:
     - `ANNOTATION_INTENTS: readonly AnnotationIntent[] = ["MODIFY", "ADD", "DELETE", "ELABORATE", "RESTRUCTURE", "QUESTION"]`
     - `ANNOTATION_INTENT_LABELS: Record<AnnotationIntent, string> = { MODIFY: "修改", ADD: "补充", DELETE: "删除", ELABORATE: "细化", RESTRUCTURE: "重构", QUESTION: "提问" }`
     - `ANNOTATION_INTENT_HINTS: Record<AnnotationIntent, string> = { MODIFY: "改写表述、参数或口径", ADD: "增补遗漏内容、边界或行列", DELETE: "删减冗余或废弃条款", ELABORATE: "深化细节、量化指标或举例", RESTRUCTURE: "调整章节或图表/表格结构", QUESTION: "待核实或方案权衡讨论" }`
     - `ANNOTATION_SIDECAR_SUFFIX = ".annotations.md"`
     - `MIRROR_VAULT_SENTINEL_FILES: readonly [string, string] = ["00_最近更新.md", "00_目录总览.md"]`
     - `ANNOTATION_DRAWER_DESKTOP_MIN_PX = 900`
     - `ANNOTATION_DRAWER_WIDTH_PX = 320`
   - Update amended `D-013` ceilings (`#96`): `BUNDLE_RAW_BUDGET_BYTES = 176128;`, `BUNDLE_GZIP_BUDGET_BYTES = 51200;`.
3. **`src/storage/settings-schema.ts`**:
   - Add `VALID_ANNOTATION_STORAGE_MODES = ["sidecar-first", "plugin-dir"] as const` and parse `enableAnnotationSuite`, `annotationStorageMode`, `showAnnotationIndicator` in `mergeSettings()`.
4. **`esbuild.config.mjs` & `tests/compat-ratchet.test.ts`**:
   - Update `BUNDLE_RAW_BUDGET_BYTES = 176128` and `BUNDLE_GZIP_BUDGET_BYTES = 51200` (amended `D-013`, `#96`), preserving all 7 compatibility checks verbatim.

### 4.2 Pure AI Annotation Core (`src/annotation/{markdown-codec,anchor-resolver,storage}.ts`, `core-eng-ann`, ZERO `obsidian` Imports)

1. **`src/annotation/markdown-codec.ts` (`A1` / `D-012`)**:
   - `sortAnnotationsCanonical(items)`: Stable sort by `(lineStart > 0 ? lineStart : 1e9)` asc, then `(lineEnd > 0 ? lineEnd : 1e9)` asc, then original array index asc; assign sequential `index = i + 1`.
   - `formatLineRange(lineStart, lineEnd)`: `lineStart <= 0` -> `""`; `lineEnd <= lineStart` -> `"L" + lineStart`; else `"L" + lineStart + "-L" + lineEnd`.
   - `formatItemHeading(item, seqNum)`:
     - Builds `## ${seqNum}. [${item.intent} · ${ANNOTATION_INTENT_LABELS[item.intent]}]` + optional parts joined by ` · `:
       - `L<start>-L<end>` (if `lineStart > 0`)
       - `§${sanitizeHeadingField(item.sectionPath)}` (if non-empty)
       - Table anchor: `表格(行: \`${sanitizeInlineCode(rowLabel)}\`, 列: \`${sanitizeInlineCode(colHeader)}\`)` (when `targetKind === "table-cell"`)
       - Mermaid anchor: `Mermaid(节点: \`${sanitizeInlineCode(nodeLabel)}\`)` (when `targetKind === "mermaid-node"`) or `Mermaid(整体图表)` (when `targetKind === "mermaid-diagram"`).
   - `serializeAnnotationsMarkdown(doc: AnnotationDocument): string`:
     - Returns `""` if `doc.items.length === 0`.
     - Sorts items canonically via `sortAnnotationsCanonical(doc.items)`.
     - Emits header:
       ```markdown
       # AI 审阅批注清单

       > **目标文档**: `<notePath>`
       > **执行指令**: 请按以下清单从上到下逐条修订目标文档（保留未提及内容不变）；`QUESTION` 项请先给出简明回复与建议方案。
       ```
     - For each item: emits heading line, contiguous leading `> ` quote block (each line of `quote` prefixed with `> `, empty line inside multi-line quote -> `>`), single blank line, then `comment` (escaping any non-fenced column-0 line literally matching `ITEM_HEADER_RE` as `\## ` so round-trip is mathematically lossless), separated by a single blank line between items.
   - `parseAnnotationsMarkdown(markdown: string, fallbackNotePath = ""): AnnotationDocument`:
     - Normalizes `\r\n` -> `\n`.
     - Extracts `notePath` from `^> \*\*目标文档\*\*:\s*`([^`]+)`\s*$` (falls back to `fallbackNotePath`).
     - Walks lines with a fence tracker (`fenceChar: "`" | "~" | null`, `fenceLen: number`):
       - When `!fenceChar` and line matches `^## (\d+)\. \[(MODIFY|ADD|DELETE|ELABORATE|RESTRUCTURE|QUESTION)\s*·\s*[^\]]+\]\s*(.*)$`: starts a new item block.
     - For each item block:
       - Parses header metadata: strip leading `L(\d+)(?:-L?(\d+))?` (+ optional ` · `), strip trailing `(?: · )?表格\(行:\s*`([^`]*)`,\s*列:\s*`([^`]*)`\)$` or `(?: · )?Mermaid\(节点:\s*`([^`]*)`\)$` or `(?: · )?Mermaid\(整体图表\)$`, remainder starting with `§` becomes `sectionPath` (`sectionPath.slice(1).trim()`).
       - Reads contiguous leading lines starting with `>` (stripping `^> ?`) as `quote`.
       - Skips the first blank separator line after the quote block; trims leading/trailing empty lines of the remainder and unescapes `\## ` -> `## ` on non-fenced lines matching `ITEM_HEADER_RE` -> `comment`.
     - Returns `{ notePath, items }` (preserving order and sequential `index = 1..N`).
   - `buildAiRevisionPrompt(doc: AnnotationDocument, storage?: ResolvedAnnotationStorage | null): string`:
     - Builds a compact, high-signal clipboard payload:
       - If `storage && storage.route === "sidecar"`, includes 1-line note referencing `@${storage.targetPath}` alongside `doc.notePath`, followed by the full `serializeAnnotationsMarkdown(doc)` checklist so pasting directly into any AI chat works zero-friction!

2. **`src/annotation/anchor-resolver.ts` (`A1`)**:
   - **`SectionHierarchyTracker` & `indexMarkdownHeadings(markdownText: string)`**:
     - Scans lines 1..N. Skips YAML frontmatter block (`---` on line 1 until closing `---` or `...`). Skips fenced code blocks (```` ``` ```` / `~~~`).
     - Matches ATX headings `^(#{1,6})\s+(.+?)\s*#*$` (stripping trailing `#` and Markdown links `[label](url)` / `[[path|alias]]` to crisp display text).
     - Maintains level stack `Array<{ level: number; title: string }>`: H1 resets stack to `[{ level: 1, title }]`; H2..H6 pops all entries with `entry.level >= level` and pushes `{ level, title }`.
     - `resolveSectionPathAtLine(headings, lineNumber)` returns `stack.map(h => h.title).join(" > ")` for the last heading with `line <= lineNumber` (or `""` for preamble).
   - **`resolveAnnotationAnchorFromSource(markdownText: string, hint: AnnotationAnchorHint): ResolvedAnnotationAnchor`**:
     - Splits `markdownText` into 1-indexed lines.
     - Resolves `[lineStart, lineEnd]`:
       1. If `hint.explicitLineStart > 0`: uses `[hint.explicitLineStart, hint.explicitLineEnd || hint.explicitLineStart]` directly (CM6 Live Preview exact cursor range!).
       2. Else if `hint.targetKind === "table-cell"` and `hint.blockLineStart > 0`: scans Markdown pipe rows within `[blockLineStart..blockLineEnd]` matching `tableRowLabel` + normalized `selectedText` (recovers exact source row even when Reading View `T6` sort reordered DOM rows!).
       3. Else if `hint.blockLineStart > 0`: narrows `[blockLineStart..blockLineEnd]` by matching stripped/normalized `selectedText` across lines in the block (supports single-line & multi-line selections!).
       4. Fallback: full-document normalized search guided by `hint.nearestHeadingText`.
     - If `hint.targetKind === "text"` AND `explicitLineStart > 0`, also inspects whether `lines[lineStart - 1]` is inside a Markdown pipe table (`|...|` with adjacent `|---|` separator row): if so, upgrades anchor automatically to `targetKind: "table-cell"` with `tableRowLabel` and `tableColHeader` extracted from the Markdown table!
     - Looks up `sectionPath = resolveSectionPathAtLine(headings, lineStart)`.
     - Returns normalized `ResolvedAnnotationAnchor`.
   - **DOM Anchor Helpers (zero `obsidian` imports, pure DOM)**:
     - `extractTableCellAnchor(cell: HTMLTableCellElement)`: finds owning `<table>`, extracts `colHeader` from `tHead` last row (or `rows[0]`) at `cell.cellIndex` via `extractCellVisibleText(th)` (fallback `第${c+1}列`), extracts `rowLabel` (`"表头"` if `cell` is in header row, else `extractCellVisibleText(row.cells[0])` truncated to `32` chars, fallback `第${r+1}行`).
     - `extractMermaidTargetAnchor(svg: SVGSVGElement, clickTarget: EventTarget | null)`: walks up within `svg` for `g.node`, `g.cluster`, `g.actor`; reads clean text from `.nodeLabel` / `foreignObject` / `text` (collapsed whitespace, max `40` chars); returns `{ targetKind: "mermaid-node", mermaidNodeLabel, quote: label }` or `{ targetKind: "mermaid-diagram", quote: "[Mermaid 整体图表]" }`.

3. **`src/annotation/storage.ts` (`A2` / `D-010`)**:
   - Pure path utilities:
     - `normalizeVaultPath(p)`: replaces `\` with `/`, strips leading `./` and `/`.
     - `isAnnotationSidecarPath(p)`: returns `/\.annotations\.md$/i.test(normalizeVaultPath(p))`.
     - `buildSidecarAnnotationPath(notePath)`: strips `.md` suffix (case-insensitive) and appends `.annotations.md`.
     - `encodeFallbackAnnotationFilename(notePath)`: builds `<safe-slug>--<fnv1a8>.annotations.md` (`safe-slug` replaces `/` with `__`, strips OS-forbidden chars `<>:"/\|?*`, max 96 chars; `fnv1a8` is 8-char lowercase hex FNV-1a of normalized `notePath` -> 100% collision-free across `a/b.md` vs `a_b.md` and Windows/Linux/Android safe).
     - `buildPluginDirAnnotationPath(configDir, notePath)`: `${normalizeVaultPath(configDir || ".obsidian")}/plugins/readable-md/annotations/${encodeFallbackAnnotationFilename(notePath)}`.
     - `isWritePermissionError(err)`: inspects `err.code` (`EACCES`, `EROFS`, `EPERM`) or `/eacces|erofs|eperm|read-only|permission/i` in message.
   - `AnnotationStorageService`:
     - `isMirrorVault()`: checks BOTH `MIRROR_VAULT_SENTINEL_FILES[0]` (`00_最近更新.md`) AND `MIRROR_VAULT_SENTINEL_FILES[1]` (`00_目录总览.md`) via `adapter.exists(...)` (cached per vault instance with explicit `invalidateMirrorCache()` hook).
     - `resolveRoute(notePath, mode)`: returns `ResolvedAnnotationStorage | null` (`null` if `isAnnotationSidecarPath(notePath)`).
     - `load(notePath, mode)`: resolves route, checks primary `targetPath`, and if sidecar doesn't exist checks plugin-dir fallback too; returns `{ doc: AnnotationDocument; storage: ResolvedAnnotationStorage }`.
     - `save(doc, mode)`:
       - Hard guards: skip if `isAnnotationSidecarPath(doc.notePath)`; assert `targetPath !== normalizeVaultPath(doc.notePath)` (**Redline R1**).
       - If `doc.items.length === 0`: removes `targetPath` (if exists) AND removes fallback file (if sidecar route & fallback exists) -> zero empty clutter files!
       - Else writes `serializeAnnotationsMarkdown(doc)`; if `"sidecar"` throws `isWritePermissionError(err)`, automatically creates `<configDir>/plugins/readable-md/annotations` via recursive `ensureDir()`, writes fallback file, and returns `{ storage: fallbackStorage, fellBackFromSidecar: true }`.

### 4.3 Reading View Annotator, Collapsible Drawer, Live Preview Modal & Wiring (`ui-eng-ann`)

1. **`src/annotation/reading-annotator.ts` (`A3`)**:
   - Per-leaf Reading View UI controller attached to `.markdown-reading-view`:
     - Mounts `.rmd-ann-pill` (`✎ 批注` / `✎ 批注 (N)` / `✎ 审阅中 (N)`) when `enableAnnotationSuite && showAnnotationIndicator` and note is NOT `*.annotations.md` and NOT `.print`.
     - Pure Reading Default: `reviewMode = false` -> selection events immediately no-op (**0 bubbles, `Ctrl+C` untouched**).
     - When `reviewMode = true`:
       - Listens to `mouseup` / `keyup` inside `.markdown-preview-view` (debounced `40ms`), ignores selections inside `.rmd-ann-bubble`, `.rmd-ann-popover`, `.rmd-ann-drawer`, `.rmd-ann-pill`, `.rmd-hover-actions`.
       - Captures `Range`, extracts `selectedText`, locates nearest `[data-rmd-line-start]` ancestor, detects whether selection is inside `th`/`td` (`extractTableCellAnchor`), resolves anchor via `resolveAnnotationAnchorFromSource()`, and opens `.rmd-ann-bubble` (`z-index: 9`) positioned `8px` above selection (flipping below if `< 44px` clearance, clamped within host width).
       - Every intent button cancels `mousedown` via `e.preventDefault()` so selection stays visible; clicking an intent opens `.rmd-ann-popover` (`textarea`, intent switcher chips, anchor preview, `Ctrl/Cmd+Enter` save, `Esc` cancel).
     - `handleMermaidClick(svg, title, ev)`: if `!reviewMode`, returns `false`; if `reviewMode`, extracts `extractMermaidTargetAnchor(svg, ev?.target)` + `[data-rmd-line-start]` bounds, pops `.rmd-ann-bubble` with extra `⤢ 放大` button (calling `onZoomDiagram(svg, title)`), returns `true`.
     - `renderInlineMarkers(items)`:
       - First calls `clearInlineMarkers()` (unwraps all `<mark class="rmd-ann-mark">` and normalizes parent text nodes; clears `.rmd-ann-cell-marked`, `.rmd-ann-mermaid-marked`, `.rmd-ann-block-marked`, `.rmd-ann-mermaid-node-marked`, and `rmd-ann-intent-*` classes).
       - Only renders markers when `reviewMode || drawerOpen` (keeps pure reading state 100% clean!).
       - Matches table cells via `(rowLabel, colHeader)` -> stamps `.rmd-ann-cell-marked` + `data-rmd-ann-idx`; matches Mermaid blocks/nodes -> stamps `.rmd-ann-mermaid-marked` / `.rmd-ann-mermaid-node-marked`; matches prose blocks via `[data-rmd-line-start]` + text match -> wraps leaf text nodes in `<mark class="rmd-ann-mark rmd-ann-intent-<intent>" data-rmd-ann-idx="N">` (skipping `.katex`, `svg`, `button`, `.rmd-col-resizer`, `.rmd-hover-actions`, falling back to `.rmd-ann-block-marked`).
       - Clicking any inline marker triggers `onFocusAnnotation(item.index)`.
     - `scrollToAnnotation(index)`: locates element by `[data-rmd-ann-idx="${index}"]` (or fallback by `[data-rmd-line-start]`), calls `el.scrollIntoView({ block: "center", behavior: "auto" })` (ES2018/Chr-85 safe — NEVER `"instant"`!), and pulses `.rmd-ann-pulse` for `1200ms`.

2. **`src/annotation/annotation-drawer.ts` (`A3`)**:
   - Mounts `<aside class="rmd-ann-drawer">` as a direct child of `.markdown-reading-view` (sibling of `.markdown-preview-view`).
   - Uses a lightweight `ResizeObserver` on `.markdown-reading-view` (or clientWidth check on open) to toggle `.rmd-ann-drawer--overlay` whenever `readingViewEl.clientWidth < ANNOTATION_DRAWER_DESKTOP_MIN_PX` (`900px`).
   - Toggles `.rmd-ann-drawer-open` on `.markdown-reading-view` and invokes `onLayoutToggle()` (`breakoutManager.refreshLeaf(previewEl)`) so wide tables and Mermaid diagrams re-center symmetrically immediately!
   - Renders:
     - Header: `AI 批注 (N)` + storage badge (`同目录 .annotations.md` vs `插件目录·镜像保护`) + close `×`.
     - Actions: `[ 复制 AI 指令 ]` (`copyTextToClipboard(buildAiRevisionPrompt(...))`, flashes `✓ 已复制` for `1500ms`) + `[ 清空 ]` (first click switches to `确认清空?` for `3000ms`, second click executes clear -> auto-deletes `.annotations.md`!).
     - Filter chips: `全部 (N)` + 6 intent chips.
     - Cards: `#N` + intent tag + location line (`L42-L45 · §...` / table / Mermaid) + `[ 编辑 ]` + `[ 删除 ]` + quote excerpt + comment body; clicking card triggers `onSelectCard(item.index)`; inline edit switches card body to intent chips + `<textarea>` + `[ 取消 ]` `[ 保存 ]`.

3. **`src/annotation/quick-annotation-modal.ts` (`A4`)**:
   - Subclasses `obsidian.Modal`, adds `.rmd-quick-ann-modal` to `this.modalEl`.
   - Displays pre-populated `L<start>-L<end>`, `sectionPath`, optional table anchor, read-only quote box, 6-intent pill selector (default `MODIFY`), `<textarea>` (`Ctrl/Cmd+Enter` submit, `Esc` close), storage mode badge, `[ 取消 ]` & `[ 保存批注 ]`.

4. **`src/annotation/controller.ts`, `src/prose/wide-media.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css`**:
   - **`controller.ts`**: Coordinates `AnnotationStorageService`, per-leaf `ReadingViewAnnotator` + `AnnotationDrawer`, `QuickAnnotationModal`, Mermaid click arbitration, `editor-menu` handler, and the 5 commands:
     1. `toggle-review-annotation-mode` — `切换审阅批注模式`
     2. `toggle-annotation-drawer` — `打开/收起批注面板`
     3. `add-ai-review-annotation` — `为当前选区添加 AI 审阅批注`
     4. `copy-ai-revision-prompt` — `复制当前文档 AI 修订指令包`
     5. `clear-document-annotations` — `清空当前文档全部批注`
   - **`wide-media.ts`**: Change `onClick` to `(ev: MouseEvent) => { if (boundSvg && this.options.onZoomSvg) this.options.onZoomSvg(boundSvg, resolveDiagramTitle(targetEl), ev); }`.
   - **`settings.ts`**: Add Group 4 (`四、AI 审阅批注（零修改原文）`) with 3 synced controls (`enableAnnotationSuite`, `annotationStorageMode`, `showAnnotationIndicator`).
   - **`main.ts`**: Stamp Reading View `data-rmd-line-start`/`data-rmd-line-end` from `ctx.getSectionInfo(el)` (skipping `.print` and `*.annotations.md`), instantiate `AnnotationController` (defensively guarding `this.app.vault`), register `editor-menu` + 5 commands + active-leaf/file-open sync + full `destroy()` in `onunload()`.
   - **`styles/styles.css`**: Append Section 9 (`/* 9. AI Review Annotation Suite A1-A4 */`) + E-Ink (`L-049`) + Print (`display: none` + stripped marks) strictly within Chromium 85 banlist and `D-013` budget.

---

## 5. Multi-Dimensional Verification Gate (Phase 5 Release Sign-Off)

| Gate Dimension | Exact Command / Test File | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Typecheck & Production Build (`D-013`)** | `npm run typecheck && npm run build` | `0` TS errors (`ES2018`); combined `manifest.json + main.js + styles.css` strictly **`< 176,128 B` (`< 172 KB`) raw UTF-8 AND `< 51,200 B` (`< 50 KB`) Gzip L9** (amended `D-013`, `#96`). |
| **2. Phase 5 Core & Storage Vitest Suites** | `npx vitest run tests/annotation-codec-anchor.test.ts tests/annotation-storage-workflow.test.ts` | 100% lossless round-trip across all 6 intents, multi-line `> ` quotes with blank lines, `---` / fenced code / fake `## 1. [MODIFY · 修改]` inside fences / nested `> ` blockquotes in comments, canonical top-to-bottom sort; deterministic `SectionHierarchyTracker`, table `(rowLabel, colHeader)` (incl. `T6`-sorted line resolution) & Mermaid node anchoring; sidecar-first vs `notesync-mirror` dual-sentinel detection (single sentinel does NOT trigger!) vs `plugin-dir` vs `EACCES`/`EROFS` fallback; `.obsidian-mobile` `configDir`; `*.annotations.md` self-annotation guard; auto-delete on empty; **0 writes to `<note>.md`**; 22-key settings schema validation. |
| **3. Full 13-Suite Regression + Compat Ratchet** | `npm test` (`vitest run`) | **`13/13` suites `100%` PASS** — including unmodified `tests/device-storage.test.ts`, `tests/live-preview-safety.test.ts`, `tests/wide-media.test.ts`, `tests/column-resizer.test.ts`, and 7-check `tests/compat-ratchet.test.ts` (`acorn` ES2018, ES2020+ banlist, storage isolation, Chr-85 CSS banlist, `0` runtime deps, `minAppVersion: "1.5.0"`, `D-013` dual payload budget). |
| **4. Playwright `QC-15`–`QC-16` + Full `QC-01`–`QC-14` Visual Gate** | `npm run test:visual` (`node tests/visual/run-visual.mjs`) | Runs Phases 0–5 cumulatively (`0` console/page errors, `9/9` VPs + `QC-01`–`QC-16`) and visually inspects zoomed crops:<br>• `qc-15-pure-reading-pill.png`: pure reading (`reviewMode=false`) shows only discreet top-right `✎ 批注` pill; selecting prose or table cell pops **0** bubbles.<br>• `qc-15-review-bubble-table.png`: Review Mode ON pops 6-intent bubble cleanly (`z-index: 9`), `mousedown` preserves selection, compact popover saves `<mark class="rmd-ann-mark">` and table `.rmd-ann-cell-marked` with `0` text pollution.<br>• `qc-15-mermaid-node-bubble.png`: clicking Mermaid `<g class="node">` pops node-anchored bubble with `⤢ 放大` (no premature zoom modal), clicking `⤢ 放大` opens zoom modal.<br>• `qc-16-drawer-desktop-light.png` & `qc-16-drawer-desktop-dark.png`: `320px` flex drawer + wide table re-centered (`|center(table) - center(prose)| <= 1px`, `0px` page horizontal overflow) + storage badge + `[ 复制 AI 指令 ]` + filter chips + bidirectional scroll pulse.<br>• `qc-16-drawer-mobile-overlay.png`: `< 900px` (`768px` / `390px`) overlay mode (`width <= 92%`, `z-index: 8`, `0px` overflow).<br>• `qc-16-drawer-eink-l049.png`: E-Ink `#FFFFFF` fill, `#000000` ink on all 6 intent badges (`L-049` pastel + `2px` border, `boxShadow: "none"`, `transitionDuration: "0s"`); Print hides all annotation UI and strips inline mark styling. |
| **5. 4-Target Vault Deployment Verification** | `bash scripts/install-to-vault.sh` (`--dry-run` -> `--apply`) | Deployed with matching SHA-256 across all 4 targets (`obsidian-personal` `.obsidian` & `.obsidian-mobile`, `project-docs` `.obsidian` & `.obsidian-mobile`). |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe-ann` creates the final atomic Phase 5 commit (`feat(annotation): add AI-friendly sidecar Markdown annotation and revision suite`) and deploys to all 4 vault targets, verify every checkbox and populate exact measured metrics:

- [x] `@architect-ann` Phase 5 Design Gate APPROVED (`#89`) & `D-010`–`D-013` recorded in `docs/DECISIONS_AND_LESSONS.md` (`a8cb080`)
- [x] `npm run verify:all` (`typecheck` + `build` + `test` + `test:visual`) exited `0`
- [x] Release bundle (`manifest.json + main.js + styles.css`) strictly within amended `D-013` (`166,509 B < 176,128 B` raw UTF-8 AND `48,159 B < 51,200 B` Gzip L9)
- [x] All `QC-15`–`QC-16` zoomed dense-region visual crops inspected with `0` open visual or interaction defects
- [x] Full `QC-01`–`QC-14` regression verified with `0` regressions
- [x] Zero `<note>.md` file mutations (`noteWrites=0`) & `*.annotations.md` self-annotation loop protection verified
- [x] `@architect-ann` Phase 5 Implementation & Visual Release Gate APPROVED (`#103`)
- [x] 4-target vault deployment verified with matching SHA-256 checksums
- [x] `docs/DECISIONS_AND_LESSONS.md` & `docs/plans/README.md` §4 updated cleanly

### Phase 5 Execution Record Ledger (Populated by `@ops-scribe-ann` Prior to Final Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck (`tsc --noEmit`)** | **PASS (`0` errors, `ES2018`, `strict: true`)** | `npm run typecheck` (`#102`, `#103`) |
| **Phase 5 Release Bundle (`D-013`)** | **`166,509 B / 176,128 B` raw UTF-8 (`9,619 B` headroom) & `48,159 B / 51,200 B` Gzip L9 (`3,041 B` headroom)** (`manifest.json=422B/296B gz`, `main.js=124,535B/40,423B gz`, `styles.css=41,552B/7,440B gz`, `0` runtime deps) | `npm run build` (`esbuild.config.mjs`, `#96`, `#103`) |
| **Full Vitest Suite (All 13 Test Files)** | **`13/13` suites, `77/77` tests PASS** (incl. `annotation-codec-anchor` 7/7, `annotation-storage-workflow` 6/6, `compat-ratchet` 7/7, `wide-media` 3/3, `live-preview-safety` 4/4, `device-storage` 7/7, `column-resizer` 8/8) | `npm test` (`#102`, `#103`) |
| **Playwright `QC-15`–`QC-16` + `QC-01`–`QC-14` Visual Gate** | **PASS (`9/9` VPs + `QC-01`–`QC-14` + `11/11` `QC-15`–`QC-16`, `0` console/page errors, `0px` drawer center drift, `noteWrites=0`, `L-049` E-Ink & Print verified)** | `npm run test:visual` (`tests/visual/phase5-visual.mjs`, `#102`, `#103`) |
| **4-Target Vault Deployment SHA-256** | **4/4 targets verified byte-identical** (`obsidian-personal` & `project-docs` × `.obsidian` & `.obsidian-mobile`): `manifest.json` `b1123887fbae6757...`, `main.js` `b0ccd6c5f1b1765f...`, `styles.css` `9cb65cae0ed1fcbe...` | `scripts/install-to-vault.sh` (`--dry-run` -> `--apply`) |
| **New Decisions / Pitfalls Logged** | `D-010`, `D-011`, `D-012`, `D-013` (amended `#96`), `ANN-1`–`ANN-4`, `L-023` | `docs/DECISIONS_AND_LESSONS.md` |
| **Phase 5 Release Gate Verdict & Commit SHA** | **`APPROVED — Gate #103`** (`feat(annotation): add AI-friendly sidecar Markdown annotation and revision suite`) | `git log -1` (pushed to `origin/main`) |
