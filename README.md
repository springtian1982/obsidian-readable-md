# Obsidian Readable MD (`readable-md`)

面向 Obsidian 个人知识库（**4K 桌面高分屏 · 平板 · Onyx Boox 彩墨/墨水屏多端同步**）的纯渲染层 Markdown **智能表格列宽、对称破栏与长文阅读增强插件**。

- **零源文件侵入**：100% 运行于 Obsidian 视图渲染层（Reading View + CodeMirror 6 Live Preview + PDF 导出安全回退），绝不改写任何 `.md` 原文；Phase 5 AI 审阅批注严格写入独立 `<note>.annotations.md` 旁注文件（镜像库/只读目录自动回退至插件目录），清空自动删档。
- **兼容性基线**：主力桌面环境为 **Obsidian `v1.16.x`**，向下兼容 **`minAppVersion: "1.5.0"`** 与 **Android 10 WebView / Chromium `85.0.4178.0`**（ES2018 构建、零 runtime 依赖、无 `@layer`/`:has()`/`light-dark()`/`inset:`）。
- **轻量双指标包体约束（`D-013`）**：发布载荷（`manifest.json` + `main.js` + `styles.css`）严格控制在 **`< 172 KB` UTF-8 原始体积**与 **`< 50 KB` Gzip L9 传输体积**以内。

---

## 核心特性总览

### 智能表格引擎（`T1`–`T7`）
- **`T1` CJK `1.85x` 与 `P85` 四档列宽分配**：消除多列中文表格“一字竖排”挤压与单行超长文本绑架全表比例；精确测量 KaTeX（忽略 `.katex-mathml`）、内嵌图片/SVG 与 `>= 22` 字符长代码词条；对合并单元格（`colspan`/`rowspan`）自动回退表头下限保护；单列移动端限制 `<= 360px`。
- **`T2` 双模态宽度与 4K 整数像素对称破栏**：窄表锁定在正文列宽（`--file-line-width`）内；宽表围绕正文中心轴以整数 `deltaPx = Math.floor(...)` 对称扩展（避免 fractional `.5px` 导致 4K `125%`/`150%` DPR 边框发虚），自动避让 `.cm-gutters` 行号槽、分屏边界与嵌套上下文（Callout / 引用 / 列表 / 悬浮预览 / Canvas）。默认跳过 Obsidian Bases（`.bases-view`），Dataview 表格可按需纳管。
- **`T3` 三态吸顶与二维滚动冻结**：阅读态在“关闭 / 智能吸顶与二维冻结 / 始终吸顶”间无缝切换（超宽长表启用 `max-height: 75vh` 二维滚动，可选同步冻结窄首列），并补偿 `.markdown-preview-view` 顶部内边距防止正文透出；**Live Preview 绝不垂直限高**，并在编辑聚焦期间锁定列宽（`0px` 打字跳动），失焦后平滑重算。
- **`T4` 数值列自动右对齐与等宽数字**：自动识别货币、百分比与带单位数值列并右对齐（`tabular-nums`），显式 `:---:` / `---:` 居中或右对齐优先；版本号（`1.13.0`）、IPv4 与 ISO 日期保持左对齐。
- **`T5` 溢出渐隐阴影与轻量视觉节奏**：在非滚动外层宿主边缘渲染 `12px` 渐隐阴影（二维冻结时自动右移至冻结首列右侧），配合 `6+` 行柔和隔行底色与桌面行悬停高亮（墨水屏与打印自动隐藏）。
- **`T6` 阅读态零常驻微交互**：
  - 点击表头（或 `Enter`/`Space`）执行纯内存三态排序（升序 -> 降序 -> 恢复原序），支持数值/货币/SI+IEC/万亿单位换算/日期/中文拼音，空值占位符始终置底。
  - 悬停右上角浮现轻量 `[⤢ | TSV]` 胶囊（`top: -21px` 不遮挡表头文字，墨水屏/打印/Live Preview 隐藏）。
  - 全屏检视模态框采用外层 `min(94vw, max(720px, var(--rmd-modal-target-w, 94vw))) × 90vh` 公式，窄屏不溢出、4K 大屏不过度拉伸成空白鸿沟；单行 `44px` 顶栏含标题、`复制 TSV` 与单一 `×` / `Esc` 关闭，零统计徽章噪声。
  - `TSV` 复制复用可见文本提取器，不泄露 `.katex-mathml` 或排序箭头，自动反转义 `\|` 并折叠单元格内换行/制表符。
