import * as acorn from "acorn";
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const MANIFEST_PATH = path.join(ROOT, "manifest.json");
const PACKAGE_JSON_PATH = path.join(ROOT, "package.json");
const MAIN_JS_PATH = path.join(ROOT, "main.js");
const STYLES_SRC_PATH = path.join(ROOT, "styles", "styles.css");
const STYLES_BUILT_PATH = path.join(ROOT, "styles.css");
const BUNDLE_RAW_BUDGET_BYTES = 176128;
const BUNDLE_GZIP_BUDGET_BYTES = 51200;

const BANNED_CSS_RULES: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "@layer", pattern: /@layer\b/ },
  { name: ":has()", pattern: /:has\s*\(/ },
  { name: ":is()", pattern: /:is\s*\(/ },
  { name: ":where()", pattern: /:where\s*\(/ },
  { name: "light-dark()", pattern: /light-dark\s*\(/ },
  { name: "inset shorthand", pattern: /(?:^|[;\s{])inset\s*:/ },
  { name: "overflow-x/y: clip", pattern: /overflow-[xy]\s*:\s*clip\b/ },
  { name: "100vw", pattern: /\b100vw\b/ },
  { name: "container-type", pattern: /container-type\s*:/ },
];

const BANNED_SOURCE_APIS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "replaceChildren()", pattern: /\.\s*replaceChildren\s*\(/ },
  { name: "replaceAll()", pattern: /\.\s*replaceAll\s*\(/ },
  { name: "structuredClone()", pattern: /\bstructuredClone\s*\(/ },
  { name: "Object.hasOwn()", pattern: /\bObject\s*\.\s*hasOwn\s*\(/ },
  { name: ".at()", pattern: /\.\s*at\s*\(/ },
  { name: 'behavior: "instant"', pattern: /behavior\s*:\s*["']instant["']/ },
];

function walkFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = walkFiles(full, ext);
      for (const item of nested) results.push(item);
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results.sort();
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function stripJsComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\r\n]*/g, "$1");
}

function getPropertyName(propNode: acorn.Node, computed: boolean): string | null {
  if (!computed && propNode.type === "Identifier") {
    return (propNode as acorn.Identifier).name;
  }
  if (computed && propNode.type === "Literal") {
    const lit = propNode as acorn.Literal;
    if (typeof lit.value === "string") return lit.value;
  }
  return null;
}

function walkAst(node: unknown, visit: (n: acorn.Node) => void): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visit);
    return;
  }
  const maybeNode = node as Record<string, unknown>;
  if (typeof maybeNode.type === "string") {
    visit(maybeNode as unknown as acorn.Node);
  }
  const keys = Object.keys(maybeNode);
  for (const key of keys) {
    if (key === "loc" || key === "start" || key === "end") continue;
    const child = maybeNode[key];
    if (child && typeof child === "object") {
      walkAst(child, visit);
    }
  }
}

function requireBuiltFile(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      "Missing built artifact " +
        filePath +
        ". Run 'npm run build' before running compat-ratchet tests."
    );
  }
  return fs.readFileSync(filePath, "utf8");
}

describe("Phase 0 Compatibility & Budget Ratchet (Seam Lock #6)", () => {
  it("Check 1: built main.js parses cleanly as strict ES2018 script via acorn", () => {
    const code = requireBuiltFile(MAIN_JS_PATH);
    expect(() =>
      acorn.parse(code, { ecmaVersion: 2018, sourceType: "script" })
    ).not.toThrow();
  });

  it("Check 2: zero ES2020+ banned runtime APIs in built main.js AST and src/**/*.ts", () => {
    const code = requireBuiltFile(MAIN_JS_PATH);
    const ast = acorn.parse(code, { ecmaVersion: 2018, sourceType: "script" });
    const violations: string[] = [];

    walkAst(ast, (node) => {
      if (node.type === "CallExpression") {
        const call = node as acorn.CallExpression;
        if (call.callee.type === "Identifier" && call.callee.name === "structuredClone") {
          violations.push("main.js: structuredClone()");
        }
        if (call.callee.type === "MemberExpression") {
          const member = call.callee;
          const propName = getPropertyName(member.property, member.computed);
          if (propName === "replaceChildren") {
            violations.push("main.js: .replaceChildren()");
          } else if (propName === "replaceAll") {
            violations.push("main.js: .replaceAll()");
          } else if (propName === "at") {
            violations.push("main.js: .at()");
          } else if (
            propName === "hasOwn" &&
            member.object.type === "Identifier" &&
            member.object.name === "Object"
          ) {
            violations.push("main.js: Object.hasOwn()");
          }
        }
      } else if (node.type === "Property") {
        const prop = node as acorn.Property;
        const keyName = getPropertyName(prop.key, prop.computed);
        if (
          keyName === "behavior" &&
          prop.value.type === "Literal" &&
          (prop.value as acorn.Literal).value === "instant"
        ) {
          violations.push('main.js: behavior: "instant"');
        }
      }
    });

    const srcFiles = walkFiles(SRC_DIR, ".ts");
    expect(srcFiles.length).toBeGreaterThan(0);
    for (const file of srcFiles) {
      const stripped = stripJsComments(fs.readFileSync(file, "utf8"));
      const rel = path.relative(ROOT, file);
      for (const rule of BANNED_SOURCE_APIS) {
        if (rule.pattern.test(stripped)) {
          violations.push(rel + ": " + rule.name);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("Check 3: loadLocalStorage/saveLocalStorage isolated strictly to device-storage.ts and types.ts", () => {
    const srcFiles = walkFiles(SRC_DIR, ".ts");
    const allowed = new Set([
      path.normalize(path.join(SRC_DIR, "storage", "device-storage.ts")),
      path.normalize(path.join(SRC_DIR, "types.ts")),
    ]);
    const violations: string[] = [];

    for (const file of srcFiles) {
      if (allowed.has(path.normalize(file))) continue;
      const stripped = stripJsComments(fs.readFileSync(file, "utf8"));
      if (/\b(?:loadLocalStorage|saveLocalStorage)\b/.test(stripped)) {
        violations.push(path.relative(ROOT, file));
      }
    }

    expect(violations).toEqual([]);
  });

  it("Check 4: styles/styles.css and built styles.css pass Chromium 85 CSS banlist", () => {
    const targets = [
      { label: "styles/styles.css", content: requireBuiltFile(STYLES_SRC_PATH) },
      { label: "styles.css", content: requireBuiltFile(STYLES_BUILT_PATH) },
    ];
    const violations: string[] = [];

    for (const target of targets) {
      const stripped = stripCssComments(target.content);
      for (const rule of BANNED_CSS_RULES) {
        if (rule.pattern.test(stripped)) {
          violations.push(target.label + ": " + rule.name);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("Check 5: package.json declares zero runtime dependencies", () => {
    const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, "utf8")) as {
      dependencies?: Record<string, string>;
    };
    const depCount = pkg.dependencies ? Object.keys(pkg.dependencies).length : 0;
    expect(depCount).toBe(0);
  });

  it("Check 6: manifest.json preserves id, minAppVersion 1.5.0, and cross-platform flag", () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as {
      id: string;
      minAppVersion: string;
      isDesktopOnly: boolean;
    };
    expect(manifest.id).toBe("readable-md");
    expect(manifest.minAppVersion).toBe("1.5.0");
    expect(manifest.isDesktopOnly).toBe(false);
  });

  it("Check 7: release bundle meets dual payload budget (< 176128B raw AND < 51200B Gzip L9 per D-013)", () => {
    requireBuiltFile(MAIN_JS_PATH);
    requireBuiltFile(STYLES_BUILT_PATH);
    const manifestBuf = fs.readFileSync(MANIFEST_PATH);
    const mainBuf = fs.readFileSync(MAIN_JS_PATH);
    const stylesBuf = fs.readFileSync(STYLES_BUILT_PATH);

    const totalRawBytes = manifestBuf.length + mainBuf.length + stylesBuf.length;
    const totalGzipBytes =
      zlib.gzipSync(manifestBuf, { level: 9 }).length +
      zlib.gzipSync(mainBuf, { level: 9 }).length +
      zlib.gzipSync(stylesBuf, { level: 9 }).length;

    expect(mainBuf.length).toBeGreaterThan(0);
    expect(stylesBuf.length).toBeGreaterThan(0);
    expect(totalRawBytes).toBeLessThan(BUNDLE_RAW_BUDGET_BYTES);
    expect(totalGzipBytes).toBeLessThan(BUNDLE_GZIP_BUDGET_BYTES);
  });
});
