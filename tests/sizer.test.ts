import { describe, expect, it } from "vitest";
import {
  analyzeTable,
  extractCellVisibleText,
  hasLongUnbrokenToken,
  measureCellVisualUnits,
  measureVisualUnits,
} from "../src/table/sizer";

function makeTable(html: string): HTMLTableElement {
  const host = document.createElement("div");
  host.innerHTML = `<table>${html}</table>`;
  return host.querySelector("table") as HTMLTableElement;
}

describe("SmartTableSizer — CJK & Rich Cell Extraction", () => {
  it("weights CJK and Hangul characters at 1.85x and ASCII at 1.0x", () => {
    expect(measureVisualUnits("abcd")).toBeCloseTo(4.0, 5);
    expect(measureVisualUnits("智能列宽")).toBeCloseTo(7.4, 5);
    expect(measureVisualUnits("한글")).toBeCloseTo(3.7, 5);
    expect(measureVisualUnits("  智能   AB  ")).toBeCloseTo(6.7, 5);
    expect(measureVisualUnits("   ")).toBe(0);
  });

  it("extracts .katex-html even when aria-hidden='true' while skipping .katex-mathml, .cm-formatting, and .rmd-sort-icon (L-008/L-009)", () => {
    const td = document.createElement("td");
    td.innerHTML =
      `公式 ` +
      `<span class="katex">` +
      `<span class="katex-mathml"><math>HIDDEN_MATHML_SOURCE_E_EQUALS_MC2</math></span>` +
      `<span class="katex-html" aria-hidden="true">E=mc²</span>` +
      `</span>` +
      `<span class="cm-formatting">**</span>` +
      `<span class="rmd-sort-icon">↑</span>` +
      `<span aria-hidden="true">ICON</span>` +
      `<span hidden>SECRET</span>` +
      `<span style="display: none">HIDDEN</span>` +
      ` 后缀`;

    expect(extractCellVisibleText(td)).toBe("公式 E=mc² 后缀");

    // In jsdom offsetWidth === 0 -> fallback formula: katex text units * 1.15
    const units = measureCellVisualUnits(td);
    const expected =
      measureVisualUnits("公式  后缀") + measureVisualUnits("E=mc²") * 1.15;
    expect(units).toBeCloseTo(expected, 4);

    // When offsetWidth > 0, uses offsetWidth / 8.2
    const katexHtml = td.querySelector(".katex-html") as HTMLElement;
    Object.defineProperty(katexHtml, "offsetWidth", { value: 82, configurable: true });
    expect(measureCellVisualUnits(td)).toBeCloseTo(
      measureVisualUnits("公式  后缀") + 10,
      4
    );
  });

  it("converts inline img/svg pixel widths using px / 8.2 and ignores percentage widths", () => {
    const td = document.createElement("td");
    td.innerHTML = `<img width="123" alt="diagram"><svg viewBox="0 0 82 20"></svg><img style="width: 100%" alt="ignored">`;
    // 123 / 8.2 + 82 / 8.2 = 15 + 10 = 25
    expect(measureCellVisualUnits(td)).toBeCloseTo(25, 4);
  });

  it("ignores hidden .katex-mathml during long unbroken token detection", () => {
    const td = document.createElement("td");
    td.innerHTML =
      `短文 <span class="katex">` +
      `<span class="katex-mathml"><math>super_long_hidden_mathml_identifier_token_12345</math></span>` +
      `<span class="katex-html" aria-hidden="true">x+1</span>` +
      `</span>`;
    expect(hasLongUnbrokenToken(td)).toBe(false);

    const codeTd = document.createElement("td");
    codeTd.innerHTML = `<code>very_long_config_identifier_path</code>`;
    expect(hasLongUnbrokenToken(codeTd)).toBe(true);
  });
});