- **`T7` 表头分隔条零联动手动调宽**：鼠标移至表头相邻列边界时浮现细线与抓手（静息全透明、无视觉噪声），拖拽仅重分配两侧相邻列宽（`table-layout: fixed` 锁定总宽与对称中心轴，其余列 `0px` 联动；二维冻结首列时同步移动左侧阴影，并安全支持窄列自动折行）；双击分隔条立即恢复 `P85` 自动列宽。支持阅读视图、全屏检视框与 Live Preview 外部悬浮层（编辑聚焦时自动隐藏且零节点侵入 `table.table-editor`），不改写原文。

### 全局长文阅读增强（`M1`–`M6`）
- **`M1` 宽幅 Mermaid / SVG 全屏精读与可选代码块破栏**：完整适配真实 Obsidian 异步 Mermaid 渲染（Reading View `div.el-pre > div.mermaid` 与 CM6 Live Preview `.cm-embed-block.cm-lang-mermaid`，自动避让 `.edit-block-button` 与 `.svg-icon` 图标），提供与表格一致的右上角悬浮 `[ ⤢ ]` 全屏检视按钮（含 Callout 嵌套图表、不误触发 Live Preview 源码编辑）；支持阅读态点击图表或悬浮 `[ ⤢ ]` 弹出 `94vw × 90vh` 检视窗（`15%–600%` 以鼠标指针为中心缩放、`1:1` 按钮、拖曳平移、键盘快捷键、`Esc` 关闭，完整保留 `<foreignObject>` 文字与内部样式）。
- **`M2` 中西文混排微距与防孤字折行**：在支持的渲染内核上通过 `@supports` 渐进启用 `text-autospace: normal` 与 `text-wrap: pretty / balance`，**不向原文或剪贴板注入任何空格**。
- **`M3` 章节“上松下紧”间距秩序**：阅读态 `h1`–`h4` 采用 `1.7em / 0.55em` 呼吸节奏、`scroll-margin-top: 24px` 锚点留白与轻量下边框。
- **`M4` 墨水屏高对比精读模式**：纯 `#FFFFFF` 画布、纯 `#000000` 文字与实线网格（`2px` 表头 / `1.5px` 单元格）、`#D6E8FF` 浅蓝表头、BOOX 安全的粉彩底色+纯黑文字 Callout、高对比 Mermaid SVG，以及零阴影/零过渡/零斑马纹；支持 `自动检测`（严格匹配电子墨水设备 UA 或 `(monochrome)` 媒体查询，绝不误判桌面“减少动画”选项）、`强制开启`、`关闭`。
- **`M5` 多属性笔记首屏自动收拢**：在阅读态当属性项数超过阈值（默认 `0` 关闭，可设 `3–12` 项）时调用原生折叠状态收拢属性区，尊重用户手动展开/收起，不影响 Live Preview。
- **`M6` 极细主题融合滚动条**：现代内核使用 `scrollbar-width: thin`，Chromium `85–120` 自动回退 `6px` 圆角 `::-webkit-scrollbar`。

