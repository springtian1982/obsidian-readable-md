# Obsidian Readable MD — 智能表格列宽、自适应破栏与阅读性增强完整设计方案

> **项目路径**：`/home/springtian/code_projects/obsidian-readable-md`  
> **插件标识**：`readable-md`（显示名称：**Readable MD — Smart Tables & Prose**）  
> **状态**：架构设计稿 v1.0（待评审确认后进入 Phase 1 编码）  
> **设计源流**：继承 `notesync` 阅读台 `NS.OFM.enhanceProseTables()`（`D-027` / `L-046`）、墨水屏高对比适配规范（`D-029`）与《通用阅读器与知识工作台 UX 设计宪章》（`07_reader_ux_principles_and_design_preferences.md`）

---

## 一、背景、痛点诊断与设计第一性原理

### 1.1 Obsidian 原生 Markdown 阅读与表格排版的四大痛点

在中英文混排的技术架构文档、对比评测矩阵与知识治理笔记中，Obsidian 默认的 Markdown 渲染存在四个高频影响阅读心流的结构性痛点：

1. **多列中文短词被挤成“一字一行竖排”**：浏览器原生 `table-layout: auto` 按整列最大字符长度线性抢占宽度。当一张表同时包含「阶段 / 状态 / 负责人」等短中文列与「详细说明 / 根因分析」等长文本列时，长文本列会吞噬 80% 以上宽度，把短中文列和表头挤压成逐字竖排，扫视效率急剧下降。
2. **单行极端离群值绑架整列比例**：若某列 30 行里 29 行只有 10 个字，仅 1 行写了一段 120 字的补充备注或超长内联代码（`` `very_long_config_identifier_path` ``），原生布局会把整列按 120 字拉宽，连带压扁相邻列。
3. **默认 `700px` 缩减栏宽（Readable Line Length）过早触发横向滚动条**：开启「缩减栏宽」后，正文保持在舒适的 `700px` 左右，在 2K/3K/4K 桌面显示器上两侧留有大量空白；然而 5 列以上的数据表与宽幅 Mermaid 架构图也被锁死在 `700px` 窄笼子里，明明窗口两侧空着几百像素，用户却不得不频繁左右拖动表格滚动条。
4. **长表纵向与横向扫视迷航**：超过 20 行的对比表向下滚动后表头消失，向右滚动后首列行名消失；未写 `---:` 的数值/百分比列参差不齐；在彩墨/墨水屏（如 Boox Nova3 Color）上，主题默认的半透明浅灰表格线与斑马纹直接隐形。

### 1.2 核心设计红线与第一性原理

本插件严格遵循以下五条不可妥协的设计原则：

1. **100% 纯视图渲染层增强，零源文件改写**：绝不向用户的 `.md` 源文件写入 `<colgroup>`、内联 HTML 样式、全角/半角空格或任何格式化污染；卸载插件后 Vault 原文零残留。
2. **双模态宽度策略（Dual-Modal Width）**：
   - *线性长文精读模态*：段落、列表、引用保持 Obsidian 原生 `--file-line-width`（约 `700px`），保障最佳眼球换行回扫跨度；
   - *二维结构化数据模态*：仅当顶层表格（或可选宽幅图表）的自然理想宽度超过正文栏宽时，自动按需向两侧窗口空白**对称扩展**；窄小 2–3 列表格仍保持在正文栏内，杜绝“两列短表硬撑到全屏导致视线断裂”的反模式。
3. **Live Preview 编辑态 100% 无损兼容**：在 CodeMirror 6 实时预览模式下，不包裹或重挂载原生 `table.table-editor` 节点、不打断行列拖拽手柄与 `+` 增行/增列控件，且在**单元格聚焦编辑期间完全冻结列宽重算**，杜绝打字时列宽跳动。
4. **减法优于加法，渐进式披露**：严禁在每个表格上方挂载常驻工具条或“X 行 × Y 列”统计噪音徽章；所有辅助微操作（如只读排序、全屏弹窗查看、复制 TSV）仅在阅读态按需悬浮或点击触发。
5. **跨设备 Syncthing 同步安全解耦**：桌面高分屏（如 Surface Book 3）、平板（如 Samsung Tab A9+）与墨水屏（如 Boox Nova3 Color）共用同一个 `.obsidian/` 目录时，**全局排版规则**与**单设备屏幕物理开关（如墨水屏高对比模式）**分层存储，互不污染；运行时产物保持零外部依赖与 ES2018 兼容（覆盖 Android 10 WebView / Chromium 85+ 至最新桌面 Electron）。

### 1.3 总体架构全景图

```mermaid
flowchart LR
    subgraph Vault["Obsidian Vault (.md 零修改)"]
        MD["Markdown 原文"]
        FM["Frontmatter cssclasses (可选单篇覆写)"]
        SIDECAR["{note}.annotations.md 伴生批注 (或镜像插件目录回退)"]
    end

    subgraph Pipelines["双视图无损接入管线"]
        RV["Reading View 管线 (MarkdownPostProcessor)"]
        LP["Live Preview 管线 (CM6 .cm-table-widget 观察器 + editor-menu)"]
        PR["PDF / 打印导出回退 (@media print 版心锁)"]
    end

    subgraph Engines["核心排版、阅读性与 AI 批注引擎"]
        SIZER["1. SmartTableSizer (CJK 1.85x + P85 四档列宽 + 数值识别)"]
        BREAK["2. BreakoutLayoutEngine (ResizeObserver 对称破栏几何)"]
        FREEZE["3. FreezeViewportController (吸顶表头 + 超宽长表二维冻结 + 溢出阴影)"]
        PROSE["4. ProseReadabilitySuite (宽图破栏 + 中西文微距 + 墨水屏档案)"]
        ANN["5. AiAnnotationEngine (A1-A4: 显式审阅模式 + 6 意图气泡 + 伴生 AI 清单)"]
    end

    subgraph Storage["双层配置存储 (Syncthing 安全)"]
        SYNC["data.json (跨端同步排版阈值与模块开关)"]
        LOCAL["Vault localStorage (单设备屏幕档案: 墨水屏 / 最大破栏比)"]
    end

    MD --> RV
    MD --> LP
    FM --> BREAK
    SYNC --> Engines
    LOCAL --> Engines
    RV --> SIZER
    LP --> SIZER
    SIZER --> BREAK
    BREAK --> FREEZE
    RV --> PROSE
    LP --> PROSE
    RV --> ANN
    LP --> ANN
    ANN <--> SIDECAR
    ANN --> BREAK
    FREEZE --> PR
```

---

## 二、核心引擎一：CJK 智能列宽与数值排版引擎（`SmartTableSizer`）

完整移植 `notesync` 的 `enhanceProseTables()` 核心算法，并针对 Obsidian 特有的内联富节点（Wikilink 别名、KaTeX 公式、内联标签与缩略图）做专门升级。

### 2.1 Obsidian 富文本感知的视觉字宽计算（`measureCellVisualUnits`）

