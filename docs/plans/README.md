# Obsidian Readable MD — Master Implementation Plan Index & 100% Requirement Traceability Matrix

> **Index Path**: `docs/plans/README.md`  
> **Project**: `obsidian-readable-md` (`readable-md` — **Readable MD — Smart Tables & Prose**)  
> **Canonical Specs**: [01_obsidian_readable_md_architecture_and_design.md](../01_obsidian_readable_md_architecture_and_design.md) · [02_upstream_research_and_contracts.md](../02_upstream_research_and_contracts.md) · [DESIGN.md](../DESIGN.md) · [DECISIONS_AND_LESSONS.md](../DECISIONS_AND_LESSONS.md)  
> **3-Tier Agent Context**: [AGENTS.md](../../AGENTS.md) · [.agents/rules/runtime-compat-and-redlines.md](../../.agents/rules/runtime-compat-and-redlines.md) · [.agents/rules/obsidian-dom-and-ui-charter.md](../../.agents/rules/obsidian-dom-and-ui-charter.md)

---

## 1. Six-Phase Delivery DAG & Intra-Phase Parallel Lanes

Phases execute **strictly serially** (`Phase 0 -> Phase 1 -> Phase 2 -> Phase 3 -> Phase 4 -> Phase 5`), with an atomic `@architect` gate + `@ops-scribe` `git commit` between phases. **Inside each phase**, workers fan out across three strictly non-overlapping lanes (**Core/Engine ["Backend"]** vs **Pipelines/UI-CSS ["Frontend"]** vs **QA/Visual**):

```mermaid
flowchart TD
    subgraph P0["Phase 0: Foundation & Compat Ratchet (phase-0-foundation.md)"]
        P0A["Wave 0A (core-engineer): Toolchain + src/types.ts + src/constants.ts (FROZEN)"]
        P0B1["0B-1 core-engineer: storage + main.ts + install-to-vault.sh"]
        P0B2["0B-2 ui-engineer: styles/styles.css (Tokens + Seam #1/#2 anchors)"]
        P0B3["0B-3 qa-visual: compat-ratchet + device-storage + Playwright 9-VP harness"]
        P0A --> P0B1 & P0B2 & P0B3
    end

    subgraph P1["Phase 1: Core Smart Tables T1-T5 (phase-1-core-tables.md)"]
        P1A1["1A/1B core-engineer: sizer + breakout-math + breakout + freeze-scroll + unit tests"]
        P1A2["1A/1B ui-engineer: reading/live-preview pipelines + settings shell + CSS Sec 2/3/5/8"]
        P1C["1C qa-visual: live-preview-safety + QC-01..06, QC-11..13 (4K breakout/split)"]
        P1A1 & P1A2 --> P1C
    end

    subgraph P2["Phase 2: Global Prose M1-M4/M6 & E-Ink (phase-2-readability-eink.md)"]
        P2A1["2A core-engineer: readability-flags + wide-media + eink/wide-media tests"]
        P2A2["2A/2B ui-engineer: diagram-zoom-modal + CSS Sec 4/6/7 + settings/commands"]
        P2C["2C qa-visual: QC-09 E-Ink + Mermaid breakout/modal + clipboard 0-space"]
        P2A1 & P2A2 --> P2C
    end

    subgraph P3["Phase 3: Micro-Interactions T6/M5 & Release Polish (phase-3-micro-interactions.md)"]
        P3A1["3A core-engineer: micro-actions (sort/TSV) + properties-compact + tests"]
        P3A2["3A/3B ui-engineer: fullscreen-modal + T6 hover pill + full 3+18 settings + README"]
        P3C["3C qa-visual: Full 9-VP + QC-01..13 Release Gate + Final D-008 Ratchet"]
        P3A1 & P3A2 --> P3C
    end

    subgraph P4["Phase 4: Manual Header Column Splitter T7 (phase-4-manual-column-resize.md)"]
        P4A1["4A-1 core-eng-t7: types/constants/schema + column-resizer (math+controller) + unit tests"]
        P4A2["4A-2/4B ui-eng-t7: CSS + reading/modal/LP pipelines + freeze-scroll + settings Row #11"]
        P4C["4C qa-vis-t7: Playwright QC-14 (0px coupling + sticky sync + LP overlay) + QC-01..13"]
        P4A1 & P4A2 --> P4C
    end

    subgraph P5["Phase 5: AI-Friendly Sidecar Annotation Suite A1-A4 (phase-5-ai-annotations.md)"]
        P5A1["5A-1 core-eng-ann: 22-key schema + D-013 ratchet + markdown-codec + anchor-resolver + storage + 2 Vitest suites"]
        P5A2["5A-2/5B ui-eng-ann: CSS Sec 9 + reading-annotator + annotation-drawer + quick-modal + controller + wide-media + settings Group 4"]
        P5C["5C qa-vis-ann: Playwright QC-15..16 (0-popup default, 6-intent bubble, Mermaid node, drawer+breakout, E-Ink/Print) + QC-01..14"]
        P5A1 & P5A2 --> P5C
    end

    P0B1 & P0B2 & P0B3 -->|"Gate 0 Commit\n(src/types.ts + compat ratchet + harness)"| P1
    P1C -->|"Gate 1 Commit\n(extractCellVisibleText + BreakoutLayoutManager)"| P2
    P2C -->|"Gate 2 Commit\n(E-Ink isolation + ReadabilityFlags)"| P3
    P3C -->|"Gate 3 Commit\n(v1.0 release T1-T6 + M1-M6)"| P4
    P4C -->|"Gate 4 Commit\n(T7 zero-coupling column splitter)"| P5
```