### AI 审阅批注与迭代修订套件（`A1`–`A4`）
- **`A1` 无损单轮 `<note>.annotations.md` 协议与精确锚点**：按原文行号从上到下规范排序，自动追踪 `H1–H6` 章节面包屑（`§...`）、精确 `L<start>-L<end>` 行号、表格语义坐标 `表格(行: \`...\`, 列: \`...\`)`（兼容 `T6` 排序后行定位）及 Mermaid 节点 `Mermaid(节点: \`...\`)`。采用代码块感知的无损解析器，评论含 `---`、代码块、列表或 `>` 引用均可 100% 无损往返。
- **`A2` 零污染旁注存储与镜像库自动保护**：默认优先写入同目录 `<note>.annotations.md`；当检测到 `notesync` 镜像库（根目录同时含 `00_最近更新.md` 与 `00_目录总览.md`）、用户选定插件目录模式或遇 `EACCES`/`EROFS` 只读目录时，自动回退至 `<configDir>/plugins/readable-md/annotations/`（兼容 `.obsidian` 与 `.obsidian-mobile`）；自动跳过 `*.annotations.md` 防止套娃批注；清空全部批注时物理删除旁注文件，绝不修改任何 `<note>.md` 原文。
- **`A3` 显式「审阅批注模式」与可折叠右侧抽屉**：
  - 默认处于纯净阅读态（`reviewAnnotationMode = false`），划词与 `Ctrl+C` 复制 **0 弹窗干扰**，右上角仅保留克制的 `✎ 批注` 微胶囊（含清单切换入口）。
  - 开启审阅模式后，阅读视图划选正文或表格单元格即弹出 6 意图气泡（`修改` / `补充` / `删除` / `细化` / `重构` / `提问`）；点击 Mermaid 节点弹出带 `⤢ 放大` 副按钮的节点批注气泡。表格单元格仅用 CSS class/伪元素标记，**0 文本污染**。
  - 可折叠右侧抽屉在 `>= 900px` 宽窗格以 `320px` flex 列展开并联动 `BreakoutLayoutManager` 重新居中宽表（`0px` 页面溢出），`< 900px` 自动切换为浮层抽屉；内置存储路径徽章、审阅开关、`[ 复制 AI 指令 ]`（一键生成含 `@<note>.annotations.md` 的 AI 修订包）、两步 `[ 清空 ]`、7 意图筛选芯片、点击卡片定位脉冲、行内编辑与删除。
- **`A4` Live Preview 零气泡快捷批注框**：实时预览下绝不弹出划词气泡、绝不侵入 `.cm-table-widget` DOM；通过编辑器右键菜单（`editor-menu`）或全局命令唤起 `QuickAnnotationModal`，自动预填选区、`L<start>-L<end>`、章节面包屑与 Markdown 表格坐标。

---

## 多端 Syncthing 安全双层配置与 4K 调优

插件将 **3 项本机屏幕专属档案** 与 **22 项跨设备全库共享设置** 彻底分离，并分别提供底部独立重置按钮（`重置本机屏幕档案` 与 `恢复全库默认设置`）：

| 存储层 | 持久化位置 | 是否随 Syncthing 同步 | 包含配置项 |
| :--- | :--- | :---: | :--- |
| **本机屏幕专属档案** | `app.loadLocalStorage`/`saveLocalStorage`（`v1.16.x` 原生，旧版自动回退 Vault 作用域 `window.localStorage`） | **否（仅本机）** | `einkHighContrastMode`（墨水屏模式）、`deviceBreakoutOverride`（破栏覆盖）、`deviceMaxBreakoutWidthPx`（留空继承全库、`0` 无上限、`960–3200 px`） |
| **跨设备全库共享设置** | `.obsidian/plugins/readable-md/data.json` | **是（全库共享）** | `T1`–`T7`、`M1`–`M6` 与 `A1`–`A4`（`enableAnnotationSuite`、`annotationStorageMode`、`showAnnotationIndicator`）共 22 项开关、上限（`960–3200 px` + 配套 `无上限` 按钮）、边距、阈值等 |

### 4K 显示器推荐用法
1. 跨设备全库 `maxBreakoutWidthPx` 维持默认 **`1440 px`**（避免平板与笔记本眼动距离过长）。
2. 在 **4K 桌面机** 的“本机屏幕专属档案 -> 本机最大展开宽度 (px)”点击 **`2400`** 或 **`无上限`（`0`）**，即可在本机解锁宽表与宽架构图大视野，**不会写入 `data.json` 或覆盖其他同步设备**。

### 命令面板快捷键命令
- **`切换本机墨水屏高对比模式`**（`toggle-eink-high-contrast`）：仅写入本机存储，`data.json` 字节不变。
- **`刷新当前视图表格与宽图排版`**（`refresh-readable-md-layout`）：立即重算当前已打开 Markdown 视图的表格与宽图布局。
- **`切换审阅批注模式`**（`toggle-review-annotation-mode`）：显式开启/关闭阅读态划词批注气泡（仅内存状态，不写入 `data.json`）。
- **`打开/收起批注面板`**（`toggle-annotation-drawer`）：切换当前阅读视图右侧批注抽屉并重算宽表居中。
- **`为当前选区添加 AI 审阅批注`**（`add-ai-review-annotation`）：弹出快捷批注框（适配 Live Preview 与阅读视图）。
- **`复制当前文档 AI 修订指令包`**（`copy-ai-revision-prompt`）：复制规范排序的 AI 修订清单（同目录模式附带 `@<note>.annotations.md` 引用）。
- **`清空当前文档全部批注`**（`clear-document-annotations`）：清空并物理删除当前文档对应的 `.annotations.md` 文件。

