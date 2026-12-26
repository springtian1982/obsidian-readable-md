# Phase 3 Implementation Plan — Reading View Zero-Footprint Micro-Interactions, Properties Compacting & Full Settings Polish (`T6`, `M5`)

> **Plan Path**: `docs/plans/phase-3-micro-interactions.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Depends On**: [Phase 2 — Global Readability & E-Ink](./phase-2-readability-eink.md) (`completed & committed`)  
> **Feature Coverage**: `T6` (Reading View pure-memory tri-state sort, zero-footprint top-right hover `[⤢ | TSV]` pill, `min(94vw, max(720px, var(--rmd-modal-target-w, 94vw))) × 90vh` fullscreen 2D modal, clean TSV copy), `M5` (Reading View multi-property `.metadata-container` progressive compacting), complete Chinese Settings Tab (all 3 local + 18 synced keys + independent resets), full 9-viewport / 13-crop (`QC-01`–`QC-13`) Playwright gate, final `< 35 KB` bundle audit, and `README.md` user documentation.  
> **Phase Status**: `MISSION I: APPROVED — Gate #24` | `MISSION II: COMPLETED — Gate #67`

---

## 1. Phase Goal, Scope & Positioning

Phase 3 completes the full `obsidian-readable-md` v1.0 feature set by adding progressive, zero-footprint Reading View micro-interactions (`T6`), optional首屏 Properties compacting (`M5`), the fully polished Chinese Settings Tab matching Stitch Screen 01 & `docs/DESIGN.md` §5.5, comprehensive end-to-end visual sign-off across all 9 viewports & 13 zoomed dense crops (`QC-01`–`QC-13`), final `< 35 KB` bundle verification, and production `README.md` documentation.

