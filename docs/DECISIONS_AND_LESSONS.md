# Obsidian Readable MD — Decisions & Lessons-Learned Ledger

> **Purpose**: Live Architectural Decision Record (ADR) and Pitfalls/Lessons-Learned Register for `obsidian-readable-md` (`readable-md`).  
> **Governance**: Maintained atomically alongside milestone commits by `ops-scribe`. All entries must cite verifiable evidence (commit SHAs, test outputs, file paths, or review gate artifacts) and never fabricate metrics.

---

## (A) Decisions Log (`D-001+`)

Each architectural, engineering, or governance decision is recorded using the standard schema:
- **ID**: Sequential identifier (`D-001`, `D-002`, ...)
- **Phase**: Delivery phase or mission milestone where the decision was made
- **Context**: Situation, constraint, or user/architecture requirement prompting the decision
- **Root Cause / Rationale**: Why this option was chosen over alternatives
- **Resolution / Reuse Rule**: Binding architectural/process rule for the project
- **Verification Evidence**: Concrete artifact, command output, or commit verifying enforcement

---

### `D-001` — Public GitHub Repository `springtian1982/obsidian-readable-md` as `origin`

- **ID**: `D-001`
- **Phase**: MISSION I — Bootstrap & Governance Initialization
- **Context**: The plugin repository needs a canonical remote origin for version control, milestone pushes, and future Obsidian community plugin distribution.
- **Root Cause / Rationale**: Hosting as a public GitHub repository under `springtian1982/obsidian-readable-md` enables standard Obsidian plugin release workflows (GitHub Releases with `main.js`, `manifest.json`, `styles.css`), transparent history, and clean remote synchronization.
- **Resolution / Reuse Rule**: Bind `origin` to `https://github.com/springtian1982/obsidian-readable-md.git` (public). Only `ops-scribe` executes `git add`, `git commit`, `git push`, `git merge`, and `gh repo` operations in the main workspace to prevent git index contention and preserve clean atomic history.
- **Verification Evidence**: Initial baseline commit pushed to `springtian1982/obsidian-readable-md` (`main`), verified via `gh repo view`, `git remote -v`, and `git log`.

---

### `D-002` — Continuous Progression from MISSION I to MISSION II via Architecture Gate

- **ID**: `D-002`
- **Phase**: MISSION I — Architecture Gate & Transition Governance
- **Context**: Moving directly into multi-phase implementation without a formal architectural sign-off risks DOM incompatibility (CM6 Live Preview vs. Reading View), CSS cascade regressions, or Syncthing config collisions.
- **Root Cause / Rationale**: A rigorous `Carbon High` Architecture Gate catches edge cases before code is written, while committing and pushing MISSION I artifacts immediately upon gate passage establishes an immutable, auditable baseline before MISSION II implementation begins.
- **Resolution / Reuse Rule**: Proceed continuously from MISSION I to MISSION II only after passing the `Carbon High` Architecture Gate and landing the MISSION I `git commit & push` to `origin/main`.
- **Verification Evidence**: MISSION I Architecture Gate review record and baseline `git push` to `origin/main`.

---

### `D-003` — Four-Phase Implementation Plan Split (Phase 0 -> Phase 3)

- **ID**: `D-003`
- **Phase**: MISSION I — Roadmap & Delivery Planning
- **Context**: The full plugin scope spans build/test infrastructure, CJK `P85` smart table sizing, symmetric breakout geometry, Reading View + CM6 Live Preview pipelines, global readability enhancements, E-Ink device isolation, and progressive micro-interactions.
- **Root Cause / Rationale**: Decomposing delivery into four strictly ordered vertical phases ensures that foundational guardrails (ES2018 target, unit tests, visual harness, design tokens) are proven before core table algorithms, global prose features, and interactive UI layers are built on top.
- **Resolution / Reuse Rule**: Execute implementation in four sequential phases:
  1. **Phase 0**: Engineering Foundation, ES2018 Build, Vitest, Playwright Visual Harness, `AGENTS.md`, and UI Design Tokens.
  2. **Phase 1**: Core Smart Tables (`T1`–`T5`) & Dual View Pipelines (Reading View + CM6 Live Preview).
  3. **Phase 2**: Global Readability (`M1`–`M4`, `M6`) & E-Ink `localStorage` Device Isolation.
  4. **Phase 3**: Progressive Micro-Interactions (`T6`, `M5`) & Full Settings UI.
- **Verification Evidence**: Phase-aligned task plans and per-phase atomic commits logged in `docs/DECISIONS_AND_LESSONS.md`.

---

### `D-004` — Targeted Stitch UI Design, High-Fidelity Obsidian DOM Playwright Visual Verification & Parameterized Vault Installer

- **ID**: `D-004`
- **Phase**: MISSION I — Quality Assurance & Deployment Strategy
- **Context**: Obsidian typography, table breakout geometry, sticky headers, and E-Ink high-contrast themes cannot be validated by unit tests alone; meanwhile, deploying built artifacts into local or synced Obsidian vaults must be repeatable and non-hardcoded.
- **Root Cause / Rationale**: Combining targeted Stitch UI specifications with a high-fidelity Obsidian DOM Playwright Chromium harness (including dense-zone zoomed crops) catches visual defects objectively across themes. A parameterized deployment script avoids hardcoding user vault paths in the repository.
- **Resolution / Reuse Rule**:
  - Produce targeted Stitch UI designs covering the Settings Tab, Fullscreen Modal, and Light / Dark / E-Ink visual baselines.
  - Validate rendering via High-Fidelity Obsidian DOM Playwright Chromium visual verification, including zoomed crops of dense table/typography zones.
  - Provide a parameterized `scripts/install-to-vault.sh` script to deploy `main.js`, `manifest.json`, and `styles.css` into any target Obsidian vault safely.
- **Verification Evidence**: Stitch UI specs, Playwright Chromium screenshot & dense-zone crop artifacts, and `scripts/install-to-vault.sh` execution checks.

---

### `D-005` — Pure Client-Side Obsidian Plugin Architecture Mapping ("Backend/Core" vs. "Frontend/UI-UX")

