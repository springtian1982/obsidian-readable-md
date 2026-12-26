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

  private addSyncedToggle(
    parent: HTMLElement,
    key: BooleanSettingKey,
    name: string,
    desc: string,
    after?: () => void
  ): void {
    new Setting(parent)
      .setName(name)
      .setDesc(desc)
      .addToggle((toggle) => {
        toggle.setValue(this.plugin.settings[key]).onChange(async (value) => {
          await this.plugin.saveSettings({ [key]: value });
          if (after) after();
        });
      });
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

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    const header = containerEl.createDiv({ cls: "rmd-settings-header" });
    header.createEl("h2", { text: "Readable MD — 智能表格与阅读增强" });
    const statusPill = header.createSpan({
      cls: "rmd-settings-status-pill",
      text: buildDeviceStatusText(this.plugin),
    });
    const updateStatus = (): void => {
      statusPill.setText(buildDeviceStatusText(this.plugin));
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
      text: "以下选项仅保存在当前设备的本地缓存中，不会写入 Vault 或通过 Syncthing 同步，可放心单独为大屏或墨水屏调节显示参数。",
    });

    new Setting(localPanel)
      .setName("墨水屏高对比精读模式")
      .setDesc("启用纯黑 1.5px 实线表格网格、浅蓝表头与零动画，专为 Boox 彩墨/墨水屏优化。")
      .addDropdown((d) => {
        d.addOption("auto", "自动检测")
          .addOption("on", "强制开启")
          .addOption("off", "关闭")
          .setValue(this.plugin.deviceProfile.einkHighContrastMode)
          .onChange((v) => {
            this.plugin.saveDeviceProfile({ einkHighContrastMode: v as EinkMode });
            updateStatus();
          });
      });

    new Setting(localPanel)
      .setName("本机宽表破栏覆盖")
      .setDesc("单独覆盖当前设备的宽表横向展开策略，不影响其他同步设备。")
      .addDropdown((d) => {
        d.addOption("inherit", "继承全库设置")
          .addOption("force-off", "本机强制关闭")
          .addOption("force-on", "本机强制开启")
          .setValue(this.plugin.deviceProfile.deviceBreakoutOverride)
          .onChange((v) => {
            this.plugin.saveDeviceProfile({
              deviceBreakoutOverride: v as DeviceBreakoutOverride,
            });
            updateStatus();
          });
      });

    let deviceInputEl: HTMLInputElement | null = null;
    const presetButtons: Array<{ value: number | null; el: HTMLButtonElement }> = [];
    const syncDeviceCapUi = (): void => {
      const current = this.plugin.deviceProfile.deviceMaxBreakoutWidthPx;
      if (deviceInputEl) {
        deviceInputEl.value = current === null ? "" : String(current);
      }
      for (let i = 0; i < presetButtons.length; i++) {
        presetButtons[i].el.toggleClass("is-active", presetButtons[i].value === current);
      }
    };

    const deviceCapSetting = new Setting(localPanel)
      .setName("本机最大展开宽度 (px)")
      .setDesc("留空继承全库上限，输入 0 表示无上限铺满当前窗格（960–3200 px）。适合在 4K 大屏单独放宽，不影响平板。");

    deviceCapSetting.addText((text) => {
      text.setPlaceholder("继承全库");
      text.inputEl.type = "text";
      text.inputEl.inputMode = "numeric";
      text.inputEl.addClass("rmd-device-cap-input");
      deviceInputEl = text.inputEl;
      text.setValue(
        this.plugin.deviceProfile.deviceMaxBreakoutWidthPx === null
          ? ""
          : String(this.plugin.deviceProfile.deviceMaxBreakoutWidthPx)
      );
      text.onChange((raw) => {
        const sanitized = sanitizeNullableBreakoutCap(raw);
        this.plugin.saveDeviceProfile({ deviceMaxBreakoutWidthPx: sanitized });
        for (let i = 0; i < presetButtons.length; i++) {
          presetButtons[i].el.toggleClass("is-active", presetButtons[i].value === sanitized);
        }
        updateStatus();
      });
    });

    const presetWrap = deviceCapSetting.controlEl.createDiv({ cls: "rmd-preset-group" });
    const presets: Array<{ label: string; value: number | null }> = [
      { label: "继承", value: null },
      { label: "1440", value: 1440 },
      { label: "2400", value: 2400 },
      { label: "无上限", value: 0 },
    ];
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      const btn = presetWrap.createEl("button", {
        cls: "rmd-preset-btn",
        text: p.label,
        attr: { type: "button" },
      });
      btn.addEventListener("click", () => {
        this.plugin.saveDeviceProfile({ deviceMaxBreakoutWidthPx: p.value });
        syncDeviceCapUi();
        updateStatus();
      });
      presetButtons.push({ value: p.value, el: btn });
    }
    syncDeviceCapUi();

    // Section 2: Synced Vault Settings (18 keys, data.json)
    const syncHead = containerEl.createDiv({ cls: "rmd-settings-section-head" });
    syncHead.createEl("h3", { text: "跨设备全库共享设置" });
    syncHead.createSpan({
      cls: "rmd-scope-pill rmd-scope-pill--sync",
      text: "随 Vault 同步 · data.json",
    });

    const syncGroup = containerEl.createDiv({ cls: "rmd-settings-sync-group" });
    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "一、智能表格排版" });

    this.addSyncedToggle(
      syncGroup,
      "enableSmartTableSizing",
      "CJK 智能列宽分配",
      "根据中文全角字宽与典型内容长度自动分配列宽，避免短列竖排挤断与单行超长文本拉垮全表。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableWideTableBreakout",
      "宽表自动对称破栏",
      "窄表保留在正文列宽内；宽表围绕正文中心轴左右对称展开，不改动原 Markdown 文件。",
      updateStatus
    );

    // Seam Lock #4 (L-004): pair 960-3200 slider with explicit "无上限" (0) toggle
    const maxCapSetting = new Setting(syncGroup)
      .setName("最大对称展开宽度")
      .setDesc("限制宽表在超宽屏幕下的默认最大展开宽度（960–3200 px），或切换为无上限铺满可用窗格。");
    const capReadout = maxCapSetting.controlEl.createSpan({
      cls: "rmd-slider-readout",
      text: formatCapLabel(this.plugin.settings.maxBreakoutWidthPx),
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
        .setValue(
          this.plugin.settings.maxBreakoutWidthPx > 0
            ? this.plugin.settings.maxBreakoutWidthPx
            : this.lastFiniteMaxBreakoutPx
        )
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.lastFiniteMaxBreakoutPx = value;
          await this.plugin.saveSettings({ maxBreakoutWidthPx: value });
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
      const next =
        this.plugin.settings.maxBreakoutWidthPx === 0
          ? this.lastFiniteMaxBreakoutPx
          : 0;
      if (this.plugin.settings.maxBreakoutWidthPx > 0) {
        this.lastFiniteMaxBreakoutPx = this.plugin.settings.maxBreakoutWidthPx;
      }
      await this.plugin.saveSettings({ maxBreakoutWidthPx: next });
      syncVaultCapUi(next);
      updateStatus();
    });
    syncVaultCapUi(this.plugin.settings.maxBreakoutWidthPx);

    this.addSyncedSlider(
      syncGroup,
      "paneEdgeGutterPx",
      "窗格两侧呼吸边距",
      "宽表展开后距离窗格左右边缘保留的最小安全留白。",
      GUTTER_MIN_PX,
      GUTTER_MAX_PX,
      4,
      (v) => v + " px"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableNumericAutoAlign",
      "数值列自动右对齐与等宽数字",
      "仅对未显式指定对齐方式的数值/百分比/货币列右对齐；版本号、IP 与日期保持左对齐。"
    );

    new Setting(syncGroup)
      .setName("长表表头冻结策略")
      .setDesc("仅作用于阅读视图；实时预览保持原编辑区高度，避免遮挡添加行按钮。")
      .addDropdown((d) => {
        d.addOption("off", "关闭")
          .addOption("smart", "智能吸顶与二维冻结")
          .addOption("always", "始终吸顶")
          .setValue(this.plugin.settings.stickyHeaderMode)
          .onChange(async (v) => {
            await this.plugin.saveSettings({
              stickyHeaderMode: v as StickyHeaderMode,
            });
          });
      });

    this.addSyncedSlider(
      syncGroup,
      "tallMatrixRowThreshold",
      "超宽长表二维冻结行数阈值",
      "在智能模式下，横向溢出的宽表达到该行数后启用固定高度二维滚动冻结。",
      TALL_MATRIX_MIN_ROWS,
      TALL_MATRIX_MAX_ROWS,
      2,
      (v) => v + " 行"
    );
    this.addSyncedToggle(
      syncGroup,
      "stickyFirstColumnOnOverflow",
      "超宽长表同步冻结首列",
      "当二维冻结启用且首列较窄（无合并单元格）时，横向滚动保留首列固定。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableOverflowShadows",
      "横向溢出渐隐阴影提示",
      "当表格可横向滚动时在边缘显示淡雅阴影提示（墨水屏与打印自动隐藏）。"
    );
    this.addSyncedToggle(
      syncGroup,
      "includeDataviewTables",
      "纳管 Dataview 查询表格",
      "可选开启：对 Dataview 动态查询表应用列宽与对称破栏（不会添加表头临时排序）。"
    );

    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "二、阅读态按需微交互" });
    this.addSyncedToggle(
      syncGroup,
      "enableReadingViewSort",
      "点击表头临时排序（只读）",
      "在阅读视图点击表头执行纯内存升序/降序/恢复原序排序，不改动原文且跳过合并表格与 Dataview。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableTableFullscreenModal",
      "悬浮全屏精读与复制 TSV",
      "悬停表格右上角浮现轻量操作胶囊，支持全屏二维滚动精读与纯净 TSV 复制（墨水屏与打印自动隐藏）。"
    );

    syncGroup.createDiv({ cls: "rmd-settings-group-title", text: "三、全局长文阅读增强" });
    this.addSyncedToggle(
      syncGroup,
      "enableWideMermaidBreakout",
      "宽幅 Mermaid / SVG 图表破栏与点击放大",
      "顶层宽图表随窗格对称展开；阅读态点击图表可弹出缩放拖拽检视窗口。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableWideCodeBreakout",
      "宽代码块同源破栏（可选）",
      "允许顶层较宽代码块与宽表保持同源对称展开，默认关闭以维持紧凑代码阅读。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableCjkAutospaceAndWrap",
      "中西文混排微距与防孤字折行",
      "在支持的渲染内核上启用纯视图层排版间距与折行优化，不向原文或剪贴板插入空格。"
    );
    this.addSyncedToggle(
      syncGroup,
      "enableHeadingRhythm",
      "章节“上松下紧”间距秩序",
      "拉大章节前留白并收紧标题与正文间距，配合轻量分隔线强化阅读层次。"
    );
    this.addSyncedSlider(
      syncGroup,
      "compactPropertiesThreshold",
      "多属性笔记首屏自动收拢阈值",
      "当阅读视图笔记属性超过该数量时默认折叠属性区（0 表示关闭；可设 3–12 项），保留手动展开状态。",
      0,
      PROPS_COMPACT_MAX,
      1,
      formatPropsLabel,
      (v) => (v > 0 && v < PROPS_COMPACT_MIN ? PROPS_COMPACT_MIN : v)
    );
    this.addSyncedToggle(
      syncGroup,
      "enableThinScrollbars",
      "极细主题融合滚动条",
      "在表格与代码块横向滚动区域使用极细主题融合滚动条，兼容旧版墨水屏内核。"
    );

    // Independent bottom resets (Vault data.json vs Device localStorage)
    const resetRow = containerEl.createDiv({ cls: "rmd-settings-reset-row" });
    const resetDeviceBtn = resetRow.createEl("button", {
      cls: "rmd-reset-btn rmd-reset-device-btn",
      text: "重置本机屏幕档案",
      attr: { type: "button" },
    });
    resetDeviceBtn.addEventListener("click", () => {
      this.plugin.resetDeviceProfile();
      this.display();
    });

    const resetVaultBtn = resetRow.createEl("button", {
      cls: "rmd-reset-btn rmd-reset-vault-btn",
      text: "恢复全库默认设置",
      attr: { type: "button" },
    });
    resetVaultBtn.addEventListener("click", async () => {
      await this.plugin.saveSettings({ ...DEFAULT_SETTINGS });
      this.lastFiniteMaxBreakoutPx = DEFAULT_SETTINGS.maxBreakoutWidthPx;
      this.display();
    });
  }
}