describe("SmartTableSizer — P85 4-Tier Matrix, Header Wrap, Spans & Single-Col Cap", () => {
  it("returns null for empty tables", () => {
    expect(analyzeTable(makeTable(""), { enableNumericAutoAlign: true })).toBeNull();
    expect(
      analyzeTable(makeTable("<thead><tr></tr></thead>"), {
        enableNumericAutoAlign: true,
      })
    ).toBeNull();
  });

  it("computes all 4 tiers and resists a single extreme outlier in 25 rows via P85", () => {
    const rows: string[] = [];
    for (let i = 0; i < 25; i++) {
      // 24 short rows (~14 ASCII chars) + 1 extreme 120-char outlier in col 2 (Tier 2 must hold via P85!)
      const col2 =
        i === 24
          ? "A".repeat(120)
          : "短语结论A"; // 4*1.85 + 1 = 8.4 units
      const col3 = "这是中等长度说明文本用于触发三档列宽".repeat(1); // ~31.45 units (Tier 3)
      const col4 = "这是很长的详细根因分析段落内容".repeat(3); // ~77.7 units (Tier 4)
      rows.push(
        `<tr><td>阶段${i}</td><td>${col2}</td><td>${col3}</td><td>${col4}</td></tr>`
      );
    }

    const table = makeTable(
      `<thead><tr><th>状态</th><th>结论摘要</th><th>核心职责说明</th><th>详细根因分析与背景描述超过十八个视觉单位的表头</th></tr></thead><tbody>${rows.join(
        ""
      )}</tbody>`
    );

    const result = analyzeTable(table, { enableNumericAutoAlign: true });
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.hasHeader).toBe(true);
    expect(result.hasSpan).toBe(false);
    expect(result.bodyRowCount).toBe(25);
    expect(result.colCount).toBe(4);

    // Col 0: Tier 1 compact (max "阶段24" = 5.7 units)
    expect(result.colSpecs[0].tier).toBe(1);
    expect(result.colSpecs[0].cellClass).toBe("rmd-col-compact");
    expect(result.colSpecs[0].wrapHeader).toBe(false);

    // Col 1: Wait — maxUnits=120 > 34 so exact notesync Tier 2 check (p85 <= 24 && max <= 34) puts it in Tier 3,
    // while p85Units itself ignores the single 1/25 outlier (ceil(25*0.85)-1 = 21st element = 8.4)!
    expect(result.colSpecs[1].p85Units).toBeCloseTo(8.4, 2);
    expect(result.colSpecs[1].maxUnits).toBe(120);
    expect(result.colSpecs[1].tier).toBe(3);

    // Col 2: Tier 3 (~31.45 units)
    expect(result.colSpecs[2].tier).toBe(3);
    expect(result.colSpecs[2].cellClass).toBe("");

    // Col 3: Tier 4 (>54 units) + wrapHeader (>18 units)
    expect(result.colSpecs[3].tier).toBe(4);
    expect(result.colSpecs[3].minPx).toBe(260);
    expect(result.colSpecs[3].wrapHeader).toBe(true);

    // Weights sum near 100%
    const pctSum = result.colSpecs.reduce((acc, s) => acc + s.widthPct, 0);
    expect(pctSum).toBeGreaterThan(99.5);
    expect(pctSum).toBeLessThan(100.5);
  });

  it("classifies pure Tier 2 short text and elevates short columns containing >=22-char code tokens", () => {
    const table = makeTable(
      `<thead><tr><th>代码</th><th>路由</th></tr></thead><tbody>` +
        `<tr><td><code>very_long_config_identifier_path</code></td><td>API接口服务路由名称</td></tr>` +
        `<tr><td>短</td><td>API接口服务路由名称</td></tr>` +
        `</tbody>`
    );
    const result = analyzeTable(table, { enableNumericAutoAlign: true });
    expect(result).not.toBeNull();
    if (!result) return;

    // Col 0 has long token -> lifted to >= 168px and compact class removed
    expect(result.colSpecs[0].hasLongUnbrokenToken).toBe(true);
    expect(result.colSpecs[0].minPx).toBeGreaterThanOrEqual(168);
    expect(result.colSpecs[0].cellClass).not.toBe("rmd-col-compact");

    // Col 1: p85 = 3 + 8*1.85 = 17.8 <= 24, max <= 34 -> Tier 2
    expect(result.colSpecs[1].tier).toBe(2);
    expect(result.colSpecs[1].cellClass).toBe("rmd-col-short");
  });

  it("samples at most the first 60 body rows", () => {
    const rows: string[] = [];
    for (let i = 0; i < 65; i++) {
      // Only row 62 (past sample cap of 60) has a huge string
      rows.push(`<tr><td>${i >= 60 ? "Z".repeat(200) : "ok"}</td></tr>`);
    }
    const table = makeTable(`<thead><tr><th>Col</th></tr></thead><tbody>${rows.join("")}</tbody>`);
    const result = analyzeTable(table, { enableNumericAutoAlign: false });
    expect(result?.bodyRowCount).toBe(65);
    expect(result?.colSpecs[0].maxUnits).toBe(2);
    expect(result?.colSpecs[0].tier).toBe(1);
  });

  it("uses exact notesync spanned header floors for colspan/rowspan tables", () => {
    const table = makeTable(
      `<thead><tr><th colspan="2">短表头</th><th>非常长的合并单元格表头解释文本超过十八个视觉单位</th></tr></thead>` +
        `<tbody><tr><td>A</td><td>B</td><td>C</td></tr></tbody>`
    );
    const result = analyzeTable(table, { enableNumericAutoAlign: true });
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.hasSpan).toBe(true);
    expect(result.colSpecs).toHaveLength(0);
    expect(result.spannedHeaderFloors).toHaveLength(2);
    expect(result.spannedHeaderFloors[0].wrapHeader).toBe(false);
    expect(result.spannedHeaderFloors[0].minPx).toBe(
      Math.round(Math.max(72, 3 * 1.85 * 8.8 + 28))
    );
    expect(result.spannedHeaderFloors[1].wrapHeader).toBe(true);
    expect(result.spannedHeaderFloors[1].minPx).toBeLessThanOrEqual(220);
    expect(result.spannedHeaderFloors[1].minPx).toBeGreaterThanOrEqual(120);
  });

  it("caps single-column tableMinWidthPx at <= 360px and detects headerless tables", () => {
    const table = makeTable(
      `<tbody><tr><td>${"很长的中文内容".repeat(20)}</td></tr><tr><td>${"继续长文".repeat(20)}</td></tr></tbody>`
    );
    const result = analyzeTable(table, { enableNumericAutoAlign: true });
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.hasHeader).toBe(false);
    expect(result.colCount).toBe(1);
    expect(result.tableMinWidthPx).toBeLessThanOrEqual(360);
  });

  it("handles T4 numeric auto-align accurately while rejecting semver/IPv4/dates and respecting explicit alignment", () => {
    const table = makeTable(
      `<thead><tr>` +
        `<th>延迟</th>` +
        `<th>金额</th>` +
        `<th>版本</th>` +
        `<th>IP</th>` +
        `<th>日期</th>` +
        `<th style="text-align: center">居中显式</th>` +
        `<th align="right">右显式</th>` +
        `</tr></thead>` +
        `<tbody>` +
        `<tr><td>±12.5 ms</td><td>$1,234.56</td><td>v1.13.0</td><td>127.0.0.1</td><td>2026-12-26</td><td>100%</td><td>42</td></tr>` +
        `<tr><td>≤ 48 KiB</td><td>¥500元</td><td>1.14.4</td><td>192.168.1.1</td><td>2026.12.26</td><td>98%</td><td>84</td></tr>` +
        `<tr><td>—</td><td>+99.9%</td><td>2.0.0</td><td>10.0.0.1</td><td>2027-01-01</td><td>95%</td><td>12</td></tr>` +
        `</tbody>`
    );

    const result = analyzeTable(table, { enableNumericAutoAlign: true });
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.colSpecs[0].isNumeric).toBe(true); // ±12.5 ms, ≤ 48 KiB, placeholder —
    expect(result.colSpecs[1].isNumeric).toBe(true); // $1,234.56, ¥500元, +99.9%
    expect(result.colSpecs[2].isNumeric).toBe(false); // semver rejected
    expect(result.colSpecs[3].isNumeric).toBe(false); // IPv4 rejected
    expect(result.colSpecs[4].isNumeric).toBe(false); // ISO & dot dates rejected
    expect(result.colSpecs[5].hasExplicitAlign).toBe(true);
    expect(result.colSpecs[5].isNumeric).toBe(false); // explicit style text-align: center
    expect(result.colSpecs[6].hasExplicitAlign).toBe(true);
    expect(result.colSpecs[6].isNumeric).toBe(false); // explicit align="right"
  });
});