- **ID**: `D-005`
- **Phase**: MISSION I — Modular Architecture & Responsibility Boundaries
- **Context**: Although an Obsidian plugin executes entirely client-side inside Electron / mobile WebView without a remote server, separating pure deterministic logic from DOM/CSS rendering is essential for testability, ES2018 portability, and parallel multi-agent development.
- **Root Cause / Rationale**: Isolating pure TypeScript algorithms and storage abstractions from Obsidian DOM APIs allows fast Node/Vitest unit testing of CJK `P85` math and breakout geometry, while keeping DOM observers, CSS tokens, and UI controls cleanly decoupled.
- **Resolution / Reuse Rule**: Enforce a strict two-layer architectural boundary:
  - **Backend / Core**: Pure TypeScript sizing and geometry engines (`SmartTableSizer`, `BreakoutLayoutEngine` math), dual-layer persistence (`data.json` synced settings + `localStorage` device-local profile), and the build/test/deploy toolchain.
  - **Frontend / UI-UX**: Reading View (`MarkdownPostProcessor`) + CM6 Live Preview (`.cm-table-widget`) DOM pipelines, modular CSS design system (Light/Dark/E-Ink tokens & `@media print` fallback), Settings Tab, hover micro-actions, and fullscreen modals.
- **Verification Evidence**: Source directory layout, Vitest pure-core unit tests, and Playwright DOM integration tests established in Phase 0–Phase 3.

---

### `D-006` — Active User Runtime `Obsidian v1.16.x` Primary Desktop Baseline + `v1.5.0+` / Chromium 85 Backward Safety

- **ID**: `D-006`
- **Phase**: MISSION I — Gate 0 Runtime Compatibility Constraint (amended per user clarification from `v1.6.x` -> `v1.16.x`)
- **Context**: The user clarified their active production desktop Obsidian version is **`v1.16.x`** (modern Electron/Chromium where `app.loadLocalStorage` / `app.saveLocalStorage`, `DeferredView`, `.bases-view`, and modern CSS progressive enhancements such as `text-autospace: normal` and `text-wrap: pretty`/`balance` work natively), while still syncing via Syncthing to Boox Nova3 Color (Android 10 / Chromium 85) and tablets.
- **Root Cause / Rationale**: Targeting `v1.16.x` unlocks modern Obsidian APIs and CSS progressive enhancements natively on desktop, while retaining `minAppVersion: "1.5.0"`, defensive `DeviceStorageAdapter` fallbacks, and ES2018 / Chromium 85 compatibility (`D-029` / `L-049`) guarantees zero breakage on older mobile WebViews and e-ink devices.
- **Resolution / Reuse Rule**:
  1. Lock **Obsidian `v1.16.x`** as the primary desktop baseline, while keeping `manifest.json` `minAppVersion: "1.5.0"` and full ES2018 / Chromium 85 backward compatibility.
  2. Route device-local storage through `DeviceStorageAdapter` using native `app.loadLocalStorage` / `app.saveLocalStorage` on `v1.16.x` with defensive `typeof ... === "function"` fallback to vault-scoped `window.localStorage` (`${(app as any).appId || app.vault.getName()}:readable-md:device-profile`) for older runtimes; verify both paths in Vitest.
  3. Always narrow `workspace.iterateAllLeaves` with `leaf.view instanceof MarkdownView` (safe for `DeferredView` in `v1.7.2+` / `v1.16.x`) and keep modern CSS enhancements (`text-autospace`, `text-wrap: pretty/balance`) behind `@supports` guards.
- **Verification Evidence**: `docs/02_upstream_research_and_contracts.md` (`v1.16.x` + Chromium 85 runtime contract), Gate 0 Architecture Review verdict, `manifest.json` `minAppVersion`, and Phase 0/Phase 2 `DeviceStorageAdapter` Vitest suite.

---

### `D-007` — 4K Display Ergonomics, Integer-Pixel Symmetry, Fullscreen Modal Anti-Overstretch & 4K Visual Gate

- **ID**: `D-007`
- **Phase**: MISSION I — Gate 0 Display & Ergonomics Constraint
- **Context**: The user's primary desktop display is **4K resolution** (`2560×1440 @ 1.5x` / `3840×2160` logical/physical viewports). Standard `1440px` breakout caps, fractional `.5px` negative margins, and unbounded `94vw` fullscreen modals create ergonomics and crispness issues on 4K monitors.
- **Root Cause / Rationale**: On 4K displays, subpixel `.5px` margins blur `1px` table borders under `125%`/`150%`/`200%` DPR scaling; stretching medium tables across `3600px` in a `94vw` modal creates unreadable whitespace chasms; and power users on 4K need per-device breakout caps above `1440px` without pushing wide caps to tablets/E-Ink via Syncthing.
- **Resolution / Reuse Rule**:
  1. **4K Breakout Cap Range & Device Override**: Keep default synced `maxBreakoutWidthPx: 1440` (`docs/01` §3.2) to prevent eye-swing fatigue, while allowing both `maxBreakoutWidthPx` and device-local `deviceMaxBreakoutWidthPx` in Settings UI to cover **`960px`–`3200px` plus `0` (无上限 / full-pane)** so 4K desktops can unlock `1920px` / `2400px` / full-pane locally without affecting synced devices.
  2. **4K Integer/DPR-Crisp Symmetry**: In `BreakoutLayoutEngine`, compute single-side expansion as `deltaPx = Math.floor(...)` (integer px) and `targetWidthPx = proseWidthPx + 2 * deltaPx` so `margin-inline: -${deltaPx}px` never introduces `.5px` subpixel offsets while preserving 100% center-axis collinearity.
  3. **4K Fullscreen Modal Anti-Overstretch**: In the `94vw × 90vh` fullscreen modal on `2560px`–`3840px` viewports, never stretch short/medium tables into giant empty chasms across `3600px`; size tables cleanly up to `max(W_ideal, modalInnerMin)` or cap comfortable modal table width unless `W_ideal` genuinely demands wider.
  4. **4K Playwright Visual Gate**: Include a **4K Desktop Viewport Profile** (single-pane wide canvas e.g. `2560×1440 @ 1.5x` / `3840×2160` AND 4K dual split-pane) in `docs/DESIGN.md` §6 and Phase 0–3 Playwright visual verification.
- **Verification Evidence**: `docs/DESIGN.md` §6 (4K viewport profiles & dense-zone crops), `BreakoutLayoutEngine` integer-pixel unit tests, and Phase 0–3 Playwright 4K visual gate artifacts.

---

### `D-008` — Dual-Metric Release Payload Ratchet (`< 35 KB` Gzip L9 & `< 110 KB` Raw UTF-8)

