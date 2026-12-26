# Phase 1 Implementation Plan — Core Smart Table Engine, 4K Symmetrical Breakout & Lossless Dual Pipelines (`T1`–`T5`)

> **Plan Path**: `docs/plans/phase-1-core-tables.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Depends On**: [Phase 0 — Foundation](./phase-0-foundation.md) (`completed & committed`)  
> **Feature Coverage**: `T1` (CJK `1.85x` + `P85` 4-tier sizing + KaTeX/media + span fallback), `T2` (4K integer-pixel symmetrical breakout + nested/print/cssclasses isolation), `T3` (3-branch sticky header & 2D freeze), `T4` (auto numeric right-align + `tabular-nums`), `T5` (overflow edge fade shadows + row hover + 6+ row zebra), Reading View + CM6 Live Preview pipelines, Phase 1 Settings Tab shell.  
> **Phase Status**: `MISSION I: APPROVED — Gate #24` | `MISSION II: COMPLETED — Gate #50`

---

## 1. Phase Goal, Scope & Positioning

Phase 1 delivers the complete core table engine (`T1`–`T5`) across both **Obsidian Reading View** and **CodeMirror 6 Live Preview** with 100% zero-mutation guarantees, 4K integer-pixel symmetrical breakout, and strict adherence to Obsidian's native CM6 table editing ergonomics.