### MISSION II Swarm Coordination & File-Lock Rules
1. **Exclusive File Ownership**: Workers MUST strictly honor the Phase-specific Exclusive File Ownership Lock Table inside `phase-0`–`phase-3`. Two workers NEVER edit the same file concurrently.
2. **Interface Freeze Discipline**: `src/types.ts` and `src/constants.ts` freeze in Wave 0A. Any later contract extension requires an explicit `@architect` approval post on the board before modifying `src/types.ts`.
3. **Peer-to-Peer Board Handoffs**:
   - `core-engineer` -> `@ui-engineer` once phase core primitives & unit tests pass.
   - `ui-engineer` -> `@qa-visual` once pipelines/CSS/UI build cleanly (`npm run typecheck && npm run build`).
   - `qa-visual` -> `@architect` once all unit tests, `compat-ratchet.test.ts`, and dense zoomed Playwright crops pass with zero visual defects.
   - `@architect` -> `@ops-scribe` upon phase sign-off -> `@ops-scribe` updates the phase Execution Record Ledger, `docs/DECISIONS_AND_LESSONS.md`, and this Status Ledger, then performs the single atomic `git commit` (and `git push` at milestone boundaries).

---

## 2. Phase Implementation Plans Directory

| Phase | Plan Document | Primary Scope | Key Cross-Phase Outputs Frozen |
| :---: | :--- | :--- | :--- |
| **Phase 0** | [phase-0-foundation.md](./phase-0-foundation.md) | ES2018 toolchain, `obsidian@1.16.0` + `minAppVersion: "1.5.0"`, `src/types.ts`, `src/constants.ts`, `DeviceStorageAdapter`, `compat-ratchet.test.ts`, `install-to-vault.sh`, base CSS tokens, 9-VP Playwright harness | `src/types.ts`, `DeviceStorageAdapter`, 7-check `compat-ratchet.test.ts`, `tests/visual/` harness |
| **Phase 1** | [phase-1-core-tables.md](./phase-1-core-tables.md) | `T1`–`T5` CJK `P85` sizer, 4K integer-pixel symmetrical breakout, 3-branch freeze & T5 shadows, Reading View 2-layer host + CM6 Live Preview lossless pipeline, Settings shell (`无上限` toggle), `@media print` & `.print` | `extractCellVisibleText()`, `getTableSizingResult()`, `BreakoutLayoutManager.registerTarget()`, `resolveFreezeViewportDecision()` |
| **Phase 2** | [phase-2-readability-eink.md](./phase-2-readability-eink.md) | `M1` Mermaid/SVG & wide code breakout + click-to-zoom modal, `M2` `@supports` CJK autospace/wrap, `M3` heading rhythm, `M4` full `notesync` E-Ink profile + `detectEinkDevice()` + commands, `M6` dual thin scrollbars | `ReadabilityFlagsManager`, `detectEinkDevice()`, `DiagramZoomModal`, E-Ink isolation proof |
| **Phase 3** | [phase-3-micro-interactions.md](./phase-3-micro-interactions.md) | `T6` pure-memory tri-state sort, clean TSV copy, Reading-View top-right `[⤢ \| TSV]` hover pill, Seam Lock #1 fullscreen 2D modal; `M5` Properties compacting; complete 3+18 Settings Tab; `QC-01`–`QC-13` full audit; `README.md` | Release-ready `D-008` bundle (`manifest.json` + `main.js` + `styles.css`), 100% `QC-01`–`QC-13` sign-off |
| **Phase 4** | [phase-4-manual-column-resize.md](./phase-4-manual-column-resize.md) | `T7` hover-revealed header column splitter, strict adjacent-pair conservation (`0.00 px` non-adjacent coupling under `table-layout: fixed`), narrowed-column safe wrapping, sticky `col 0` `--rmd-sticky-col-w` sync, `T6` sort release suppression, `dblclick` reset, Reading View + Modal + Redline-R3 CM6 LP external overlay, 19th synced key `enableManualColumnResize`, `QC-14` | `src/table/column-resizer.ts` (`computeAdjacentColumnResize`, `wasTableRecentlyResized`, LP external overlay), 19-key schema, `QC-14` visual/physics gate |
| **Phase 5** | [phase-5-ai-annotations.md](./phase-5-ai-annotations.md) | `A1`–`A4` AI-friendly single-user Markdown annotation & revision suite: lossless `<note>.annotations.md` codec + `SectionHierarchyTracker` + table/Mermaid anchoring (`D-012`), sidecar-first + `notesync-mirror`/`EACCES` plugin-dir fallback + self-annotation guard + auto-delete (`D-010`), explicit Review Mode OFF default + 6-intent bubble + Mermaid node intercept + collapsible in-leaf drawer (`D-011`), lossless CM6 `editor-menu`/commands `QuickAnnotationModal`, 22-key schema, `D-013` dual payload budget (`< 50 KB` gz / `< 172 KB` raw), `QC-15`–`QC-16` | `src/annotation/{markdown-codec,anchor-resolver,storage,reading-annotator,annotation-drawer,quick-annotation-modal,controller}.ts`, 22-key schema, `D-013` ratchet, `QC-15`–`QC-16` |

