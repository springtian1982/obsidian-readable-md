# AGENTS.md — `obsidian-readable-md` Engineering Constitution

Pure client-side Obsidian plugin (`readable-md`, **Readable MD — Smart Tables & Prose**): zero-mutation CJK `P85` smart table sizing, 4K-crisp symmetrical breakout, 2D freeze, manual zero-coupling column splitting, global prose readability, Syncthing-safe E-Ink isolation, and an AI-friendly sidecar Markdown annotation & revision suite (`A1`–`A4`).

> **Authority Order**: (1) `docs/plans/phase-*.md` & `docs/DECISIONS_AND_LESSONS.md` -> (2) `.agents/rules/*.md` -> (3) `docs/01_obsidian_readable_md_architecture_and_design.md`, `docs/02_upstream_research_and_contracts.md`, `docs/DESIGN.md`.

## 1. Executable Command Matrix (Cwd: Repo Root)

- **Install dev deps**: `npm install` (ZERO runtime `dependencies` allowed)
- **Typecheck**: `npx tsc --noEmit`
- **Build (`main.js` + root `styles.css`)**: `npm run build` (`esbuild --target=es2018`, CJS)
- **Unit + Compat Ratchet tests**: `npm test` (`vitest run`; includes `tests/compat-ratchet.test.ts`)
- **Playwright Visual Gate**: `npm run test:visual` (local Chromium across 9 viewport profiles + `QC-01`–`QC-16`)
- **Deploy to Vault (Safe Preview / Apply)**: `bash scripts/install-to-vault.sh --vault /path/to/vault` (default `--dry-run`; pass `--apply` to copy `manifest.json`, `main.js`, `styles.css`)

## 2. Two-Layer Module Ownership Map (Zero Circular Imports)

- **Shared Immutable Contracts**: `src/types.ts`, `src/constants.ts` (zero `obsidian` imports)
- **Backend / Pure Core (`NO obsidian import`)**:
  - `src/storage/settings-schema.ts` (22 synced `data.json` keys + `version`, defensive merge/clamp)
  - `src/storage/device-storage.ts` (`DeviceStorageAdapter`: `v1.16.x` native `app.loadLocalStorage`/`saveLocalStorage` + `<1.8.7` vault-scoped `window.localStorage` fallback)
  - `src/table/sizer.ts` (CJK `1.85x`, KaTeX/media width, `P85` 4-tier sizing, T4 numeric align, shared `extractCellVisibleText`)
  - `src/table/breakout-math.ts` (3-zone symmetrical breakout + 4K integer `deltaPx = Math.floor(...)` + T3 scroll branch truth table)
  - `src/table/micro-actions.ts` (Phase 3 pure memory tri-state sort + clean TSV serializer + shared `copyTextToClipboard`)
  - `src/table/column-resizer.ts` (Phase 4 `T7` pure zero-coupling adjacent-pair column resize math + reusable DOM/pointer splitter controller for Reading View, Modal & Redline-R3 external LP overlay)
  - `src/annotation/markdown-codec.ts` (Phase 5 `A1`/`D-012` lossless single-round `<note>.annotations.md` serializer/fence-aware parser, canonical `lineStart` sort & `buildAiRevisionPrompt`)
  - `src/annotation/anchor-resolver.ts` (Phase 5 `A1` `SectionHierarchyTracker`, exact `L<start>-L<end>` source resolution, table `(rowLabel, colHeader)` & Mermaid node anchoring)
  - `src/annotation/storage.ts` (Phase 5 `A2`/`D-010` sidecar-first `<note>.annotations.md` + `notesync-mirror`/`EACCES` plugin-dir fallback + `*.annotations.md` self-annotation guard + auto-delete on empty)
- **Frontend / Pipelines, UI & Styles**:
  - `src/table/breakout.ts` (leaf `ResizeObserver` rAF batching + `2px` hysteresis)
  - `src/table/freeze-scroll.ts` (T3 `.rmd-scroll-none`/`-x`/`-2d`, T5 left/right overflow shadows, T7 sticky `col 0` seam re-anchor)
  - `src/table/reading-pipeline.ts` (Reading View `MarkdownPostProcessor`, 2-layer host, T6 hover pill, T7 header seam splitter)
  - `src/table/live-preview-pipeline.ts` (CM6 `.cm-table-widget` `childList` observer, `:focus-within` lock, T7 lazy external `.rmd-lp-resizer-layer`)
  - `src/table/fullscreen-modal.ts` (T6 `min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` modal + T7 column splitter)
  - `src/prose/{wide-media,diagram-zoom-modal,readability-flags,properties-compact}.ts` (`M1`–`M6`)
  - `src/annotation/{reading-annotator,annotation-drawer,quick-annotation-modal,controller}.ts` (Phase 5 `A3`–`A4` explicit Review Mode pill/6-intent bubble/inline markers/collapsible drawer + CM6 `editor-menu` & 5 commands `QuickAnnotationModal`)
  - `src/settings.ts` (Chinese Settings Tab — Device Local + 4 Synced Groups), `src/main.ts` (lifecycle/commands/`editor-menu`), `styles/styles.css` (authored CSS SSOT)