在 Obsidian 单元格中直接读取 `cell.textContent` 会遇到两类失真：一是 KaTeX 渲染节点同时包含 `.katex-html` 与隐藏无障碍节点 `.katex-mathml`（导致公式字符被重复计数 2~3 倍）；二是内联图片 `![[img.png|160]]` 的 `textContent` 为 `0` 却实际占据固定像素宽度。因此采用以下富节点归一化度量：

1. **可见文本提取**：深度遍历单元格子节点，跳过 `.katex-mathml`、`.cm-formatting`（Live Preview 隐藏语法符）、`aria-hidden="true"` 图标及 `display: none` 节点；对于 `[[Long/Path/Note|短别名]]` 仅统计渲染后的可见别名文本。
2. **中日韩视觉字宽加权**：
   - 匹配 CJK 统一表意文字、全角标点与日韩假名（`/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u30ff\uac00-\ud7af]/`）：记 **`1.85`** 视觉单位；
   - ASCII / 拉丁字母 / 数字 / 半角符号：记 **`1.0`** 视觉单位（连续空白折叠为单个空格）。
3. **非文本内联媒体折算**：
   - 若单元格内含 `.katex-html`：优先按已挂载节点的 `offsetWidth / 8.2` 折算视觉单位（未挂载时按可见符号长度 $\times 1.15$ 保底）；
   - 若单元格内含 `<img>` / `<svg>`：按声明的 `width` 属性或渲染宽度 `px / 8.2` 累加视觉单位，确保含架构缩略图的列不会被压扁。
4. **不可断长 Token 探测（`hasLongUnbrokenToken`）**：检测是否存在长度 `>= 22` 的连续非 CJK 字符串（如 URL、环境变量名、文件路径）或 `>= 22` 字符的内联 `<code>`。

### 2.2 `P85` 分位数采样与四档列型分类矩阵

每个表格最多采样前 `60` 行数据（保证百行大表计算耗时 `< 1.5ms`），对第 $c$ 列非空单元格的视觉单位升序排列，提取最大值 $U_{\max}$、85% 分位数 $U_{p85}$ 以及表头视觉单位 $U_{\text{head}}$：

| 列档位 | 判定条件 | 最小像素保底 `minPx` | 比例权重 `weight` | 单元格附加类与断词策略 | 典型场景 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1 · 紧凑列** | $U_{\max} \le 12$ 且 $U_{\text{head}} \le 13$ | $\text{clamp}(72,\ \max(U_{\text{head}}, U_{\max}) \times 8.8 + 28,\ 156)$ | $\max(8,\ \max(U_{\text{head}}, U_{\max}) \times 1.1)$ | $U_{\max} \le 11$ 时加 `.rmd-col-compact`（`white-space: nowrap`）；否则 `.rmd-col-short` | 编号、状态、日期、优先级、2~6 字中文短词 |
| **Tier 2 · 短文本列** | $U_{p85} \le 24$ 且 $U_{\max} \le 34$ | $\text{clamp}(116,\ \max(U_{\text{head}} \times 8.4,\ U_{p85} \times 7.2) + 28,\ 220)$ | $\max(14,\ U_{p85} \times 1.15)$ | `.rmd-col-short`（`word-break: keep-all; overflow-wrap: break-word`） | 模块名称、短语结论、API 路由 |
| **Tier 3 · 中等说明列** | $U_{p85} \le 54$ | $\text{clamp}(168,\ \max(U_{\text{head}} \times 8.0,\ \min(U_{p85}, 34) \times 7.0) + 28,\ 270)$ | $\text{clamp}(22,\ U_{p85} \times 1.05,\ 46)$ | 自然多行折行（`overflow-wrap: break-word`） | 核心职责、配置说明、优缺点摘要 |
| **Tier 4 · 长正文列** | $U_{p85} > 54$ | $260$ | $\text{clamp}(36,\ U_{p85} \times 0.9,\ 72)$ | 自然多行折行，吸收宽屏剩余空间 | 详细根因分析、长段引用与多句描述 |

**三项边界修正规则**：
1. **长代码/标识符抬升**：若该列 `hasLongUnbrokenToken == true` 且 `minPx < 168`，强制抬升 `minPx = 168` 并移除 `.rmd-col-compact`，同时通过 CSS 限定 `table code { overflow-wrap: anywhere; }` 让超长代码在自身列内安全折行而不撑爆整表。
2. **表头 `18` 单位智能折行分界**：
   - 当 $0 < U_{\text{head}} \le 18$ 时：`<th>` 保持 `white-space: nowrap`，并将 `minPx` 抬升至 $\max(\text{minPx},\ \min(240, \text{round}(U_{\text{head}} \times 8.4 + 28)))$，保证常规表头永远单行清爽呈现；
   - 当 $U_{\text{head}} > 18$ 时：为 `<th>` 标记 `.rmd-wrap-th`（允许按词折行），防止带长括号解释的表头浪费大量水平宽度。
3. **跨行/跨列（`colspan` / `rowspan`）安全降级**：检测到合并单元格时跳过按列索引的权重注入，仅对所有 `<th>` 施加视觉字宽 `min-width` 保底，避免列索引错位。

### 2.3 数值列语义自动识别与等宽数字对齐（相比 NoteSync 的新增进化）

在日常编写 Markdown 表格时，作者极少手动为每一列补写 `---:` 右对齐语法，导致金额、耗时、百分比、版本号混排时小数点与位数无法纵向对齐：

- **全表默认启用 `font-variant-numeric: tabular-nums`**：所有表格内的阿拉伯数字自动使用等宽字形，保证纵向扫视位数一致。
- **无显式对齐时的数值列自动右对齐（`.rmd-col-numeric`）**：
  - 前提：该列在 Markdown 原文中**未显式声明** `align="center"` / `align="right"`（尊重作者显式意图）；
  - 判定：采样行中非空且非占位符（`-` / `—` / `N/A` / `无`）的单元格数量 $\ge 2$，且 $\ge 80\%$ 匹配纯数值/货币/百分比/工程量纲模式：
    `^[+-≈~]?\s*[$¥€£]?\s*\d[\d,._]*(\s*(%|‰|ms|s|m|h|KB|MB|GB|TB|px|pt|x|×|fps|bps|W|Hz|元|万|亿))?$`
  - 效果：自动为该列 `<th>` 与 `<td>` 添加 `.rmd-col-numeric`（`text-align: right; white-space: nowrap;`），财务指标、基准测试延迟与百分比瞬间拥有出版级对齐质感；而 ISO 日期（`2026-12-26`）与语义化版本号（`v1.13.0`）则保持左对齐 + `tabular-nums` + `nowrap`。

---

## 三、核心引擎二：宽表自动对称破栏几何引擎（`BreakoutLayoutEngine`）

用户明确期望：**“当多列表格总宽度超过正文窄栏时，自动横向扩展利用窗口空白宽度，而正文段落仍保持原栏宽。”** 要在 Obsidian 复杂的分屏、侧栏折叠与行号槽环境中把这个体验做到零瑕疵，必须避开社区常见 CSS 片段的两个经典陷阱。

### 3.1 为什么严禁使用 `100vw` 或对滚动容器直接加 `container-type`