---

## 3. 100% Requirement Traceability Matrix

Every feature, redline, anti-feature, config key, `cssclass`, ADR, and Gate-0 Seam Lock maps end-to-end below:

### 3.1 Table Features (`T1`–`T7`), Global Prose Features (`M1`–`M6`) & AI Annotation Suite (`A1`–`A4`)

| Req ID | Requirement Summary (`docs/01`) | Phase | Source File(s) | Automated Test(s) | Visual Check (`QC`) |
| :---: | :--- | :---: | :--- | :--- | :---: |
| **`T1`** | CJK `1.85x` + Hangul, KaTeX `.katex-mathml` skip, `img`/`svg` width/8.2, `P85` 60-row 4-tier matrix, `18`-unit header wrap, `>=22` code lift, span fallback, 1-col `<=360px` cap | Phase 1 | `src/table/sizer.ts`, `src/table/reading-pipeline.ts`, `src/table/live-preview-pipeline.ts`, `styles/styles.css` | `tests/sizer.test.ts`, `tests/live-preview-safety.test.ts` | `QC-03`, `QC-04`, `QC-12`, `VP-MOBILE` |
| **`T2`** | 3-zone symmetrical breakout, 4K integer `deltaPx = Math.floor(...)`, `.cm-gutters` `R+16px`, `28px` gutter, `960–3200 + 0` cap, nested/print/cssclasses isolation | Phase 1 | `src/table/breakout-math.ts`, `src/table/breakout.ts`, `styles/styles.css` | `tests/breakout.test.ts` | `QC-02`, `QC-05`, `QC-11`, `QC-13` |
| **`T3`** | 3-branch sticky header & 2D freeze (`.rmd-scroll-none`/`-x`/`-2d`), `75vh` Reading-View-only, `<=220px` sticky col 1, `border-collapse: separate` | Phase 1 | `src/table/breakout-math.ts`, `src/table/freeze-scroll.ts`, `styles/styles.css` | `tests/freeze-scroll.test.ts` | `QC-01`, `QC-08` |
| **`T4`** | Full-table `tabular-nums` + single-decimal numeric/currency/unit auto right-align (no semver/IPv4/ISO-date false positives; respects explicit `:---:`) | Phase 1 | `src/table/sizer.ts`, `styles/styles.css` | `tests/sizer.test.ts` | `QC-12` |
| **`T5`** | Dynamic `12px` left/right overflow fade shadows on non-scrolling `.rmd-table-host`, desktop fine-pointer row hover, 6+ row `2.5%` zebra | Phase 1 | `src/table/freeze-scroll.ts`, `styles/styles.css` | `tests/freeze-scroll.test.ts` | `QC-06`, `QC-09` (E-Ink off), `QC-11` (Print off) |
| **`T6`** | Reading View pure-memory tri-state sort, clean TSV copy (`\|` unescape, no `.katex-mathml`/`.rmd-sort-icon`), top-right `[⤢ \| TSV]` hover pill, fullscreen 2D modal | Phase 3 | `src/table/micro-actions.ts`, `src/table/fullscreen-modal.ts`, `src/table/reading-pipeline.ts`, `styles/styles.css` | `tests/table-sort-tsv.test.ts` | `QC-07`, `QC-08`, `QC-13` |
| **`T7`** | Hover-revealed header seam holder (`opacity: 0` at rest), strict adjacent-pair conservation (`0.00 px` non-adjacent coupling), narrowed-column safe wrapping, sticky `col 0` sync, `T6` sort suppression, `dblclick` reset, Reading View + Modal + Redline-R3 external CM6 LP overlay | Phase 4 | `src/table/column-resizer.ts`, `src/table/reading-pipeline.ts`, `src/table/fullscreen-modal.ts`, `src/table/live-preview-pipeline.ts`, `src/table/freeze-scroll.ts`, `src/settings.ts`, `styles/styles.css` | `tests/column-resizer.test.ts`, `tests/live-preview-safety.test.ts` | `QC-14` |
| **`M1`** | Authentic Obsidian Mermaid (`div.el-pre > div.mermaid` async swap & CM6 `.cm-embed-block.cm-lang-mermaid`) & optional wide `<pre>` symmetrical breakout + table-parity `[ ⤢ ]` hover pill (RV, LP & nested Callout) + `15%–600%` cursor-centered `DiagramZoomModal` (`<foreignObject>` & `[ 1:1 ]`) | Phase 2 / 6 | `src/prose/wide-media.ts`, `src/prose/diagram-zoom-modal.ts`, `src/annotation/reading-annotator.ts`, `styles/styles.css` | `tests/wide-media.test.ts` (`7/7`) | `QC-17` (Phase 2 & 6 Playwright Mermaid RV/LP/Callout/Modal/Review) |
| **`M2`** | Zero-mutation `@supports (text-autospace: normal)` + `@supports (text-wrap: pretty/balance)` | Phase 2 | `src/prose/readability-flags.ts`, `styles/styles.css` | `tests/compat-ratchet.test.ts`, `tests/eink-isolation.test.ts` | Phase 2 Playwright clipboard 0-injected-space check |
| **`M3`** | `notesync` heading proximity rhythm (`1.7em`/`0.55em`, `1px` `h1`/`h2` rule, `scroll-margin-top: 24px`) | Phase 2 | `src/prose/readability-flags.ts`, `styles/styles.css` | `tests/eink-isolation.test.ts` | Phase 2 Playwright heading rhythm check |
| **`M4`** | Complete `notesync` E-Ink high-contrast profile (`#FFFFFF`/`#000000`/`#D6E8FF`, `2px`/`1.5px` borders, BOOX pastel Callouts, zero motion) + `localStorage` isolation + commands | Phase 2 | `src/prose/readability-flags.ts`, `src/storage/device-storage.ts`, `src/main.ts`, `styles/styles.css` | `tests/eink-isolation.test.ts`, `tests/device-storage.test.ts` | `QC-09`, `QC-10` |
| **`M5`** | Reading View `.metadata-container` progressive compact/collapse when count `> compactPropertiesThreshold` (respects manual user toggle) | Phase 3 | `src/prose/properties-compact.ts`, `src/main.ts` | `tests/properties-compact.test.ts` | Phase 3 Playwright Reading View Properties check |
| **`M6`** | Theme-matched thin scrollbars: `@supports (scrollbar-width: thin)` + Chr-85 `@supports not (scrollbar-color: auto)` `6px` rounded `::-webkit-scrollbar` | Phase 2 | `src/prose/readability-flags.ts`, `styles/styles.css` | `tests/compat-ratchet.test.ts` | `QC-08`, Phase 2 Light/Dark scrollbar check |
| **`A1`** | Lossless single-round `<note>.annotations.md` protocol (`D-012`), 6 AI intents, canonical `lineStart` sort, `SectionHierarchyTracker`, table `(rowLabel, colHeader)` & Mermaid node anchoring, `buildAiRevisionPrompt()` | Phase 5 | `src/annotation/markdown-codec.ts`, `src/annotation/anchor-resolver.ts`, `src/constants.ts`, `src/types.ts` | `tests/annotation-codec-anchor.test.ts` | `QC-15`, `QC-16` |
| **`A2`** | Sidecar-first `<note>.annotations.md` persistence + automatic `notesync-mirror` (`00_最近更新.md` + `00_目录总览.md`) / `plugin-dir` / `EACCES` fallback + `*.annotations.md` self-annotation guard + auto-delete on empty (`D-010`) | Phase 5 | `src/annotation/storage.ts`, `src/storage/settings-schema.ts` | `tests/annotation-storage-workflow.test.ts` | `QC-16` |
| **`A3`** | Explicit「审阅批注模式」default `false` (zero popup on pure reading), discreet top-right `✎ 批注` micro-pill, Reading View 6-intent bubble + Mermaid node intercept (`⤢ 放大`), compact popover, non-polluting markers, collapsible in-leaf drawer (`320px` / `<900px` overlay) + `BreakoutLayoutManager` re-centering (`D-011`) | Phase 5 | `src/annotation/reading-annotator.ts`, `src/annotation/annotation-drawer.ts`, `src/annotation/controller.ts`, `src/prose/wide-media.ts`, `styles/styles.css` | `tests/annotation-storage-workflow.test.ts`, `tests/compat-ratchet.test.ts` | `QC-15`, `QC-16` |
| **`A4`** | Lossless CM6 Live Preview (zero selection bubble, zero `.cm-table-widget` mutation): `editor-menu` right-click + 5 Command Palette commands + `QuickAnnotationModal` + Settings Group 4 (`D-011` + R3) | Phase 5 | `src/annotation/quick-annotation-modal.ts`, `src/annotation/controller.ts`, `src/main.ts`, `src/settings.ts` | `tests/annotation-storage-workflow.test.ts`, `tests/live-preview-safety.test.ts` | `QC-15`, `QC-16`, `QC-02` |

