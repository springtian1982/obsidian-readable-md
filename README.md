# Obsidian Readable MD (`readable-md`)

面向 Obsidian 个人知识库（桌面高分屏 · 平板 · 彩墨/墨水屏多端同步场景）的**纯渲染层 Markdown 表格智能列宽、宽幅内容自适应对称破栏与长文阅读性增强插件**。

- **零源文件侵入**：100% 运行于 Obsidian 视图渲染层（Reading View + CodeMirror 6 Live Preview + PDF 导出安全回退），绝不改写任何 `.md` 原文。
- **同源核心算法**：完整移植并升级自 `notesync` 阅读台的 CJK 视觉字宽（`1.85x`）与 `P85` 分位数四档列宽分配引擎，消除多列中文表格“一字竖排”挤压与单行异常长文绑架整列比例的问题。
- **双模态宽度策略**：正文保持舒适窄栏精读宽度（`--file-line-width`），宽表格与宽架构图按需自动对称向两侧窗口空白扩展，同时严格兼容分屏窗格、左右侧栏与行号槽。
- **多端 Syncthing 安全解耦**：将跨端共享排版规则（`data.json`）与单设备屏幕物理特征（如墨水屏高对比模式 `localStorage`）分层存储，避免多设备同步互相覆盖。

## 文档索引

| 文档 | 说明 |
| :--- | :--- |
| [docs/01_obsidian_readable_md_architecture_and_design.md](./docs/01_obsidian_readable_md_architecture_and_design.md) | **完整架构与设计方案**：CJK `P85` 列宽引擎、宽表对称破栏几何模型、Reading View / Live Preview 无损适配方案、阅读性增强全景特性矩阵（P0/P1/P2）与分阶段实施路线图 |