### 1.1 Core / Persistence / Toolchain Scope ("Backend")
- **CJK Smart Table Sizing & Numeric Engine**: `src/table/sizer.ts` (zero `obsidian` imports — `T1` CJK `1.85x`, rich DOM visible-text extraction skipping `.katex-mathml`/`.cm-formatting`/`.rmd-sort-icon`, KaTeX & `img`/`svg` width conversion, `60`-row `P85` nearest-rank ceiling sampling, 4-tier matrix, `18`-unit header wrap threshold, `>= 22`-char long-token elevation, `colspan`/`rowspan` exact `notesync` fallback, 1-col `<= 360px` mobile cap, `T4` single-decimal numeric regex avoiding semver/IPv4/ISO dates).
- **Pure Breakout Geometry & Sticky Truth Table**: `src/table/breakout-math.ts` (zero `obsidian` imports — `T2` 3-zone width decision, 4K integer-pixel `deltaPx = Math.floor(...)`, `.cm-gutters` `R_gutters + 16px` clearance, `28px` edge gutter, `960–3200px` + `0` cap resolution, nested/`cssclasses` overrides; `T3` Seam Lock #3 deterministic `stickyHeaderMode` truth table & Live Preview `75vh` exclusion).
- **Leaf ResizeObserver & Freeze/Scroll Controllers**: `src/table/breakout.ts` (single-leaf `ResizeObserver`, single-`rAF` read-then-write batching, `>= 2px` hysteresis, reusable registration API for Phase 2 M1 Mermaid/code) and `src/table/freeze-scroll.ts` (`T3` O(1) `.rmd-scroll-none`/`-x`/`-2d` + `.rmd-sticky-head` + `.rmd-has-sticky-col` toggling; `T5` rAF-throttled `scrollLeft` left/right overflow shadow classes).
- **Comprehensive Pure-Core Unit Suites**: `tests/sizer.test.ts`, `tests/breakout.test.ts`, `tests/freeze-scroll.test.ts`.

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Reading View Pipeline**: `src/table/reading-pipeline.ts` (`MarkdownPostProcessor`, Seam Lock #2 stateless 2-layer host `div.el-table.rmd-table-host > div.rmd-table-scroll > table.rmd-sized`, `.rmd-table-headerless` / `.rmd-table-spanned` / `.rmd-table-striped` stamping, `<colgroup>` injection, Dataview opt-in & `.bases-view` hard skip, full-document PDF export idempotency, `MarkdownRenderChild` teardown).
- **CM6 Live Preview Pipeline**: `src/table/live-preview-pipeline.ts` (`.cm-content` `MutationObserver({ childList: true, subtree: true })`, `isApplying` re-entrancy lock, content/geometry fingerprint cache, **`:focus-within` freeze** + single-`rAF` `focusout` refresh, zero `<colgroup>`, zero DOM wrap, first-row cell `width`/`minWidth`, `.cm-embed-block.cm-table-widget` `.rmd-lp-table-host` breakout lockstep with native `+`/drag handles).
- **Phase 1 Settings Tab Shell & Plugin Wiring**: `src/settings.ts` (Device-Local vs Synced visual split per Stitch Screen 01 & `docs/DESIGN.md` §5.5, implementing **Seam Lock #4** `960–3200` slider + `无上限` toggle pairing & `deviceMaxBreakoutWidthPx` `null`/`0`/`960–3200` input) and `src/main.ts` (wiring Reading View, Live Preview, `BreakoutLayoutManager`, `workspace` `layout-change`/`active-leaf-change` with `DeferredView`-safe `instanceof MarkdownView`, and clean `onunload()`).
- **Phase 1 Modular CSS & Verification**: `styles/styles.css` (Sections 2, 3, 5, 8: sticky-safe `border-collapse: separate; border-spacing: 0`, T1/T4 typography, T2 breakout vars, T3 3-branch sticky CSS, T5 `12px` shadows + hover + 6+ row zebra, complete `@media print` & `.print` hard reset), `tests/live-preview-safety.test.ts`, and Playwright dense-zone visual verification (`QC-01`–`QC-06`, `QC-11`, `QC-12`, and `QC-13` breakout/4K symmetry & split-pane checks).

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Inputs from Phase 0
- Frozen `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/storage/device-storage.ts`, `src/main.ts` skeleton, `styles/styles.css` Section 1 tokens, `tests/compat-ratchet.test.ts`, and `tests/visual/` harness (`obsidian-shell.html`, `viewports.ts`, `crop-helper.ts`).

### 2.2 Inherited Pitfalls, Seam Locks & Cross-Phase Nuances
| Ref | Pitfall / Lesson Inherited | Mandatory Phase 1 Safeguard |
| :--- | :--- | :--- |
| **`P-01`** | CM6 DOM desync & `attributes: true` infinite MutationObserver loop. | Zero `<colgroup>`, zero wrapper in LP; observe `{ childList: true, subtree: true }` ONLY; `isApplying` WeakSet + fingerprint + `:focus-within` freeze + `focusout` rAF. |
| **`P-02`** | `ResizeObserver` scrollbar oscillation (`12–15px` loop). | Observe ONLY `.markdown-preview-view` / `.cm-scroller`, single-`rAF` batch read-then-write, `>= 2px` width hysteresis. |
| **`P-03` & Seam Lock #2 (`L-002`)** | `overflow-x: auto` kills sticky `thead` & theme overflow clips `-13px` pill; DOM re-parenting breaks selection/listeners. | Build `div.el-table.rmd-table-host > div.rmd-table-scroll > table.rmd-sized` **once**; enforce `.rmd-table-host { position: relative; overflow: visible !important; margin-top: 16px; }` & `table.rmd-sized { display: table; overflow: visible; }`; toggle `.rmd-scroll-none`/`-x`/`-2d` via O(1) classes. |
| **Seam Lock #3 (`L-003`)** | Ambiguous `stickyHeaderMode` & Live Preview `75vh` clamp clipping `.table-row-btn` `+` bar. | Implement exact 3×3 `stickyHeaderMode` truth table in `breakout-math.ts`; scope `.rmd-scroll-2d` (`max-height: 75vh`) strictly to Reading View (NEVER Live Preview or nested blocks). |
| **`P-04`** | `border-collapse: collapse` drops sticky borders in Chromium; shadows fail in E-Ink. | Use `border-collapse: separate; border-spacing: 0;` with explicit single-edge cell borders on all sticky tables. |
| **`P-05`** | KaTeX `.katex-mathml` inflates width 2–3×; `<img>` reads `0`. | `extractCellVisibleText()` skips `.katex-mathml`, `.cm-formatting`, `.rmd-sort-icon`, `[aria-hidden="true"]`, `display: none`; converts `.katex-html` & `img`/`svg` via `px / 8.2`. |
| **`P-09` & `P-10`** | Dataview async tables, Obsidian Bases `.bases-view`, and Export to PDF full-doc post-processing. | Hard-skip `.bases-view, .bases-table-view`; opt-in Dataview observer; idempotent `el.querySelectorAll("table")`; skip breakout in `.print`; reset under BOTH `@media print` & `.print`. |
| **`P-11`** | Bare semver `1.13.0`, IPv4 `127.0.0.1`, ISO dates falsely right-align; explicit Markdown `:---:` overridden. | Check both `align` attr & `style.textAlign`; require single optional decimal `(?:\.\d+)?` in numeric regex. |
| **`P-14`** | 1-col tables overflow 390px mobile; headerless tables break without `:has()`. | Enforce `colCount === 1 ? Math.min(totalMinPx, 360) : totalMinPx`; stamp `.rmd-table-headerless` via JS. |
| **`D-007` / `P-15`** | 4K `.5px` negative margins blur `1px` borders under `125%/150%/200%` DPR. | `deltaPx = Math.floor(...)`, `targetWidthPx = Math.round(proseWidth) + 2 * deltaPx`, `marginLeftPx = deltaPx === 0 ? 0 : -deltaPx` (avoid `-0`!). |
| **Seam Lock #4 (`L-004`)** | `<input type="range" min="960" max="3200">` cannot emit `0`. | Pair slider with explicit companion `无上限` toggle/button in `src/settings.ts`. |
| **Planner Nuance C** | Phase 3 T6 sort & TSV need identical visible-text extraction excluding `.katex-mathml` & `.rmd-sort-icon`. | Export `extractCellVisibleText(cell)` from `src/table/sizer.ts` as a first-class public primitive now so Phase 3 reuses it directly! |
| **Planner Nuance D** | Reading View `.rmd-table-host` CSS (`margin-top: 16px`, `.rmd-scroll-2d`, hover pill) must never bleed onto Live Preview `.cm-table-widget`. | Use distinct marker class `.rmd-lp-table-host` on `.cm-embed-block.cm-table-widget`, sharing only breakout CSS custom properties. |
| **Phase 0 `L-014`** | `obsidian@1.16.0` ships `.d.ts` types only (no JS entry), breaking Vitest imports of `"obsidian"`. | Reuse `tests/mocks/obsidian.ts` (aliased in `vitest.config.ts`) for any Phase 1 test importing Obsidian runtime classes (`Plugin`, `MarkdownView`, `PluginSettingTab`, etc.). |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

Phase 1 splits cleanly into **Wave 1A (Parallel Pure Core + CSS + LP Safety Stub)** -> **Wave 1B (Pipelines + Settings + Integration)** -> **Wave 1C (Visual Gate + Audit)**:

```mermaid
flowchart LR
    W1A_CORE["Wave 1A-1 (core-engineer)\nsrc/table/sizer.ts\nsrc/table/breakout-math.ts\ntests/sizer.test.ts\ntests/breakout.test.ts"]
    W1A_UI["Wave 1A-2 (ui-engineer)\nstyles/styles.css (Sec 2, 3, 5, 8)\nsrc/settings.ts (Phase 1 shell)"]
    W1B_PIPE["Wave 1B-1 (core-engineer)\nsrc/table/breakout.ts\nsrc/table/freeze-scroll.ts\ntests/freeze-scroll.test.ts"]
    W1B_DOM["Wave 1B-2 (ui-engineer)\nsrc/table/reading-pipeline.ts\nsrc/table/live-preview-pipeline.ts\nsrc/main.ts (Phase 1 wiring)"]
    W1C_QA["Wave 1C (qa-visual)\ntests/live-preview-safety.test.ts\ntests/visual/phase1-visual.mjs\nQC-01..06, QC-11..13 dense crops"]
    GATE["Phase 1 Gate\ntsc + build + vitest + Playwright\n+ architect review -> ops-scribe commit"]

    W1A_CORE --> W1B_PIPE
    W1A_CORE --> W1B_DOM
    W1A_UI --> W1B_DOM
    W1B_PIPE --> W1B_DOM
    W1B_DOM --> W1C_QA
    W1C_QA --> GATE
```

### Exclusive File Ownership Lock Table
| Worker | Exclusive Owned Paths in Phase 1 | Must NOT Touch |
| :--- | :--- | :--- |
| **`core-engineer`** | `src/table/sizer.ts`, `src/table/breakout-math.ts`, `src/table/breakout.ts`, `src/table/freeze-scroll.ts`, `tests/sizer.test.ts`, `tests/breakout.test.ts`, `tests/freeze-scroll.test.ts` | `src/table/reading-pipeline.ts`, `src/table/live-preview-pipeline.ts`, `src/settings.ts`, `styles/styles.css`, `tests/visual/**` |
| **`ui-engineer`** | `src/table/reading-pipeline.ts`, `src/table/live-preview-pipeline.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css` | `src/table/sizer.ts`, `src/table/breakout-math.ts`, `src/table/breakout.ts`, `src/table/freeze-scroll.ts`, `tests/**` |
| **`qa-visual`** | `tests/live-preview-safety.test.ts`, `tests/visual/fixtures/phase1-tables.html`, `tests/visual/phase1-visual.mjs` | `src/**`, `styles/styles.css` |

> **Handoff Note**: `core-engineer` finishes `sizer.ts` + `breakout-math.ts` + `breakout.ts` + `freeze-scroll.ts` and posts `@ui-engineer Phase 1 core modules & unit tests green; exported APIs ready` before `ui-engineer` finalizes `reading-pipeline.ts` / `live-preview-pipeline.ts` / `main.ts`. Meanwhile `ui-engineer` authors `styles/styles.css` & `src/settings.ts` in parallel during Wave 1A!

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Pure Smart Table Sizer (`src/table/sizer.ts` — Zero `obsidian` Imports)

1. **Visible Text Extraction (`export function extractCellVisibleText(cell: HTMLElement): string`)**:
   - Recursively walks child nodes (`Node.TEXT_NODE` and `Node.ELEMENT_NODE`).
   - Skips any element matching:
     - Classes: `katex-mathml`, `cm-formatting`, `rmd-sort-icon`, `table-col-btn`, `table-row-btn`, `table-col-drag-handle`, `table-row-drag-handle`
     - Attributes: `aria-hidden="true"` (UNLESS the element itself is `.katex-html`, because KaTeX sometimes sets `aria-hidden="true"` on `.katex-html`! **Critical KaTeX edge case**: handle `.katex-html` BEFORE the `aria-hidden` skip check!)
     - Attributes/styles: `hidden` attribute or inline `style.display === "none"`.
   - Collapses whitespace via `.replace(/\s+/g, " ").trim()`.
2. **Visual Unit Measurement (`export function measureVisualUnits(rawText: string): number` & `export function measureCellVisualUnits(cell: HTMLElement): number`)**:
   - `measureVisualUnits`: sums `1.85` per character matching `CJK_FULLWIDTH_CHAR_RE`, else `1.0`.
   - `measureCellVisualUnits(cell)`:
     - Walk text outside `.katex-html`, accumulating `measureVisualUnits(text)`.
     - For each `.katex-html` inside `cell`: if `el.offsetWidth > 0`, add `el.offsetWidth / 8.2`; else extract its visible text length and add `measureVisualUnits(katexText) * 1.15` (so jsdom tests with `offsetWidth === 0` still compute deterministic proportional width!).
     - For each `img` and non-KaTeX `svg` inside `cell`: read numeric `width` attribute (or `parseFloat(style.width)` or `offsetWidth` or `viewBox` width fallback), capped sensibly (`<= 600`), add `px / 8.2`.
3. **Long Unbroken Token Detection (`export function hasLongUnbrokenToken(cell: HTMLElement): boolean`)**:
   - Returns `true` if any visible `<code>` descendant (not inside skipped nodes) has normalized text length `>= 22`, OR any whitespace-split token of `extractCellVisibleText(cell)` has `length >= 22 && !CJK_FULLWIDTH_CHAR_RE.test(token)`.
4. **Numeric Column Detection (`T4`)**:
   - `NUMERIC_PLACEHOLDER_RE = /^(?:-|—|–|n\/a|na|无|\/|\s*)$/i`
   - `NUMERIC_VALUE_RE = /^[+\-±≈~<>≤≥]?\s*[$¥€£]?\s*(?:\d{1,3}(?:[,_]\d{3})+|\d+)(?:\.\d+)?(?:\s*(?:%|‰|ns|μs|us|ms|s|m|h|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|px|pt|x|×|fps|bps|W|Hz|元|万|亿))?$/i`
   - `hasExplicitAlignment(headerCell, sampledCells)`: returns `true` if `headerCell` or first non-empty body cell has `align` attribute in `{"center", "right"}` OR `style.textAlign` in `{"center", "right"}` (Obsidian renders Markdown `:---:` / `---:` via `style="text-align: ..."` or `align="..."`).
   - Column is marked `isNumeric = true` iff `enableNumericAutoAlign && !hasExplicitAlign && nonPlaceholderCount >= 2 && (numericMatchCount / nonPlaceholderCount) >= 0.8`.
5. **Header Detection, Span Fallback, 4-Tier Matrix & Single-Col Cap (`export function analyzeTable(table: HTMLTableElement, opts: { enableNumericAutoAlign: boolean }): TableSizingResult | null`)**:
   - Guard empty table: require `firstRow && firstRow.cells.length > 0`; else return `null`.
   - `hasSpan`: `true` if any cell in `allRows` has `colSpan > 1 || rowSpan > 1`.
   - If `hasSpan`: compute `spannedHeaderFloors` for every `<th>` in `table`:
     - `u = measureCellVisualUnits(th)`
     - `u > 18` -> `{ minPx: Math.round(Math.min(220, Math.max(120, u * 7.5 + 24))), wrapHeader: true }`
     - else -> `{ minPx: Math.round(Math.max(72, u * 8.8 + 28)), wrapHeader: false }`
     - Return `TableSizingResult` with `hasSpan: true`, `colSpecs: []`, `totalMinPx = sum(floors) || 360`, `totalIdealPx = totalMinPx`, `tableMinWidthPx = colCount === 1 ? Math.min(totalMinPx, 360) : totalMinPx`.
   - Header rows: `hasThead = Boolean(table.tHead && table.tHead.rows.length > 0)`; `firstRowIsHeader = hasThead || Array.from(firstRow.cells).every((c) => c.tagName === "TH")`.
   - Body rows: exclude all `tHead.rows` if `hasThead`, else `allRows.slice(1)` if `firstRowIsHeader`, else `allRows`. Sample `bodyRows.slice(0, 60)`.
   - For each column `c` (`0..colCount-1`):
     - Collect non-zero `cellUnits` from sampled body rows, sort ascending, compute `maxUnits` and `p85Units = percentile(cellUnits, 0.85)` using `sorted[Math.min(len - 1, Math.max(0, Math.ceil(len * 0.85) - 1))]`.
     - Compute `headerUnits = firstRowIsHeader ? measureCellVisualUnits(headerCell) : 0`.
     - Apply exact 4-tier formulas (`docs/01` §2.2 & `docs/02` §1.1):
       - Tier 1 (`maxUnits <= 12 && headerUnits <= 13`): `minPx = round(clamp(72, max(headerUnits, maxUnits) * 8.8 + 28, 156))`, `weight = max(8, max(headerUnits, maxUnits) * 1.1)`, `cellClass = maxUnits <= 11 ? "rmd-col-compact" : "rmd-col-short"`.
       - Tier 2 (`p85Units <= 24 && maxUnits <= 34`): `minPx = round(clamp(116, max(headerUnits * 8.4, p85Units * 7.2) + 28, 220))`, `weight = max(14, p85Units * 1.15)`, `cellClass = "rmd-col-short"`.
       - Tier 3 (`p85Units <= 54`): `minPx = round(clamp(168, max(headerUnits * 8.0, min(p85Units, 34) * 7.0) + 28, 270))`, `weight = clamp(22, p85Units * 1.05, 46)`, `cellClass = ""`.
       - Tier 4 (`p85Units > 54`): `minPx = 260`, `weight = clamp(36, p85Units * 0.9, 72)`, `cellClass = ""`.
     - Long unbroken token lift: if `hasLongUnbrokenToken && minPx < 168`: `minPx = 168`; if `cellClass === "rmd-col-compact"` -> `cellClass = ""`.
     - Header `18`-unit rule (when `firstRowIsHeader && headerCell.tagName === "TH"`):
       - If `headerUnits > 18`: `wrapHeader = true`.
       - Else if `headerUnits > 0`: `minPx = Math.max(minPx, Math.round(Math.min(240, headerUnits * 8.4 + 28)))`.
   - Normalize `widthPct = Number(((spec.weight / totalWeight) * 100).toFixed(2))` (ensuring sum is ~100%).
   - `totalMinPx = sum(minPx)`, `totalIdealPx = sum(Math.max(minPx, Math.round(weight * 9.5 + 32)))`.
   - `tableMinWidthPx = colCount === 1 ? Math.min(totalMinPx, 360) : totalMinPx`.

### 4.2 Pure Breakout Math & Sticky Truth Table (`src/table/breakout-math.ts` — Zero `obsidian` Imports)

1. **`export function resolveFreezeViewportDecision(isOverflowingX: boolean, ctx: BreakoutContextInput): FreezeViewportDecision`**:
   - **Seam Lock #3 Live Preview & Nested Guard**:
     - If `ctx.pipelineMode === "live-preview" || ctx.isNested`: return `{ scrollBranch: isOverflowingX ? "scroll-x" : "none", stickyHeader: false, stickyFirstCol: false, stickyFirstColWidthPx: 0 }`.
   - **Reading View Top-Level Truth Table**:
     - `stickyFirstEligible = ctx.stickyFirstColumnOnOverflow && !ctx.hasSpan && ctx.firstColMinPx > 0 && ctx.firstColMinPx <= STICKY_FIRST_COL_MAX_PX`.
     - `"off"`: `{ scrollBranch: isOverflowingX ? "scroll-x" : "none", stickyHeader: false, stickyFirstCol: false, stickyFirstColWidthPx: 0 }`.
     - `"smart"`:
       - `!isOverflowingX`: `{ scrollBranch: "none", stickyHeader: true, stickyFirstCol: false, stickyFirstColWidthPx: 0 }`.
       - `isOverflowingX && ctx.bodyRowCount < ctx.tallMatrixRowThreshold`: `{ scrollBranch: "scroll-x", stickyHeader: false, stickyFirstCol: false, stickyFirstColWidthPx: 0 }`.
       - `isOverflowingX && ctx.bodyRowCount >= ctx.tallMatrixRowThreshold`: `{ scrollBranch: "scroll-2d", stickyHeader: true, stickyFirstCol: stickyFirstEligible, stickyFirstColWidthPx: stickyFirstEligible ? ctx.firstColMinPx : 0 }`.
     - `"always"`:
       - `!isOverflowingX`: `{ scrollBranch: "none", stickyHeader: true, stickyFirstCol: false, stickyFirstColWidthPx: 0 }`.
       - `isOverflowingX`: `{ scrollBranch: "scroll-2d", stickyHeader: true, stickyFirstCol: stickyFirstEligible, stickyFirstColWidthPx: stickyFirstEligible ? ctx.firstColMinPx : 0 }`.
2. **`export function computeBreakoutDecision(geom: PaneGeometry, ctx: BreakoutContextInput): BreakoutDecision`**:
   - `proseWidth = Math.max(0, geom.proseRight - geom.proseLeft)`.
   - `leftBound = geom.gutterRight !== null ? Math.max(geom.paneLeft + geom.edgeGutterPx, geom.gutterRight + 16) : geom.paneLeft + geom.edgeGutterPx`.
   - `rightBound = geom.paneRight - geom.edgeGutterPx`.
   - `deltaLeft = Math.max(0, geom.proseLeft - leftBound)`.
   - `deltaRight = Math.max(0, rightBound - geom.proseRight)`.
   - `maxCapHalf = geom.maxBreakoutWidthPx > 0 ? Math.max(0, (geom.maxBreakoutWidthPx - proseWidth) / 2) : Number.POSITIVE_INFINITY`.
   - `canBreakout = ctx.breakoutEnabled && !ctx.isNested && geom.noteOverride !== "no-breakout" && proseWidth > 0`.
   - `deltaMax = canBreakout ? Math.max(0, Math.floor(Math.min(deltaLeft, deltaRight, maxCapHalf))) : 0`.
   - `desiredDelta = geom.noteOverride === "table-full" ? deltaMax : Math.ceil(Math.max(0, ctx.desiredWidthPx - proseWidth) / 2)`.
   - `deltaPx = Math.max(0, Math.min(deltaMax, desiredDelta))`.
   - `proseRounded = Math.round(proseWidth)`.
   - `targetWidthPx = proseRounded + 2 * deltaPx`.
   - `availableWidthPx = proseRounded + 2 * deltaMax`.
   - `marginLeftPx = deltaPx === 0 ? 0 : -deltaPx` *(guaranteed exact integer `<= 0`, never `-0`)*.
   - `isOverflowingX = ctx.tableMinWidthPx > targetWidthPx`.
   - `scrollBranch = resolveFreezeViewportDecision(isOverflowingX, ctx).scrollBranch`.

### 4.3 Single-Leaf `ResizeObserver` Manager (`src/table/breakout.ts`) & Freeze/Shadow Controller (`src/table/freeze-scroll.ts`)

1. **`BreakoutLayoutManager` (`src/table/breakout.ts`)**:
   - Tracks one `ResizeObserver` per observed leaf scroll container (`.markdown-preview-view` or `.cm-scroller`), keyed via `Map<HTMLElement, LeafEntry>`.
   - On resize callback: schedules ONE `requestAnimationFrame` per leaf (`P-02`). Inside the `rAF`, compares `paneWidth` against `lastAppliedPaneWidth`; if `Math.abs(paneWidth - lastAppliedPaneWidth) < RESIZE_HYSTERESIS_PX` (unless forced by settings/note refresh), skips!
   - **Read-then-Write Batching**: Reads all `getBoundingClientRect()` (`paneEl`, `proseEl`, optional `.cm-gutters`) in a single read pass BEFORE mutating any target's inline CSS custom properties (`--rmd-breakout-width`, `--rmd-breakout-margin-left`) or scroll classes (`P-02`).
   - Resolves `noteOverride` synchronously by checking `viewContainer.classList`: `rmd-no-breakout` -> `"no-breakout"`, `rmd-table-full` -> `"table-full"`, else `"none"`.
   - Exports `registerTarget(paneEl, entry)` and `unregisterTarget(paneEl, targetEl)` + `refreshLeaf(paneEl)` + `refreshAll()` + `destroy()` — reused directly by Phase 2 `src/prose/wide-media.ts` (`M1`).
2. **`applyFreezeAndScrollState` & `attachOverflowShadowListener` (`src/table/freeze-scroll.ts`)**:
   - Toggles exact mutually exclusive classes on `.rmd-table-host`: `.rmd-scroll-none`, `.rmd-scroll-x`, `.rmd-scroll-2d`; toggles `.rmd-sticky-head` and `.rmd-has-sticky-col`.
   - When `stickyFirstCol` is `true`, stamps `.rmd-sticky-col` on each row's first `th`/`td` and sets `--rmd-sticky-col-w: ${actualCol0Width}px` on `.rmd-table-host` so the T5 left shadow casts cleanly right of column 1! When `false`, removes `.rmd-sticky-col` and `--rmd-sticky-col-w`.
   - `updateOverflowShadows(hostEl, scrollEl, enabled)`: if `!enabled` or `scrollBranch === "none"`, removes `.rmd-has-overflow-left` & `.rmd-has-overflow-right`. Else toggles `.rmd-has-overflow-left` when `scrollEl.scrollLeft > 2` and `.rmd-has-overflow-right` when `scrollEl.scrollLeft + scrollEl.clientWidth < scrollEl.scrollWidth - 2`.
   - Attaches passive `{ passive: true }` `scroll` listener with `rAF` throttle, returning a deterministic `dispose()` callback registered on `MarkdownRenderChild`.

### 4.4 Reading View & CM6 Live Preview Pipelines (`ui-engineer`)

1. **Reading View (`src/table/reading-pipeline.ts`)**:
   - `registerMarkdownPostProcessor((el, ctx) => ...)`:
     - Iterates all `el.querySelectorAll("table")` (idempotent for full-doc PDF export `P-10`).
     - Hard-skips `table.closest(HARD_EXCLUDED_TABLE_SELECTOR)` (`.bases-view, .bases-table-view`).
     - Checks Dataview (`table.matches(".dataview.table-view-table") || table.closest(".block-language-dataview")`): skip unless `config.settings.includeDataviewTables === true`. When opted in and `.block-language-dataview` initially has no `<table>`, attaches a scoped one-shot `MutationObserver` (auto-disconnecting on first table or `MarkdownRenderChild.onunload`) to size it once rendered (`P-09`).
     - **Stateless 2-Layer Host Creation (Seam Lock #2)**:
       - If `table.parentElement?.classList.contains("rmd-table-scroll")` and grandparent has `.rmd-table-host`, reuse existing host & scroll nodes.
       - Else if `table.parentElement?.classList.contains("el-table")`: add `.rmd-table-host` to `div.el-table`, create `<div class="rmd-table-scroll">`, move `table` inside it ONCE.
       - Else (nested inside `.callout`/`blockquote`/`li` or Dataview): wrap `table` once in `<div class="rmd-table-host"><div class="rmd-table-scroll">...</div></div>`.
     - Run `analyzeTable(table, { enableNumericAutoAlign })`. If `null`, bail before adding `.rmd-sized`.
     - Stamp classes: `.rmd-sized`, `.rmd-table-headerless` (`!hasHeader`), `.rmd-table-spanned` (`hasSpan`), `.rmd-table-striped` (`bodyRowCount >= 6`), `.rmd-table-single-col` (`colCount === 1`).
     - Inject `<colgroup>` (remove existing `:scope > colgroup` first; skip if `hasSpan`), write `th.style.minWidth`, `table.style.minWidth = `${tableMinWidthPx}px``, `--rmd-table-min-w: ${tableMinWidthPx}px`, and apply column cell classes (`.rmd-col-compact`, `.rmd-col-short`, `.rmd-col-numeric`, `.rmd-wrap-th`).
     - Store `TableSizingResult` in a `WeakMap<HTMLTableElement, TableSizingResult>` (exported getter `getTableSizingResult(table)` so Phase 3 T6 `FullscreenTableModal` reads `totalIdealPx` directly!).
     - Skip breakout registration if `Boolean(el.closest(".print"))` (`P-10`). Otherwise register `.rmd-table-host` with `BreakoutLayoutManager` and attach `MarkdownRenderChild` calling `unregisterTarget` + shadow listener `dispose()` on unload.
2. **CM6 Live Preview (`src/table/live-preview-pipeline.ts`)**:
   - Attaches per-leaf `.cm-content` observer (`MutationObserver({ childList: true, subtree: true })`) + `focusout` listener on active `MarkdownView` instances (narrowed strictly via `leaf.view instanceof MarkdownView`).
   - For each `.cm-embed-block.cm-table-widget` inside `.cm-content`:
     - Hard-skips `.bases-view, .bases-table-view`.
     - **`:focus-within` Freeze Lock**: `if (widget.matches(":focus-within")) return;`.
     - `isApplying` WeakSet guard prevents any synchronous re-entry.
     - Computes lightweight fingerprint: `${colCount}:${bodyRowCount}:${firstRowTextHash}:${sampleTextLen}:${configRevision}`. If unchanged and sizing already applied, skip sizing re-work (breakout still updates on pane resize).
     - Runs `analyzeTable(tableEditor, ...)`:
       - **ZERO `<colgroup>` injection, ZERO DOM wrapping, ZERO mutations inside `.table-cell-wrapper`!**
       - Writes `cell.style.width = "${spec.widthPct}%"` and `cell.style.minWidth = "${spec.minPx}px"` ONLY on `firstRow.cells[c]`, writes `tableEditor.style.minWidth = "${tableMinWidthPx}px"`, and toggles tier classes on `th`/`td`.
     - Adds `.rmd-lp-table-host` (Nuance D!) onto `.cm-embed-block.cm-table-widget` and registers `widget` with `BreakoutLayoutManager` (`pipelineMode: "live-preview"` -> NEVER clamps height to `75vh`!).
     - On `focusout` inside `.cm-content`: schedules ONE `requestAnimationFrame(() => { if (!widget.matches(":focus-within")) processWidget(widget, true); })` so tabbing cell-to-cell inside the same table stays rock-steady while leaving the table refreshes cleanly!

### 4.5 Phase 1 Settings Tab Shell (`src/settings.ts`) & Modular CSS (`styles/styles.css`)

1. **`src/settings.ts` (Phase 1 Scope — Structured for Zero-Rewrite Phase 2/3 Extension)**:
   - Renders top header + live status pill (`.rmd-settings-status-pill`).
   - Section 1 (`本机屏幕专属档案` + warm-amber scope pill `仅本机生效 · 不同步`):
     - `deviceBreakoutOverride` dropdown (`继承全库设置` / `本机强制关闭` / `本机强制开启`).
     - `deviceMaxBreakoutWidthPx` numeric text input (placeholder `继承全库`, empty -> `null`, `0` -> `0` 无上限, `960–3200`) + compact quick-preset buttons (`继承` / `1440` / `2400` / `无上限`). *(Phase 2 inserts `einkHighContrastMode` right above this in Section 1!)*
   - Section 2 (`跨设备全库共享设置` + cool-slate scope pill `随 Vault 同步 · data.json`):
     - Group 1 (`一、智能表格排版`): all 10 synced table settings from `docs/DESIGN.md` §5.5!
     - **Seam Lock #4 (`maxBreakoutWidthPx` `0` 无上限 pairing)**: Renders the `960–3200` (step `80`) slider with tabular-nums readout (`1440 px` or `无上限`), paired directly with a companion `无上限` toggle button that sets `maxBreakoutWidthPx = 0` (dimming/disabling the slider while uncapped) and restores the last finite value (`1440`) when turned off!
2. **`styles/styles.css` (Phase 1 Additions — Strictly Chromium-85 Safe)**:
   - Section 2 (`/* 2. Smart Table Sizing */`): `th` nowrap + `th.rmd-wrap-th`, `td` top align + `.rmd-col-compact` / `.rmd-col-short` / `.rmd-col-numeric`, `table.rmd-sized code { overflow-wrap: anywhere; word-break: normal; }`, `.rmd-table-single-col` `min-width: min(var(--rmd-table-min-w, 100%), 100%)`, `.rmd-table-headerless` top border continuity, `.rmd-table-nowrap` override.
   - Section 3 (`/* 3. Breakout & 3-Branch Freeze */`):
     - `.rmd-table-host.rmd-breakout-active` and `.cm-embed-block.cm-table-widget.rmd-lp-table-host.rmd-breakout-active`: `width: var(--rmd-breakout-width) !important; max-width: none !important; margin-left: var(--rmd-breakout-margin-left) !important; margin-right: 0 !important; box-sizing: border-box;`
     - Reading View 3-branch scroll container rules (strictly scoped to `.rmd-table-host > .rmd-table-scroll`, NEVER `.cm-table-widget`!):
       - `.rmd-table-host.rmd-scroll-none > .rmd-table-scroll { overflow: visible; max-height: none; }`
       - `.rmd-table-host.rmd-scroll-x > .rmd-table-scroll { overflow-x: auto; overflow-y: visible; max-height: none; }`
       - `.rmd-table-host.rmd-scroll-2d > .rmd-table-scroll { overflow: auto; max-height: 75vh; }`
     - Sticky-safe single-edge borders (`border-collapse: separate; border-spacing: 0;` on `.rmd-sticky-head table.rmd-sized`), `thead th` (`position: sticky; top: 0; z-index: 2; background: var(--rmd-table-header-bg);`), `tbody td.rmd-sticky-col` (`position: sticky; left: 0; z-index: 1; background: var(--rmd-table-sticky-col-bg);`), `thead th.rmd-sticky-col` (`position: sticky; top: 0; left: 0; z-index: 3; background: var(--rmd-table-corner-bg);`).
     - T5 `::before` / `::after` `12px` fade shadows on `.rmd-table-host` (`z-index: 4; pointer-events: none;`), shifting `::before` to `left: var(--rmd-sticky-col-w, 0px)` when `.rmd-has-sticky-col` is present.
     - `@media (hover: hover) and (pointer: fine)` row hover tint + `.rmd-table-striped` `2.5%` subtle even-row tint.
   - Section 8 (`/* 8. Print / PDF Reset */`): Dual `@media print` and `.print` hard reset (`width: 100% !important; max-width: 100% !important; margin-left: 0 !important; min-width: 0 !important; max-height: none !important; overflow: visible !important; position: static !important;`, `thead { display: table-header-group; }`, `tr { break-inside: avoid; page-break-inside: avoid; }`, hide `::before`/`::after` shadows).

---

## 5. Multi-Dimensional Verification Gate

| Gate Dimension | Exact Command / Test File | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Typecheck & Build** | `npm run typecheck && npm run build` | 0 TS errors; bundle `manifest.json + main.js + styles.css < 35,840` bytes |
| **2. Pure Sizer Unit Tests** | `npx vitest run tests/sizer.test.ts` | CJK `1.85x` + Hangul, KaTeX `.katex-mathml` ignored & `.katex-html` converted, `img`/`svg` width/8.2, `P85` ignores 1/25 extreme outlier, all 4 tiers exact `minPx`/`weight`, `18`-unit header wrap, `>= 22`-char code lift, `colspan`/`rowspan` exact `notesync` fallback, 1-col `<= 360px` cap, T4 numeric right-align (currency/percent/ms/`±` pass; semver `1.13.0`, IPv4 `127.0.0.1`, ISO date `2026-12-26`, explicit `:---:` stay non-auto-right), headerless table flag. |
| **3. Breakout & Freeze Tests** | `npx vitest run tests/breakout.test.ts tests/freeze-scroll.test.ts` | Narrow table stays `marginLeftPx === 0`; medium table expands to exact `W_ideal`; ultra-wide clamps to `W_avail` with `isOverflowingX: true`; **4K integer `Number.isInteger(marginLeftPx)`** & `marginLeftPx !== -0`; `.cm-gutters` `R_gutters + 16px` clearance; Readable Line Length OFF (`deltaMax === 0`); nested & `rmd-no-breakout` & `rmd-table-full` overrides; **Seam Lock #3 3×3 truth table** + LP never returns `"scroll-2d"`; `deviceMax = 0` uncapped beats `vaultMax = 1440`. |
| **4. Live Preview Safety** | `npx vitest run tests/live-preview-safety.test.ts` | Zero `<colgroup>`, zero wrapper around `table.table-editor`, zero mutations inside `.table-cell-wrapper`, `:focus-within` freezes style writes while typing, `focusout` refreshes after rAF, `.bases-view` untouched, zero MutationObserver infinite loops. |
| **5. Compat Ratchet** | `npx vitest run tests/compat-ratchet.test.ts` | All 7 Seam Lock #6 checks pass on Phase 1 build (`acorn` ES2018 parse, zero banned JS/CSS APIs, `< 35 KB`). |
| **6. Playwright Dense Visual Gate** | `node tests/visual/phase1-visual.mjs` | Visually inspect zoomed crops + quantitative assertions for **`QC-01`** (2D sticky top-left corner opaque + unbroken borders), **`QC-02`** (CM6 gutter + `+`/drag handle lockstep + zero `:focus-within` jitter), **`QC-03`** (53-char inline code wrap), **`QC-04`** (25-row P85 anti-outlier), **`QC-05`** (collinearity `<= 1px` & narrow table restraint & 0px page overflow), **`QC-06`** (T5 left/right fade shadows at 0/mid/max scroll + hidden in Print), **`QC-11`** (nested callout/quote/list containment + `VP-PRINT` A4 reset), **`QC-12`** (KaTeX + `120px` img + numeric vs semver/IPv4/date), and **`QC-13` (Part 1: 4K `2560×1440@1.5x` & `3840×2160` integer symmetry + `1440` vs `2400`/`0` local override + `VP-4K-SPLIT` containment)**. |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe` creates the atomic Phase 1 git commit (`feat(tables): implement CJK P85 sizer, 4K symmetrical breakout, 2D freeze, and dual pipelines`), verify every item and fill actual results:

- [x] `npm run typecheck && npm run build` passed; actual byte counts recorded (`D-008`: `< 92,160 B` raw & `< 35,840 B` Gzip L9)
- [x] All Vitest suites (`compat-ratchet`, `device-storage`, `sizer`, `breakout`, `freeze-scroll`, `live-preview-safety`) 100% green (`6/6` suites, `41/41` PASS)
- [x] Playwright `phase1-visual.mjs` passed AND all zoomed crops (`QC-01`–`QC-06`, `QC-11`, `QC-12`, `QC-13` breakout/split) visually inspected with 0 defects (`BD-P1-01` closed at `0.00 px` jitter)
- [x] Zero `.md` file mutations verified (`git diff` clean of Markdown note changes)
- [x] `@architect` Phase 1 code & visual gate review APPROVED (`#50`)
- [x] Newly discovered pitfalls logged in `docs/DECISIONS_AND_LESSONS.md` (`D-008`, `L-016`–`L-019`) AND cross-referenced in `docs/plans/phase-2-readability-eink.md` §2.2

### Phase 1 Execution Record Ledger (Populated Prior to Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck & Bundle Size (`D-008`)** | `tsc --noEmit`: `0` errors; `manifest.json=422 B (296 B gz)`, `main.js=45,272 B (14,175 B gz)`, `styles.css=16,749 B (3,432 B gz)` -> **`62,443 B / 92,160 B` raw (`67.8%`), `17,903 B / 35,840 B` Gzip L9 (`50.0%`)** | `npm run typecheck && npm run build` (`#48`, `#49`, `#50`) |
| **Vitest Suites (`sizer`, `breakout`, `freeze-scroll`, `live-preview-safety`, `compat-ratchet`, `device-storage`)** | `6/6` suites, `41/41` tests `PASS` (`compat-ratchet` 7, `device-storage` 7, `sizer` 11, `breakout` 9, `freeze-scroll` 3, `live-preview-safety` 4) | `npm test` (`#49`, `#50`) |
| **Playwright Dense Crops (`QC-01`–`QC-06`, `QC-11`, `QC-12`, `QC-13` Breakout/4K Split)** | All Phase 0 (`9/9` VPs + `3840`) + Phase 1 (`QC-01`–`QC-06`, `QC-11`, `QC-12`, `QC-13` Part 1, `VP-MOBILE`) `PASS` (`0` console errors; `QC-02` `maxRenderedJitterPx=0.00 px`; `QC-05`/`QC-13` `centerDelta=0px`, `saveDataDelta=0`) | `npm run test:visual` (`tests/visual/run-visual.mjs` + `phase1-visual.mjs`, `#46`, `#49`, `#50`) |
| **New Pitfalls / Lessons Logged (`D-008`, `L-016`–`L-019`)** | `D-008` (dual-metric payload ratchet), `L-016` (sync-`rAF` guard), `L-017` (esbuild CSS `target: "chrome85"` vs `inset:`), `L-018` (`--rmd-pane-pad-top` sticky offset), `L-019` (`BD-P1-01` Live Preview `focusin` `table-layout: fixed` editing lock) | `docs/DECISIONS_AND_LESSONS.md` (`D-008`, `L-016`–`L-019`) |
| **Architecture Gate Verdict & Commit SHA** | `APPROVED` (`0` Open Blocking, `0` Open Major — `#50`); atomic commit recorded in `docs/plans/README.md` §4 | Gate `#50` (`npm run verify:all` exit `0`) |
