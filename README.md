# Obsidian Readable MD (`readable-md`)

面向 Obsidian 个人知识库（桌面高分屏 · 平板 · 彩墨/墨水屏多端同步场景）的**纯渲染层 Markdown 表格智能列宽、宽幅内容自适应对称破栏与长文阅读性增强插件**。

- **零源文件侵入**：100% 运行于 Obsidian 视图渲染层（Reading View + CodeMirror 6 Live Preview + PDF 导出安全回退），绝不改写任何 `.md` 原文。
- **同源核心算法**：完整移植并升级自 `notesync` 阅读台的 CJK 视觉字宽（`1.85x`）与 `P85` 分位数四档列宽分配引擎，消除多列中文表格“一字竖排”挤压与单行异常长文绑架整列比例的问题。
- **双模态宽度策略**：正文保持舒适窄栏精读宽度（`--file-line-width`），宽表格与宽架构图按需自动对称向两侧窗口空白扩展，同时严格兼容分屏窗格、左右侧栏与行号槽。
- **多端 Syncthing 安全解耦**：将跨端共享排版规则（`data.json`）与单设备屏幕物理特征（如墨水屏高对比模式 `localStorage`）分层存储，避免多设备同步互相覆盖。

## 文档索引

| 文档 | 说明 |
| :--- | :--- |
| [AGENTS.md](./AGENTS.md) | **工程宪章与 3 层上下文入口**：可执行命令矩阵、Backend/Frontend 模块所有权、五条核心红线与双层存储规范（配合 `.agents/rules/`） |
| [docs/01_obsidian_readable_md_architecture_and_design.md](./docs/01_obsidian_readable_md_architecture_and_design.md) | **完整架构与设计方案**：CJK `P85` 列宽引擎、宽表对称破栏几何模型、Reading View / Live Preview 无损适配方案、阅读性增强全景特性矩阵（P0/P1/P2）与分阶段实施路线图 |
| [docs/02_upstream_research_and_contracts.md](./docs/02_upstream_research_and_contracts.md) | **上游契约与运行时真相**：`notesync` 核心算法对照、Obsidian `v1.16.x` 主力基线与 `1.5.0+` / Chromium 85 兼容契约、预检风险矩阵与 `src/types.ts` 模块接缝 |
| [docs/DESIGN.md](./docs/DESIGN.md) | **UI/UX 与视觉契约**：Stitch 视觉基线、Light/Dark/E-Ink/Print 令牌矩阵、z-index 层级、4K 模态框防过度拉伸、9 视口与 `QC-01`–`QC-13` 高密区 Playwright 检验标准 |
| [docs/plans/README.md](./docs/plans/README.md) | **4 阶段实施总控与 100% 需求追溯矩阵**：Phase 0–3 DAG、并行文件锁规则与实时状态台账 |
| [docs/DECISIONS_AND_LESSONS.md](./docs/DECISIONS_AND_LESSONS.md) | **架构决策记录（ADR `D-001+`）与经验避坑台账（`L-001+`）**：全程可追溯的工程决策与门禁拦截记录 |
