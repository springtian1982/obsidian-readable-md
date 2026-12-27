# Phase 4 Implementation Plan — Manual Header Column Width Splitter (`T7`, Adjacent-Pair Zero-Coupling)

> **Plan Path**: `docs/plans/phase-4-manual-column-resize.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Depends On**: [Phase 3 — Micro-Interactions & Full Settings Polish](./phase-3-micro-interactions.md) (`completed & released`)  
> **Feature Coverage**: `T7` (Hover-revealed header boundary splitter holder, strict zero-coupling adjacent-pair width conservation $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$ under `table-layout: fixed`, narrowed-column safe multi-line wrapping, 2D sticky `col 0` `--rmd-sticky-col-w` real-time sync, `T6` click-to-sort release suppression, double-click `P85` auto reset, Reading View + Fullscreen Modal + Redline-R3-safe CM6 Live Preview external overlay, 19th synced `data.json` key `enableManualColumnResize: true`, and Playwright `QC-14` visual/physics gate).  
> **Phase Status**: `Step 1 Design: READY FOR ARCHITECT GATE` | `Step 2 Impl: PENDING`

---

## 1. Phase Goal, Scope & Positioning

Phase 4 delivers **`T7` — Manual Header Column Width Splitter (表头分隔条按需悬浮与相邻双列零联动拖拽调宽)** so users can fine-tune any two adjacent table columns directly in Reading View, the Fullscreen Table Modal, and CM6 Live Preview simply by hovering a header boundary seam and dragging the tactile holder—with **`0.00 px` movement on every non-adjacent column**, **`0.00 px` change in total table width or symmetrical breakout center axis**, **zero visual noise at rest**, and **zero `.md` source file mutation**.

### 1.1 Core / Pure Math / Schema Scope ("Backend" — Zero `obsidian` Imports)
- **Immutable Contracts & Constants**:
  - `src/types.ts`: Add `enableManualColumnResize: boolean` (19th synced `data.json` key) to `ReadableMdSettings`, plus `ColumnResizeSnapshot`, `AdjacentColumnResizeResult`, `ManualResizeState`, `LpSeamHandlePosition`, and `ColumnResizerCallbacks`.
  - `src/constants.ts`: Add `enableManualColumnResize: true` to `DEFAULT_SETTINGS`, plus `MANUAL_COL_MIN_PX = 48`, `COL_RESIZE_HIT_PX = 12`, `COL_RESIZE_SORT_SUPPRESS_MS = 250`, and `LP_RESIZER_TOP_CLEARANCE_PX = 8`.
  - `src/storage/settings-schema.ts`: Parse and sanitize `enableManualColumnResize` in `mergeSettings()` (default `true`).
  - `src/table/sizer.ts`: Add `"rmd-col-resizer"` to `SKIPPED_CLASSES` as belt-and-suspenders protection alongside `aria-hidden="true"` and empty `textContent === ""`.
- **Zero-Coupling Math Kernel & Reusable DOM Controller**:
  - `src/table/column-resizer.ts` (**zero `obsidian` imports**):
    - Pure deterministic math exports: `computeAdjacentColumnResize()`, `computeLpSeamPositions()`, `isWithinSortSuppressWindow()`.
    - Reusable DOM/pointer lifecycle exports shared across Reading View, Fullscreen Modal, and CM6 Live Preview: `attachReadingColumnResizers()`, `syncStickySeamAnchor()`, `attachLivePreviewColumnResizers()`, `syncLivePreviewSeamHandles()`, `applyManualWidthsToTable()`, `resetManualColumnResize()`, `getManualResizeState()`, `getManualLockedTableWidth()`, `wasTableRecentlyResized()`.
- **Unit & Safety Test Suite**:
  - `tests/column-resizer.test.ts`: Exhaustive unit & jsdom verification of pair-sum conservation ($W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$), exact `0.00 px` non-adjacent column invariance, narrow-column (`< 48px`) zero-jump-on-click floor, `dblclick` reset, `250ms` `T6` sort suppression, sticky `col 0` `--rmd-sticky-col-w` sync, Redline-R3 external LP overlay isolation, and `enableManualColumnResize` schema persistence.

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Reading View Integration (`src/table/reading-pipeline.ts` & `src/table/freeze-scroll.ts`)**: Mount/dispose `T7` seam handles on eligible tables, swap seam `0` anchor cleanly when `.rmd-has-sticky-col` toggles (`syncStickySeamAnchor`), suppress `T6` click-to-sort via `wasTableRecentlyResized(table)`, pass locked `W_table` (`getManualLockedTableWidth`) into `BreakoutLayoutManager` `getContext()` so pane resizing updates `.rmd-scroll-none`/`-x`/`-2d` + T5 shadows without overwriting manual column widths, and clear manual locks on `refreshAll()` (`刷新当前视图表格与宽图排版`) or `enableManualColumnResize: false`.
- **Fullscreen Modal Integration (`src/table/fullscreen-modal.ts` & `src/main.ts`)**: Mount/dispose `T7` seam handles inside the `94vw × 90vh` modal table (inheriting any active manual widths from the source table clone cleanly), suppress in-modal `T6` sort on drag release, and pass `enableManualColumnResize` from `src/main.ts`.
- **Redline-R3-Safe CM6 Live Preview Overlay (`src/table/live-preview-pipeline.ts`)**: Mount `.rmd-lp-resizer-layer` **lazily on pointer hover** directly on `.cm-embed-block.cm-table-widget` (OUTSIDE `.table-wrapper > table.table-editor`), clear top `8px` `.table-col-drag-handle` zone, hide unconditionally under `:focus-within` / `.rmd-lp-editing`, keep `MutationObserver` `observerCallbackCount === 0` on attach, and preserve manual column widths across cell text edits (`focusin`/`focusout`) until structural `colCount` changes, `dblclick` reset, or explicit refresh!
- **Settings UI & Modular CSS (`src/settings.ts` & `styles/styles.css`)**: Add Row #11 under Group 1 (`一、智能表格排版`) — `表头拖拽手动微调列宽` (`enableManualColumnResize: true`); add Chromium-85-safe T7 tokens & styles (`.rmd-col-resizer`, `.rmd-col-resizer-grip`, `.rmd-lp-resizer-layer`, `.rmd-manual-resized` wrap safety, `body.rmd-is-col-resizing`, E-Ink solid `#000000`/`#0D5BD9` instant reveal, Print hide + `.rmd-manual-resized` reset, coarse pointer `20px` hit target).
- **Playwright `QC-14` Visual & Physics Gate (`tests/visual/phase4-visual.mjs`, `tests/visual/run-visual.mjs`, `tests/visual/fixtures/phase4-t7-resizer.html`)**: End-to-end headless Chromium verification of `QC-14` across Reading View (Light/Dark), 2D Sticky Col 0, Fullscreen Modal, CM6 Live Preview, E-Ink, and Print, plus full `QC-01`–`QC-13` regression.

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Inputs from Phases 0–3
- `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts` (18 synced + 3 local schema baseline).
- `src/table/sizer.ts` (`extractCellVisibleText()` shared helper, `analyzeTable()`).
- `src/table/reading-pipeline.ts` (2-layer `.rmd-table-host > .rmd-table-scroll > table.rmd-sized`, T6 sort & hover pill).
- `src/table/live-preview-pipeline.ts` (`.rmd-lp-table-host`, `.rmd-lp-editing` `BD-P1-01` width lock, `:focus-within` freeze).
- `src/table/fullscreen-modal.ts` (Seam Lock #1 modal shell & in-modal T6 sort).
- `tests/compat-ratchet.test.ts` (7-check ES2018 / Chr-85 / `D-008` dual-metric ratchet) & `tests/live-preview-safety.test.ts`.

### 2.2 Inherited Pitfalls, Seam Locks & `T7`-Specific Hazards

| Ref | Hazard / Lesson Identified | Mandatory Phase 4 Engineering Safeguard |
| :--- | :--- | :--- |
| **`D-008` Budget Headroom** | Phase 3 v1.0 release payload stands at `103,667 B / 112,640 B` raw (`8,973 B` raw headroom) and `28,567 B / 35,840 B` Gzip L9 (`7,273 B` gz headroom). | Share ONE lean drag/math engine in `src/table/column-resizer.ts` across all 3 surfaces (Reading View, Fullscreen Modal, Live Preview); avoid verbose boilerplate or duplicated CSS blocks so Phase 4 stays comfortably `< 112,640 B` raw AND `< 35,840 B` Gzip L9! |
| **Hazard T7-1: `table-layout: auto`, Stale `min-width` & Table Border Box** | Leaving `table-layout: auto` or `SmartTableSizer`'s `th`/`<col>` `min-width` (`168px`–`260px`) lets Chromium shift non-adjacent columns or refuse to narrow below `minPx`; omitting `table` `border-left` from `W_table` shrinks the table by `1–2px` on first click. | Snapshot `tableOuterWidth = table.getBoundingClientRect().width` AND `colWidths[0..N-1] = th[c].getBoundingClientRect().width`; stamp `.rmd-manual-resized` (`table-layout: fixed !important; box-sizing: border-box !important;`); set `table.style.width = table.style.minWidth = "${tableOuterWidth}px"`; write explicit `${w}px` + `min-width: 0px` on every `<col>` & `th` (Reading/Modal) or `firstRow.cells[c]` (Live Preview). |
| **Hazard T7-2: Sticky `th` Stacking Context Clipping** | Under `.rmd-sticky-head`, every `thead th` (`position: sticky; z-index: 2;`) creates a stacking context. A handle on `th[i]` at `right: -6px` gets visually sliced in half and blocked by later sibling `th[i+1]` (`z-index: 2`). | Mount seam `i` (`0..N-2`) on **`th[i+1]` at `left: -6px`** (later sibling paints cleanly above `th[i]`), EXCEPT seam `0` when `th[0]` has `.rmd-sticky-col` (`z-index: 3 > 2`), where `syncStickySeamAnchor()` mounts seam `0` on **`th[0]` at `right: -6px`** (`.rmd-col-resizer--right`). Put `table.rmd-sized th { position: relative; }` in CSS Section 2 (lower specificity `(0,1,2)`) so Section 3 `.rmd-sticky-head` `position: sticky` ALWAYS wins! |
| **Hazard T7-3: `live-preview-safety.test.ts` `observerCallbackCount === 0`** | Existing Phase 1 test asserts `observerCallbackCount === 0` immediately after `lp.attachPane(paneEl)` (`tests/live-preview-safety.test.ts:257`). Appending `.rmd-lp-resizer-layer` eagerly during `attachPane()` would trigger `CountingMO` and fail the unmodified test! | Mount `.rmd-lp-resizer-layer` **lazily on `pointerenter`/`mousemove`** over `.cm-table-widget.rmd-lp-table-host` (when not `:focus-within`), guard DOM writes with `this.inProgress.add(widget)`, and ignore `.rmd-lp-resizer-layer` mutations in `MutationObserver`. Delivers `0` idle DOM nodes at rest AND `observerCallbackCount === 0`! |
| **Hazard T7-4: Live Preview `focusout` Wiping Manual Widths** | Phase 1 `scheduleFocusOutRefresh()` removes `table.style.width` and runs `clearTableInlineSizing(table)`, which would erase manual column widths whenever the user edits a cell in a manually resized Live Preview table. | Keep `ManualResizeState` keyed per table (`colCount`, `colWidthsPx`, `tableOuterWidthPx`). While `colCount` is unchanged and `!hasSpan`, `focusout` removes `.rmd-lp-editing` and re-applies the saved manual widths + `.rmd-manual-resized` instead of overwriting them with `%` sizing. Only structural `colCount` change, `dblclick` reset, explicit refresh command, or toggling `enableManualColumnResize: false` clears the lock. |
| **Hazard T7-5: Synthesized `click` Triggering `T6` Sort on Drag Release** | Releasing the pointer slightly off the `12px` handle over `th[i]`/`th[i+1]` synthesizes a `click` on `th`, accidentally cycling `T6` sort! | Call `e.stopPropagation(); e.preventDefault();` on handle `pointerdown`/`click`/`dblclick` AND record `lastResizeEndedAt` per table so `wasTableRecentlyResized(table)` suppresses `T6` `runSort()` while dragging and for `COL_RESIZE_SORT_SUPPRESS_MS = 250` ms after `pointerup`/`dblclick`. |
| **Hazard T7-6: Narrowed Compact/Numeric Column Overflow & Print Clipping** | `.rmd-col-compact` / `.rmd-col-numeric` / `th` carry `white-space: nowrap`, causing text to bleed horizontally across column borders when manually narrowed; manually widened `width: 1400px` tables could clip in A4 Print/PDF. | On `.rmd-manual-resized`, apply `white-space: normal !important; overflow-wrap: anywhere; word-break: normal;` on `th`/`td` (preserving `.rmd-col-numeric` `text-align: right; tabular-nums`). Under `.print` and `@media print`, hide `.rmd-col-resizer`/`.rmd-lp-resizer-layer` AND reset `table.rmd-manual-resized` to `width: 100% !important; min-width: 0 !important; max-width: 100% !important; table-layout: auto !important;`. |
| **Hazard T7-7: Pane Resize After Manual Lock (`ResizeObserver`)** | After locking a `1100px` table manually, shrinking the Obsidian pane to `950px` must trigger `.rmd-scroll-x`/`.rmd-scroll-2d` + T5 shadows rather than trusting stale `sizing.tableMinWidthPx = 900`. | In `reading-pipeline.ts` & `live-preview-pipeline.ts` `getContext()`, when `getManualLockedTableWidth(table)` returns `lockedW > 0`, report `desiredWidthPx: lockedW` and `tableMinWidthPx: lockedW` (keeping `0.00 px` change during drag, and accurate overflow switching on later pane resize). |
| **Hazard T7-8: ES2018 / Chr-85 / Pointer Fallback** | `jsdom` lacks `PointerEvent`; Chromium 85 lacks `inset:`, `:has()`, `:is()`, `:where()`, `.at()`, `replaceChildren()`. | Guard `setPointerCapture` / `releasePointerCapture` in `try/catch`, fall back to `mousedown`/`mousemove`/`mouseup` when `typeof PointerEvent === "undefined"`, always clean `body.rmd-is-col-resizing` on `pointerup`/`pointercancel`/`blur`, and keep CSS strictly Chromium-85-clean (`L-017`). |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

```mermaid
flowchart LR
    W4A_CORE["Wave 4A-1 (core-eng-t7)\nsrc/types.ts\nsrc/constants.ts\nsrc/storage/settings-schema.ts\nsrc/table/sizer.ts\nsrc/table/column-resizer.ts\ntests/column-resizer.test.ts"]
    W4A_CSS["Wave 4A-2 (ui-eng-t7)\nstyles/styles.css (T7 tokens, handles,\n.rmd-manual-resized, E-Ink, Print)"]
    W4B_UI["Wave 4B (ui-eng-t7)\nsrc/table/reading-pipeline.ts\nsrc/table/freeze-scroll.ts\nsrc/table/fullscreen-modal.ts\nsrc/table/live-preview-pipeline.ts\nsrc/settings.ts · src/main.ts"]
    W4C_QA["Wave 4C (qa-vis-t7)\ntests/visual/fixtures/phase4-t7-resizer.html\ntests/visual/phase4-visual.mjs (QC-14)\ntests/visual/run-visual.mjs"]
    GATE["Phase 4 Release Gate (@architect-t7)\nverify:all green + D-008 dual budget\n+ QC-14 crops -> @ops-scribe-t7 deploy & push"]

    W4A_CORE --> W4B_UI
    W4A_CSS --> W4B_UI
    W4B_UI --> W4C_QA
    W4C_QA --> GATE
```

### Exclusive File Ownership Lock Table
| Worker | Exclusive Owned Paths in Phase 4 | Must NOT Touch |
| :--- | :--- | :--- |
| **`core-eng-t7`** | `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/table/sizer.ts`, `src/table/column-resizer.ts`, `tests/column-resizer.test.ts` | `src/table/{reading-pipeline,live-preview-pipeline,fullscreen-modal,freeze-scroll}.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css`, `tests/visual/**` |
| **`ui-eng-t7`** | `src/table/reading-pipeline.ts`, `src/table/freeze-scroll.ts`, `src/table/fullscreen-modal.ts`, `src/table/live-preview-pipeline.ts`, `src/settings.ts`, `src/main.ts`, `styles/styles.css` | `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/table/{sizer,column-resizer}.ts`, `tests/**` |
| **`qa-vis-t7`** | `tests/visual/fixtures/phase4-t7-resizer.html`, `tests/visual/phase4-visual.mjs`, `tests/visual/run-visual.mjs` | `src/**`, `styles/styles.css`, `package.json` (`L-013`) |
| **`ops-scribe-t7`** | `docs/DECISIONS_AND_LESSONS.md`, `docs/plans/phase-4-manual-column-resize.md` §6 ledger, `docs/plans/README.md` §4 status, git operations & 4-target vault deployment | `src/**`, `styles/styles.css`, `tests/**` |

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Contracts, Constants & Settings Schema (`core-eng-t7`)

1. **`src/types.ts`**:
   - Add `enableManualColumnResize: boolean;` to `ReadableMdSettings` (update doc comment to `19 keys + version`).
   - Add `T7` types:
     ```ts
     export interface ColumnResizeSnapshot {
       colWidthsPx: number[];
       tableOuterWidthPx: number;
     }

     export interface AdjacentColumnResizeResult {
       seamIndex: number;
       clampedDx: number;
       nextWidthsPx: number[];
       leftWidthPx: number;
       rightWidthPx: number;
       tableOuterWidthPx: number;
     }

     export interface ManualResizeState {
       colCount: number;
       colWidthsPx: number[];
       tableOuterWidthPx: number;
     }

     export interface LpSeamHandlePosition {
       seamIndex: number;
       leftPx: number;
       topPx: number;
       heightPx: number;
       visible: boolean;
     }
     ```
2. **`src/constants.ts`**:
   - Add `enableManualColumnResize: true` to `DEFAULT_SETTINGS`.
   - Export:
     - `export const MANUAL_COL_MIN_PX = 48;`
     - `export const COL_RESIZE_HIT_PX = 12;`
     - `export const COL_RESIZE_SORT_SUPPRESS_MS = 250;`
     - `export const LP_RESIZER_TOP_CLEARANCE_PX = 8;`
3. **`src/storage/settings-schema.ts`**:
   - In `mergeSettings()`, add `enableManualColumnResize: pickBoolean(raw, "enableManualColumnResize", DEFAULT_SETTINGS.enableManualColumnResize)`.
4. **`src/table/sizer.ts`**:
   - Append `"rmd-col-resizer"` to `SKIPPED_CLASSES`.

### 4.2 Pure Zero-Coupling Math Kernel & Reusable DOM Controller (`src/table/column-resizer.ts`, `core-eng-t7`, ZERO `obsidian` Imports)

#### A. Pure Deterministic Math Functions
1. **`export function computeAdjacentColumnResize(snapshot: ColumnResizeSnapshot, seamIndex: number, rawDx: number, minColPx = MANUAL_COL_MIN_PX): AdjacentColumnResizeResult | null`**:
   - Validate `snapshot.colWidthsPx.length >= 2`, `0 <= seamIndex < snapshot.colWidthsPx.length - 1`, and finite `rawDx`.
   - Let `wLeft0 = snapshot.colWidthsPx[seamIndex]`, `wRight0 = snapshot.colWidthsPx[seamIndex + 1]`, `pairSum = wLeft0 + wRight0`.
   - Per-column zero-jump floor (if a column started `< 48px`, clicking with `dx = 0` MUST NOT jump!):
     - `minLeftPx = Math.min(minColPx, wLeft0)`
     - `minRightPx = Math.min(minColPx, wRight0)`
   - Clamp horizontal delta:
     - `minDx = -(wLeft0 - minLeftPx)` (`<= 0`)
     - `maxDx = wRight0 - minRightPx` (`>= 0`)
     - `clampedDx = rawDx < minDx ? minDx : rawDx > maxDx ? maxDx : rawDx`
   - Pair-sum conservation (zero floating-point drift):
     - If `clampedDx === 0`: `leftWidthPx = wLeft0`, `rightWidthPx = wRight0`.
     - Else: `leftWidthPx = Number((wLeft0 + clampedDx).toFixed(2))`, `rightWidthPx = Number((pairSum - leftWidthPx).toFixed(2))`.
   - Clone `nextWidthsPx = snapshot.colWidthsPx.slice()`, replace ONLY `[seamIndex]` and `[seamIndex + 1]`. Every $k \notin \{i, i+1\}$ is bit-identical to `snapshot.colWidthsPx[k]`!
   - Return `{ seamIndex, clampedDx, nextWidthsPx, leftWidthPx, rightWidthPx, tableOuterWidthPx: snapshot.tableOuterWidthPx }`.

2. **`export function computeLpSeamPositions(widgetRect: { left: number; top: number }, wrapperRect: { left: number; right: number }, headerCellRects: ReadonlyArray<{ right: number; top: number; height: number }>, hitWidthPx = COL_RESIZE_HIT_PX, topClearancePx = LP_RESIZER_TOP_CLEARANCE_PX): LpSeamHandlePosition[]`**:
   - For `i = 0 .. headerCellRects.length - 2`:
     - `seamViewportX = headerCellRects[i].right`
     - `visible = seamViewportX >= wrapperRect.left + 4 && seamViewportX <= wrapperRect.right - 4 && headerCellRects[i].height > 0`
     - `leftPx = Math.round(seamViewportX - widgetRect.left - hitWidthPx / 2)`
     - `topPx = Math.round(headerCellRects[i].top - widgetRect.top + topClearancePx)`
     - `heightPx = Math.max(16, Math.round(headerCellRects[i].height - topClearancePx))`
   - Return array of positions (clears CM6 top `.table-col-drag-handle` and clips cleanly inside `.table-wrapper` horizontal viewport!).

3. **`export function isWithinSortSuppressWindow(lastEndedAtMs: number | undefined, nowMs: number, isDragging: boolean, windowMs = COL_RESIZE_SORT_SUPPRESS_MS): boolean`**:
   - Returns `true` if `isDragging` OR (`lastEndedAtMs !== undefined && nowMs - lastEndedAtMs < windowMs`).

#### B. State Registry & DOM Width Appliers
- Module-internal `WeakMap`s (zero global memory leaks on detached tables):
  - `manualStates = new WeakMap<HTMLTableElement, ManualResizeState>()`
  - `activeDraggingTables = new WeakSet<HTMLTableElement>()`
  - `lastResizeEndedAt = new WeakMap<HTMLTableElement, number>()`
- Exported accessors:
  - `getManualResizeState(table): ManualResizeState | undefined`
  - `getManualLockedTableWidth(table): number | null` (returns `state.tableOuterWidthPx` when `table.classList.contains("rmd-manual-resized")` and `state` exists, else `null`)
  - `wasTableRecentlyResized(table): boolean` (uses `activeDraggingTables` + `lastResizeEndedAt` + `Date.now()`)
- **`applyManualWidthsToTable(table: HTMLTableElement, state: ManualResizeState, mode: "reading" | "live-preview")`**:
  - Adds `.rmd-manual-resized` to `table`.
  - Sets `table.style.width = `${state.tableOuterWidthPx}px`` and `table.style.minWidth = `${state.tableOuterWidthPx}px``.
  - For `"reading"` (Reading View & Fullscreen Modal):
    - Updates every `<col>` in direct `<colgroup>` (`col.style.width = `${w}px`` and `col.style.minWidth = "0px"`) AND updates every `headerRow.cells[c]` (`th.style.width = `${w}px`` and `th.style.minWidth = "0px"`).
  - For `"live-preview"` (Redline R3: zero `<colgroup>`):
    - Updates ONLY `firstRow.cells[c]` (`cell.style.width = `${w}px`` and `cell.style.minWidth = "0px"`).
  - Saves `state` into `manualStates`.
- **`resetManualColumnResize(table: HTMLTableElement, mode: "reading" | "live-preview")`**:
  - Removes `.rmd-manual-resized`, deletes `manualStates.delete(table)`, clears `table.style.removeProperty("width")` (and clears `th.style.removeProperty("width")` in `"reading"`), so caller's `onReset()` cleanly re-applies `SmartTableSizer` (`P85`) widths & refreshes breakout/freeze!

#### C. Reusable Drag Session Engine & Mount Helpers
- **Handle Creation**: `<span class="rmd-col-resizer" data-rmd-seam="${i}" aria-hidden="true"><span class="rmd-col-resizer-grip" aria-hidden="true"></span></span>` (`textContent === ""`).
- **Pointer Lifecycle** (works on Electron v1.16.x, Chromium 85, Boox stylus, and jsdom):
  - Feature-detect `usePointer = typeof PointerEvent !== "undefined"`. Bind `pointerdown` (or `mousedown` fallback), plus `click` (`stopPropagation(); preventDefault();`) and `dblclick` (`stopPropagation(); preventDefault();` -> mark `lastResizeEndedAt` + call `resetManualColumnResize` + `callbacks.onReset()`).
  - On `pointerdown`:
    - Ignore non-primary button (`ev.button !== 0`).
    - `ev.stopPropagation(); ev.preventDefault();`
    - Snapshot `headerRow.cells[0..N-1]` rendered widths (`rect.width`) and `tableOuterWidth = table.getBoundingClientRect().width` (fallback to sum of widths if `0`, e.g., headless jsdom). If any `w <= 0`, abort cleanly.
    - Immediately lock table via `applyManualWidthsToTable(table, { colCount: N, colWidthsPx, tableOuterWidthPx }, mode)` so widths never shift on first pixel move.
    - Stamp `document.body.classList.add("rmd-is-col-resizing")`, `handle.classList.add("is-dragging")`, owning `th?.classList.add("rmd-col-resizing-th")`, `activeDraggingTables.add(table)`.
    - Guard `try { handle.setPointerCapture(ev.pointerId); } catch {}`.
    - On move: compute `res = computeAdjacentColumnResize(snapshot, seamIndex, ev.clientX - startX)`; apply ONLY the two updated columns (`col`/`th` `i` & `i+1`) and update `manualStates`; if `seamIndex === 0 && callbacks.onStickyCol0Resize`, call `callbacks.onStickyCol0Resize(Math.round(res.leftWidthPx))`; if `callbacks.onAfterDragFrame`, call it (e.g., to update LP seam handle `left` by `startLeft + res.clampedDx`!).
    - On `pointerup` / `pointercancel` / `window.blur`: release pointer capture, remove `body.rmd-is-col-resizing`, `is-dragging`, `rmd-col-resizing-th`, remove from `activeDraggingTables`, set `lastResizeEndedAt.set(table, Date.now())`, detach window move/up/cancel/blur listeners, call `callbacks.onDragEnd?.()`.
- **Reading View & Modal Mount (`attachReadingColumnResizers`)**:
  - Skips if `colCount < 2`, `hasSpan`, or no header row.
  - Mounts seam `i` (`0..N-2`) on `headerRow.cells[i + 1]` (`left: -6px`), calling `syncStickySeamAnchor(table, isStickyCol0)` right away so seam `0` sits on `headerRow.cells[0]` (`.rmd-col-resizer--right`, `right: -6px`) whenever `th[0]` has `.rmd-sticky-col`!
  - Returns `dispose()` that aborts any active drag, removes all `.rmd-col-resizer` nodes, and cleans listeners.
- **Sticky Seam 0 Re-Anchor (`syncStickySeamAnchor(table, stickyCol0)`)**:
  - Finds `[data-rmd-seam="0"]` in `headerRow`; if `stickyCol0` is true, moves it onto `headerRow.cells[0]` with class `.rmd-col-resizer--right`; else moves it onto `headerRow.cells[1]` without `.rmd-col-resizer--right`. O(1) DOM check (no-op when already anchored correctly).
- **Live Preview External Overlay (`attachLivePreviewColumnResizers` & `syncLivePreviewSeamHandles`)**:
  - Attaches lightweight `pointerenter` / `mousemove` listener on `widget` (ZERO DOM children added to `widget` at attach time — preserves `observerCallbackCount === 0`!).
  - On first hover (when `!isFocusedWithin(widget)` and `!widget.classList.contains("rmd-lp-editing")`): invokes `callbacks.onBeforeOverlayMutate?.()` (sets `inProgress.add(widget)`), appends `<div class="rmd-lp-resizer-layer" aria-hidden="true">` as a direct child of `widget` (strictly OUTSIDE `.table-wrapper > table.table-editor`), attaches passive `.table-wrapper` `scroll` sync, and calls `syncLivePreviewSeamHandles()` using `computeLpSeamPositions()`.
  - During drag of seam `i`, updates ONLY seam `i`'s `handle.style.left = `${startLeftPx + res.clampedDx}px`` (other handles stay fixed at `0.00 px` delta!).
  - Returns `dispose()` that aborts any active drag, removes `.rmd-lp-resizer-layer`, and detaches listeners.

### 4.3 Pipeline, Modal, Settings & CSS Integration (`ui-eng-t7`)

1. **`src/table/reading-pipeline.ts` & `src/table/freeze-scroll.ts`**:
   - In `TableRegistration`: add `disposeResizer: (() => void) | null`.
   - In `syncSortHandlers()`: guard `runSort()` with `if (wasTableRecentlyResized(reg.tableEl)) return;`.
   - Add `syncColumnResizers(reg, result)`:
     - Clears existing resizer if `!cfg.settings.enableManualColumnResize || result.hasSpan || !result.hasHeader || result.colCount < 2 || reg.skipBreakout`.
     - Otherwise calls `attachReadingColumnResizers(reg.tableEl, { onStickyCol0Resize: (w) => { if (reg.hostEl.classList.contains("rmd-has-sticky-col")) reg.hostEl.style.setProperty("--rmd-sticky-col-w", `${w}px`); }, onDragEnd: () => updateOverflowShadows(...), onReset: () => { this.processTable(reg.tableEl, undefined, true, reg.skipBreakout); if (reg.paneEl) this.breakoutManager.refreshLeaf(reg.paneEl, true); } })`.
   - In `tryAttachBreakout()` `getContext()`:
     - Read `const lockedW = getManualLockedTableWidth(reg.tableEl);`
     - Pass `desiredWidthPx: lockedW !== null ? lockedW : (sizing ? sizing.totalIdealPx : 0)` and `tableMinWidthPx: lockedW !== null ? lockedW : (sizing ? sizing.tableMinWidthPx : 0)`.
   - In `freeze-scroll.ts` `applyFreezeAndScrollState()`: call `syncStickySeamAnchor(tableEl, freeze.stickyFirstCol)`.
   - In `refreshAll()` & `clearTable()` & `teardownTable()`: dispose resizers; on `refreshAll()`, call `resetManualColumnResize(table, "reading")` before `processTable(..., true, ...)` so `刷新当前视图表格与宽图排版` cleanly restores `P85` auto widths!
2. **`src/table/fullscreen-modal.ts` & `src/main.ts`**:
   - Extend `FullscreenTableModal` `opts` with `enableManualColumnResize: boolean` (passed from `src/main.ts`).
   - Strip any cloned `.rmd-col-resizer` nodes before mounting fresh modal resizers (so event listeners bind cleanly to `cloned`).
   - Guard in-modal `runSort()` with `if (wasTableRecentlyResized(cloned)) return;`.
   - When `this.enableManualColumnResize && !hasSpan && hasHeader && cloned.rows[0].cells.length >= 2`, attach `attachReadingColumnResizers(cloned, ...)` (passing `useStickyCol` / calling `syncStickySeamAnchor(cloned, useStickyCol)` so seam `0` stays unclipped above `th[0]` `z-index: 3`) and register its `dispose` in `this.disposers`.
   - If the source table was already `.rmd-manual-resized`, preserve its cloned pixel widths in the modal; double-clicking a modal handle resets the cloned table back to `sizingResult` (`P85`) widths!
3. **`src/table/live-preview-pipeline.ts`**:
   - Track `resizerDisposers = new Map<HTMLElement, () => void>()` per `widget`.
   - In `MutationObserver` callback: ignore mutations whose `target` is inside `.rmd-lp-resizer-layer` or whose added/removed nodes are exclusively `.rmd-lp-resizer-layer`.
   - In `processWidget()`:
     - Check `const savedManual = getManualResizeState(table);`
     - If `savedManual && !force && !result.hasSpan && savedManual.colCount === result.colCount`: re-apply `applyManualWidthsToTable(table, savedManual, "live-preview")` instead of overwriting with `%` widths!
     - If `force` (e.g. `refreshAll()` or structural column count changed): call `resetManualColumnResize(table, "live-preview")`.
     - Sync `attachLivePreviewColumnResizers(widget, table, ...)` when `config.settings.enableManualColumnResize && !result.hasSpan && result.hasHeader && result.colCount >= 2`, passing `onBeforeOverlayMutate` / `onAfterOverlayMutate` toggling `this.inProgress`, and `onReset` calling `this.processWidget(entry, widget, true)`.
   - In `scheduleFocusOutRefresh()`:
     - When leaving `:focus-within`, check `const savedManual = getManualResizeState(tbl);`. If present and column count unchanged, remove `.rmd-lp-editing`, re-apply `applyManualWidthsToTable(tbl, savedManual, "live-preview")`, and call `syncLivePreviewSeamHandles(w, tbl)` instead of wiping manual widths!
   - In `getContext()`: report `lockedW` (`getManualLockedTableWidth(table)`) as `desiredWidthPx` & `tableMinWidthPx` when manually locked.
   - In `detachPane()`: dispose all resizer controllers and remove `.rmd-manual-resized`.
4. **`src/settings.ts`**:
   - Under Group 1 (`一、智能表格排版`), immediately after `includeDataviewTables` (Row #11), add:
     ```ts
     this.addSyncedToggle(
       syncGroup,
       "enableManualColumnResize",
       "表头拖拽手动微调列宽",
       "鼠标移至表头相邻单元格边界时浮现分隔条，拖拽仅调整两侧列宽且其余列零联动；双击恢复自动列宽，不修改原文。"
     );
     ```
5. **`styles/styles.css`** *(100% Chromium 85 banlist clean, unlayered, lean)*:
   - Section 1 (Light/Dark tokens): `--rmd-resizer-line` & `--rmd-resizer-grip`.
   - Section 2 (`table.rmd-sized th`): add `position: relative;` (specificity `(0,1,2)`, strictly lower than sticky `(0,2,3)`!).
   - Section 2/3 (`.rmd-manual-resized` & `.rmd-lp-table-host`):
     - `.rmd-lp-table-host { position: relative; box-sizing: border-box; }`
     - `table.rmd-sized.rmd-manual-resized, .rmd-lp-table-host table.table-editor.rmd-manual-resized { table-layout: fixed !important; box-sizing: border-box !important; }`
     - Safe wrapping on narrowed columns: `table.rmd-sized.rmd-manual-resized th, table.rmd-sized.rmd-manual-resized td, .rmd-lp-table-host table.table-editor.rmd-manual-resized th, .rmd-lp-table-host table.table-editor.rmd-manual-resized td { box-sizing: border-box; white-space: normal !important; overflow-wrap: anywhere; word-break: normal; }`
   - Section 4 (`T7` Seam Holder & Drag Lock):
     - `.rmd-col-resizer`, `.rmd-col-resizer--right`, `.rmd-col-resizer::before`, `.rmd-col-resizer-grip`, `:hover` / `.is-dragging`, `th.rmd-col-resizing-th { z-index: 6 !important; }`, `body.rmd-is-col-resizing, body.rmd-is-col-resizing * { cursor: col-resize !important; user-select: none !important; }`.
     - `.rmd-lp-resizer-layer` (`position: absolute; top: 0; left: 0; width: 0; height: 0; overflow: visible; pointer-events: none; z-index: 6;`), `.rmd-lp-table-host:focus-within > .rmd-lp-resizer-layer, .rmd-lp-table-host.rmd-lp-editing > .rmd-lp-resizer-layer { display: none !important; }`.
     - `@media (pointer: coarse)` `20px` hit target (`left: -10px`, `--right { right: -10px; }`).
   - Section 7 (E-Ink): `--rmd-resizer-line: #000000 !important; --rmd-resizer-grip: #0d5bd9 !important;`, `2px` solid black guide line, `#0d5bd9` `4px × 20px` capsule with `1px solid #000000`, `border-radius: 2px`, `transition: none !important`.
   - Section 8 (Print `.print` & `@media print`): hide `.rmd-col-resizer, .rmd-lp-resizer-layer { display: none !important; }` AND reset `table.rmd-sized.rmd-manual-resized, .rmd-lp-table-host table.table-editor.rmd-manual-resized { width: 100% !important; min-width: 0 !important; max-width: 100% !important; table-layout: auto !important; }`.

---

## 5. Multi-Dimensional Verification Gate (Phase 4 Release Sign-Off)

| Gate Dimension | Exact Command / Test File | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Typecheck & Production Build (`D-008`)** | `npm run typecheck && npm run build` | `0` TS errors (`ES2018`); combined `manifest.json + main.js + styles.css` strictly **`< 112,640 B` raw UTF-8 AND `< 35,840 B` Gzip L9** (`D-008`). |
| **2. `T7` Unit & Physics Suite** | `npx vitest run tests/column-resizer.test.ts` | Pair-sum conservation exact (`|(W_i' + W_{i+1}') - (W_i + W_{i+1})| < 1e-6`), all $k \notin \{i, i+1\}$ drift `0.00 px`, `< 48px` narrow column `dx = 0` produces `0.00 px` jump, clamping bounds respected, `250ms` `T6` sort suppression verified, `dblclick` reset verified, sticky `col 0` callback & seam anchor swap verified, LP coordinate math & Redline R3 verified, `enableManualColumnResize` schema defaults/overrides verified. |
| **3. Full 11-Suite Regression + Compat Ratchet** | `npm test` (`vitest run`) | `11/11` suites `100%` PASS — including **unmodified** `tests/live-preview-safety.test.ts` (`observerCallbackCount === 0`, zero `<colgroup>`, zero `.table-cell-wrapper` mutation) and 7-check `tests/compat-ratchet.test.ts` (`acorn` ES2018 parse, ES2020+ banlist, storage isolation, Chr-85 CSS banlist, 0 deps, `D-008` dual budget). |
| **4. Playwright `QC-14` + Full `QC-01`–`QC-13` Visual Gate** | `npm run test:visual` (`node tests/visual/run-visual.mjs`) | Runs Phases 0–4 cumulatively (`0` console/page errors) and inspects dense zoomed crops for **`QC-14`**:<br>• `qc-14-rv-hover-handle.png`: rest `opacity === 0` -> hover reveals crisp centered `4px × 18px` capsule (`100%` unclipped across sticky `th`).<br>• `qc-14-rv-drag-zero-coupling.png`: drag seam `1` by `+60px` -> `ΔW_1 = +60px`, `ΔW_2 = -60px`, every $k \notin \{1, 2\}$ drift `<= 0.5px` (`0.00px`), `ΔW_table = 0px`, `ΔmarginLeft = 0px`, `T6` `aria-sort === null`.<br>• `qc-14-narrow-wrap-safe.png`: compact/numeric column dragged to `48px` wraps multi-line with zero horizontal bleed/overlap.<br>• `qc-14-sticky-col0-sync.png`: dragging seam `0` on `.rmd-scroll-2d.rmd-has-sticky-col` updates `--rmd-sticky-col-w` live.<br>• `qc-14-lp-external-overlay.png`: CM6 LP overlay has `0` nodes inside `table.table-editor`/`<th>`, clears `8px` top drag handle, hides on `:focus-within`, preserves widths across edits, `dblclick` restores `P85`.<br>• E-Ink (`#000000`/`#0D5BD9`, `0s` transition) & Print (`display: none` + `100%` width reset) verified. |
| **5. 4-Target Vault Deployment Verification** | `bash scripts/install-to-vault.sh` (`--dry-run` -> `--apply`) | Deployed with matching SHA-256 across all 4 targets (`obsidian-personal` `.obsidian` & `.obsidian-mobile`, `project-docs` `.obsidian` & `.obsidian-mobile`). |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe-t7` creates the final atomic Phase 4 commit (`feat(table): add T7 zero-coupling manual header column width splitter`) and deploys to all 4 vault targets, verify every checkbox and populate exact measured metrics:

- [x] `@architect-t7` Phase 4 Design Gate APPROVED (`#74`) & `D-009` recorded in `docs/DECISIONS_AND_LESSONS.md` (`fb3fb5e`)
- [x] `npm run verify:all` (`typecheck` + `build` + `test` + `test:visual`) exited `0`
- [x] Release bundle (`manifest.json + main.js + styles.css`) strictly within `D-008` (`112,233 B < 112,640 B` raw UTF-8 AND `31,132 B < 35,840 B` Gzip L9)
- [x] All `QC-14` zoomed dense-region visual crops inspected with `0` open visual or coupling defects (`0.00–0.02 px` non-adjacent drift, `0 px` table/margin drift)
- [x] Full `QC-01`–`QC-13` regression verified with `0` regressions
- [x] Zero `.md` file mutations verified
- [x] `@architect-t7` Phase 4 Implementation & Visual Release Gate APPROVED (`#82`)
- [x] 4-target vault deployment verified with matching SHA-256 checksums
- [x] `docs/DECISIONS_AND_LESSONS.md` & `docs/plans/README.md` §4 updated cleanly

### Phase 4 Execution Record Ledger (Populated by `@ops-scribe-t7` Prior to Final Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck (`tsc --noEmit`)** | `PASS` (exit `0`, `0` errors, `strict: true`, `ES2018`) | `npm run typecheck` |
| **Phase 4 Release Bundle (`D-008`)** | `manifest.json=422 B (296 B gz)`, `main.js=81,946 B (25,452 B gz)`, `styles.css=29,865 B (5,384 B gz)` -> **`totalRaw = 112,233 B / 112,640 B`** (`407 B` headroom), **`totalGzip = 31,132 B / 35,840 B`** (`4,708 B` headroom) | `npm run build` (`esbuild.config.mjs`) |
| **Full Vitest Suite (All 11 Test Files)** | **`11/11` files, `64/64` tests PASS** (`column-resizer` `8/8`, unmodified `live-preview-safety` `4/4`, `compat-ratchet` `7/7`) | `npm test` (`tests/column-resizer.test.ts`) |
| **Playwright `QC-14` + `QC-01`–`QC-13` Visual Gate** | **`PASS` (`0` console/page errors, `9/9` VPs + `QC-01`–`QC-14`)**: RV `+60px` `maxNonAdjDrift=0.02px`, `tableDrift=0px`, `marginDrift=0px`, `aria-sort=null`; `48px` clamp `scrollW=clientW=47`, `overlapsAdj=false`; 2D sticky `col 0` `+35px` `--rmd-sticky-col-w=128px`, `th3Z="2"`; Modal `-25px` `pairDrift=0.02px`; LP external overlay `8.5px` clear, `+50px` `pairDrift=0.02px`, `:focus-within` hide & `T7-A` preserve; E-Ink `#000000`/`#0d5bd9` `0s`; Print `display: none` + `table-layout: auto` | `npm run test:visual` (`tests/visual/phase4-visual.mjs`, `tests/visual/fixtures/phase4-t7-resizer.html`) |
| **4-Target Vault Deployment SHA-256** | **4/4 targets verified** (`obsidian-personal` `.obsidian` & `.obsidian-mobile`, `project-docs` `.obsidian` & `.obsidian-mobile`): `manifest.json=b1123887fbae67579b5cb6badc6a002d72a6b5427e4ff1d7c933252274ce7392`, `main.js=3e859d0e1ec57f58e9b587970cece190508db769aa7fd12ab30c3ad1d1da3dd1`, `styles.css=c9281658f4a4dfdcee5e989bdcdc05aef34c293674e22e63be241ff0aa645799` | `scripts/install-to-vault.sh` (`--dry-run` -> `--apply`) |
| **New Pitfalls / Lessons Logged** | `D-009` (`T7-A`, `T7-B`, `T7-C`) + `L-022` (Sticky `th` z-index stacking & coarse-pointer hit-zone scoping) | `docs/DECISIONS_AND_LESSONS.md` |
| **Phase 4 Release Gate Verdict & Commit SHA** | **`APPROVED` (`#74` Design Gate `fb3fb5e`; `#82` Release Gate — final Phase 4 commit)** | `git log -1` (`feat(table): add T7 zero-coupling manual header column width splitter`) |