- **陷阱 A（`calc(50% - 50vw)` 溢出事故）**：`100vw` 是整个操作系统窗口宽度，包含左侧文件树、右侧大纲面板以及并排分屏的其他笔记窗格。一旦使用 `100vw`，表格会直接钻进左右侧边栏底下，或把分屏窗格撑出整页横向滚动条。
- **陷阱 B（对 `.cm-scroller` 强加 `container-type: inline-size`）**：CSS Containment 会改变 `position: fixed` 后代的包含块基准，容易导致 CodeMirror 6 的双链自动补全弹窗、悬浮提示或拖拽手柄坐标偏移。

### 3.2 单叶级 `ResizeObserver` + 三段式对称破栏几何公式

插件为每个打开的 Markdown 视图叶（`.workspace-leaf-content[data-type="markdown"]`）挂载一个轻量级 `ResizeObserver`（`requestAnimationFrame` 合批节流），实时测量当前窗格滚动视口（Reading View 为 `.markdown-preview-view`，Live Preview 为 `.cm-scroller`）与正文列容器（`.markdown-preview-sizer` 或 `.cm-content`）的真实几何边界：

1. **计算左右真实可用安全净空**：
   - 设滚动视口内容区左右边界为 $[L_{\text{pane}}, R_{\text{pane}}]$，两侧保留呼吸边距 $G = 28\text{px}$（若 Live Preview 开启了行号/折叠槽 `.cm-gutters`，左边界自动内缩至 $R_{\text{gutters}} + 16\text{px}$）；
   - 设正文列当前实际渲染左右边界为 $[L_{\text{prose}}, R_{\text{prose}}]$，正文宽 $W_{\text{prose}} = R_{\text{prose}} - L_{\text{prose}}$；
   - 左净空 $\Delta_{\text{left}} = \max(0,\ L_{\text{prose}} - (L_{\text{pane}} + G))$，右净空 $\Delta_{\text{right}} = \max(0,\ (R_{\text{pane}} - G) - R_{\text{prose}})$；
   - **最大对称单侧外扩量**（确保破栏后表格中轴线与正文中轴线 **100% 严格共线**，绝不歪斜，且绝不触碰任何一侧边界）：
     $$\Delta_{\max} = \min\big(\Delta_{\text{left}},\ \Delta_{\text{right}},\ \frac{W_{\text{cap}} - W_{\text{prose}}}{2}\big)$$
     其中 $W_{\text{cap}}$ 为可配置的最大视觉展开上限（默认 `1440px`，避免在 32 寸 4K 超宽全屏单栏下视线横向摆幅过大；可设为无上限）。
   - 当前窗格最大允许对称表格宽度：
     $$W_{\text{avail}} = W_{\text{prose}} + 2\Delta_{\max}$$

2. **计算表格自身理想展开宽度 $W_{\text{ideal}}$**：
   - 保底总宽：$W_{\text{min}} = \sum_{c=1}^{N} \text{minPx}_c$；
   - 舒展理想宽：$W_{\text{ideal}} = \sum_{c=1}^{N} \max(\text{minPx}_c,\ \text{round}(\text{weight}_c \times 9.5 + 32))$（让中等/长说明列在空间充裕时减少不必要的折行行数，但紧凑列绝不被虚胖拉宽）。

3. **三段式自适应决策（拒绝过度拉伸，也拒绝过早滚动）**：
   - **区间 ① · 窄表守栏（$W_{\text{ideal}} \le W_{\text{prose}}$ 或未开启缩减栏宽）**：
     **不破栏**（`width: 100%; margin-inline: 0`）。2~3 列短表稳稳对齐在 `700px` 正文栏内，紧凑清晰。
   - **区间 ② · 中宽表按需对称外扩（$W_{\text{prose}} < W_{\text{ideal}} \le W_{\text{avail}}$）**：
     目标宽度取 $W_{\text{target}} = W_{\text{ideal}}$，单侧负边距 $-\frac{W_{\text{target}} - W_{\text{prose}}}{2}$。表格**恰好外扩到它需要的舒适宽度**即止，既无内部横向滚动条，也不会被硬拽到屏幕边缘产生空洞。
   - **区间 ③ · 超宽表触顶外扩 + 内部平滑滚动（$W_{\text{ideal}} > W_{\text{avail}}$）**：
     外层容器对称扩满至 $W_{\text{avail}}$，若 $W_{\text{min}} > W_{\text{avail}}$，激活标记 `.is-overflowing-x`，由表格滚动层承接内部横向平滑滚动，整篇 Markdown 页面本身始终 **0 水平溢出**。

4. **上下文隔离与打印保护（安全护栏）**：
   - **嵌套表格免破栏**：位于 `.callout`、`blockquote`、`li`（列表项缩进内）、`.hover-popover`（双链悬浮小窗）、`.markdown-embed`（内嵌块）或 `.canvas-node` 内的表格自动禁用负边距破栏，严格约束在父卡片内部；
   - **PDF / 打印导出自动归位**：`@media print` 下强制重置 `width: 100% !important; max-width: 100% !important; margin-inline: 0 !important;`，防止导出 A4 PDF 时左右裁切；
   - **单篇笔记 `cssclasses` 覆写**：
     - `rmd-no-breakout`：强制本篇所有表格留在正文窄栏内；
     - `rmd-table-full`：本篇宽表直接拉满至 $W_{\text{avail}}$；
     - `rmd-table-nowrap`：适合纯参数/日志表，所有单元格禁止自动折行。

---

## 四、核心引擎三：Obsidian 双渲染管线（Reading View + CM6 Live Preview）无损接入

Obsidian 的阅读视图与实时预览拥有完全不同的底层 DOM 契约，必须采用“同算法内核、分管线挂载”策略：

| 对比维度 | Reading View（阅读视图） | Live Preview（实时预览 / 编辑模式） |
| :--- | :--- | :--- |
| **宿主 DOM 结构** | `.markdown-preview-sizer > div.el-table > table` | `.cm-content > div.cm-embed-block.cm-table-widget > div.table-wrapper > table.table-editor` |
| **接入钩子** | `this.registerMarkdownPostProcessor((el, ctx) => ...)` | 基于活跃叶 `.cm-content` 的受控 `MutationObserver` + `workspace.on("layout-change" / "active-leaf-change")` |
| **列宽写入方式** | 注入 `<colgroup><col style="width: X%; min-width: Ypx"></colgroup>` + `th.style.minWidth` + `table.style.minWidth` | **零新增子节点**：不插入 `<colgroup>`、不新增外层包裹 `div`，直接将 `width: X%` 与 `min-width: Ypx` 写入首行单元格（`th`/`td`）并设置 `table.style.minWidth` |
| **破栏几何挂载点** | 作用于顶层 `div.el-table`（或顶层自建 `.rmd-table-host`） | **直接作用于外层 `.cm-embed-block.cm-table-widget`**——使 Obsidian 原生 `.table-wrapper`、行列拖拽手柄及右侧/底部 `+` 增列/增行热区整体同步外扩，坐标零错位 |
| **编辑防抖与焦点锁** | 纯只读，支持可选点击表头临时排序 | **`:focus-within` 冻结锁**：只要光标正在该表格任意单元格内编辑或选区处于组件内，**立即跳过列宽与破栏重算**，待 `focusout` 退出表格后再下一帧平滑刷新 |
| **第三方表格避让** | 自动跳过 `.dataview.table-view-table`（可通过设置开关选择是否纳管 Dataview 表格）与 `.bases-view` | 原生避开 `.bases-view` 与代码块 |

