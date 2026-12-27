import { Modal } from "obsidian";
import type { App } from "obsidian";
import type {
  AnnotationIntent,
  ResolvedAnnotationAnchor,
  ResolvedAnnotationStorage,
} from "../types";
import { clr, fmtLoc, mk, mkBadge, mkBtn, mkIntentChips, rmIntents } from "./reading-annotator";

export interface QuickAnnotationModalOptions {
  anchor: ResolvedAnnotationAnchor;
  storage: ResolvedAnnotationStorage | null;
  onSave: (intent: AnnotationIntent, comment: string) => Promise<void>;
}

export class QuickAnnotationModal extends Modal {
  private readonly opts: QuickAnnotationModalOptions;

  constructor(app: App, options: QuickAnnotationModalOptions) {
    super(app);
    this.opts = options;
  }

  onOpen(): void {
    const { modalEl, contentEl } = this;
    const { anchor, storage, onSave } = this.opts;
    let intent: AnnotationIntent = "MODIFY";
    modalEl.classList.add("rmd-quick-ann-modal");
    clr(contentEl);

    const hd = mk("div", "rmd-modal-header", undefined, contentEl);
    mk("div", "rmd-modal-title", "添加 AI 审阅批注", hd);
    mkBtn("rmd-modal-btn", "×", hd, () => this.close(), "关闭快捷批注框");

    const body = mk("div", "rmd-qa-body", undefined, contentEl);
    const lt = fmtLoc(anchor);
    if (lt) mk("div", "rmd-a-loc", lt, body);

    const q = mk("div", "rmd-a-q rmd-ann-intent-" + intent);
    if (anchor.quote) { q.textContent = anchor.quote; body.appendChild(q); }

    mkIntentChips(body, intent, (it) => {
      intent = it;
      rmIntents(q);
      q.classList.add("rmd-ann-intent-" + it);
    });

    const ta = mk("textarea", "rmd-ann-textarea", undefined, body);
    ta.rows = 4;
    ta.placeholder = "输入给 AI 的具体修改指令（Ctrl/Cmd+Enter 保存）...";

    let busy = false;
    const submit = async (): Promise<void> => {
      if (busy) return;
      busy = true;
      await onSave(intent, ta.value.trim());
      this.close();
    };
    ta.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void submit(); }
    });

    const foot = mk("div", "rmd-a-foot", undefined, body);
    mkBadge(storage, foot);
    const btns = mk("div", "rmd-a-btns", undefined, foot);
    mkBtn("rmd-a-btn", "取消", btns, () => this.close());
    mkBtn("rmd-a-btn rmd-a-pri", "保存批注", btns, () => void submit());
    ta.focus();
  }

  onClose(): void {
    clr(this.contentEl);
    this.modalEl.classList.remove("rmd-quick-ann-modal");
  }
}
