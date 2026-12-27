import { PluginSettingTab, Setting } from "obsidian";
import type { App } from "obsidian";
import {
  BREAKOUT_MAX_PX,
  BREAKOUT_MIN_PX,
  DEFAULT_SETTINGS,
  GUTTER_MAX_PX,
  GUTTER_MIN_PX,
  PROPS_COMPACT_MAX,
  PROPS_COMPACT_MIN,
  TALL_MATRIX_MAX_ROWS,
  TALL_MATRIX_MIN_ROWS,
} from "./constants";
import type ReadableMdPlugin from "./main";
import { sanitizeNullableBreakoutCap } from "./storage/settings-schema";
import type {
  AnnotationStorageMode,
  DeviceBreakoutOverride,
  EinkMode,
  ReadableMdSettings,
  StickyHeaderMode,
} from "./types";

type BooleanSettingKey = {
  [K in keyof ReadableMdSettings]: ReadableMdSettings[K] extends boolean
    ? K
    : never;
}[keyof ReadableMdSettings];

type NumberSettingKey =
  | "paneEdgeGutterPx"
  | "tallMatrixRowThreshold"
  | "compactPropertiesThreshold";

function formatCapLabel(value: number): string {
  return value === 0 ? "无上限" : value + " px";
}

function formatPropsLabel(value: number): string {
  return value === 0 ? "关闭" : value + " 项";
}

function buildDeviceStatusText(plugin: ReadableMdPlugin): string {
  const effective = plugin.getEffectiveConfig();
  const einkLabel = effective.einkActive
    ? "墨水屏高对比已激活（仅本机）"
    : "桌面显示 · 墨水屏关闭";
  const capLabel =
    plugin.deviceProfile.deviceMaxBreakoutWidthPx !== null
      ? "本机上限 " + formatCapLabel(effective.effectiveMaxBreakoutWidthPx)
      : "全库上限 " + formatCapLabel(effective.effectiveMaxBreakoutWidthPx);
  return "当前设备：" + einkLabel + " · " + capLabel;
}

export class ReadableMdSettingTab extends PluginSettingTab {
  private readonly plugin: ReadableMdPlugin;
  private lastFiniteMaxBreakoutPx: number;

  constructor(app: App, plugin: ReadableMdPlugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.lastFiniteMaxBreakoutPx =
      plugin.settings.maxBreakoutWidthPx > 0
        ? plugin.settings.maxBreakoutWidthPx
        : DEFAULT_SETTINGS.maxBreakoutWidthPx;
  }

  private addToggles(
    parent: HTMLElement,
    rows: Array<[BooleanSettingKey, string, string, (() => void)?]>
  ): void {
    for (let i = 0; i < rows.length; i++) {
      const [key, name, desc, after] = rows[i];
      new Setting(parent)
        .setName(name)
        .setDesc(desc)
        .addToggle((t) => {
          t.setValue(this.plugin.settings[key]).onChange(async (v) => {
            await this.plugin.saveSettings({ [key]: v });
            if (after) after();
          });
        });
    }
  }

  private addSyncedSlider(
    parent: HTMLElement,
    key: NumberSettingKey,
    name: string,
    desc: string,
    min: number,
    max: number,
    step: number,
    format: (v: number) => string,
    normalize?: (v: number) => number
  ): void {
    const setting = new Setting(parent).setName(name).setDesc(desc);
    const readout = setting.controlEl.createSpan({
      cls: "rmd-slider-readout",
      text: format(this.plugin.settings[key]),
    });
    setting.addSlider((slider) => {
      slider
        .setLimits(min, max, step)
        .setValue(this.plugin.settings[key])
        .setDynamicTooltip()
        .onChange(async (raw) => {
          const next = normalize ? normalize(raw) : raw;
          if (next !== raw) slider.setValue(next);
          readout.setText(format(next));
          await this.plugin.saveSettings({ [key]: next });
        });
    });
  }

  private addDd(
    parent: HTMLElement,
    name: string,
    desc: string,
    opts: Array<[string, string]>,
    value: string,
    onChange: (v: string) => void | Promise<void>
  ): void {
    new Setting(parent)
      .setName(name)
      .setDesc(desc)
      .addDropdown((d) => {
        for (let i = 0; i < opts.length; i++) d.addOption(opts[i][0], opts[i][1]);
        d.setValue(value).onChange(onChange);
      });
  }