### 双模式渲染与编辑冻结交互时序

```mermaid
sequenceDiagram
    participant U as 用户 (阅读 / 编辑)
    participant OB as Obsidian 视图容器
    participant LP as LivePreview 观察器
    participant SZ as SmartTableSizer
    participant BK as BreakoutLayoutEngine

    OB->>LP: 渲染或更新 .cm-table-widget
    LP->>LP: 检查 widget.matches(":focus-within")?
    alt 用户正在单元格内打字编辑
        LP-->>OB: 冻结跳过 (保持当前列宽零抖动)
        U->>OB: 完成输入并失焦离开表格 (focusout)
        OB->>LP: 触发延迟一帧重算 (rAF)
    end
    LP->>SZ: 采样前 60 行计算 CJK P85 四档权重 & 数值列
    SZ-->>LP: 返回 colSpecs[] + totalMinPx + totalIdealPx
    LP->>BK: 结合当前窗格 ResizeObserver 净空计算对称破栏宽度
    BK-->>OB: 更新 .cm-table-widget 宽度/居中负边距 & 首行单元格 width/minWidth
```

---

## 五、提升阅读性的全景特性矩阵（思考与扩展建议清单）

围绕“如何让 Obsidian 里的复杂 `.md` 技术与知识文档读起来像现代精排出版物一样轻松”，结合 `notesync` 已验证经验与现代 Chromium 排版能力，梳理出以下**值得纳入项目路线图的高价值阅读性特征**，按 **表格深度增强（T 系列）** 与 **Markdown 全局长文阅读增强（M 系列）** 分类分级：

### 5.1 表格阅读性深度增强特性（`T1` – `T7`）

| 编号 | 优先级 | 特性名称 | 解决的真实阅读痛点 | 核心工程实现要点（遵循零噪音原则） |
| :--- | :---: | :--- | :--- | :--- |
| **T1** | **P0** | **CJK `1.85x` + `P85` 四档智能列宽与防竖排断词** | 中文短列被挤成一字竖排；单行长备注或长 `<code>` 撑坏整表比例 | §2 核心引擎；区分紧凑不折行列、短词保词列、中长正文列及 `18` 单位表头折行阈值 |
| **T2** | **P0** | **宽表自动对称破栏 + 窄表守栏 + 打印自动归位** | `700px` 缩减栏宽下两侧空白巨大，5 列以上表格却被迫横向滚动 | §3 几何引擎；严格中轴对称、避让 `.cm-gutters` 行号槽与嵌套块，`@media print` 自动回退 `100%` |
| **T3** | **P1** | **二维智能冻结视口（吸顶表头 + 超宽长表首列冻结）** | 读 30 行长表滚到一半忘了第 4 列是什么指标；向右滚到第 8 列忘了当前行对应哪个对象 | **极其关键的 CSS 分流设计**：<br>① **已装入破栏宽度的表格（占 85%+）**：**不设 `overflow-x: auto`**（避免 CSS 隐式创建纵向滚动上下文阻断 sticky），使 `thead th { position: sticky; top: 0 }` 直接相对笔记主滚动区原生吸顶！<br>② **既横向溢出且行数 `>= 18` 的超宽长矩阵**：启用 `max-height: 75vh; overflow: auto` 二维冻结容器，**顶部表头吸顶 + 紧凑首列（`<= 220px`）左侧 `sticky` 冻结**同步生效！ |
| **T4** | **P1** | **数值/百分比/量纲列自动右对齐与全表 `tabular-nums`** | 未手写 `---:` 的指标、金额、延迟毫秒数参差不齐，难以纵向快速比对数量级 | §2.3 规则；全表启用等宽数字字形，自动识别 `>= 80%` 纯数值/单位列右对齐，尊重作者显式对齐 |
| **T5** | **P1** | **横向溢出渐隐阴影指示器 + 桌面行悬浮视线导引** | 隐藏式滚动条下用户不知道右侧还有隐藏列；超宽表从左扫到右容易串行 | 仅在 `.is-overflowing-x` 表格上根据 `scrollLeft` 动态切换左右 `12px` 柔和边缘阴影（滚到底即消）；桌面指针悬浮 `tr:hover` 提供极克制的低对比行底色导引，6 行以上长表提供可选 `2.5%` 极淡偶行底纹 |
| **T6** | **P2** | **Reading View 零驻留按需微交互（只读排序 / `⤢` 全屏检视 / 复制 TSV）** | 阅读态想按某列指标高低排个序，或 12 列超大表想全屏展开细看，或复制到 Excel 带着转义竖线 `\|` | **零常驻工具条**：① Reading View 点击表头即可内存态升/降序/复位（绝不改 `.md` 文件）；② 仅当鼠标移入大表右上角热区时浮现极简半透明 `⤢`（`94vw × 90vh` 模态框全屏查看，`Esc` 关闭）与 `复制 TSV` 图标 |
| **T7** | **P1/P2** | **表头分隔条按需悬浮与相邻双列零联动拖拽调宽** | 智能 `P85` 分配已覆盖 90% 场景，但个别表格仍需临时微调相邻两列比例；而原生 `table-layout: auto` + 百分比改动一列会连带挤压全表其余列并引起破栏抖动 | **零噪音 + 严格双列守恒**：① 静止态 `opacity: 0` 零驻留；鼠标移至表头相邻单元格边界（`12px` 热区）时浮现 `col-resize` 垂直胶囊分隔条；② `pointerdown` 快照全表像素宽 $W_0 \dots W_{N-1}$ 与总宽 $W_{\text{table}}$，切换 `table-layout: fixed`（`.rmd-manual-resized`）并执行配对守恒 $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$（单列下限 $\min(48, W_c^{(0)})$ 防点击跳变），**保证所有非相邻列 $k \notin \{i, i+1\}$ 与表格总宽、破栏中轴偏移均为 `0.00 px`**；③ 被收窄的紧凑/数值列自动启用安全折行（`white-space: normal !important; overflow-wrap: anywhere;`），拖拽首列边界实时同步 `--rmd-sticky-col-w`，松手 `250ms` 内抑制 `T6` 误排序，双击分隔条恢复自动 `P85` 列宽；④ 阅读视图与全屏弹窗直挂空文本 `aria-hidden="true"` 边界柄，Live Preview 在 `.cm-table-widget` 外侧（`.table-wrapper` 之外）按需悬浮独立覆层，**零侵入 `table.table-editor` 且 `:focus-within` 自动隐藏，100% 零 `.md` 改写** |

### 5.2 超出表格：值得同步纳入的 Markdown 全局阅读性增强特性（`M1` – `M6`）

> 以下每个模块在插件设置中均提供**独立开关**，默认仅开启零副作用的高收益项，保持绝对清爽：