### 3.2 Five Core Redlines, Anti-Features, `cssclasses`, Print & Bundle Ceiling

| Category / ID | Contract Specification | Phase | Enforcing File(s) | Verification Gate |
| :--- | :--- | :---: | :--- | :--- |
| **Redline R1** | 100% pure view-layer rendering; zero `.md` source mutation (Phase 5 annotations live strictly in `<note>.annotations.md` sidecar or `<configDir>/plugins/readable-md/annotations/` mirror fallback) | 0–5 | All `src/**` (zero `vault.modify`/`editor.replaceRange`; `storage.ts` asserts `targetPath !== notePath`) | `tests/table-sort-tsv.test.ts`, `tests/properties-compact.test.ts`, `tests/annotation-storage-workflow.test.ts` |
| **Redline R2** | Dual-modal width (narrow tables stay in `--file-line-width`; wide tables/Mermaid break out symmetrically; collapsible drawer re-centers tables with `0px` page overflow; zero `100vw`/`container-type`) | 0–5 | `src/table/breakout-math.ts`, `src/table/breakout.ts`, `src/annotation/annotation-drawer.ts`, `styles/styles.css` | `tests/breakout.test.ts`, `tests/compat-ratchet.test.ts`, `QC-05`, `QC-13`, `QC-16` |
| **Redline R3** | Lossless CM6 Live Preview (zero `<colgroup>`, zero DOM wrap, `:focus-within` freeze, `.cm-table-widget` breakout lockstep, zero `75vh` clamp, zero LP selection bubble) | 1, 4, 5 | `src/table/live-preview-pipeline.ts`, `src/table/breakout-math.ts`, `src/annotation/controller.ts`, `styles/styles.css` | `tests/live-preview-safety.test.ts`, `tests/freeze-scroll.test.ts`, `QC-02`, `QC-14` |
| **Redline R4** | Subtraction over addition (zero persistent toolbars, zero `X rows × Y cols` badges, zero box-in-box cards, single modal `×`, plain Chinese Settings labels, zero selection popup when Review Mode is OFF) | 1–5 | `src/table/reading-pipeline.ts`, `src/table/fullscreen-modal.ts`, `src/annotation/reading-annotator.ts`, `src/settings.ts`, `styles/styles.css` | `QC-07`, `QC-08`, `QC-10`, `QC-15` |
| **Redline R5** | Dual-layer Syncthing storage (`data.json` vs `DeviceStorageAdapter`) + ES2018 / Chr-85 floor + zero runtime deps | 0–5 | `src/storage/*`, `esbuild.config.mjs`, `package.json`, `manifest.json` | `tests/compat-ratchet.test.ts`, `tests/device-storage.test.ts`, `tests/eink-isolation.test.ts`, `QC-10`, `QC-16` |
| **Anti-Features** | No Markdown formatter, no spreadsheet editor, no persistent stat/banner chrome, no external CDN/React/Vue | 0–5 | `package.json` (`dependencies: {}`), `src/**`, `styles/styles.css` | `tests/compat-ratchet.test.ts` (0 runtime deps), `QC-07`, `QC-08`, `QC-15` |
| **`cssclasses`** | `rmd-no-breakout`, `rmd-table-full`, `rmd-table-nowrap` | 1 | `src/table/breakout.ts`, `src/table/breakout-math.ts`, `styles/styles.css` | `tests/breakout.test.ts`, `QC-11` |
| **Print / PDF** | Dual `@media print` & `.print` reset (`100%` width, `margin-left: 0`, `position: static`, `table-header-group`, hide shadows/pills/resizers/annotation UI & strip inline marks) + post-processor full-doc idempotency | 0–5 | `src/table/reading-pipeline.ts`, `src/prose/wide-media.ts`, `src/annotation/reading-annotator.ts`, `styles/styles.css` | `tests/breakout.test.ts`, `VP-PRINT` (`QC-11`, `QC-14`, `QC-16`) |
| **Bundle (`D-008` -> `D-013`)** | Phases 0–4: `< 35,840 B` gz & `< 112,640 B` raw (`D-008`); Phases 0–5 full 6-phase suite: `manifest.json + main.js + styles.css < 51,200 B` (`< 50 KB`) Gzip L9 AND `< 176,128 B` (`< 172 KB`) raw UTF-8 (`D-013`, amended `#96`) | 0–5 | `esbuild.config.mjs`, `src/constants.ts`, `styles/styles.css` | `npm run build` + `tests/compat-ratchet.test.ts` (Check 7) |