## 3. Five Non-Negotiable Core Redlines

1. **Zero `.md` Source Mutation (`D-010`)**: 100% view-layer rendering; never edit vault Markdown files (`<note>.md`). Phase 5 AI annotations live strictly in `<note>.annotations.md` sidecar (or `<configDir>/plugins/readable-md/annotations/` mirror fallback), skip `*.annotations.md` self-annotation, and auto-delete when cleared.
2. **Dual-Modal Width & 4K Symmetry (`D-007`)**: Narrow tables stay inside `--file-line-width`; wide tables/Mermaid expand symmetrically with integer `deltaPx = Math.floor(...)` (`marginLeftPx = -deltaPx`), re-centering cleanly when the `320px` annotation drawer opens. Never use `100vw` or `container-type` on scroll panes.
3. **Lossless CM6 Live Preview**: NEVER wrap `table.table-editor`, NEVER inject `<colgroup>`, NEVER clamp `.cm-table-widget` to `75vh`, NEVER pop a selection bubble in Live Preview, and ALWAYS freeze recalculation while `:focus-within` is true.
4. **Subtraction Over Addition (`D-011`)**: ZERO persistent table toolbars, ZERO `X rows × Y cols` stat badges (even inside modals), ZERO box-in-box cards, ZERO engineering jargon in primary Settings labels, and **ZERO selection popup when「审阅批注模式」is OFF** (`reviewAnnotationMode` defaults `false`, `Ctrl+C` undisturbed).
5. **Dual-Layer Storage & Compat Floor (`D-006` / `D-013`)**: Primary runtime **Obsidian `v1.16.x`** on 4K desktop + `minAppVersion: "1.5.0"` / Chromium `85.0.4178.0` floor + 6-phase dual payload ratchet (`< 50 KB` Gzip L9 & `< 172 KB` raw UTF-8, `0` runtime deps). Keep device screen profile (`einkHighContrastMode`, `deviceBreakoutOverride`, `deviceMaxBreakoutWidthPx`) strictly in `DeviceStorageAdapter` (`localStorage`), NEVER in `data.json`.

## 4. Scoped Rules & Canonical Docs (Read On Demand)

- `.agents/rules/runtime-compat-and-redlines.md` — Always-on ES2018/Chr-85 banlists, `DeviceStorageAdapter` seam, dual payload ratchet (`D-013`), `DeferredView` & `.bases-view` guards.
- `.agents/rules/obsidian-dom-and-ui-charter.md` — Dual-pipeline DOM contract, 6 Gate-0 Seam Locks, modal width formula, `stickyHeaderMode` truth table, z-index `< 10` ladder, UX & E-Ink rules.
- `docs/plans/README.md` — Master 6-phase DAG, parallel file locks, 100% requirement traceability (`T1`–`T7`, `M1`–`M6`, `A1`–`A4`, `QC-01`–`QC-16`), live status ledger.
- `docs/DECISIONS_AND_LESSONS.md` — ADRs `D-001`–`D-013` and pitfalls/lessons `L-001+`.

## 5. Atomic Git, Blast Radius & Plan-Update Discipline

- **Git Ownership**: Only `ops-scribe` executes `git add`, `git commit`, `git push`, or branch merges (`D-001`). Do NOT commit generated root `main.js`/`styles.css` unless explicitly releasing.
- **Definition of Done per Phase**: Before any phase commit, `npx tsc --noEmit && npm run build && npm test && npm run test:visual` MUST exit `0`, the active phase plan's **Execution Record Ledger** MUST be updated with real metrics/verdicts, and any new pitfalls MUST be logged in `docs/DECISIONS_AND_LESSONS.md`.
- **Forbidden Paths**: Treat `/home/springtian/code_projects/notesync` as strictly **read-only**; never write outside this repository or into a user vault without explicit `--apply`.
