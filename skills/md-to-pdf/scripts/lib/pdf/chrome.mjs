import { existsSync, accessSync, constants } from "node:fs";

const DEFAULT_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);

let cached;

function usable(p) {
  try { accessSync(p, constants.X_OK); return true; }
  catch { return existsSync(p); }
}

export function findChrome(env = process.env, opts = {}) {
  if (cached && !opts.candidates) return cached;
  const explicit = env.PUPPETEER_EXECUTABLE_PATH;
  if (explicit) {
    if (usable(explicit)) return (cached = explicit);
    throw new Error(`ERROR: PUPPETEER_EXECUTABLE_PATH set but not usable: ${explicit}`);
  }
  const candidates = opts.candidates || DEFAULT_CANDIDATES;
  for (const c of candidates) if (usable(c)) return (cached = c);
  throw new Error(
    "ERROR: no Chrome/Chromium found. Install Chrome, or set " +
      "PUPPETEER_EXECUTABLE_PATH=/path/to/chrome, or run: " +
      "npx puppeteer browsers install chromium"
  );
}
