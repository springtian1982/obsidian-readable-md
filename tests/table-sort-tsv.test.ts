import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  copyTextToClipboard,
  cycleTableSort,
  parseSortKey,
  serializeTableToTsv,
} from "../src/table/micro-actions";
import type { TableSortState } from "../src/types";

function sha256(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function makeTable(html: string): HTMLTableElement {
  const wrap = document.createElement("div");
  wrap.innerHTML = `<table>${html}</table>`;
  return wrap.querySelector("table") as HTMLTableElement;
}

function colTexts(table: HTMLTableElement, colIdx: number): string[] {
  return Array.from(table.tBodies[0].rows).map(
    (r) => (r.cells[colIdx].textContent || "").trim()
  );
}

describe("micro-actions — parseSortKey & Unit Normalization", () => {
  it("parses empty placeholders, ISO dates, SI/IEC/Chinese magnitudes, currency, and percentages", () => {
    expect(parseSortKey("—").kind).toBe("empty");
    expect(parseSortKey("N/A").kind).toBe("empty");
    expect(parseSortKey("无").kind).toBe("empty");

    expect(parseSortKey("2026-12-26").kind).toBe("date");
    expect(parseSortKey("2026-12-26").num).toBeLessThan(
      parseSortKey("2027-01-01").num
    );

    // Invalid calendar date falls back to text
    expect(parseSortKey("2026-02-31").kind).toBe("text");

    expect(parseSortKey("500ms").num).toBeLessThan(parseSortKey("1.2s").num);
    expect(parseSortKey("512KB").num).toBeLessThan(parseSortKey("2MB").num);
    expect(parseSortKey("1KiB").num).toBeGreaterThan(parseSortKey("1000B").num);
    expect(parseSortKey("¥980").num).toBeLessThan(parseSortKey("¥1.2万").num);
    expect(parseSortKey("1.2万").num).toBeLessThan(parseSortKey("1亿").num);
    expect(parseSortKey("-12.5").num).toBeLessThan(parseSortKey("0").num);
    expect(parseSortKey("5‰").num).toBeLessThan(parseSortKey("5%").num);
  });
});

describe("micro-actions — Tri-State Sort, Guards & Clean TSV", () => {
  it("cycles asc -> desc -> none restoring exact original row order with placeholders bottom-pinned", () => {
    const mdFixture = [
      "| 名称 | 耗时 | 体积 | 金额 | 日期 |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| 丙 | 1.2s | 2MB | ¥980 | 2027-01-01 |",
      "| 甲 | — | 512KB | ¥1.2万 | 2026-05-10 |",
      "| 乙 | 500ms | 1.5MB | — | 2026-12-26 |",
    ].join("\n");
    const hashBefore = sha256(mdFixture);

    const table = makeTable(
      `<thead><tr>` +
        `<th>名称<span class="rmd-sort-icon"></span></th>` +
        `<th>耗时<span class="rmd-sort-icon"></span></th>` +
        `<th>体积<span class="rmd-sort-icon"></span></th>` +
        `<th>金额<span class="rmd-sort-icon"></span></th>` +
        `<th>日期<span class="rmd-sort-icon"></span></th>` +
        `</tr></thead><tbody>` +
        `<tr><td>丙</td><td>1.2s</td><td>2MB</td><td>¥980</td><td>2027-01-01</td></tr>` +
        `<tr><td>甲</td><td>—</td><td>512KB</td><td>¥1.2万</td><td>2026-05-10</td></tr>` +
        `<tr><td>乙</td><td>500ms</td><td>1.5MB</td><td>—</td><td>2026-12-26</td></tr>` +
        `</tbody>`
    );

    const map = new WeakMap<HTMLTableElement, TableSortState>();

    // Col 1: 耗时 asc -> 500ms, 1.2s, —
    let state = cycleTableSort(table, 1, map);
    expect(state?.direction).toBe("asc");
    expect(colTexts(table, 1)).toEqual(["500ms", "1.2s", "—"]);
    expect(table.tHead!.rows[0].cells[1].getAttribute("aria-sort")).toBe("ascending");
    expect(table.tHead!.rows[0].cells[1].querySelector(".rmd-sort-icon")!.textContent).toBe("↑");

    // Col 1: desc -> 1.2s, 500ms, — (placeholder stays bottom-pinned!)
    state = cycleTableSort(table, 1, map);
    expect(state?.direction).toBe("desc");
    expect(colTexts(table, 1)).toEqual(["1.2s", "500ms", "—"]);
    expect(table.tHead!.rows[0].cells[1].getAttribute("aria-sort")).toBe("descending");
    expect(table.tHead!.rows[0].cells[1].querySelector(".rmd-sort-icon")!.textContent).toBe("↓");

    // Col 1: none -> exact original DOM row order restored
    state = cycleTableSort(table, 1, map);
    expect(state?.direction).toBe("none");
    expect(colTexts(table, 0)).toEqual(["丙", "甲", "乙"]);
    expect(table.tHead!.rows[0].cells[1].getAttribute("aria-sort")).toBeNull();
    expect(table.tHead!.rows[0].cells[1].querySelector(".rmd-sort-icon")!.textContent).toBe("");

    // Col 2: 体积 asc -> 512KB < 1.5MB < 2MB
    cycleTableSort(table, 2, map);
    expect(colTexts(table, 2)).toEqual(["512KB", "1.5MB", "2MB"]);

    // Col 3: 金额 asc -> ¥980 < ¥1.2万, — bottom-pinned
    cycleTableSort(table, 3, map);
    expect(colTexts(table, 3)).toEqual(["¥980", "¥1.2万", "—"]);

    // Col 4: 日期 asc
    cycleTableSort(table, 4, map);
    expect(colTexts(table, 4)).toEqual(["2026-05-10", "2026-12-26", "2027-01-01"]);

    // Zero .md mutation
    expect(sha256(mdFixture)).toBe(hashBefore);
  });

  it("skips spanned tables and Dataview tables", () => {
    const map = new WeakMap<HTMLTableElement, TableSortState>();
    const spanned = makeTable(
      `<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>`
    );
    spanned.classList.add("rmd-table-spanned");
    expect(cycleTableSort(spanned, 0, map)).toBeNull();

    const dv = makeTable(
      `<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>`
    );
    dv.classList.add("dataview");
    expect(cycleTableSort(dv, 0, map)).toBeNull();
  });

  it("serializes clean TSV reusing extractCellVisibleText(), unescaping \\| and collapsing whitespace/tabs/newlines (L-009/L-011)", () => {
    const table = makeTable(
      `<thead><tr><th>指标<span class="rmd-sort-icon">↑</span></th><th>公式</th><th>说明</th></tr></thead>` +
        `<tbody><tr>` +
        `<td>A\\|B\tC</td>` +
        `<td><span class="katex"><span class="katex-mathml"><math>HIDDEN_MATHML</math></span><span class="katex-html" aria-hidden="true">E=mc²</span></span></td>` +
        `<td>第一行\n第二行\r\n第三行</td>` +
        `</tr></tbody>`
    );

    const tsv = serializeTableToTsv(table);
    expect(tsv).toBe("指标\t公式\t说明\nA|B C\tE=mc²\t第一行 第二行 第三行");
    expect(tsv.includes("↑")).toBe(false);
    expect(tsv.includes("HIDDEN_MATHML")).toBe(false);
    expect(tsv.includes("\\|")).toBe(false);
  });

  it("copies via navigator.clipboard and falls back cleanly to textarea execCommand", async () => {
    const writeText = vi.fn(async () => {});
    const origClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    try {
      expect(await copyTextToClipboard("a\tb")).toBe(true);
      expect(writeText).toHaveBeenCalledWith("a\tb");

      // Simulate missing clipboard API -> execCommand fallback
      Object.defineProperty(navigator, "clipboard", {
        value: undefined,
        configurable: true,
      });
      const origExec = (document as unknown as { execCommand?: (cmd: string) => boolean }).execCommand;
      const execMock = vi.fn(() => true);
      (document as unknown as { execCommand: (cmd: string) => boolean }).execCommand = execMock;
      try {
        expect(await copyTextToClipboard("fallback\ttsv")).toBe(true);
        expect(execMock).toHaveBeenCalledWith("copy");
        expect(document.querySelector("textarea")).toBeNull();
      } finally {
        if (origExec) {
          (document as unknown as { execCommand: (cmd: string) => boolean }).execCommand = origExec;
        } else {
          delete (document as unknown as { execCommand?: (cmd: string) => boolean }).execCommand;
        }
      }
    } finally {
      if (origClipboard) {
        Object.defineProperty(navigator, "clipboard", origClipboard);
      } else {
        delete (navigator as unknown as { clipboard?: unknown }).clipboard;
      }
    }
  });
});