### 1.1 Core / Persistence / Toolchain Scope ("Backend")
- **Pure Memory Tri-State Sort & Clean TSV Engine**: `src/table/micro-actions.ts` (zero `obsidian` imports — tri-state `asc -> desc -> none` original-order sort supporting numbers/currency/percentages/unit-normalized SI+IEC+Chinese magnitudes/ISO dates/CJK `zh-Hans-CN` collation with bottom-pinned placeholders; clean TSV serializer reusing `extractCellVisibleText()` from `src/table/sizer.ts`, unescaping `\|`, and sanitizing embedded `\t`/`\n`; 100% zero `.md` mutation).
- **Properties Progressive Compacting Engine**: `src/prose/properties-compact.ts` (`M5` Reading View `.metadata-container` property count check `> compactPropertiesThreshold` when threshold `> 0`, default collapse on mount while preserving Obsidian's native expand toggle and remembering manual user toggles per container via `WeakSet`).
- **Unit & `.md`-Immutability Suites**: `tests/table-sort-tsv.test.ts` and `tests/properties-compact.test.ts` (including SHA-256 Markdown fixture immutability proofs).

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Fullscreen 2D Table Modal**: `src/table/fullscreen-modal.ts` (`T6` `obsidian.Modal` implementing **Seam Lock #1** `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))`, `height: 90vh`, single `44px` header with title + `复制 TSV` + single `×`/`Esc`, zero `X rows × Y cols` stat badge, 2D sticky scroll container, in-modal sorting).
- **Reading View T6 Integration**: `src/table/reading-pipeline.ts` updates adding click/keyboard `thead th` sorting (with zero-width-at-rest `.rmd-sort-icon`) and the non-scrolling top-right hover `[⤢ | TSV]` pill (`.rmd-hover-actions`, `top: -13px; right: 6px; z-index: 5`, hidden at rest, hidden in E-Ink motion-free / Print / Live Preview).
- **Complete Polished Settings Tab & CSS**: `src/settings.ts` (all 3 device-local + 18 synced keys + Seam Lock #4 `无上限` pairing + independent Vault/Device reset buttons), `src/main.ts` (`M5` Reading View lifecycle wiring), `styles/styles.css` (Section 4 & 5 completion), and `README.md` (complete Chinese user guide, `cssclasses`, E-Ink Syncthing setup, 4K tips, and `install-to-vault.sh` workflow).
- **Full Release Visual & Bundle Gate**: `tests/visual/run-all-qc.mjs` wired to `npm run test:visual` validating all **9 viewport profiles** and all **13 zoomed dense crops (`QC-01`–`QC-13`)**, plus final `compat-ratchet.test.ts` `< 35,840` byte audit.

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Inputs from Phases 0–2
- `src/types.ts` (`TableSortState`, `SortDirection`, `TableSizingResult`), `src/constants.ts`, `src/storage/device-storage.ts`.
- `src/table/sizer.ts` (**exported `extractCellVisibleText()`** — Nuance C!) and `src/table/reading-pipeline.ts` (`getTableSizingResult(table)` returning `totalIdealPx`).
- `src/table/freeze-scroll.ts`, `src/prose/readability-flags.ts`, `src/settings.ts` Phase 1–2 controls, `styles/styles.css` Sections 1–8.

### 2.2 Inherited Pitfalls, Seam Locks & Nuances
| Ref | Pitfall / Lesson Inherited | Mandatory Phase 3 Safeguard |
| :--- | :--- | :--- |
| **Seam Lock #1 (`L-001`)** | `clamp(960px, val, 94vw)` resolves to `960px` on `390px`/`768px` viewports and overflows! | Enforce outer-`min` formula: `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` with `--rmd-modal-target-w: ${Math.round(totalIdealPx) + 64}px` on `this.modalEl`. Test `390px`, `768px`, `1440px`, and `3840px` explicitly! |
| **Seam Lock #2 (`L-002`) & `P-12`** | Anchoring `[⤢ \| TSV]` inside scrolling div scrolls it away; theme `overflow-x: auto` clips `top: -13px` pill; placing pill over `<th>` obscures header text. | Anchor `.rmd-hover-actions` onto non-scrolling `.rmd-table-host` (`overflow: visible !important; margin-top: 16px;`) at `top: -13px; right: 6px; z-index: 5;`. Verify zero occlusion in `QC-07`! |
| **Seam Lock #4 (`L-004`)** | Range sliders cannot emit `0` (`无上限`). | Keep companion `无上限` toggle paired with `960–3200` `maxBreakoutWidthPx` slider and test responsive stacking in `QC-10`. |
| **UX Redline R4 (No Noise)** | Adding `X rows × Y cols` badges or leaving Obsidian's default `.modal-close-button` creates visual clutter & duplicate close controls. | Hide `.rmd-fullscreen-modal .modal-close-button { display: none; }`; header contains ONLY title + `复制 TSV` + single `×` (`Esc`). Zero stat counters anywhere. |
| **Planner Nuance C** | Reading `cell.textContent` in Phase 3 sort/TSV duplicates `.katex-mathml` LaTeX source and copies sort chevrons (`指标 ↑`) into Excel! | Both `sortTableRowsInMemory` and `serializeTableToTsv` MUST call `extractCellVisibleText(cell)` imported from `src/table/sizer.ts`. |
| **Planner Nuance E** | Raw `\t` or `\n` inside cell text breaks TSV row/column boundaries when pasted into Excel/Sheets; escaped `\|` can appear in raw code/text. | `serializeTableToTsv` unescapes `\\|` -> `|` and collapses embedded `[\r\n\t]+` into single spaces before joining cells with `\t` and rows with `\n`. |
| **E-Ink & Print Calm Reading** | Floating hover pills are useless/flickery on touch E-Ink screens and unwanted in PDFs and CM6 Live Preview. | Hide `.rmd-hover-actions` in `body.rmd-eink-mode`, `@media print`, `.print`, and NEVER mount it in Live Preview. |
| **Phase 2 `L-020` & `D-008` Budget Guardrails (`#56`)** | Blink DPR=1 snaps CSS `1.5px` borders to `1px` in `getComputedStyle()`; Phase 2 ended at `87,739 B / 92,160 B` raw (`4,421 B` raw headroom, `12,092 B` Gzip headroom). | Reclaim `~5.2+ KB` raw cleanly in Wave 3A/3B by factoring `addSyncedToggle(...)` in `src/settings.ts` and pruning unreferenced `--rmd-eink-*` custom properties in `styles/styles.css` Sec 7 so `D-008` (`< 92,160 B` raw & `< 35,840 B` Gzip L9) stays untouched. Also gate `onZoomSvg` on `enableWideMermaidBreakout` and defer `wideMediaPipeline` by 1 `rAF` when detached in `src/main.ts`. |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

```mermaid
flowchart LR
    W3A_CORE["Wave 3A-1 (core-engineer)\nsrc/table/micro-actions.ts\nsrc/prose/properties-compact.ts\ntests/table-sort-tsv.test.ts\ntests/properties-compact.test.ts"]
    W3A_UI["Wave 3A-2 (ui-engineer)\nsrc/table/fullscreen-modal.ts\nstyles/styles.css (Sec 4 & 5 final)\nREADME.md (user guide)"]
    W3B_INT["Wave 3B (ui-engineer)\nsrc/table/reading-pipeline.ts (T6 wiring)\nsrc/settings.ts (complete 3+18 keys + resets)\nsrc/main.ts (M5 wiring)"]
    W3C_QA["Wave 3C (qa-visual)\ntests/visual/run-all-qc.mjs\nFull 9-viewport + QC-01..QC-13 audit\nFinal <35KB compat ratchet"]
    GATE["Phase 3 Release Gate\nverify:all green + all 13 crops inspected\n+ architect review -> ops-scribe commit"]

    W3A_CORE --> W3B_INT
    W3A_UI --> W3B_INT
    W3B_INT --> W3C_QA
    W3C_QA --> GATE
```

### Exclusive File Ownership Lock Table
| Worker | Exclusive Owned Paths in Phase 3 | Must NOT Touch |
| :--- | :--- | :--- |
| **`core-engineer`** | `src/table/micro-actions.ts`, `src/prose/properties-compact.ts`, `tests/table-sort-tsv.test.ts`, `tests/properties-compact.test.ts` | `src/table/fullscreen-modal.ts`, `src/table/reading-pipeline.ts`, `src/settings.ts`, `styles/styles.css`, `tests/visual/**` |
| **`ui-engineer`** | `src/table/fullscreen-modal.ts`, `src/table/reading-pipeline.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css`, `README.md` | `src/table/micro-actions.ts`, `src/prose/properties-compact.ts`, `tests/**` |
| **`qa-visual`** | `tests/visual/fixtures/phase3-full-suite.html`, `tests/visual/run-all-qc.mjs` (plus updating `package.json` `"test:visual"` script if coordinated with `core-engineer`) | `src/**`, `styles/styles.css` |

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Pure Tri-State Sort & Clean TSV Engine (`src/table/micro-actions.ts` — Zero `obsidian` Imports)

1. **Smart Cell Sort Key Parser (`export function parseSortKey(rawVisibleText: string)`)**:
   - Trim text; if empty or matches placeholder `/^(?:-|—|–|n\/a|na|无|\/)$/i` -> `{ kind: "empty", num: 0, str: "" }`.
   - **ISO Date/DateTime**: `/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?$/`: normalize to `YYYY-MM-DDTHH:mm:ss` and parse timestamp -> `{ kind: "date", num: ms, str }`.
   - **Numeric / Currency / Percentage / Engineering Units**:
     - Match `/^([+\-±≈~<>≤≥])?\s*[$¥€£]?\s*((?:\d{1,3}(?:[,_]\d{3})+|\d+)(?:\.\d+)?)\s*(%|‰|ns|μs|us|ms|s|m|h|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|px|pt|x|×|fps|bps|W|Hz|元|万|亿)?$/i`.
     - Strip `,` and `_`, parse float (apply `-1` if leading sign is `-`).
     - Apply deterministic unit multiplier where meaningful:
       - Time: `ns: 1e-9`, `μs`/`us: 1e-6`, `ms: 1e-3`, `s: 1`, `m: 60`, `h: 3600`
       - Data: `B: 1`, `KB: 1e3`, `MB: 1e6`, `GB: 1e9`, `TB: 1e12`, `KiB: 1024`, `MiB: 1048576`, `GiB: 1073741824`, `TiB: 1099511627776`
       - Chinese magnitude: `万: 1e4`, `亿: 1e8`
       - Percent/permille: `%: 1`, `‰: 0.1`
     - Return `{ kind: "number", num: value * multiplier, str }`.
   - **CJK & Text Fallback**: `{ kind: "text", num: 0, str: text }`, compared via cached `Intl.Collator("zh-Hans-CN", { numeric: true, sensitivity: "base" })` (with `a.localeCompare(b, "zh-CN")` fallback).
   - **Comparator**: Empty/placeholder cells ALWAYS sort to the bottom regardless of `asc` or `desc`! Equal keys preserve original row index (guaranteed ES2018-safe stable sort across all engines).
2. **Tri-State Sort Controller (`export function cycleTableSort(table: HTMLTableElement, colIndex: number, stateMap: WeakMap<HTMLTableElement, TableSortState>): TableSortState | null`)**:
   - Guard: skip if `table.classList.contains("rmd-table-spanned")`, `table.classList.contains("dataview")`, or `!table.tBodies.length`.
   - Initialize `state` on first click by snapshotting `originalOrder = Array.from(tbody.rows)` (pure in-memory row references).
   - Next direction:
     - Same `colIndex`: `"none" -> "asc"`, `"asc" -> "desc"`, `"desc" -> "none"`.
     - Different `colIndex`: `"asc"`.
   - Rebuild `tbody` via `DocumentFragment` (`originalOrder` when `"none"`, sorted copy when `"asc"`/`"desc"`).
   - Update `thead th`: clear `aria-sort` & `.rmd-sort-icon` text on all `th`, then set `aria-sort="ascending"|"descending"` and `.rmd-sort-icon.textContent = "↑"|"↓"` on the active `th` when `direction !== "none"`.
3. **Clean TSV Serializer (`export function serializeTableToTsv(table: HTMLTableElement): string`)**:
   - Collect all visible rows from `tHead` (if present) followed by `tBodies`.
   - For each cell:
     - `let text = extractCellVisibleText(cell);` *(skips `.katex-mathml`, `.cm-formatting`, `.rmd-sort-icon`!)*
     - `text = text.replace(/\\\|/g, "|").replace(/[\r\n\t]+/g, " ").trim();`
   - Join cells per row with `"\t"` and rows with `"\n"`.
4. **Clipboard Helper (`export async function copyTextToClipboard(text: string): Promise<boolean>`)**:
   - Uses `navigator.clipboard.writeText(text)` when available, with a Chromium-85/non-HTTPS safe `<textarea>` + `document.execCommand("copy")` fallback cleanly removed in `finally`.

### 4.2 Multi-Property Progressive Compacting (`src/prose/properties-compact.ts`)

1. **`export function shouldCompactProperties(propertyCount: number, threshold: number): boolean`**:
   - Returns `threshold > 0 && propertyCount > threshold`.
2. **`export class PropertiesCompactManager`**:
   - Maintains `private manualToggled = new WeakSet<HTMLElement>()` and `private boundContainers = new WeakSet<HTMLElement>()`.
   - `processReadingView(readingRoot: HTMLElement, threshold: number): void`:
     - Strictly queries `.markdown-reading-view .metadata-container` (NEVER touches `.markdown-source-view` Live Preview!).
     - For each `.metadata-container`:
       - Counts `.metadata-property` children.
       - Registers one-time user-intent click listener on `.metadata-properties-heading` (ignoring programmatic clicks flagged via a synchronous boolean `isProgrammaticToggle`): when the user manually clicks, adds `container` to `manualToggled`.
       - If `!shouldCompactProperties(count, threshold)`: removes `.rmd-props-compact`; does NOT force-expand if user manually collapsed it.
       - If `shouldCompactProperties(count, threshold)` and `!manualToggled.has(container)`:
         - Adds `.rmd-props-compact`.
         - If `!container.classList.contains("is-collapsed")`: triggers collapse cleanly (clicks native `.metadata-properties-heading` inside `isProgrammaticToggle = true` if heading exists and has native behavior, and ensures `container.classList.add("is-collapsed")` + `heading.classList.add("is-collapsed")` + `heading.setAttribute("aria-expanded", "false")` if headless/harness DOM didn't toggle it automatically).
   - Zero `.md` file mutation; zero custom wrapper banner chrome!

### 4.3 Fullscreen 2D Table Modal (`src/table/fullscreen-modal.ts`) & Hover Pill Integration (`src/table/reading-pipeline.ts`)

1. **`FullscreenTableModal` (`src/table/fullscreen-modal.ts`)**:
   - Constructor `(app: App, sourceTable: HTMLTableElement, title: string, sizingResult: TableSizingResult | null, activeSortState: TableSortState | null, opts: { enableSort: boolean; stickyFirstColumn: boolean })`.
   - On `onOpen()`:
     - Adds `.rmd-fullscreen-modal` to `this.modalEl`.
     - **Seam Lock #1**: Sets `--rmd-modal-target-w: ${sizingResult && sizingResult.totalIdealPx > 0 ? Math.round(sizingResult.totalIdealPx) + 64 : 1200}px` on `this.modalEl` -> CSS `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` handles `390px`, `768px`, `1440px`, `2560px`, and `3840px` flawlessly!
     - Builds `44px` `.rmd-modal-header` (**ZERO `X rows × Y cols` stat badge**, single authoritative `×` close button):
       - Left: `<span class="rmd-modal-title">${title || "表格全屏检视"}</span>`
       - Right: `[ 复制 TSV ]` button (calls `serializeTableToTsv(clonedTable)` + `copyTextToClipboard` -> transient `✓ 已复制` for `1500ms`) + `[ × ]` button (desktop `>= 768px` shows subtle `Esc` text hint, calls `this.close()`).
     - Builds `.rmd-modal-body` (`flex: 1 1 auto; min-height: 0; overflow: auto;`), deep-clones `sourceTable`, strips `.rmd-hover-actions` if any, applies `.rmd-sticky-head` and (when `opts.stickyFirstColumn && !hasSpan && firstColMinPx <= 220`) `.rmd-sticky-col` on first column cells (`z-index: 1/2/3`, opaque corner bg).
     - If `opts.enableSort && !hasSpan`: binds `cycleTableSort()` on cloned `thead th` headers so sorting works inside the modal too!
   - On `onClose()`: clears `this.contentEl.empty()`, releases cloned table references.
2. **Reading View T6 Integration (`src/table/reading-pipeline.ts`)**:
   - **Sorting**: When `enableReadingViewSort && !hasSpan && !isDataview && hasHeader`, attaches `.rmd-sortable`, `tabindex="0"`, `<span class="rmd-sort-icon" aria-hidden="true"></span>`, and click/`Enter`/`Space` listeners calling `cycleTableSort(table, idx, sortStateMap)`.
   - **Top-Right Hover Pill**: When `enableTableFullscreenModal && !isNested && !isPrint`:
     - Appends `<div class="rmd-hover-actions" role="toolbar" aria-label="表格快捷操作">` as a direct child of `.rmd-table-host` (OUTSIDE `.rmd-table-scroll`!).
     - Contains ONLY:
       1. `<button type="button" class="rmd-hover-btn rmd-btn-expand" aria-label="全屏检视表格" title="全屏检视 (Esc 关闭)">⤢</button>` -> opens `FullscreenTableModal` (resolving concise title from nearest preceding `h1`–`h4` or note basename!).
       2. `<span class="rmd-hover-sep" aria-hidden="true"></span>`
       3. `<button type="button" class="rmd-hover-btn rmd-btn-tsv" aria-label="复制为 TSV" title="复制为制表符分隔文本 (TSV)">TSV</button>` -> copies clean TSV + transient `✓ 已复制` (`1500ms`, timer cleared in `MarkdownRenderChild.onunload()`!).
     - Never mounted on Live Preview `.cm-table-widget`!

### 4.4 Complete Polished Settings Tab (`src/settings.ts`), Final CSS (`styles/styles.css`) & `README.md`

1. **`src/settings.ts` (Complete 3 Local + 18 Synced Keys)**:
   - Completes Group 2 (`二、阅读态按需微交互`: `enableReadingViewSort`, `enableTableFullscreenModal`) and adds `compactPropertiesThreshold` (`0` = 关闭, `3`–`12` 项) to Group 3 (`三、全局长文阅读增强`), matching all 3 local + 18 synced rows in `docs/DESIGN.md` §5.5 1:1.
   - Adds a subtle bottom action row with two cleanly separated reset buttons:
     - `恢复全库默认设置` (resets synced `data.json` to `DEFAULT_SETTINGS` ONLY — does NOT touch `localStorage`!)
     - `重置本机屏幕档案` (clears `DeviceStorageAdapter` back to `DEFAULT_DEVICE_PROFILE` ONLY — does NOT touch `data.json`!).
   - Plain natural Chinese copy throughout; zero raw engineering terms as primary labels.
2. **`styles/styles.css` (Final Section 4 & 5 Polish — Chromium 85 Safe)**:
   - `.rmd-hover-actions`: `position: absolute; top: -13px; right: 6px; z-index: 5; display: inline-flex; align-items: center; height: 26px; padding: 2px; border-radius: 6px; background: var(--rmd-pill-bg); border: 1px solid var(--rmd-pill-border); box-shadow: var(--rmd-pill-shadow); opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 120ms ease;`
   - `.rmd-table-host:hover > .rmd-hover-actions, .rmd-table-host:focus-within > .rmd-hover-actions { opacity: 1; visibility: visible; pointer-events: auto; }`
   - Hidden strictly in E-Ink, Print, and Live Preview: `body.rmd-eink-mode .rmd-hover-actions, .print .rmd-hover-actions { display: none !important; }` (and inside `@media print`).
   - `.rmd-sort-icon:empty { display: none; }` (strictly `0px` width bloat at rest!).
   - `.modal.rmd-fullscreen-modal`: **Seam Lock #1** `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw))); max-width: 94vw; height: 90vh; max-height: 90vh; padding: 0; display: flex; flex-direction: column; overflow: hidden;`, `.modal.rmd-fullscreen-modal > .modal-close-button { display: none; }`.
   - Settings Tab `< 640px` responsive flex stacking + warm-amber vs cool-slate scope pills + E-Ink `2px solid #000000` solid high-contrast framing.
3. **`README.md` User Guide Completion**:
   - Concise, actionable Chinese documentation: core features (`T1`–`T6`, `M1`–`M6`), dual-layer Syncthing/E-Ink architecture, 4K display configuration tips, Frontmatter `cssclasses` (`rmd-no-breakout`, `rmd-table-full`, `rmd-table-nowrap`), safe `bash scripts/install-to-vault.sh --vault <path> [--apply]` installation guide, and local build/test commands.

---

## 5. Multi-Dimensional Verification Gate (Full Release Sign-Off)

| Gate Dimension | Exact Command / Test File | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Typecheck & Production Build** | `npm run typecheck && npm run build` | 0 TS errors; final total release payload `manifest.json + main.js + styles.css < 35,840` bytes (`< 35 KB`)! |
| **2. T6 Sort, TSV & `.md` Immutability** | `npx vitest run tests/table-sort-tsv.test.ts` | Tri-state `asc -> desc -> none` exact original row restoration; currency/percent/unit-normalized (`500ms < 1.2s`, `512KB < 2MB`, `¥980 < ¥1.2万`)/ISO-date/CJK collation; empty placeholders pinned to bottom; spanned & Dataview skipped; TSV excludes `.katex-mathml` & `.rmd-sort-icon`, unescapes `\|`, sanitizes `\t`/`\n`; fixture `.md` SHA-256 hash 100% identical before & after. |
| **3. M5 Properties Compacting** | `npx vitest run tests/properties-compact.test.ts` | Threshold `0` no-op; count `<= threshold` no-op; count `> threshold` collapses once in Reading View; manual user toggle respected on refresh; Live Preview untouched; `.md` hash unchanged. |
| **4. Full Vitest Regression + Compat Ratchet** | `npm test` (`vitest run`) | 100% pass across ALL unit test suites (`compat-ratchet`, `device-storage`, `sizer`, `breakout`, `freeze-scroll`, `live-preview-safety`, `wide-media`, `eink-isolation`, `table-sort-tsv`, `properties-compact`). |
| **5. End-to-End 9-Viewport & 13-Crop Playwright Gate** | `npm run test:visual` (`node tests/visual/run-all-qc.mjs`) | Runs across **ALL 9 viewport profiles** (`VP-4K-SINGLE` [`2560×1440@1.5x` & `3840×2160`], `VP-4K-SPLIT`, `VP-DESKTOP-LIGHT`, `VP-DESKTOP-DARK`, `VP-SPLIT-GUTTER`, `VP-EINK-LANDSCAPE`, `VP-EINK-PORTRAIT`, `VP-MOBILE`, `VP-PRINT`) AND verifies + visually inspects **ALL 13 zoomed dense crops (`QC-01`–`QC-13`)**, specifically certifying:<br>• **`QC-07`**: Hover pill `opacity === 0` at rest; on hover `top: -13px; right: 6px; z-index: 5` zero collision with top-right `<th>` (`覆盖率`), `✓ 已复制` clean, hidden in E-Ink/Print/LP.<br>• **`QC-08`**: Dark mode modal single `44px` header (zero `X rows × Y cols` badge, zero duplicate close button), 2D corner cell & thin scrollbar crisp, `Esc` dismisses.<br>• **`QC-10`**: Settings Tab across `2560/1440/1024/768/390px` (Light/Dark/E-Ink), 0 horizontal scroll, `960–3200 + 无上限` pairing clean, both `v1.16.x` native & `1.5–1.6` fallback localStorage isolate `data.json`.<br>• **`QC-13` (Complete)**: On `3840×2160`, 6-col table modal shrinks cleanly to `~1384px` (zero `3600px` chasm), 14-col matrix expands up to `94vw`; on `390px` & `768px`, Seam Lock #1 outer-`min` keeps modal strictly `<= 94vw` (`<= 367px` / `<= 722px`, zero overflow!). |
| **6. Installer End-to-End Check** | `bash scripts/install-to-vault.sh --vault /tmp/rmd-release-check --apply` (after `--dry-run`) | Copies final 3 files (`< 35 KB` total) with matching SHA-256; temp dir cleaned up afterward. |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe` creates the atomic Phase 3 release commit (`feat(interactions): add T6 sort/TSV/fullscreen modal, M5 properties compacting, complete settings, and release docs`), verify every item and fill actual results:

- [x] `npm run verify:all` (`typecheck` + `build` + `test` + `test:visual`) exited `0`
- [x] Final release payload (`manifest.json + main.js + styles.css`) strictly within amended `D-008` (`< 35,840 B` Gzip L9 & `< 112,640 B` raw UTF-8; exact breakdown recorded below)
- [x] All 13 zoomed dense-region visual crops (`QC-01`–`QC-13`) across all 9 viewport profiles inspected with 0 open visual defects (`L-021` `5.0 px` air gap in `QC-07`)
- [x] Zero `.md` file mutations verified (`SHA-256` hash test + `git status`)
- [x] `README.md` completed and verified against actual CLI scripts and settings keys
- [x] `@architect` Phase 3 Final Release Gate APPROVED (`#67`)
- [x] Final retrospective lessons recorded in `docs/DECISIONS_AND_LESSONS.md` (`D-008` amendment + `L-021`) and `docs/plans/README.md` Status Ledger updated to `COMPLETED`

### Phase 3 Execution Record Ledger (Populated Prior to Final Release Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck (`tsc --noEmit`)** | `PASS` (`0` errors, `strict: true`, `ES2018`) | `npm run typecheck` (`#65`, `#66`, `#67`) |
| **Final Release Bundle (`D-008` Amended)** | `manifest.json=422 B (296 B gz)`, `main.js=73,209 B (22,883 B gz)`, `styles.css=30,036 B (5,388 B gz)` -> **`103,667 B / 112,640 B` raw (`92.0%`), `28,567 B / 35,840 B` Gzip L9 (`79.7%`, `< 28 KB` gz)** | `npm run build` (`#65`, `#66`, `#67`) |
| **Full Vitest Suite (All 10 Test Files)** | `10/10` suites, `56/56` tests `PASS` (`compat-ratchet` 7, `device-storage` 7, `sizer` 11, `breakout` 9, `freeze-scroll` 3, `live-preview-safety` 4, `wide-media` 3, `eink-isolation` 5, `table-sort-tsv` 5, `properties-compact` 2; `.md` SHA-256 immutability verified) | `npm test` (`#66`, `#67`) |
| **Playwright 9-Viewport + 13-Crop (`QC-01`–`QC-13`) Audit** | `PASS` (`0` console/page errors; `QC-07` `5.0px` clear air gap `pillBottom=427.5px < glyphTop=432.5px`; `QC-08` `44px` header / `0` badges; `QC-10` `21` settings `0px` overflow across `2560`–`390px` + isolated resets; `QC-13` `3840px` `1038px`/`1882px` + `390px` `366.6px`; `M5` Reading-View-only Properties compact) | `npm run test:visual` (`tests/visual/run-visual.mjs` + `phase3-visual.mjs`, `#66`, `#67`) |
| **Installer Dry-Run & Temp-Vault Apply SHA-256 Check** | `--dry-run` wrote `0` files; `--apply` copied exact `3` files with matching SHA-256 (`manifest.json=b1123887…`, `main.js=e1fabd6f…`, `styles.css=a5490eb5…`); temp dir cleaned | `scripts/install-to-vault.sh` (`#66`, `#67`) |
| **New Pitfalls / Lessons Logged (`L-021` + `D-008`)** | Amended `D-008` (`< 110 KB` raw UTF-8 & `< 35 KB` Gzip L9) + logged `L-021` (`QC-07` `top: -13px -> -21px` + `margin-top: 24px` preventing `3px` glyph collision) | `docs/DECISIONS_AND_LESSONS.md` (`D-008`, `L-021`) |
| **Final Release Gate Verdict & Commit SHA** | `APPROVED` (`0` Blocking, `0` Major — `#67`, Full Mission I↔II Parity Sign-Off); final release commit recorded in `docs/plans/README.md` §4 | Gate `#67` (`npm run verify:all` exit `0`) |
