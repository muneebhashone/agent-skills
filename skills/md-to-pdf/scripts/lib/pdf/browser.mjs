import puppeteer from "puppeteer-core";
import { findChrome } from "./chrome.mjs";

let cached = null;

export function getBrowser() {
  if (!cached) {
    cached = puppeteer.launch({
      headless: true,
      executablePath: findChrome(),
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    cached.catch(() => { cached = null; });
  }
  return cached;
}

export async function closeBrowser() {
  if (cached) { const b = await cached; cached = null; await b.close(); }
}
