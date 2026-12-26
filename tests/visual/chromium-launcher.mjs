import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { chromium } from "playwright-core";

function parseRevisionNumber(dirName) {
  const match = /chromium-(\d+)/.exec(dirName);
  return match ? Number(match[1]) : 0;
}

export function resolveChromiumExecutable() {
  const envPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }

  const cacheRoot = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cacheRoot)) {
    const chromiumDirs = fs
      .readdirSync(cacheRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^chromium-\d+$/.test(d.name))
      .map((d) => d.name)
      .sort((a, b) => parseRevisionNumber(b) - parseRevisionNumber(a));

    for (const dirName of chromiumDirs) {
      const baseDir = path.join(cacheRoot, dirName);
      const subDirs = fs
        .readdirSync(baseDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith("chrome-linux"))
        .map((d) => d.name);

      for (const subDir of subDirs) {
        const candidate = path.join(baseDir, subDir, "chrome");
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  return undefined;
}

export async function launchChromium(options = {}) {
  const executablePath = options.executablePath || resolveChromiumExecutable();
  const launchArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu-sandbox",
    ...(options.args || []),
  ];

  const launchConfig = {
    headless: options.headless !== false,
    args: launchArgs,
  };
  if (executablePath) {
    launchConfig.executablePath = executablePath;
  }

  const browser = await chromium.launch(launchConfig);
  return { browser, executablePath: executablePath || "playwright-default" };
}
