/**
 * Minimal Obsidian runtime stub for Vitest (jsdom) unit tests.
 * Needed because obsidian@1.16.0 ships TypeScript declarations only (no JS entry).
 * Reusable across Phases 0–3 (DeviceStorage, DeferredView, Reading/LP pipelines, Modals).
 */
export class Plugin {
  app: unknown;
  manifest: unknown;

  constructor(app: unknown, manifest: unknown) {
    this.app = app;
    this.manifest = manifest;
  }

  async loadData(): Promise<unknown> {
    return {};
  }

  async saveData(_data: unknown): Promise<void> {
    // overridden via spy in tests
  }

  register(_cb: () => unknown): void {}
  registerEvent(_eventRef: unknown): void {}
  registerDomEvent(_el: unknown, _type: string, _cb: unknown, _options?: unknown): void {}
  registerMarkdownPostProcessor(_cb: unknown, _sortOrder?: number): void {}
  addSettingTab(_tab: unknown): void {}
  addCommand(_cmd: unknown): unknown {
    return _cmd;
  }
}

export class MarkdownView {
  leaf: unknown;
  file: { path: string; basename: string } | null = null;
  editor: unknown = null;

  constructor(leaf: unknown) {
    this.leaf = leaf;
  }

  getViewType(): string {
    return "markdown";
  }

  getMode(): "source" | "preview" {
    return "preview";
  }
}

export class MenuItem {
  title = "";
  icon = "";
  handler: (() => unknown) | null = null;

  setTitle(title: string): this {
    this.title = title;
    return this;
  }

  setIcon(icon: string): this {
    this.icon = icon;
    return this;
  }

  onClick(cb: () => unknown): this {
    this.handler = cb;
    return this;
  }
}

export class Menu {
  items: MenuItem[] = [];

  addItem(cb: (item: MenuItem) => unknown): this {
    const item = new MenuItem();
    cb(item);
    this.items.push(item);
    return this;
  }

  addSeparator(): this {
    return this;
  }
}

export class MarkdownRenderChild {
  containerEl: HTMLElement;

  constructor(containerEl: HTMLElement) {
    this.containerEl = containerEl;
  }

  onload(): void {}
  onunload(): void {}
}

export class Modal {
  app: unknown;
  modalEl: HTMLElement;
  contentEl: HTMLElement;
  titleEl: HTMLElement;
  containerEl: HTMLElement;

  constructor(app: unknown) {
    this.app = app;
    this.containerEl = document.createElement("div");
    this.modalEl = document.createElement("div");
    this.titleEl = document.createElement("div");
    this.contentEl = document.createElement("div");
    this.modalEl.appendChild(this.titleEl);
    this.modalEl.appendChild(this.contentEl);
    this.containerEl.appendChild(this.modalEl);
  }

  open(): void {
    this.onOpen();
  }

  close(): void {
    this.onClose();
  }

  onOpen(): void {}
  onClose(): void {}
}

export class Notice {
  message: string;

  constructor(message: string) {
    this.message = message;
  }
}

export class PluginSettingTab {
  app: unknown;
  plugin: unknown;
  containerEl: HTMLElement;

  constructor(app: unknown, plugin: unknown) {
    this.app = app;
    this.plugin = plugin;
    this.containerEl = document.createElement("div");
  }

  display(): void {}
  hide(): void {}
}

export class Setting {
  settingEl: HTMLElement;

  constructor(containerEl: HTMLElement) {
    this.settingEl = document.createElement("div");
    containerEl.appendChild(this.settingEl);
  }

  setName(_name: string): this {
    return this;
  }
  setDesc(_desc: string): this {
    return this;
  }
  setHeading(): this {
    return this;
  }
}