| 编号 | 优先级 | 特性名称 | 解决的真实阅读痛点 | 核心工程实现要点 |
| :--- | :---: | :--- | :--- | :--- |
| **M1** | **P1** | **宽幅架构图（Mermaid / SVG）与可选宽代码块同源对称破栏 + 点击放大** | 与宽表完全同源：多泳道 Mermaid 流程图、时序图被 `700px` 窄栏缩成蚂蚁字；代码块长命令频繁折行或横滚 | 直接复用 `BreakoutLayoutEngine`：检测顶层 `.mermaid svg` 自然宽度超过 $W_{\text{prose}}$ 时自动对称外扩至窗口可用净空；Reading View 下支持点击 SVG 图表弹出轻量缩放/拖拽检视层 |
| **M2** | **P1** | **零侵入中西文混排微距（CSS `text-autospace`）与防孤字尾行** | 中英文、中文与数字粘连显得局促；段落最后一行只剩 1 个汉字或标点显得破碎；长标题折行头重脚轻 | 利用现代 Chromium 原生 **`text-autospace: normal`**（纯渲染层在汉字与英文/数字间自动留出约 `0.125em` 呼吸间距，**不改文件、复制粘贴零多余空格**，旧内核 `@supports` 无感降级）；段落加 `text-wrap: pretty`，`h1`–`h3` 加 `text-wrap: balance` |
| **M3** | **P1** | **章节亲密性间距秩序与大纲跳转防贴顶** | 默认标题与上下段落间距相近，缺乏“标题统领下文”的视觉分组感；点击大纲跳转后标题紧贴窗格顶边 | 移植 `notesync` `.prose` 节奏：`h1`–`h4` 采用“上松下紧”比例（`margin-top: 1.7em; margin-bottom: 0.55em`），`h1`/`h2` 配 `1px` 极细分隔底线，并设置 `scroll-margin-top: 24px` 留出跳转呼吸位 |
| **M4** | **P1** | **墨水屏（E-Ink）高对比精读档案 + 单设备本地存储隔离** | 在 Boox Nova3 Color 等彩墨/墨水屏上，半透明灰线、浅底代码块和过渡动画发虚闪烁；若写进 `data.json` 又会把桌面电脑同步成黑白粗框 | 移植 `notesync` `eink.css` 精髓（实心 `#000000` `1.5px` 表格边框、`#D6E8FF` 高辨识表头、零阴影零动画）；开关严格存于 **Vault 本地 `localStorage`**（支持 `自动检测 / 强制开启 / 关闭`），Syncthing 多端同步零冲突 |
| **M5** | **P2** | **多属性笔记（Properties）首屏渐进折叠降噪** | 经过 AI 治理或重度管理的笔记常含 8~12 项 YAML 属性，打开笔记首屏一半被属性列表占满，看不到正文第一段 | 可选开关：当文档属性行数超过阈值（如 `> 4` 项）时，在阅读态默认收拢为紧凑高度或自动折叠 Properties 面板（保留一键展开），把首屏黄金面积还给正文 |
| **M6** | **P2** | **明暗主题融合的极细圆角滚动条** | 暗色主题下，横向宽表与长代码块底部突然横亘一条刺眼的系统默认浅灰粗滚动条 | 针对表格滚动层与代码块统一应用 `scrollbar-width: thin` 与 Obsidian 语义边框色令牌，亮/暗主题无缝消隐 |

### 5.3 AI 友好单人文档审阅批注与迭代修订引擎（`A1` – `A4`）

> 面向「单人 Obsidian 精读审阅 -> 直接 `@` 交给 AI Agent（Claude Code / Antigravity / Cursor）单轮精准修订 -> 清空批注继续下一轮」高频人机协同闭环，从第一性原理重构自 `Project_KBC` 的层级章节追踪、划选动作气泡、表格单元格与 Mermaid 节点锚定理念——彻底剔除多人协同、数据库、附件上传、多轮版本 diff 与 React/AntD 负重，做到 **100% 纯前端零依赖、零 `.md` 原文污染（红线 R1）、非审阅态零弹窗干扰（`D-011`）**。

| 编号 | 优先级 | 特性名称 | 解决的真实痛点 | 核心工程实现要点 |
| :--- | :---: | :--- | :--- | :--- |
| **A1** | **P0** | **无损单轮 AI Markdown 协议与确定性语义锚定（`D-012`）** | 复制零散想法给 AI 时缺少行号、章节上下文与表格行列坐标，AI 经常改错位置或消耗大量 Token 做全文搜索 | ① **`<note>.annotations.md` 一体化协议**：文件本身既是持久化存储，又是可直接 `@[<note>.annotations.md]` 投喂 AI 的极简指令清单，零冗余 `.json` 影子文件、零 UUID/时间戳噪音；<br>② **确定性四维锚点**：`L<start>-L<end>` 精确行号 + `SectionHierarchyTracker` 派生章节路径（`§H1 > H2 > H3`，自动跳过 Frontmatter 与代码围栏）+ 表格语义坐标（`表格(行: \`行首标签\`, 列: \`列头\`)`，复用 `extractCellVisibleText()` 且兼容 `T6` 内存排序）+ Mermaid 节点/图表坐标（`Mermaid(节点: \`节点名\`)` / `Mermaid(整体图表)`）；<br>③ **自上而下规范排序 & 无损往返解析**：按 `(lineStart, lineEnd)` 升序重排供 AI 单遍顺序修改；以代码围栏状态机 + 顶层 `^## \d+\. \[(MODIFY\|ADD\|DELETE\|ELABORATE\|RESTRUCTURE\|QUESTION)\s*·\s*` 为严格项边界，并以首个连续 `>` 引用块后的首个空行切分原文引用与用户意见——即使意见正文内含 `---` 分割线、代码块、嵌套 `>` 引用或列表，往返解析亦 **100% 无损**。 |
| **A2** | **P0** | **同目录伴生优先 + `notesync-mirror` 镜像库自动保护路由（`D-010`）** | 既希望批注紧邻文档方便 AI `@` 引用，又不能在只读镜像库（`notesync-mirror`）中因 rsync 同步被覆盖或在无写权限目录报错，且不能产生自循环或空文件垃圾 | ① **主路径（`sidecar-first`）**：默认读写 `<note-dir>/<note-basename>.annotations.md`，**100% 零修改 `<note>.md` 原文**；<br>② **自动镜像/只读兜底**：当检测到 Vault 根目录**同时存在** `00_最近更新.md` 与 `00_目录总览.md`（`notesync-mirror` 镜像特征），或用户选择 `annotationStorageMode: "plugin-dir"`，或写伴生文件遇到 `EACCES`/`EROFS` 权限错误时，自动无感路由至 `<app.vault.configDir>/plugins/readable-md/annotations/<safe-slug>--<fnv1a8>.annotations.md`（同时兼容 `.obsidian` 与 `.obsidian-mobile`，受 `notesync` `P /.obsidian*/**` 规则保护）；<br>③ **自批注死循环防护**：所有以 `.annotations.md` 结尾的文件强制跳过批注 UI 与命令；<br>④ **清空即删除**：删除最后一条批注或点击「清空」后自动物理删除对应 `.annotations.md` 文件，Vault / Git 零残留空文件。 |
| **A3** | **P0** | **显式「审阅批注模式」、6 意图 AI 气泡、行内标记与叶内可折叠抽屉（`D-011`）** | 常驻划词弹窗会严重打断日常阅读复制（`Ctrl+C`）；侧边栏打开若不通知破栏引擎会导致宽表撑出整页横滚 | ① **纯阅读默认零干扰**：`reviewAnnotationMode` 默认 `false`（仅会话内存态，不写 `data.json`），划选正文或表格 **0 弹窗**；仅在 Reading View 右上角展示低调微胶囊 `✎ 批注`（存在批注时显示 `✎ 批注 (N)`，可由 `showAnnotationIndicator` 隐藏）；<br>② **审阅模式开启后**：划选段落/标题/列表/引用/Callout/代码块/表格单元格（`th`/`td`）在选区上方浮现 6 意图 AI 气泡（`mousedown` `preventDefault()` 保留选区）：`修改 (MODIFY)`、`补充 (ADD)`、`删除 (DELETE)`、`细化 (ELABORATE)`、`重构 (RESTRUCTURE)`、`提问 (QUESTION)`；点击 Mermaid SVG 或其中 `<g class="node">` 亦弹出对应气泡并内嵌 **`⤢ 放大`** 快捷按钮以直通 `M1` 缩放弹窗；<br>③ **轻量输入浮层 & 无侵入标记**：点击意图展开紧凑输入浮层（`Ctrl/Cmd+Enter` 保存、`Esc` 取消）；已批注正文使用可逆 `<mark class="rmd-ann-mark">`（单元格仅挂 class/伪元素标记，零污染 `extractCellVisibleText()`、`T6`/`T7`）；<br>④ **叶内可折叠右抽屉**：作为 `.markdown-reading-view` 下与 `.markdown-preview-view` 并列的兄弟容器（桌面叶宽 `>= 900px` 占 `320px`，`< 900px` 自动切换为覆盖层 `min(320px, 92%)`），开关抽屉自动触发 `BreakoutLayoutManager` 重新对称居中宽表与宽图（`0px` 页面横滚）；内置存储位置徽章（`同目录 .annotations.md` vs `插件目录·镜像保护`）、`[ 复制 AI 指令 ]`、`[ 清空 ]`、6 意图筛选芯片、双向点击跳转脉冲高亮与内联编辑/删除。 |
| **A4** | **P1** | **CM6 Live Preview 零侵入批注接入与全局命令集（`D-011` + Redline R3）** | 在编辑态直接划词弹窗会干扰打字与 CM6 表格编辑，但作者在编写草稿时仍希望随手记下待 AI 修订项 | ① **Live Preview 严格零选区气泡 & 零 `.cm-table-widget` DOM 改动**；<br>② 仅通过编辑器右键菜单（`editor-menu` -> `添加 AI 审阅批注`）与 5 个全局命令/快捷键（`切换审阅批注模式`、`打开/收起批注面板`、`为当前选区添加 AI 审阅批注`、`复制当前文档 AI 修订指令包`、`清空当前文档全部批注`）触发轻量 `QuickAnnotationModal`，自动回填 `editor.getSelection()`、`editor.getCursor("from"|"to")` 精确行号、`§` 章节面包屑及管道表语义坐标。 |

