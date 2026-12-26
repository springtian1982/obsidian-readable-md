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

## (B) Pitfalls, Obstacles & Lessons Learned (`L-001+`)

*Entries are appended chronologically as real obstacles, regressions, or environmental quirks are encountered and resolved during MISSION I and MISSION II.*

| ID | Phase | Context | Root Cause / Rationale | Resolution / Reuse Rule | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(None recorded yet — ledger initialized at MISSION I bootstrap)* | — | — | — | — | — |