---

## 单篇笔记 Frontmatter `cssclasses` 覆盖

在笔记 YAML Frontmatter 中按需添加：

```yaml
---
cssclasses:
  - rmd-no-breakout   # 禁止本篇所有宽表与宽图破栏
  - rmd-table-full    # 允许本篇宽表尽量铺满当前窗格可用宽度
  - rmd-table-nowrap  # 强制本篇表格单元格保持单行不折行
---
```

---

## 安全安装到 Obsidian Vault

仓库提供参数化、无硬编码路径的安装脚本（默认 `--dry-run` 仅预览文件体积与 SHA-256 校验和）：

```bash
# 1. 构建生产产物（manifest.json、main.js、styles.css）
npm run build

# 2. 预览部署计划（默认 dry-run，不修改 Vault）
bash scripts/install-to-vault.sh --vault /path/to/your/vault

# 3. 确认后正式写入并自动校验 SHA-256（桌面端 .obsidian）
bash scripts/install-to-vault.sh --vault /path/to/your/vault --apply

# 4. （可选）多端分配置目录（如移动端/平板/墨水屏 .obsidian-mobile，或 Send-Only 镜像库首次初始化插件目录）
bash scripts/install-to-vault.sh --vault /path/to/your/vault --config-dir .obsidian-mobile --apply
bash scripts/install-to-vault.sh --vault /path/to/mirror-vault --config-dir .obsidian --create-config --apply
```

安装完成后在 Obsidian「设置 -> 第三方插件」中启用 **Readable MD — Smart Tables & Prose**。

---

## 开发、构建与验证命令

```bash
npm install            # 安装开发依赖（零 runtime dependencies）
npm run typecheck      # TypeScript 严格模式类型检查（ES2018）
npm run build          # esbuild 生产构建 + Chromium-85 CSS 压缩 + 双指标包体审计
npm test               # 自动触发构建并运行全部 Vitest 单元与兼容性棘轮测试
npm run test:visual    # 运行 Playwright 多视口（9 档视口）与 QC-01–QC-17 视觉门禁
npm run verify:all     # 一键执行 typecheck + build + test + test:visual
```

---

## 文档索引

| 文档 | 说明 |
| :--- | :--- |
| [AGENTS.md](./AGENTS.md) | **工程宪章与 3 层上下文入口**：可执行命令矩阵、Backend/Frontend 模块所有权、五条核心红线与双层存储规范（配合 `.agents/rules/`） |
| [docs/01_obsidian_readable_md_architecture_and_design.md](./docs/01_obsidian_readable_md_architecture_and_design.md) | **完整架构与设计方案**：CJK `P85` 列宽引擎、宽表对称破栏几何模型、Reading View / Live Preview 无损适配方案、阅读性增强全景特性矩阵与路线图 |
| [docs/02_upstream_research_and_contracts.md](./docs/02_upstream_research_and_contracts.md) | **上游契约与运行时真相**：`notesync` 核心算法对照、Obsidian `v1.16.x` 主力基线与 `1.5.0+` / Chromium 85 兼容契约、预检风险矩阵与 `src/types.ts` 接缝 |
| [docs/DESIGN.md](./docs/DESIGN.md) | **UI/UX 与视觉契约**：Stitch 视觉基线、Light/Dark/E-Ink/Print 令牌矩阵、z-index 层级、4K 模态框防过度拉伸、9 视口与 `QC-01`–`QC-17` 高密区 Playwright 检验标准 |
| [docs/plans/README.md](./docs/plans/README.md) | **6 阶段实施总控与 100% 需求追溯矩阵**：Phase 0–5 DAG、并行文件锁规则与实时状态台账 |
| [docs/DECISIONS_AND_LESSONS.md](./docs/DECISIONS_AND_LESSONS.md) | **架构决策记录（ADR `D-001+`）与经验避坑台账（`L-001+`）**：全程可追溯的工程决策与门禁拦截记录 |