#### `<note>.annotations.md` 标准无损协议示例（`D-012`）

```markdown
# AI 审阅批注清单

> **目标文档**: `docs/architecture.md`
> **执行指令**: 请按以下清单从上到下逐条修订目标文档（保留未提及内容不变）；`QUESTION` 项请先给出简明回复与建议方案。

## 1. [MODIFY · 修改] L42-L45 · §二、核心引擎 > 2.2 分位数采样 · 表格(行: `Tier 2`, 列: `minPx`)
> 116px – 220px

请将 Tier 2 最小像素保底从 116px 调整为 120px，并补充 CJK 标点折行说明。

## 2. [ELABORATE · 细化] L88-L96 · §三、破栏引擎 · Mermaid(节点: `BreakoutLayoutEngine`)
> BreakoutLayoutEngine

请在流程图中补充 `:focus-within` 编辑冻结分支，并注明单帧 `rAF` 刷新时序。
```

### 5.4 明确不做的反模式边界（Anti-Features — 保持克制）

为防止插件膨胀或破坏 Obsidian 核心体验，以下功能**明确排除**：
- **不做任何 Markdown 源码自动美化/改写器**（如自动补空格、自动改写管道符对齐）——避免触发无意义的 Git / Syncthing 文件变更与双链偏移；
- **不做复杂电子表格编辑能力**（如公式计算、单元格合并编辑器）——编辑完全交还 Obsidian 原生 CM6 表格编辑器；
- **不放任何常驻横幅、悬浮球、阅读字数统计条或花哨卡片套娃外框**——遵循《UX 设计宪章》“无可再减”原则；
- **不引入任何外部 CDN 字体、远程图标或重量级前端框架（React/Vue）**——纯原生 DOM + CSS，冷启动耗时 `< 5ms`。

---

## 六、跨端配置分层模型（Syncthing 多设备友好设计）

针对桌面端、平板端与墨水屏共用同一套 Vault 的实际工作流，配置严格拆分为两层：

### 6.1 跨设备共享配置（`.obsidian/plugins/readable-md/data.json`，`22` 项 + `version`）

```json
{
  "version": 1,
  "enableSmartTableSizing": true,
  "enableNumericAutoAlign": true,
  "enableWideTableBreakout": true,
  "maxBreakoutWidthPx": 1440,
  "paneEdgeGutterPx": 28,
  "stickyHeaderMode": "smart",
  "tallMatrixRowThreshold": 18,
  "stickyFirstColumnOnOverflow": true,
  "enableOverflowShadows": true,
  "includeDataviewTables": false,
  "enableManualColumnResize": true,
  "enableReadingViewSort": true,
  "enableTableFullscreenModal": true,
  "enableWideMermaidBreakout": true,
  "enableWideCodeBreakout": false,
  "enableCjkAutospaceAndWrap": true,
  "enableHeadingRhythm": true,
  "compactPropertiesThreshold": 0,
  "enableThinScrollbars": true,
  "enableAnnotationSuite": true,
  "annotationStorageMode": "sidecar-first",
  "showAnnotationIndicator": true
}
```

> 注：「审阅批注模式」开关（`reviewAnnotationMode`）属于纯内存会话态，每次启动默认 `false`（纯阅读零弹窗），**绝不写入 `data.json`**，避免多端 Syncthing 无谓同步。

### 6.2 单设备本地屏幕覆盖（`app.saveLocalStorage("readable-md:device-profile")`）

仅驻留当前设备本地客户端，**不落盘至 Vault 目录，不参与 Syncthing 同步**：

```json
{
  "einkHighContrastMode": "auto",
  "deviceBreakoutOverride": "inherit",
  "deviceMaxBreakoutWidthPx": null
}
```

- 在 **Surface Book 3 / 桌面显示器** 上：保持默认柔和 `1px` 主题边框与最大 `1440px` 对称破栏；
- 在 **Boox Nova3 Color（墨水屏）** 上：仅在该设备命令面板或设置页一键开启 `einkHighContrastMode: "on"`，即可永久获得 `1.5px` 纯黑实线边框、`#D6E8FF` 清爽表头与零动画翻页体验，完全不影响电脑端外观。