  display(): void {
    const { containerEl } = this;
    const p = this.plugin;
    const dp = p.deviceProfile;
    const st = p.settings;
    containerEl.empty();

    const header = containerEl.createDiv({ cls: "rmd-settings-header" });
    header.createEl("h2", { text: "Readable MD — 智能表格与阅读增强" });
    const statusPill = header.createSpan({
      cls: "rmd-settings-status-pill",
      text: buildDeviceStatusText(p),
    });
    const updateStatus = (): void => {
      statusPill.setText(buildDeviceStatusText(p));
    };

    // Section 1: Device-Local Profile (3 keys, never synced to data.json)
    const localHead = containerEl.createDiv({ cls: "rmd-settings-section-head" });
    localHead.createEl("h3", { text: "本机屏幕专属档案" });
    localHead.createSpan({
      cls: "rmd-scope-pill rmd-scope-pill--local",
      text: "仅本机生效 · 不同步",
    });

    const localPanel = containerEl.createDiv({ cls: "rmd-settings-local-panel" });
    localPanel.createEl("p", {
      cls: "rmd-settings-note",
      text: "仅保存在本机缓存，不写入 Vault 或 Syncthing 同步，可单独为大屏或墨水屏调节。",
    });

    this.addDd(
      localPanel,
      "墨水屏高对比精读模式",
      "纯黑 1.5px 网格、浅蓝表头与零动画，专为墨水屏优化。",
      [["auto", "自动检测"], ["on", "强制开启"], ["off", "关闭"]],
      dp.einkHighContrastMode,
      (v) => {
        p.saveDeviceProfile({ einkHighContrastMode: v as EinkMode });
        updateStatus();
      }
    );

    this.addDd(
      localPanel,
      "本机宽表破栏覆盖",
      "覆盖本机宽表展开策略，不影响其他设备。",
      [["inherit", "继承全库设置"], ["force-off", "本机强制关闭"], ["force-on", "本机强制开启"]],
      dp.deviceBreakoutOverride,
      (v) => {
        p.saveDeviceProfile({ deviceBreakoutOverride: v as DeviceBreakoutOverride });
        updateStatus();
      }
    );

    let deviceInputEl: HTMLInputElement | null = null;
    const presetButtons: Array<{ value: number | null; el: HTMLButtonElement }> = [];
    const syncDeviceCapUi = (): void => {
      const current = p.deviceProfile.deviceMaxBreakoutWidthPx;
      if (deviceInputEl) {
        deviceInputEl.value = current === null ? "" : String(current);
      }
      for (let i = 0; i < presetButtons.length; i++) {
        presetButtons[i].el.toggleClass("is-active", presetButtons[i].value === current);
      }
    };

    const deviceCapSetting = new Setting(localPanel)
      .setName("本机最大展开宽度 (px)")
      .setDesc("留空继承全库，0 表示无上限（960–3200 px），适合 4K 大屏单独放宽。");

    deviceCapSetting.addText((text) => {
      text.setPlaceholder("继承全库");
      text.inputEl.type = "text";
      text.inputEl.inputMode = "numeric";
      text.inputEl.addClass("rmd-device-cap-input");
      deviceInputEl = text.inputEl;
      text.setValue(
        dp.deviceMaxBreakoutWidthPx === null ? "" : String(dp.deviceMaxBreakoutWidthPx)
      );
      text.onChange((raw) => {
        const sanitized = sanitizeNullableBreakoutCap(raw);
        p.saveDeviceProfile({ deviceMaxBreakoutWidthPx: sanitized });
        for (let i = 0; i < presetButtons.length; i++) {
          presetButtons[i].el.toggleClass("is-active", presetButtons[i].value === sanitized);
        }
        updateStatus();
      });
    });

    const presetWrap = deviceCapSetting.controlEl.createDiv({ cls: "rmd-preset-group" });
    const presets: Array<[string, number | null]> = [["继承", null], ["1440", 1440], ["2400", 2400], ["无上限", 0]];
    for (let i = 0; i < presets.length; i++) {
      const [label, value] = presets[i];
      const btn = presetWrap.createEl("button", {
        cls: "rmd-preset-btn",
        text: label,
        attr: { type: "button" },
      });
      btn.addEventListener("click", () => {
        p.saveDeviceProfile({ deviceMaxBreakoutWidthPx: value });
        syncDeviceCapUi();
        updateStatus();
      });
      presetButtons.push({ value, el: btn });
    }
    syncDeviceCapUi();

    // Section 2: Synced Vault Settings (22 keys, data.json)
    const syncHead = containerEl.createDiv({ cls: "rmd-settings-section-head" });
    syncHead.createEl("h3", { text: "跨设备全库共享设置" });
    syncHead.createSpan({
      cls: "rmd-scope-pill rmd-scope-pill--sync",
      text: "随 Vault 同步 · data.json",
    });

    const syncGroup = containerEl.createDiv({ cls: "rmd-settings-sync-group" });
    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "一、智能表格排版" });

    this.addToggles(syncGroup, [
      ["enableSmartTableSizing", "CJK 智能列宽分配", "按中文全角字宽分配列宽，避免短列竖排挤断。"],
      ["enableWideTableBreakout", "宽表自动对称破栏", "窄表居正文内，宽表对称展开，不改原文。", updateStatus],
    ]);

    // Seam Lock #4 (L-004): pair 960-3200 slider with explicit "无上限" (0) toggle
    const maxCapSetting = new Setting(syncGroup)
      .setName("最大对称展开宽度")
      .setDesc("宽表默认最大展开宽度（960–3200 px），或设为无上限。");
    const capReadout = maxCapSetting.controlEl.createSpan({
      cls: "rmd-slider-readout",
      text: formatCapLabel(st.maxBreakoutWidthPx),
    });
    let sliderInputEl: HTMLInputElement | null = null;
    let uncappedBtnEl: HTMLButtonElement | null = null;
    const syncVaultCapUi = (val: number): void => {
      const isUncapped = val === 0;
      capReadout.setText(formatCapLabel(val));
      if (sliderInputEl) {
        sliderInputEl.disabled = isUncapped;
        if (!isUncapped) sliderInputEl.value = String(val);
      }
      if (uncappedBtnEl) {
        uncappedBtnEl.toggleClass("is-active", isUncapped);
        uncappedBtnEl.setAttribute("aria-pressed", isUncapped ? "true" : "false");
      }
    };
    maxCapSetting.addSlider((slider) => {
      sliderInputEl = slider.sliderEl;
      slider
        .setLimits(BREAKOUT_MIN_PX, BREAKOUT_MAX_PX, 80)
        .setValue(st.maxBreakoutWidthPx > 0 ? st.maxBreakoutWidthPx : this.lastFiniteMaxBreakoutPx)
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.lastFiniteMaxBreakoutPx = value;
          await p.saveSettings({ maxBreakoutWidthPx: value });
          syncVaultCapUi(value);
          updateStatus();
        });
    });
    uncappedBtnEl = maxCapSetting.controlEl.createEl("button", {
      cls: "rmd-uncapped-btn",
      text: "无上限",
      attr: { type: "button" },
    });
    uncappedBtnEl.addEventListener("click", async () => {
      const cur = p.settings.maxBreakoutWidthPx;
      const next = cur === 0 ? this.lastFiniteMaxBreakoutPx : 0;
      if (cur > 0) this.lastFiniteMaxBreakoutPx = cur;
      await p.saveSettings({ maxBreakoutWidthPx: next });
      syncVaultCapUi(next);
      updateStatus();
    });
    syncVaultCapUi(st.maxBreakoutWidthPx);

    this.addSyncedSlider(
      syncGroup,
      "paneEdgeGutterPx",
      "窗格两侧呼吸边距",
      "宽表距窗格边缘的最小安全留白。",
      GUTTER_MIN_PX,
      GUTTER_MAX_PX,
      4,
      (v) => v + " px"
    );
    this.addToggles(syncGroup, [
      ["enableNumericAutoAlign", "数值列自动右对齐与等宽数字", "自动右对齐未指定对齐的数值/货币/百分比列。"],
    ]);

    this.addDd(
      syncGroup,
      "长表表头冻结策略",
      "仅作用于阅读视图，实时预览不限高。",
      [["off", "关闭"], ["smart", "智能吸顶与二维冻结"], ["always", "始终吸顶"]],
      st.stickyHeaderMode,
      async (v) => {
        await p.saveSettings({ stickyHeaderMode: v as StickyHeaderMode });
      }
    );

    this.addSyncedSlider(
      syncGroup,
      "tallMatrixRowThreshold",
      "超宽长表二维冻结行数阈值",
      "智能模式下溢出宽表达此行数启用二维滚动冻结。",
      TALL_MATRIX_MIN_ROWS,
      TALL_MATRIX_MAX_ROWS,
      2,
      (v) => v + " 行"
    );
    this.addToggles(syncGroup, [
      ["stickyFirstColumnOnOverflow", "超宽长表同步冻结首列", "二维冻结时保留较窄无合并首列固定。"],
      ["enableOverflowShadows", "横向溢出渐隐阴影提示", "横向可滚动时显示边缘阴影（墨水屏/打印隐藏）。"],
      ["includeDataviewTables", "纳管 Dataview 查询表格", "对 Dataview 表应用列宽与破栏（不加排序）。"],
      ["enableManualColumnResize", "表头拖拽手动微调列宽", "悬停表头边界拖拽仅调两侧列宽（零联动）；双击恢复自动宽度。"],
    ]);

    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "二、阅读态按需微交互" });
    this.addToggles(syncGroup, [
      ["enableReadingViewSort", "点击表头临时排序（只读）", "阅读态点击表头纯内存三态排序，不改原文。"],
      ["enableTableFullscreenModal", "悬浮全屏精读与复制 TSV", "悬停右上角浮现全屏检视与 TSV 复制胶囊。"],
    ]);

    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "三、全局长文阅读增强" });
    this.addToggles(syncGroup, [
      ["enableWideMermaidBreakout", "宽幅 Mermaid / SVG 图表破栏与点击放大", "宽图表对称展开，点击可缩放拖拽检视。"],
      ["enableWideCodeBreakout", "宽代码块同源破栏（可选）", "允许顶层宽代码块与宽表同源展开。"],
      ["enableCjkAutospaceAndWrap", "中西文混排微距与防孤字折行", "纯视图层优化间距与折行，不改原文与剪贴板。"],
      ["enableHeadingRhythm", "章节“上松下紧”间距秩序", "拉大章节前留白，收紧标题与正文间距。"],
    ]);
    this.addSyncedSlider(
      syncGroup,
      "compactPropertiesThreshold",
      "多属性笔记首屏自动收拢阈值",
      "阅读态属性超此数量时默认折叠（0 关闭，3–12 项）。",
      0,
      PROPS_COMPACT_MAX,
      1,
      formatPropsLabel,
      (v) => (v > 0 && v < PROPS_COMPACT_MIN ? PROPS_COMPACT_MIN : v)
    );
    this.addToggles(syncGroup, [
      ["enableThinScrollbars", "极细主题融合滚动条", "为表格与代码块横向滚动启用极细滚动条。"],
    ]);

    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "四、AI 审阅批注（零修改原文）" });
    this.addToggles(syncGroup, [
      ["enableAnnotationSuite", "启用 AI 审阅批注套件", "零修改原文，通过独立 .annotations.md 旁注清单配合 AI 迭代修订。"],
    ]);
    this.addDd(
      syncGroup,
      "批注文件存储位置",
      "镜像库或只读目录会自动回退至插件目录，避免冲突与覆盖。",
      [
        ["sidecar-first", "同目录优先（镜像库自动转存插件目录）"],
        ["plugin-dir", "始终存于插件目录"],
      ],
      st.annotationStorageMode,
      async (v) => {
        await p.saveSettings({ annotationStorageMode: v as AnnotationStorageMode });
      }
    );
    this.addToggles(syncGroup, [
      ["showAnnotationIndicator", "阅读视图右上角显示批注入口胶囊", "显示轻量入口开关；关闭后仍可通过命令面板启用审阅模式。"],
    ]);

    // Independent bottom resets (Vault data.json vs Device localStorage)
    const resetRow = containerEl.createDiv({ cls: "rmd-settings-reset-row" });
    const resetDeviceBtn = resetRow.createEl("button", {
      cls: "rmd-reset-btn rmd-reset-device-btn",
      text: "重置本机屏幕档案",
      attr: { type: "button" },
    });
    resetDeviceBtn.addEventListener("click", () => {
      p.resetDeviceProfile();
      this.display();
    });

    const resetVaultBtn = resetRow.createEl("button", {
      cls: "rmd-reset-btn rmd-reset-vault-btn",
      text: "恢复全库默认设置",
      attr: { type: "button" },
    });
    resetVaultBtn.addEventListener("click", async () => {
      await p.saveSettings({ ...DEFAULT_SETTINGS });
      this.lastFiniteMaxBreakoutPx = DEFAULT_SETTINGS.maxBreakoutWidthPx;
      this.display();
    });
  }
}