- **ID**: `D-008`
- **Phase**: MISSION II — Phase 1 Architecture Ruling (`#40`), amended for Final v1.0 Release in Phase 3 (`#63`)
- **Context**: With 100% first-party code (0 runtime dependencies), the complete v1.0 plugin (`T1`–`T6`, `M1`–`M6`, 21 Chinese Settings controls with plain-language descriptions, 58 Light/Dark/E-Ink/Print CSS tokens, 2 modals, and dual pipelines) measures `103,667 B` raw UTF-8 while compressing to `28,567 B` (`27.9 KB`) Gzip L9. Keeping a `35,840 B` *uncompressed* cap would force destructive code-golf or deleting user-facing help text.
- **Root Cause / Rationale**: Obsidian GitHub Release transfers and network footprints are governed by compressed payload size (`< 35,840 B` Gzip L9 honors `docs/01` §7 `< 35 KB` transfer budget), while an explicit `< 112,640 B` (`110 KB`, raised from `90 KB` in `#63`) raw UTF-8 ceiling prevents accidental dependency bloat or CSS duplication without degrading maintainability.
- **Resolution / Reuse Rule**:
  1. Build JS with `target: "es2018"` and `charset: "utf8"` (avoiding 6-byte `\uXXXX` escaping of Chinese UI copy).
  2. Minify `styles/styles.css` -> root `styles.css` in `--production` via `esbuild.transform(..., { loader: "css", minify: true, target: "chrome85", charset: "utf8" })` (see `L-017`).
  3. Enforce **both** ceilings in `esbuild.config.mjs` and `tests/compat-ratchet.test.ts` (Check 7): combined `manifest.json + main.js + styles.css` MUST stay **`< 112,640 B` (`110 KB`) raw UTF-8** AND **`< 35,840 B` (`35 KB`) Gzip L9** (`zlib.gzipSync(..., { level: 9 })`).
- **Verification Evidence**: `#40` & `#63` Architecture Rulings, `esbuild.config.mjs`, `src/constants.ts`, `tests/compat-ratchet.test.ts` (`7/7` PASS), Phase 3 v1.0 build (`103,667 B` raw / `28,567 B` gz).

---

### `D-009` — Phase 4 (`T7`) Adjacent-Pair Zero-Coupling Manual Header Column Width Splitter

- **ID**: `D-009`
- **Phase**: Phase 4 (`T7`) — Design Gate Approval (`#73`–`#74`)
- **Context**: Users need to drag column-header dividers (`col-resize`) directly in Reading View, CM6 Live Preview, and the Fullscreen Table Modal to fine-tune adjacent column proportions on the fly without mutating Markdown source, distorting unrelated columns, shifting 4K symmetrical breakout margins, breaking sticky headers/columns, or violating CM6 Live Preview Redline R3.
- **Root Cause / Rationale**: Naive single-column drag resizing (`width += dx` on one `th`) cascades width changes across all subsequent columns, triggers `table-layout: auto` reflow, and shifts breakout geometry. Wrapping CM6 `table.table-editor` or injecting `<colgroup>` breaks Obsidian Live Preview editing. By locking `.rmd-manual-resized` (`table-layout: fixed !important; box-sizing: border-box !important`), fixing `tableOuterWidthPx`, and conserving adjacent-pair sum $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$ in pure math (`computeAdjacentColumnResize()`), every non-adjacent column $k \notin \{i, i+1\}$ and the table outer width stay at `0.00 px` drift while reusing a single zero-`obsidian` controller (`src/table/column-resizer.ts`) within `D-008` budget headroom.
- **Resolution / Reuse Rule**:
  1. **Zero-Coupling Pair-Sum Physics**: On `pointerdown`, snapshot `tableOuterWidthPx` and `colWidths[0..N-1]`, stamp `.rmd-manual-resized`, lock `table.style.width = table.style.minWidth = ${tableOuterWidthPx}px`, release stale `<col>`/`th` `min-width: 0px`, and conserve $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$ with zero-jump per-column floor $\min(48, W_c^{(0)})$. Sync `--rmd-sticky-col-w` live on seam `0`, suppress `T6` sort for `250ms` after drag release (`wasTableRecentlyResized()`), restore `P85` auto sizing on `dblclick`, and exclude `"rmd-col-resizer"` from `extractCellVisibleText()` (`SKIPPED_CLASSES`).
  2. **Sticky `th` Stacking & DOM-Order Seam Anchoring**: Mount seam `i` (`0..N-2`) on `th[i+1]` (`left: -6px`, `opacity: 0` at rest) and dynamically re-anchor seam `0` onto `th[0].rmd-sticky-col` (`right: -6px`, `.rmd-col-resizer--right`) via `syncStickySeamAnchor()` when column freeze is active.
  3. **Lossless CM6 Live Preview (Redline R3)**: Mount a lazy on-hover `.rmd-lp-resizer-layer` on `.cm-table-widget` outside `.table-wrapper > table.table-editor` (`0` idle nodes -> keeps `tests/live-preview-safety.test.ts` `observerCallbackCount === 0` unmodified), clear `8px` top `.table-col-drag-handle`, and hide under `:focus-within` / `.rmd-lp-editing`.
  4. **Binding Implementation Seam Locks (`T7-A`, `T7-B`, `T7-C`)**:
     - **`T7-A` (`live-preview-pipeline.ts` `focusout` vs `refreshAll`)**: Separate `preserveManual` from `force` in `processWidget(entry, widget, force, preserveManual)` so `scheduleFocusOutRefresh()` re-runs `analyzeTable` (stamping `.rmd-col-numeric` on new rows and detecting `colCount`/`hasSpan` changes) while preserving `ManualResizeState` when `colCount` is unchanged, whereas `refreshAll()` (`preserveManual = false`) explicitly resets manual locks.
     - **`T7-B` (Sticky `thead th` Z-Index Safety)**: Do **NOT** elevate the entire `th.rmd-col-resizing-th` cell to `z-index: 6 !important` under `.rmd-sticky-head` (which would bleed a scrolled `th[2]` over pinned corner `th[0].rmd-sticky-col` at `z-index: 3` or `.rmd-hover-actions` at `z-index: 5`). The DOM-order anchor + `.rmd-col-resizer { z-index: 6; }` preserves `QC-01`/`QC-07` stacking invariants.
     - **`T7-C` (Coarse Hit-Zone Scope & Modal Manual Clone)**: Scope `@media (pointer: coarse)` `width: 20px; left: -10px` strictly to `th > .rmd-col-resizer` (preventing `+4px` off-axis shift on LP overlay inline `leftPx` centered on `12px`), and in `FullscreenTableModal.onOpen()`, do not overwrite `cloned.style.minWidth` with `sizingResult.tableMinWidthPx` when `cloned` already carries `.rmd-manual-resized` (restore `sizingResult` widths on modal `dblclick` reset).
- **Verification Evidence**: Design Gate approval (`#74`, commit `fb3fb5e`), Release Gate approval (`#82`), `src/table/column-resizer.ts`, `tests/column-resizer.test.ts` (`8/8` PASS), full Vitest `11/11` (`64/64` PASS), `D-008` bundle (`112,233 B` raw / `31,132 B` gz), cumulative Playwright `9/9` VPs + `QC-01`–`QC-14` PASS, and 4-target vault SHA-256 deployment verification.