### 3.3 Configuration Schema Traceability (22 Synced `data.json` Keys + `version` & 3 Local `localStorage` Keys)

| Storage Layer | Key(s) | Phase Implemented (Schema -> Engine -> Settings UI) | Automated & Visual Tests |
| :--- | :--- | :--- | :--- |
| **`data.json` (22 + `version`)** | `version` (`1`), `enableSmartTableSizing`, `enableNumericAutoAlign`, `enableWideTableBreakout`, `maxBreakoutWidthPx` (`960–3200` + `0`), `paneEdgeGutterPx` (`12–64`), `stickyHeaderMode` (`"off"\|"smart"\|"always"`), `tallMatrixRowThreshold` (`10–40`), `stickyFirstColumnOnOverflow`, `enableOverflowShadows`, `includeDataviewTables` | Schema: Phase 0 (`src/constants.ts`, `settings-schema.ts`) -> Engine & UI: Phase 1 (`sizer.ts`, `breakout-math.ts`, `freeze-scroll.ts`, `reading-pipeline.ts`, `settings.ts`) | `tests/device-storage.test.ts`, `tests/sizer.test.ts`, `tests/breakout.test.ts`, `tests/freeze-scroll.test.ts`, `QC-01`–`QC-06`, `QC-10`–`QC-13` |
| **`data.json` (cont.)** | `enableWideMermaidBreakout`, `enableWideCodeBreakout`, `enableCjkAutospaceAndWrap`, `enableHeadingRhythm`, `enableThinScrollbars` | Schema: Phase 0 -> Engine & UI: Phase 2 (`wide-media.ts`, `readability-flags.ts`, `settings.ts`, `styles.css`) | `tests/wide-media.test.ts`, `tests/eink-isolation.test.ts`, `QC-09`, `QC-10` |
| **`data.json` (cont.)** | `enableReadingViewSort`, `enableTableFullscreenModal`, `compactPropertiesThreshold` (`0` or `3–12`) | Schema: Phase 0 -> Engine & UI: Phase 3 (`micro-actions.ts`, `fullscreen-modal.ts`, `properties-compact.ts`, `settings.ts`) | `tests/table-sort-tsv.test.ts`, `tests/properties-compact.test.ts`, `QC-07`, `QC-08`, `QC-10` |
| **`data.json` (cont.)** | `enableManualColumnResize` (`true`) | Schema, Engine & Settings UI (Group 1 Row #11): Phase 4 (`src/constants.ts`, `settings-schema.ts`, `src/table/column-resizer.ts`, `reading-pipeline.ts`, `fullscreen-modal.ts`, `live-preview-pipeline.ts`, `settings.ts`) | `tests/column-resizer.test.ts`, `QC-10`, `QC-14` |
| **`data.json` (cont.)** | `enableAnnotationSuite` (`true`), `annotationStorageMode` (`"sidecar-first"\|"plugin-dir"`), `showAnnotationIndicator` (`true`) | Schema, Engine & Settings UI (Group 4): Phase 5 (`src/constants.ts`, `settings-schema.ts`, `src/annotation/*`, `src/settings.ts`, `src/main.ts`) | `tests/annotation-storage-workflow.test.ts`, `QC-10`, `QC-15`, `QC-16` |
| **`localStorage` (3 keys)** | `einkHighContrastMode` (`"auto"\|"on"\|"off"`), `deviceBreakoutOverride` (`"inherit"\|"force-off"\|"force-on"`), `deviceMaxBreakoutWidthPx` (`null` \| `0` \| `960–3200`) | Schema & Adapter: Phase 0 (`device-storage.ts`, `settings-schema.ts`) -> Breakout override UI: Phase 1 -> E-Ink mode & Command UI: Phase 2 -> Full Settings polish & reset: Phase 3 | `tests/device-storage.test.ts`, `tests/eink-isolation.test.ts`, `QC-09`, `QC-10`, `QC-13` |

### 3.4 Architectural Decisions (`D-001`–`D-013`), Gate-0 Seam Locks (`#18` 1–6) & Cross-Phase Nuances

| Ref | Decision / Seam Lock / Nuance | Phase(s) | Exact Enforcement Location | Verification Gate |
| :--- | :--- | :---: | :--- | :--- |
| **`D-001`** | Public GitHub `origin` (`springtian1982/obsidian-readable-md`) & exclusive `ops-scribe` git ownership | 0–3 | `AGENTS.md`, `docs/DECISIONS_AND_LESSONS.md` | Atomic phase commits by `@ops-scribe` |
| **`D-002`** | Continuous MISSION I -> MISSION II progression gated by `Carbon High` Architecture Gate + push | 0–3 | `docs/plans/README.md` §4 | `@architect` Gate approvals + `git push` |
| **`D-003`** | Strictly ordered 4-phase vertical split (`Phase 0 -> Phase 1 -> Phase 2 -> Phase 3`) | 0–3 | `docs/plans/phase-{0,1,2,3}-*.md` | Per-phase Verification Gates + Ledger |
| **`D-004`** | Targeted Stitch UI baselines + High-Fidelity Obsidian DOM Playwright visual gate + parameterized `scripts/install-to-vault.sh` | 0–3 | `docs/DESIGN.md`, `tests/visual/**`, `scripts/install-to-vault.sh` | `npm run test:visual` (`QC-01`–`QC-13`) + installer SHA-256 check |
| **`D-005`** | Pure client-side two-layer split ("Backend/Core" zero-`obsidian` pure TS vs "Frontend/UI-UX" DOM/CSS/modals) | 0–3 | `AGENTS.md` §2, `src/{storage,table,prose}/**` | Fast Vitest pure-core suites + Playwright DOM suites |
| **`D-006`** | `Obsidian v1.16.x` primary (`obsidian@1.16.0`) + `minAppVersion: "1.5.0"` / Chr 85 floor, `DeviceStorageAdapter`, `DeferredView` `instanceof MarkdownView`, `.bases-view` skip | 0–3 | `package.json`, `manifest.json`, `src/storage/device-storage.ts`, `src/main.ts`, `src/table/*`, `styles/styles.css` | `tests/compat-ratchet.test.ts`, `tests/device-storage.test.ts`, `QC-10` |
| **`D-007`** | 4K ergonomics: `960–3200 + 0` cap, integer `deltaPx = Math.floor(...)`, 4K modal anti-overstretch, `VP-4K-SINGLE` & `VP-4K-SPLIT` | 0–4 | `src/table/breakout-math.ts`, `src/table/fullscreen-modal.ts`, `src/settings.ts`, `tests/visual/viewports.mjs` | `tests/breakout.test.ts`, `QC-13` |
| **`D-008`** | Dual-metric release payload ratchet (`< 35,840 B` Gzip L9 & `< 112,640 B` raw UTF-8) + `chrome85` CSS minify (`L-017`) | 1–4 | `esbuild.config.mjs`, `src/constants.ts`, `tests/compat-ratchet.test.ts` | `npm run build` & `compat-ratchet.test.ts` Check 7 |
| **`D-009`** | `T7` Adjacent-Pair Zero-Coupling Header Splitter Architecture (`table-layout: fixed`, pair-sum conservation, sticky `th` DOM-order anchor, lazy Redline-R3 LP external overlay) | 4 | `src/table/column-resizer.ts`, `reading-pipeline.ts`, `fullscreen-modal.ts`, `live-preview-pipeline.ts`, `styles/styles.css` | `tests/column-resizer.test.ts`, `tests/live-preview-safety.test.ts`, `QC-14` |
| **`D-010`** | Sidecar-first `<note>.annotations.md` persistence + automatic `notesync-mirror` (`00_最近更新.md` & `00_目录总览.md`) / `EACCES` plugin-dir fallback + `*.annotations.md` self-annotation guard + auto-delete on empty (100% zero `<note>.md` mutation) | 5 | `src/annotation/storage.ts`, `src/annotation/controller.ts` | `tests/annotation-storage-workflow.test.ts`, `QC-16` |
| **`D-011`** | Explicit「审阅批注模式」toggle (`reviewAnnotationMode` defaults `false` for zero pure-reading popup interference), 6 AI intents, Reading View bubble + Mermaid node intercept (`⤢ 放大`) + collapsible in-leaf drawer, CM6 Live Preview `editor-menu`/Command `QuickAnnotationModal` only | 5 | `src/annotation/{reading-annotator,annotation-drawer,quick-annotation-modal,controller}.ts`, `src/prose/wide-media.ts`, `src/main.ts`, `styles/styles.css` | `tests/annotation-storage-workflow.test.ts`, `QC-15`, `QC-16` |
| **`D-012`** | Ultra-clean single-round AI Markdown checklist protocol (canonical `lineStart` sort, fence-aware lossless round-trip parser safe against `---`/code blocks/`>` blockquotes, deterministic `L<start>-L<end>` + `§` breadcrumb + table/Mermaid anchors) | 5 | `src/annotation/markdown-codec.ts`, `src/annotation/anchor-resolver.ts` | `tests/annotation-codec-anchor.test.ts`, `QC-15`, `QC-16` |
| **`D-013`** | 6-Phase Dual Release Payload Budget (`BUNDLE_GZIP_BUDGET_BYTES = 51,200` `< 50 KB` Gzip L9 AND `BUNDLE_RAW_BUDGET_BYTES = 176,128` `< 172 KB` raw UTF-8, amended `#96`) preserving `0` runtime deps, ES2018 `acorn`, and Chromium 85 CSS banlist | 5 | `esbuild.config.mjs`, `src/constants.ts`, `tests/compat-ratchet.test.ts` | `npm run build` & `tests/compat-ratchet.test.ts` Check 7 |
| **Seam Lock #1 (`L-001`)** | Outer-`min` modal width `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` (prevents `clamp(960px,...)` `390px`/`768px` overflow!) | 0, 2, 3 | `styles/styles.css`, `src/table/fullscreen-modal.ts`, `src/prose/diagram-zoom-modal.ts` | Phase 0 `390px` smoke + Phase 3 `QC-08` & `QC-13` (`390/768/3840px`) |
| **Seam Lock #2 (`L-002`)** | Reading View stateless 2-layer host `div.el-table.rmd-table-host > div.rmd-table-scroll > table.rmd-sized` + `overflow: visible !important; margin-top: 16px` | 0, 1, 3 | `src/table/reading-pipeline.ts`, `src/table/freeze-scroll.ts`, `styles/styles.css` | `tests/freeze-scroll.test.ts`, `QC-01`, `QC-07` |
| **Seam Lock #3 (`L-003`)** | Deterministic `stickyHeaderMode` 3×3 truth table + zero `75vh` clamp in CM6 Live Preview | 1 | `src/table/breakout-math.ts`, `src/table/freeze-scroll.ts`, `styles/styles.css` | `tests/freeze-scroll.test.ts`, `tests/live-preview-safety.test.ts`, `QC-01`, `QC-02` |
| **Seam Lock #4 (`L-004`)** | Settings `maxBreakoutWidthPx` `960–3200` slider paired with explicit `无上限` (`0`) toggle/button; `deviceMaxBreakoutWidthPx` supports `null`/`0`/`960–3200` | 1, 3 | `src/settings.ts`, `src/storage/settings-schema.ts` | `tests/device-storage.test.ts`, `QC-10` |
| **Seam Lock #5 (`L-005`)** | Deterministic `detectEinkDevice()` (explicit E-Ink vendor UA regex OR `matchMedia("(monochrome)")`; never `prefers-reduced-motion` alone) | 2 | `src/constants.ts`, `src/prose/readability-flags.ts` | `tests/eink-isolation.test.ts`, `QC-09` |
| **Seam Lock #6 (`L-006`)** | Phase 0 `compat-ratchet.test.ts` (`acorn` ES2018 parse, ES2020+ API banlist, storage isolation scan, Chr-85 CSS banlist, 0 runtime deps, `< 35,840` bytes) | 0–3 | `tests/compat-ratchet.test.ts`, `esbuild.config.mjs` | Runs in `npm test` on EVERY phase! |
| **Nuances A–E** | A: `deviceMax !== null` preserves `0`; B: `16px` top headroom for `-13px` pill; C: shared `extractCellVisibleText()` skips `.katex-mathml`/`.rmd-sort-icon`; D: `.rmd-lp-table-host` isolates LP CSS; E: TSV unescapes `\|` & collapses `\t`/`\n` | 0–3 | `settings-schema.ts`, `sizer.ts`, `live-preview-pipeline.ts`, `micro-actions.ts`, `styles.css` | `device-storage`, `sizer`, `live-preview-safety`, `table-sort-tsv`, `QC-02`, `QC-07` |

---

## 4. Live Phase Status Ledger

> Updated atomically by `@ops-scribe` at every MISSION I & MISSION II gate transition.

| Phase | MISSION I Plan Status | MISSION I Gate Verdict | MISSION II Impl Status | Unit / Ratchet Gate | Playwright Visual Gate (`QC`) | Architecture Gate Verdict | Atomic Commit SHA |
| :---: | :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **Governance & Context** | `AGENTS.md` + `.agents/rules/*` + `docs/plans/README.md` authored | `APPROVED — Gate #24` | — | — | — | `APPROVED — Gate #24` | `c58dc9d` |
| **Phase 0 — Foundation** | [phase-0-foundation.md](./phase-0-foundation.md) authored | `APPROVED — Gate #24` | `COMPLETED` | `2/2` suites (`14/14` PASS); `18,780 B / 35,840 B` | `9/9` VPs + `3840px` Smoke + `390px` Modal `PASS` | `APPROVED — Gate #35` | `05c9738` |
| **Phase 1 — Core Tables** | [phase-1-core-tables.md](./phase-1-core-tables.md) authored | `APPROVED — Gate #24` | `COMPLETED` | `6/6` suites (`41/41` PASS); `62,443 B` raw / `17,903 B` gz (`D-008`) | `QC-01`–`QC-06`, `QC-11`, `QC-12`, `QC-13` (Part 1), `VP-MOBILE` `PASS` (`0.00px` LP jitter) | `APPROVED — Gate #50` | `4729c3b` |
| **Phase 2 — Readability & E-Ink** | [phase-2-readability-eink.md](./phase-2-readability-eink.md) authored | `APPROVED — Gate #24` | `COMPLETED` | `8/8` suites (`49/49` PASS); `87,739 B` raw / `23,748 B` gz (`D-008`) | `QC-09` E-Ink, Mermaid 4K/Modal, Clipboard 0-space, `M3`/`M6` `PASS` | `APPROVED — Gate #56` | `7f23429` |
| **Phase 3 — Micro-Actions & Polish** | [phase-3-micro-interactions.md](./phase-3-micro-interactions.md) authored | `APPROVED — Gate #24` | `COMPLETED` | `10/10` suites (`56/56` PASS); `103,667 B` raw / `28,567 B` gz (`D-008`) | Full `9/9` VPs + `QC-01`–`QC-13` (`QC-07` `5px` clear, `QC-08`, `QC-10`, `QC-13`) `PASS` | `APPROVED — Gate #67` | `eb540b6` |
| **Phase 4 — Manual Column Splitter (`T7`)** | [phase-4-manual-column-resize.md](./phase-4-manual-column-resize.md) authored (`fb3fb5e`) | `APPROVED — Gate #74` | `COMPLETED` | `11/11` suites (`64/64` PASS); `112,233 B` raw / `31,132 B` gz (`D-008`) | Full `9/9` VPs + `QC-01`–`QC-14` (`0.00–0.02px` non-adj drift, `48px` wrap, `col 0` sync, LP R3, E-Ink/Print) `PASS` | `APPROVED — Gate #82` | `87ff196` |
| **Phase 5 — AI Annotation Suite (`A1`–`A4`)** | [phase-5-ai-annotations.md](./phase-5-ai-annotations.md) authored (`a8cb080`) | `APPROVED — Gate #89` | `COMPLETED` | `13/13` suites (`77/77` PASS); `166,509 B` raw / `48,159 B` gz (`D-013`) | Full `9/9` VPs + `QC-01`–`QC-16` (`0` pure-reading popups, `0px` drawer drift, `L-049` E-Ink, Print) `PASS` | `APPROVED — Gate #103` | `09b9dc4` |
| **Phase 6 — Mermaid Fullscreen Parity (`M1+` / `QC-17`)** | Authentic Obsidian RV/LP Mermaid DOM, `[ ⤢ ]` hover pill & `15%–600%` cursor-centered inspector (`L-024`) | — | `COMPLETED` | `13/13` suites (`81/81` PASS); `172,077 B` raw / `49,677 B` gz (`D-013`) | Full `9/9` VPs + `QC-01`–`QC-17` (`10/10` `QC-17`, `0` `.svg-icon` hijack, `0px` centerDelta, `< 0.001` wheel drift) `PASS` | `APPROVED — Gate #116` | *(Phase 6 release commit)* |