---

## 七、仓库目录结构与零摩擦构建/部署规划

独立项目库位于 `/home/springtian/code_projects/obsidian-readable-md`，采用 **TypeScript 模块化源码 + esbuild 单文件零依赖产物（Target `es2018`）** 架构，既保证开发期类型严密与单元测试覆盖，又保证最终产物只有 3 个极小静态文件（`manifest.json`、`main.js`、`styles.css`，Phases 0–5 全六阶段总预算严格受控于 **`< 50 KB` Gzip L9 且 `< 172 KB` raw UTF-8**，`D-013`）：

```text
/home/springtian/code_projects/obsidian-readable-md/
├── README.md
├── docs/
│   ├── 01_obsidian_readable_md_architecture_and_design.md   # 本设计方案（同时可被 NoteSync 自动发现索引）
│   ├── 02_upstream_research_and_contracts.md                # Obsidian DOM 契约与兼容边界研究
│   ├── DESIGN.md                                            # 视觉令牌、层级与 QC-01..QC-16 视觉门禁规范
│   ├── DECISIONS_AND_LESSONS.md                             # ADR (D-001..D-013) 与踩坑台账 (L-001+)
│   └── plans/                                               # Phase 0–5 实施计划与 100% 需求追踪矩阵
├── manifest.json                                            # Obsidian 插件元数据 (isDesktopOnly: false, minAppVersion: 1.5.0)
├── package.json                                             # 仅开发期依赖 (typescript, esbuild, vitest, jsdom, acorn, playwright-core)
├── tsconfig.json
├── esbuild.config.mjs                                       # 打包至根目录，JS target es2018 + CSS target chrome85
├── src/
│   ├── types.ts                                             # 不可变类型契约 (零 obsidian 导入)
│   ├── constants.ts                                         # 22 synced + 3 local 默认值、意图元数据与安全常量
│   ├── main.ts                                              # 插件生命周期、命令注册、editor-menu 与双层配置加载
│   ├── settings.ts                                          # 分组清晰的中文设置面板（本机屏幕 vs 全库共享 4 分组）
│   ├── storage/
│   │   ├── settings-schema.ts                               # 22 synced + 3 local 防御性合并与限幅
│   │   └── device-storage.ts                                # DeviceStorageAdapter (v1.16.x 原生 + <1.8.7 localStorage 回退)
│   ├── table/
│   │   ├── sizer.ts                                         # CJK 1.85x + P85 四档列宽 + 数值列识别 + extractCellVisibleText
│   │   ├── breakout-math.ts                                 # 4K 整数对称破栏公式 + T3 滚动分流真值表
│   │   ├── breakout.ts                                      # 单叶 ResizeObserver 与 rAF 合批破栏控制器
│   │   ├── freeze-scroll.ts                                 # 二维冻结视口、吸顶分流、横向渐隐阴影与 T7 首列同步
│   │   ├── micro-actions.ts                                 # T6 纯内存三态排序、干净 TSV 序列化与剪贴板工具
│   │   ├── column-resizer.ts                                # T7 表头相邻双列零联动拖拽调宽数学内核与无侵入控制器
│   │   ├── fullscreen-modal.ts                              # T6 Seam Lock #1 全屏 2D 表格检视弹窗
│   │   ├── reading-pipeline.ts                              # MarkdownPostProcessor + 2-layer host + T6/T7 挂载
│   │   └── live-preview-pipeline.ts                         # CM6 .cm-table-widget 无损挂载、:focus-within 冻结锁与外部 T7 覆层
│   ├── prose/
│   │   ├── wide-media.ts                                    # M1 Mermaid / SVG 宽图对称破栏与点击放大/审阅分流
│   │   ├── diagram-zoom-modal.ts                            # M1 Mermaid 拖拽/滚轮缩放检视弹窗
│   │   ├── readability-flags.ts                             # M2/M3/M4/M6 body 特性开关与确定性墨水屏探测
│   │   └── properties-compact.ts                            # M5 多属性首屏渐进折叠
│   └── annotation/
│       ├── markdown-codec.ts                                # A1 无损单轮 .annotations.md 序列化/解析与 AI 指令包生成 (纯 TS)
│       ├── anchor-resolver.ts                               # A1 SectionHierarchyTracker + 精确行号 + 表格/Mermaid 语义锚定 (纯 TS)
│       ├── storage.ts                                       # A2 同目录伴生优先 + notesync-mirror/只读回退 + 自批注防护 + 清空即删
│       ├── reading-annotator.ts                             # A3 显式审阅模式微胶囊、6 意图选区/Mermaid 气泡、输入浮层与行内标记
│       ├── annotation-drawer.ts                             # A3 叶内可折叠右抽屉 (320px / <900px 覆盖层)、筛选与双向跳转高亮
│       ├── quick-annotation-modal.ts                        # A4 Live Preview 右键/命令轻量快速批注弹窗
│       └── controller.ts                                    # A1-A4 跨叶协调器、Breakout 重测联动与 5 命令/右键菜单入口
├── styles/
│   └── styles.css                                           # 模块化无层样式（含亮/暗主题、T7、A1-A4、墨水屏 L-049 与打印保护）
├── scripts/
│   └── install-to-vault.sh                                  # 显式手动触发的一键复制安装脚本（默认带 --dry-run 预览）
└── tests/
    ├── compat-ratchet.test.ts                               # 7 项兼容与 D-013 双指标体积棘轮门禁
    ├── device-storage.test.ts                               # 双层配置隔离与 DeferredView 守卫单测
    ├── sizer.test.ts                                        # CJK 字宽、P85 抗离群值、数值列、KaTeX 节点去重单测
    ├── breakout.test.ts                                     # 对称破栏、行号槽避让、分屏窄窗与嵌套块隔离几何单测
    ├── freeze-scroll.test.ts                                # T3 三分支吸顶/二维冻结与 T5 阴影单测
    ├── live-preview-safety.test.ts                          # 零新增 DOM 包裹层与 :focus-within 编辑冻结契约单测
    ├── eink-isolation.test.ts                               # M2/M3/M4/M6 与墨水屏探测隔离单测
    ├── wide-media.test.ts                                   # M1 SVG 自然宽度测量与宽图破栏单测
    ├── table-sort-tsv.test.ts                               # T6 三态排序、TSV 转义清理与 .md SHA-256 零改写单测
    ├── properties-compact.test.ts                           # M5 多属性首屏折叠单测
    ├── column-resizer.test.ts                               # T7 相邻双列守恒、非相邻列 0px 联动、防误排序与双击复位单测
    ├── annotation-codec-anchor.test.ts                      # A1 无损往返解析 (含 ---/代码围栏/> 引用) 与章节/表格/Mermaid 锚定单测
    ├── annotation-storage-workflow.test.ts                  # A2 伴生/镜像回退/EACCES/自批注防护/清空即删 & 零干扰默认态单测
    └── visual/                                              # Playwright Chromium 9 视口 + QC-01..QC-16 视觉回归门禁
```

---

## 八、分阶段实施路线图与验收门禁（Roadmap & Verification Gate）