---

### `D-010` — Sidecar-First `<note>.annotations.md` Storage with Automatic `notesync-mirror` & Permission Fallback (Zero `.md` Mutation)

- **ID**: `D-010`
- **Phase**: Phase 5 (`A2`) — Design Gate Approval (`#88`–`#89`)
- **Context**: Single-user iterative AI review requires persisting structured annotations alongside vault notes without ever touching `<note>.md` (Redline R1), without breaking read-only / Syncthing-mirrored vaults (e.g., `notesync` mirror vaults), and without causing infinite self-annotation loops on sidecar files themselves.
- **Root Cause / Rationale**: Storing annotations in a sibling `<note-dir>/<note-basename>.annotations.md` makes them immediately discoverable by AI agents (`@[<note>.annotations.md]`), human-readable in any Markdown editor, and synced via Syncthing. In mirror vaults or read-only mounts (`EACCES`/`EROFS`), falling back automatically to `<configDir>/plugins/readable-md/annotations/<safe-slug>--<fnv1a8>.annotations.md` (`.obsidian` & `.obsidian-mobile` safe) keeps the vault tree clean and prevents write failures.
- **Resolution / Reuse Rule**:
  1. **Hard Zero-Mutation Guard**: `AnnotationStorageService` MUST assert `targetPath !== notePath` and never invoke `vault.modify`/`vault.process`/`editor.replaceRange` on `<note>.md`.
  2. **Sidecar-First & Automatic Fallback**: Default `annotationStorageMode: "sidecar-first"` writes `<note-dir>/<note-basename>.annotations.md`; if BOTH dual sentinels (`00_最近更新.md` AND `00_目录总览.md`) exist at vault root, or user selects `"plugin-dir"`, or write throws `EACCES`/`EROFS`, route cleanly to `<configDir>/plugins/readable-md/annotations/<safe-slug>--<fnv1a8>.annotations.md`.
  3. **Self-Annotation Guard & Auto-Cleanup**: Block all UI, storage, `editor-menu`, and command entrypoints on `*.annotations.md` (`isAnnotationSidecarPath()`), and physically delete the sidecar file whenever `items.length === 0`.
- **Verification Evidence**: Phase 5 Design Gate (`#89`, commit `a8cb080`), Release Gate (`#103`), `src/annotation/storage.ts`, `tests/annotation-storage-workflow.test.ts` (`6/6` PASS), `QC-16A-DESKTOP-DARK-MIRROR` & `QC-16A-SIDECAR-SELF-GUARD` (`noteWrites=0`).

---

### `D-011` — Zero-Interference Pure Reading Default with Explicit「审阅批注模式」Toggle & Binding UI Seam Locks (`ANN-1`–`ANN-3`)

- **ID**: `D-011`
- **Phase**: Phase 5 (`A3`–`A4`) — Design Gate Approval (`#88`–`#89`)
- **Context**: Always-on text-selection popups interfere with normal `Ctrl+C` copy/reading workflows, collide with CM6 Live Preview editing, conflict with `M1` Mermaid click-to-zoom, and risk breaking 4K symmetrical breakout when a side drawer opens.
- **Root Cause / Rationale**: Defaulting `reviewAnnotationMode = false` in memory (never persisted to `data.json`) preserves zero-friction pure reading (`Subtraction Over Addition`), while a discreet top-right leaf micro-pill (`✎ 批注` / `✎ 批注 (N)`) and explicit Review Mode toggle give one-click access to Reading View 6-intent bubbles, Mermaid node annotation, and the collapsible `320px` drawer. CM6 Live Preview stays 100% bubble-free via `editor-menu` + 5 commands -> `QuickAnnotationModal`.
- **Resolution / Reuse Rule**:
  1. **Zero-Popup Default & Non-Polluting Markers**: When `reviewAnnotationMode === false`, produce `0` selection popups and hide inline markers (when drawer is also closed). Table cell markers use CSS classes + `::after` only (`0` text pollution in `extractCellVisibleText()`, `T6`, `T7`).
  2. **Drawer + Breakout Coexistence & In-Pane Z-Index `< 10`**: Mount `.rmd-ann-pill` (`z: 7`), `.rmd-ann-drawer--overlay` (`z: 8`), and `.rmd-ann-bubble`/`.rmd-ann-popover` (`z: 9`) inside `.markdown-reading-view` (`>= 900px` `320px` flex sibling triggering `BreakoutLayoutManager.refreshLeaf(previewEl)`; `< 900px` `min(320px, 92%)` overlay).
  3. **Binding Implementation Seam Locks (`ANN-1`, `ANN-2`, `ANN-3`)**:
     - **`ANN-1` (`WideMediaPipeline` Exact-Arity Safety)**: Do **NOT** pass a 3rd `ev` arg to `onZoomSvg` (preserves unmodified `tests/wide-media.test.ts:117` 2-arg expectation). Add optional `onInterceptSvgClick?: (svg: SVGSVGElement, title: string, ev?: Event) => boolean` in `WideMediaPipelineOptions` checked before `onZoomSvg(boundSvg, title)` and included in Reading View SVG listener gating.
     - **`ANN-2` (0-Based Obsidian Line APIs -> 1-Indexed `L<start>-L<end>`)**: Both `ctx.getSectionInfo(el)` and `editor.getCursor("from"|"to")` are 0-based; convert at the boundary (`data-rmd-line-start = String(sec.lineStart + 1)`, `data-rmd-line-end = String(sec.lineEnd + 1)`; in CM6 `lineStart = from.line + 1`, `lineEnd = (to.ch === 0 && to.line > from.line) ? to.line : to.line + 1`).
     - **`ANN-3` (`.markdown-reading-view` Containing Block & 1-Click Drawer/Review Toggle)**: Stamp `.rmd-ann-host { position: relative; }` on `.markdown-reading-view` (defaults to `position: static`) so absolute pill/bubble/overlay never escape over `.view-header` or split panes; include a drawer-toggle segment on `.rmd-ann-pill` when `N > 0 || reviewMode` AND a Review Mode toggle chip inside `.rmd-ann-drawer-header`.
- **Verification Evidence**: Phase 5 Design Gate (`#89`, commit `a8cb080`), Release Gate (`#103`), `src/annotation/{reading-annotator,annotation-drawer,quick-annotation-modal,controller}.ts`, `src/prose/wide-media.ts`, `tests/wide-media.test.ts` (`3/3` PASS), Playwright `QC-15`–`QC-16` (`11/11` PASS, `0px` center-axis drift).

---

### `D-012` — Lossless Single-Round AI-Friendly Markdown Annotation Protocol & Fence-Aware Codec (`ANN-4`)

- **ID**: `D-012`
- **Phase**: Phase 5 (`A1`) — Design Gate Approval (`#88`–`#89`)
- **Context**: Annotations must be directly consumable by AI coding/writing agents in a single pass (without JSON sidecars, multi-user thread noise, or fragile HTML comments) while supporting deterministic lossless round-trip serialization/parsing even when quotes or comments contain `---`, code fences, blockquotes, or middots.
- **Root Cause / Rationale**: A clean canonical Markdown format (`## N. [INTENT · 中文] L<start>-L<end> · §Heading > Subheading · 表格(...) / Mermaid(...)`) sorted top-to-bottom by `lineStart` maximizes LLM localization accuracy while staying human-editable.
- **Resolution / Reuse Rule**:
  1. **Fence-Aware Item Parsing**: Never split items on `---`. Match `^## (\d+)\. \[(MODIFY|ADD|DELETE|ELABORATE|RESTRUCTURE|QUESTION)\s*·\s*[^\]]+\]\s*(.*)$` strictly outside CommonMark code fences (`char === fenceChar && len >= fenceLen` close rule).
  2. **Binding Implementation Seam Lock (`ANN-4` — Bijective Escaping & Empty-Quote Safety)**: Always emit at least one `>` quote line (even when `quote === ""` -> `>`) before the blank separator line so a `comment` starting with `> ` on line 1 never shifts into `quote`; escape `\` and `` ` `` inside backtick-delimited header fields (`tableRowLabel`, `tableColHeader`, `mermaidNodeLabel`, `notePath`); and apply bijective `^(\\*)(## )` escaping outside code fences for 100% lossless round-trip.
  3. **Canonical Anchoring**: Use `SectionHierarchyTracker` (skipping YAML frontmatter & code fences) and match source pipe-table rows by `rowLabel` + `selectedText` inside `[blockLineStart..blockLineEnd]` so `T6`-sorted tables still anchor accurately.
- **Verification Evidence**: Phase 5 Design Gate (`#89`, commit `a8cb080`), Release Gate (`#103`), `src/annotation/{markdown-codec,anchor-resolver}.ts`, `tests/annotation-codec-anchor.test.ts` (`7/7` PASS).

---

### `D-013` — Six-Phase Dual-Metric Release Payload Ratchet (`< 50 KB` Gzip L9 & `< 172 KB` Raw UTF-8)