### Phase 1 — 核心智能表格引擎与无损双模式破栏（P0 + 核心 P1 MVP）
- **交付范围**：`T1`（CJK `P85` 四档列宽 + KaTeX/媒体折算）+ `T2`（三段式自动对称破栏 + `@media print` 保护 + `cssclasses` 覆写）+ `T3`（智能吸顶表头与超宽长表二维冻结）+ `T4`（数值列自动右对齐与 `tabular-nums`）+ `T5`（横向溢出渐隐阴影与行悬浮导引）+ Reading View / Live Preview `:focus-within` 无损适配。
- **验收标准**：
  1. 多列中英文混合表在 Reading View 与 Live Preview 下均无中文短列“一字竖排”现象；
  2. 在 `700px` 缩减栏宽下，2~3 列短表保持原栏宽不虚胖，5+ 列宽表严格中轴对称扩展利用两侧空白，分屏与开启行号时零裁切、零页面级横向滚动条；
  3. Live Preview 点击任意单元格打字、拖拽行列手柄、点击右侧/底部 `+` 增列增行 100% 原生顺滑、零列宽抖动；
  4. 导出 PDF 时表格自动回退至纸张版心内，零边缘截断。

### Phase 2 — 全局阅读性套件与多端/墨水屏适配（高价值 P1 套件）
- **交付范围**：`M1`（宽幅 Mermaid / SVG 架构图同引擎对称破栏 + 点击缩放检视）+ `M2`（`text-autospace` 中西文零侵入微距 + `pretty`/`balance` 断行）+ `M3`（章节间距秩序与跳转留白）+ `M4`（墨水屏高对比档案 + `localStorage` 单设备隔离）+ `M6`（极细主题融合滚动条）。
- **验收标准**：
  1. 复杂横向 Mermaid 架构图自动撑开至可读尺寸；
  2. 复制含中西文混排段落到纯文本编辑器验证 **0 额外注入空格**；
  3. 验证开启本机墨水屏模式后 `data.json` 零变更（确保 Syncthing 同步不污染其他设备），且 ES2018 语法检查 100% 通过（兼容 Android 10 / Boox Nova3 Color）。

### Phase 3 — 渐进式微交互增强（P2 按需选装）
- **交付范围**：`T6`（Reading View 点击表头只读临时排序、右上角悬浮 `⤢` 超宽表全屏精读弹窗、一键复制干净 TSV）+ `M5`（多属性笔记首屏渐进紧凑化）+ 设置面板精细调节项。
- **验收标准**：未悬浮/未点击时界面保持 **0 额外按钮与 0 统计噪音**；所有微交互纯内存运行，`.md` 源文件哈希值前后 100% 一致。

### Phase 4 — 手动表头相邻双列零联动调宽（`T7`）
- **交付范围**：`T7`（表头边界按需悬浮拖拽分隔条、相邻双列配对守恒 $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$ 与非相邻列 `0.00 px` 零联动锁定、被收窄列安全多行折行、2D 冻结首列 `--rmd-sticky-col-w` 实时同步、拖拽释放防 `T6` 误排序、双击恢复 `P85` 自动列宽、Reading View + Fullscreen Modal + Redline-R3 安全 CM6 Live Preview 外部悬浮覆层、设置项 `enableManualColumnResize`）。
- **验收标准**：
  1. 静止态界面 **0 视觉噪音**（`opacity: 0`），悬浮任意表头相邻列边界即显现 `col-resize` 胶囊柄；
  2. 拖拽边界 $i$ 时，仅列 $i$ 与列 $i+1$ 互补变化且总和严格守恒，所有非相邻列 $k \notin \{i, i+1\}$、表格总宽及破栏中轴 `margin-left` 位移均为 **`0.00 px`**；
  3. 窄列收窄后文本安全多行折行、零截断零重叠；拖拽后松手绝不误触 `T6` 排序；双击分隔条或执行刷新命令即恢复自动列宽；
  4. CM6 Live Preview 绝不向 `table.table-editor` 或 `<th>` 注入任何子节点、`:focus-within` 自动隐藏且不遮挡 `.table-col-drag-handle`；全流程纯内存视图态、`.md` 原文零改写，且总产物满足 `D-008` 双预算红线（`< 35 KB` Gzip L9 且 `< 110 KB` raw UTF-8）。

### Phase 5 — AI 友好单人文档审阅批注与迭代修订套件（`A1`–`A4`）
- **交付范围**：`A1`（无损单轮 `<note>.annotations.md` 协议、6 意图枚举、`SectionHierarchyTracker` 章节路径、表格 `(rowLabel, colHeader)` 与 Mermaid 节点语义锚定、AI 修订指令包生成）+ `A2`（同目录伴生优先 + `notesync-mirror` 镜像库 / `EACCES` 自动插件目录兜底 + `.annotations.md` 自批注防护 + 清空即物理删除）+ `A3`（显式「审阅批注模式」开关、非审阅态零划词弹窗、右上角低调 `✎ 批注` 微胶囊、Reading View 6 意图划词/Mermaid 节点气泡 + `⤢ 放大` 快捷入口、轻量输入浮层、无侵入行内标记、叶内 `320px` / `<900px` 覆盖式可折叠抽屉 + `BreakoutLayoutManager` 联动重测）+ `A4`（CM6 Live Preview 零选区气泡、右键 `editor-menu` + 5 全局命令 `QuickAnnotationModal`）+ 设置分组四（`enableAnnotationSuite`、`annotationStorageMode`、`showAnnotationIndicator`）+ `D-013` 六阶段体积门禁 + Playwright `QC-15`–`QC-16`。
- **验收标准**：
  1. **100% 零修改 `<note>.md` 原文（红线 R1）**：批注严格读写 `<note>.annotations.md`（或镜像回退至 `<configDir>/plugins/readable-md/annotations/`）；`*.annotations.md` 不激活任何批注 UI；清空全部批注时物理删除伴生/回退文件；
  2. **默认纯阅读 0 弹窗干扰（`D-011`）**：`reviewAnnotationMode` 启动默认 `false`，划选正文与表格不弹出任何气泡；开启审阅模式后划选正文/单元格或点击 Mermaid 节点精准弹出 6 意图气泡且 `mousedown` 保留选区；
  3. **无损单轮往返解析（`D-012`）**：包含多行 `> ` 引用、`---`、代码块（甚至围栏内仿冒 `## 1. [MODIFY · 修改]`）及嵌套 `> ` 引用的复杂批注 100% 无损往返并按行号升序排列；
  4. **破栏抽屉共存与 Live Preview 零侵入（R2 & R3）**：打开 `320px` 抽屉后宽表自动重新对称居中且页面 `0px` 横滚；Live Preview 无任何选区弹窗且 `.cm-table-widget` DOM 零改动；
  5. **兼容与六阶段体积红线（`D-013`）**：ES2018 `acorn` + Chromium 85 CSS 禁令 + `0` 运行时依赖 + 墨水屏 `L-049` 浅底黑字 `2px` 边框 + 打印完全隐藏全部通过，且总产物严格 `< 50 KB` (`51,200 B`) Gzip L9 且 `< 172 KB` (`176,128 B`) raw UTF-8。