- **ID**: `D-013`
- **Phase**: Phase 5 (`A1`–`A4`) — Design Gate Approval (`#88`–`#89`), amended via Architecture Ruling (`#96`, supersedes `D-008` ceiling)
- **Context**: After Phase 4 (`T7`), the combined release payload stood at `112,233 B` raw UTF-8 / `31,132 B` Gzip L9 (`99.6%` of `D-008`'s `112,640 B` raw ceiling). With the full 6-phase zero-dependency AI Annotation Suite (`markdown-codec`, `anchor-resolver`, `storage`, `reading-annotator`, `annotation-drawer`, `quick-annotation-modal`, `controller`, Group 4 Chinese Settings, and Light/Dark/E-Ink `L-049`/Print CSS) compacted to factory closures and 121-line Section 9 CSS, the real 6-phase production build measures `166,509 B` (`162.6 KB`) raw UTF-8 and `48,159 B` (`47.0 KB`) Gzip L9 (`0` runtime deps).
- **Root Cause / Rationale**: Per `D-008` precedent (`#40`, `#63`), forcing `-19 KB` out of already-compacted first-party modules would require destructive code-golf or weakening `ANN-1`–`ANN-4` safety invariants. Setting the dual ratchet to `< 51,200 B` (`< 50 KB`) Gzip L9 and `< 176,128 B` (`< 172 KB`) raw UTF-8 preserves ~`9.6 KB` raw / `3.0 KB` gz headroom while keeping the entire 6-phase plugin ultra-lightweight (`0` runtime npm dependencies, `esbuild --target=es2018`, `charset: "utf8"`, CSS minified with `target: "chrome85"`).
- **Resolution / Reuse Rule**: Enforce **both** ceilings in `esbuild.config.mjs`, `src/constants.ts`, `tests/compat-ratchet.test.ts` (Check 7), and `.agents/rules/runtime-compat-and-redlines.md`: combined `manifest.json + main.js + styles.css` MUST stay **`< 176,128 B` (`172 KB`) raw UTF-8** AND **`< 51,200 B` (`50 KB`) Gzip L9**, with `0` runtime `dependencies`.
- **Verification Evidence**: Phase 5 Design Gate (`#89`), Architecture Ruling (`#96`), Release Gate (`#103`), `esbuild.config.mjs`, `src/constants.ts`, `tests/compat-ratchet.test.ts` (`7/7` PASS), Phase 5 build (`166,509 B` raw / `48,159 B` gz).

---

## (B) Pitfalls, Obstacles & Lessons Learned (`L-001+`)

*Entries are appended chronologically as real obstacles, regressions, or architectural seam hazards are caught and resolved during MISSION I and MISSION II.*

| ID | Phase | Context | Root Cause / Rationale | Resolution / Reuse Rule | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`L-001`** | MISSION I — Gate 0 | 4K fullscreen modal anti-overstretch width initially drafted with CSS `clamp(960px, val, 94vw)`. | Per W3C CSS Values 4, `clamp(MIN, VAL, MAX)` evaluates as `max(MIN, min(VAL, MAX))`. Whenever `94vw < 960px` (e.g. `390px` mobile or `768px` Boox Nova3 Color Portrait), `MIN` wins over `MAX`, forcing `960px` width and overflowing narrow viewports. | Always place `min(94vw, ...)` on the **outside**: `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` with `--rmd-modal-target-w: ${totalIdealPx + 64}px`. Guarantees `<= 94vw` on narrow screens and shrink-wrap anti-overstretch on 4K. | Gate 0 review (`#18` Seam Lock #1), `docs/DESIGN.md` §5.4, Phase 3 modal tests & `QC-08`/`QC-13`. |
| **`L-002`** | MISSION I — Gate 0 | Reading View table wrapper resize transitions, sticky `thead th`, and top-right T6 hover pill (`top: -13px`). | Default Obsidian/theme `overflow-x: auto` on table containers breaks `position: sticky` on `thead th` inside non-overflowing tables (`P-03`) and clips the `top: -13px` hover pill (`QC-07`); re-parenting DOM nodes on resize causes layout thrash. | Build a stateless 2-layer host once (`div.el-table.rmd-table-host` > `div.rmd-table-scroll` > `table.rmd-sized`) so `ResizeObserver` switches `.rmd-scroll-none` / `.rmd-scroll-x` / `.rmd-scroll-2d` via O(1) class toggles. Enforce `.rmd-table-host { position: relative; overflow: visible !important; margin-top: 16px; }` and `table.rmd-sized { display: table; overflow: visible; }`. | Gate 0 review (`#18` Seam Lock #2), `docs/DESIGN.md` §5, Phase 1 Reading View pipeline & `QC-01`/`QC-07`. |
| **`L-003`** | MISSION I — Gate 0 | Vertical sticky 2D scroll container (`max-height: 75vh`) vs. CM6 Live Preview table editing. | Applying `.rmd-scroll-2d` (`max-height: 75vh`) to Live Preview `.cm-table-widget` / `.table-wrapper` clips Obsidian's `.table-row-btn` `+` add-row bar and fights CodeMirror 6 cursor `scrollIntoView`. | Scope `.rmd-scroll-2d` (`max-height: 75vh`) strictly to **Reading View & Fullscreen Modal**; never clamp Live Preview `.cm-table-widget` vertically. Follow the deterministic `stickyHeaderMode` truth table (`off` / `smart` / `always`). | Gate 0 review (`#18` Seam Lock #3), `docs/02_upstream_research_and_contracts.md`, Phase 1 CM6 pipeline & `QC-02`. |
| **`L-004`** | MISSION I — Gate 0 | Settings UI `maxBreakoutWidthPx` (`960–3200px` + `0` "无上限") using an HTML range slider. | Native `<input type="range" min="960" max="3200">` cannot emit `0` ("无上限"), making the unbounded breakout option unreachable via slider alone. | Pair the `960–3200` range slider in `src/settings.ts` with an explicit companion `无上限` (`0`) toggle/button, and support `null` (empty / 继承全库), `0` (无上限), and `960–3200` in `deviceMaxBreakoutWidthPx`. | Gate 0 review (`#18` Seam Lock #4), `docs/DESIGN.md` §5.5, Phase 3 `src/settings.ts` & `QC-10`. |
| **`L-005`** | MISSION I — Gate 0 | Auto-detecting E-Ink hardware (`einkHighContrastMode: "auto"`) across 4K desktops, LCD tablets, and Boox devices. | Relying on `prefers-reduced-motion: reduce` alone causes false positives on desktops/tablets where users enable OS reduced-motion accessibility settings, unexpectedly forcing monochrome E-Ink styling. | Match explicit E-Ink vendor UA tokens (`Onyx\|BOOX\|Nova\d*\|MaxLumi\|NoteAir\|TabUltra\|Palma\|GoColor\|Poke\d*\|Kindle\|Kobo\|Supernote\|Bigme\|Hisense\|Meebook`) OR `matchMedia("(monochrome)").matches` — never `prefers-reduced-motion` alone. | Gate 0 review (`#18` Seam Lock #5), Phase 2 `detectEinkDevice()` Vitest suite & `QC-09`. |
| **`L-006`** | MISSION I — Gate 0 | Protecting Boox Nova3 Color (Android 10 / Chromium `85.0.4178.0`) and `< 35 KB` bundle ceiling from silent JS/CSS regressions. | Chromium 85 silently drops modern CSS (`@layer`, `:has()`, `:is()`, `:where()`, `light-dark()`, `inset:`, `overflow-x: clip`) and lacks ES2020+ runtime APIs (`replaceChildren`, `.at()`, `Object.hasOwn`, `replaceAll`, `scrollTo({behavior:"instant"})`); manual review alone misses regressions. | Enforce an automated Phase 0 `compat-ratchet.test.ts` gate asserting: `acorn` (`ecmaVersion: 2018`) parse of built `main.js`, zero banned ES2020+ runtime APIs, zero unguarded `loadLocalStorage`/`saveLocalStorage` outside `device-storage.ts`, zero banned Chromium 85 CSS tokens (incl. `100vw`, `container-type`), `0` runtime npm `dependencies`, and `manifest.json + main.js + styles.css < 35840` bytes. | Gate 0 review (`#18` Seam Lock #6), Phase 0 `tests/compat-ratchet.test.ts` & CI/local build gate. |
| **`L-007`** | MISSION I — Final Gate (Nuance A) | Resolving `deviceMaxBreakoutWidthPx === 0` (`无上限`) vs `null` (`继承全库`) and computing `marginLeftPx = -deltaPx`. | Using truthy fallback `deviceMax \|\| vaultMax` treats `0` as falsy and silently drops the local `无上限` override; negating `0` produces JS `-0` which fails `Object.is` assertions and serializes inconsistently. | Resolve local cap strictly via `deviceMax !== null ? deviceMax : vaultMax`, and compute `marginLeftPx = deltaPx === 0 ? 0 : -deltaPx`. | Final Gate (`#23`/`#24`), `src/storage/settings-schema.ts`, `src/table/breakout-math.ts`, `tests/device-storage.test.ts`, `tests/breakout.test.ts`. |
| **`L-008`** | MISSION I — Final Gate (Nuance B) | Extracting visible text / visual width from KaTeX cells containing `.katex-html` and `.katex-mathml`. | Obsidian's KaTeX renderer frequently sets `aria-hidden="true"` on `.katex-html` while keeping `.katex-mathml` for screen readers. Skipping `[aria-hidden="true"]` before branching on `.katex-html` drops formula width to `0`. | In `extractCellVisibleText()` / `measureCellVisualUnits()`, explicitly branch on `.katex-html` *before* skipping `[aria-hidden="true"]`, and always skip `.katex-mathml`. | Final Gate (`#23`/`#24`), `src/table/sizer.ts`, `tests/sizer.test.ts`, `QC-12`. |
| **`L-009`** | MISSION I — Final Gate (Nuance C) | Preventing `.katex-mathml`, `.cm-formatting`, and `.rmd-sort-icon` (`↑`/`↓`) from polluting Phase 3 sort keys or copied TSV. | Re-implementing `cell.textContent` extraction in Phase 3 `micro-actions.ts` would duplicate KaTeX formulas and capture injected sort-indicator glyphs into TSV exports. | Export `extractCellVisibleText()` from Phase 1 `src/table/sizer.ts` and reuse it in Phase 3 `src/table/micro-actions.ts` (explicitly skipping `.rmd-sort-icon`). | Final Gate (`#23`/`#24`), `src/table/sizer.ts`, `src/table/micro-actions.ts`, `tests/table-sort-tsv.test.ts`. |
| **`L-010`** | MISSION I — Final Gate (Nuance D) | Isolating Reading View table host styles from CM6 Live Preview `.cm-table-widget`. | Sharing `.rmd-table-host` across both views risks bleeding Reading View `margin-top: 16px`, `.rmd-scroll-2d`, and hover-pill positioning rules into CM6 Live Preview. | Stamp a distinct `.rmd-lp-table-host` class on CM6 `.cm-table-widget` so Reading View `.rmd-table-host` rules never bleed into Live Preview. | Final Gate (`#23`/`#24`), `src/table/live-preview-pipeline.ts`, `styles/styles.css`, `tests/live-preview-safety.test.ts`, `QC-02`. |
| **`L-011`** | MISSION I — Final Gate (Nuance E) | Pasting copied TSV from Markdown tables containing escaped pipes (`\|`) or multi-line cells into Excel / Google Sheets. | Raw Markdown `\|` leaks backslashes into spreadsheet cells, while uncollapsed `\r`, `\n`, or `\t` characters split a single table cell across unintended spreadsheet rows/columns. | In `serializeTableToTsv()`, unescape `\|` -> `|` and collapse embedded `[\r\n\t]+` sequences to single spaces. | Final Gate (`#23`/`#24`), `src/table/micro-actions.ts`, `tests/table-sort-tsv.test.ts`. |
| **`L-012`** | MISSION I — Final Gate (Guardrail 1) | Preventing stale or missing `main.js`/`styles.css` during standalone `npm test`. | Running `npm test` without a fresh build can cause `tests/compat-ratchet.test.ts` to audit missing or stale artifacts, producing false positives or false negatives. | Wire `"pretest": "npm run build"` in `package.json` (or an explicit `beforeAll` build check in `tests/compat-ratchet.test.ts`) so `npm test` always audits freshly compiled artifacts. | Final Gate (`#24` Guardrail 1), Phase 0 `package.json`, `tests/compat-ratchet.test.ts`. |
| **`L-013`** | MISSION I — Final Gate (Guardrail 2) | Avoiding cross-phase `package.json` edit conflicts when adding Playwright visual checks across Phases 0–3. | Having `qa-visual` edit `package.json` in Phases 1–3 risks file-lock collisions with core/toolchain changes. | Point `package.json` `"test:visual"` at a single `qa-visual`-owned cumulative entry script (`node tests/visual/run-visual.mjs`) that imports Phase 0 -> 1 -> 2 -> 3 visual suites progressively. | Final Gate (`#24` Guardrail 2), Phase 0 `package.json`, `tests/visual/run-visual.mjs`. |
| **`L-014`** | MISSION II — Phase 0 | Running Vitest suites that import runtime classes from `"obsidian"` (e.g. `MarkdownView`, `Plugin`) under `obsidian@1.16.0`. | `obsidian@1.16.0` ships `.d.ts` type definitions only (no JS entry file), causing Vite's `vite:import-analysis` to fail resolving `import "obsidian"` even when `vi.mock("obsidian")` is used. | Maintain a shared lightweight runtime stub at `tests/mocks/obsidian.ts` and alias `obsidian` to it in `vitest.config.ts` (`resolve.alias`). Reuse across Phases 0–3. | Phase 0 Gate (`#32`–`#35`), `vitest.config.ts`, `tests/mocks/obsidian.ts`, `npm test` (`14/14` PASS). |
| **`L-015`** | MISSION II — Phase 0 | Detecting `SecurityError`-blocked `window.localStorage` during `DeviceStorageAdapter` initialization. | Without an upfront probe on the fallback adapter, a blocked `window.localStorage` only fails lazily on the first read/write instead of immediately reporting `backend: "memory-fallback"`. | Perform a read-only `storage.getItem(scopedKey)` probe during `createDeviceStorageAdapter()` init so blocked storage falls back to `memory-fallback` immediately and deterministically. | Phase 0 Gate (`#33`–`#35`), `src/storage/device-storage.ts`, `tests/device-storage.test.ts` (`7/7` PASS). |
| **`L-016`** | MISSION II — Phase 1 | Scheduling `requestAnimationFrame` in `breakout.ts`, `freeze-scroll.ts`, `reading-pipeline.ts`, and `live-preview-pipeline.ts` under synchronous test stubs. | Assigning `rafId = scheduleRaf(() => { rafId = null; ... })` leaks a stale non-null handle if `requestAnimationFrame` executes the callback synchronously before returning, blocking subsequent frames. | Use a `firedSync` boolean guard around `scheduleRaf(...)` and only assign `rafId` if `!firedSync`. | Phase 1 Gate (`#38`, `#50`), `src/table/{breakout,freeze-scroll,reading-pipeline,live-preview-pipeline}.ts`, Vitest `41/41` PASS. |
| **`L-017`** | MISSION II — Phase 1 | Minifying `styles/styles.css` with `esbuild.transform(..., { loader: "css", minify: true })`. | Without `target: "chrome85"`, `esbuild` CSS minification silently collapses `top: 0; right: 0; bottom: 0; left: 0;` into `inset: 0`, which Chromium `85.0.4178.0` (Boox Nova3 Color) silently drops and Check 4 bans. | Always pass `target: "chrome85"` to the **CSS** `esbuild.transform` while keeping `target: "es2018"` on the **JS** `esbuild.build` (so `??=` is lowered for Chromium 85). | Phase 1 Gate (`#40`, `#45`, `#50`), `esbuild.config.mjs`, `tests/compat-ratchet.test.ts` Check 4 (`0` `inset:`). |
| **`L-018`** | MISSION II — Phase 1 | `.rmd-scroll-none.rmd-sticky-head thead th { top: 0; }` inside `.markdown-preview-view`. | `.markdown-preview-view` carries `28–32px` top padding (`--file-margins-top`), so `top: 0` pins sticky `thead th` below `.view-header` and lets scrolled `tbody` rows peek above the header. | Have `BreakoutLayoutManager` read `paddingTop` on Reading View `paneEl`, write `--rmd-pane-pad-top: ${padTop}px` (removed on teardown), and set `.rmd-scroll-none.rmd-sticky-head table.rmd-sized thead th { top: calc(-1 * var(--rmd-pane-pad-top, 0px)); }` while keeping `.rmd-scroll-2d thead th { top: 0; }`. | Phase 1 Gate (`#41`, `#44`, `#45`, `#46`, `#50`), `phase1-4k-single-2400.png` flush sticky header verification. |
| **`L-019`** | MISSION II — Phase 1 (`BD-P1-01`) | Typing 40+ characters into a focused CM6 Live Preview `.rmd-col-compact` cell (`QC-02`). | Even with `:focus-within` freezing JS inline style writes, `.rmd-col-compact { white-space: nowrap }` forced `table-layout: auto` to expand col 0 by `+411.27 px` on keystrokes, shifting sibling columns and CM6 handles. | On `focusin` inside `.cm-table-widget.rmd-lp-table-host`, snapshot rendered pixel widths (`table` + first-row cells when `> 0`) and add `.rmd-lp-editing` (`table-layout: fixed !important; white-space: normal !important; overflow-wrap: anywhere;`); clear on `focusout` rAF and recalculate cleanly. | Phase 1 Gate (`#47`–`#50`), `qc-02-lp-gutter-focused.png` (`maxRenderedJitterPx = 0.00 px`), `tests/live-preview-safety.test.ts`. |
| **`L-020`** | MISSION II — Phase 2 | Asserting CSS `1.5px` E-Ink `td` border widths via `getComputedStyle()` in Playwright at `deviceScaleFactor: 1`. | At `deviceScaleFactor: 1`, Chromium/Blink snaps `1.5px` borders down to `1px` in `getComputedStyle()` (while `1.5x`/`2x` DPR renders `1.5px` crisply and `2px` sticky seams resolve at `2px`). | Do not misread DPR=1 `1px` snapping as a missing `1.5px` CSS rule; assert source/built CSS declarations + `>= 1px` solid `#000000` on DPR=1 and `2px` on sticky seams. | Phase 2 Gate (`#55`, `#56`), `tests/visual/phase2-visual.mjs`, `qc-09-eink-table.png`. |
| **`L-021`** | MISSION II — Phase 3 (`QC-07`) | Hovering `[⤢ \| TSV]` pill (`.rmd-hover-actions`, `height: 26px`) over a dense table with `padding-top: 9px` + `1px` border on the rightmost `<th>` (`覆盖率`). | At `top: -13px`, the pill's bottom extended `+13px` into the header cell (`> 10px`), colliding with `覆盖率` text glyphs by `3.0px` (same on coarse `top: -18px; height: 36px`). | Raise `.rmd-table-host { margin-top: 24px; }` and anchor `.rmd-hover-actions` at `top: -21px; right: 6px; height: 26px;` (coarse `top: -28px; height: 36px;`). Retains `5px`/`8px` host overlap so `:hover` has zero dead gap while giving `5.0px` clean air clearance above header glyphs. | Phase 3 Gate (`#61`–`#63`, `#66`, `#67`), `qc-07-hover-pill-active.png` (`pillBottom=427.5px < glyphTop=432.5px`, `hasOverlap=false`). |
| **`L-022`** | Phase 4 (`T7` / `QC-14`) | Stacking sticky `thead th` headers (`z-index: 2`), pinned corner `th[0].rmd-sticky-col` (`z-index: 3`), and coarse-pointer hit zones across Reading View & CM6 Live Preview external overlays. | Elevating an entire resizing `th` cell to `z-index: 6` under `.rmd-sticky-head` bleeds horizontally scrolled headers over pinned `th[0]` (`z-index: 3`) and `.rmd-hover-actions` (`z-index: 5`); applying `@media (pointer: coarse)` `width: 20px; left: -10px` globally shifts LP external overlay handles `+4px` off-axis. | Keep `th` at sticky `z-index: 2` (`T7-B`), anchor seam `i` on `th[i+1]` (`left: -6px`) + seam `0` on `th[0].rmd-sticky-col` (`right: -6px`, `syncStickySeamAnchor`) with `.rmd-col-resizer { z-index: 6; }`, and scope coarse `20px` hit-zone CSS strictly to `th > .rmd-col-resizer` (`T7-C`). | Phase 4 Gates (`#74`, `#82`), `tests/visual/phase4-visual.mjs` (`th3Z="2"`, `qc-14-sticky-col0-sync.png`, `qc-14-lp-external-overlay.png`). |
| **`L-023`** | Phase 5 (`A3` / `QC-15C`) | Clicking a Mermaid `<g class="node">` in Reading View Review Mode immediately closed the newly opened 6-intent Mermaid annotation bubble ~40ms later. | `mouseup` on the SVG bubbled to `previewEl` where `onSel` scheduled a `40ms` debounce timer (`selTimer`); the subsequent `click` opened `.rmd-ann-bubble` via `handleMermaidClick` (`< 1ms`), and then `selTimer` fired with `sel.isCollapsed === true` and called `closeBubble()`. | Add `.block-language-mermaid svg` to `UI_SEL` so `onSel` ignores clicks inside Mermaid SVGs, and explicitly `window.clearTimeout(selTimer)` at the top of `handleMermaidClick()`. | Phase 5 QA & Release Gate (`#99`, `#100`, `#102`, `#103`), `src/annotation/reading-annotator.ts`, `qc-15-mermaid-node-bubble.png`. |
| **`L-024`** | Phase 6 (`M1+` / `QC-17`) | Built-in Obsidian `v1.5–v1.16.x` Mermaid blocks missed breakout, `[ ⤢ ]` fullscreen hover pill, and Review Mode anchoring; naive `querySelector(".mermaid svg, svg")` also hijacked Obsidian's `24×24` Lucide `.svg-icon` buttons (`BD-P6-01`). | Real Obsidian built-in Mermaid renders `div.el-pre > div.mermaid` asynchronously in Reading View (swapping from `pre.language-mermaid` which contains `.copy-code-button > svg.svg-icon`) and `.cm-embed-block.cm-lang-mermaid > div.mermaid` with `.edit-block-button > svg.svg-icon` in CM6 Live Preview rather than synthetic `.block-language-mermaid`; `querySelector("A, B, svg")` returns the first match in document tree order, hijacking `.svg-icon`, and bare `closest(".cm-embed-block")` collapses multiple Mermaid blocks inside transcluded `![[note]]` (`.markdown-embed`). | Support `.block-language-mermaid, .mermaid, pre.language-mermaid, .cm-embed-block.cm-lang-mermaid` with scoped async `MutationObserver`s (RV `targetEl` + LP `proseEl`), isolate `.cm-embed-block:not(.markdown-embed)`, and in `findMermaidSvg()` prioritize `.mermaid svg, .block-language-mermaid svg` while filtering `.svg-icon` / `.edit-block-button` / `.copy-code-button` / `.rmd-hover-actions`. Mount table-parity `[ ⤢ ]` pill (`top: -21px; right: 6px` RV, `top: 6px; right: 42px` LP clearing `.edit-block-button`, `stopPropagation()` preventing CM6 edit mode; also active on nested `.callout .mermaid` without breakout), and upgrade `DiagramZoomModal` to `15%–600%` cursor-centered wheel zoom + `[ 1:1 ]` + explicit `px` SVG dimensions preserving `<foreignObject>` & internal `<style>`. | Phase 6 Gates (`#110`–`#116`), `src/prose/{wide-media,diagram-zoom-modal}.ts`, `src/annotation/reading-annotator.ts`, `tests/wide-media.test.ts` (`7/7`), `tests/visual/phase6-mermaid-visual.mjs` (`10/10` `QC-17` PASS). |
