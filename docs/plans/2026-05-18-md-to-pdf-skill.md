# md-to-pdf Agent Skill — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a portable, self-contained `md-to-pdf` agent skill — a standalone Node CLI that turns Markdown (file / ZIP / directory) into a polished PDF, with a questions-based config layer, an auto TOC, a cover page, and hardened Chrome detection.

**Architecture:** Port the `lib/` engine from `~/repos/md-to-pdf-beautifully` into `skills/md-to-pdf/scripts/lib/` as ESM `.mjs` (the unified/remark/rehype stack is already ESM — the port is largely type-stripping). Drop Next.js entirely; a `convert.mjs` CLI replaces the API route. Add `pdf/chrome.mjs` (detection), `render/toc.mjs`, `render/coverPage.mjs`. Vendor Mermaid locally instead of the jsDelivr CDN. Page/PDF options become config-driven.

**Tech Stack:** Node ≥18 (ESM), `puppeteer-core`, unified/remark/rehype, `jszip`, `mermaid` (vendored UMD build), `github-slugger`. Tests use the built-in `node:test` runner + `node:assert/strict` (no extra deps). HTML-stage logic is TDD'd directly (deterministic, no Chrome); PDF stage gets Chrome-gated smoke tests.

**Working directory:** `~/repos/agent-skills`. Source of truth for ported code: `~/repos/md-to-pdf-beautifully/lib/` and `app/api/convert/route.ts`. Commit locally after each task; **do not push** (user verifies first).

---

## Conventions for every task

- Exact paths are relative to `~/repos/agent-skills`.
- After "Port" tasks, the `.mjs` must be byte-equivalent in behavior to the `.ts` — only type syntax removed.
- Run tests from `skills/md-to-pdf/scripts/`: `node --test`.
- Commit message style: `feat(md-to-pdf): <thing>` / `test(md-to-pdf): <thing>`. End every commit body with the Co-Authored-By trailer used in this repo.

---

## Task 0: Scaffold skill + harness

**Files:**
- Create: `skills/md-to-pdf/scripts/package.json`
- Create: `.gitignore`
- Create: `skills/md-to-pdf/scripts/test-fixtures/` (copied from source)
- Create: `skills/md-to-pdf/scripts/.gitkeep` dirs as needed

**Step 1: Create `.gitignore`** (repo currently has none):

```
node_modules/
*.log
.DS_Store
```

**Step 2: Create `skills/md-to-pdf/scripts/package.json`:**

```json
{
  "name": "md-to-pdf-skill",
  "private": true,
  "type": "module",
  "version": "1.0.0",
  "bin": { "md-to-pdf": "./convert.mjs" },
  "scripts": { "test": "node --test" },
  "dependencies": {
    "github-slugger": "^2.0.0",
    "hast-util-to-string": "^3.0.1",
    "jszip": "^3.10.1",
    "mermaid": "^11.14.0",
    "puppeteer-core": "^24.42.0",
    "rehype-autolink-headings": "^7.1.0",
    "rehype-pretty-code": "^0.14.3",
    "rehype-raw": "^7.0.0",
    "rehype-sanitize": "^6.0.0",
    "rehype-slug": "^6.0.0",
    "rehype-stringify": "^10.0.1",
    "remark-gfm": "^4.0.1",
    "remark-parse": "^11.0.0",
    "remark-rehype": "^11.1.2",
    "shiki": "^4.0.2",
    "unified": "^11.0.5",
    "unist-util-visit": "^5.1.0"
  }
}
```

**Step 3: Install + copy fixtures:**

```bash
cd ~/repos/agent-skills/skills/md-to-pdf/scripts
npm install --no-audit --no-fund
mkdir -p test-fixtures
cp -r ~/repos/md-to-pdf-beautifully/test-fixtures/* test-fixtures/
ls test-fixtures   # expect: simple.md  mermaid-large.md  bundle/
```

**Step 4: Sanity test** — create `skills/md-to-pdf/scripts/test/_sanity.test.mjs`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
test("harness runs", () => assert.equal(1 + 1, 2));
```

Run: `node --test` → expect 1 pass.

**Step 5: Commit:**

```bash
cd ~/repos/agent-skills
git add .gitignore skills/md-to-pdf/scripts/package.json skills/md-to-pdf/scripts/test/_sanity.test.mjs skills/md-to-pdf/scripts/test-fixtures
git commit -m "feat(md-to-pdf): scaffold skill + node:test harness"
```

---

## Task 1: Port `bundle/extract.ts` → `extract.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/bundle/extract.mjs`
- Test: `skills/md-to-pdf/scripts/test/extract.test.mjs`

**Step 1: Write failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { extractZip, singleMd, pickEntry } from "../lib/bundle/extract.mjs";

test("singleMd stores under given name", () => {
  const vfs = singleMd("a.md", Buffer.from("# hi"));
  assert.equal(vfs.get("a.md").toString(), "# hi");
});

test("pickEntry prefers readme.md then index.md then shallowest", () => {
  const v = new Map([["docs/deep/x.md", Buffer.from("")], ["index.md", Buffer.from("")]]);
  assert.equal(pickEntry(v), "index.md");
  v.set("README.md", Buffer.from(""));
  assert.equal(pickEntry(v), "README.md");
});

test("extractZip rejects path traversal", async () => {
  const z = new JSZip(); z.file("../evil.md", "x");
  const buf = await z.generateAsync({ type: "nodebuffer" });
  await assert.rejects(() => extractZip(buf), /Unsafe zip entry/);
});

test("extractZip reads a clean zip", async () => {
  const z = new JSZip(); z.file("a.md", "# A");
  const buf = await z.generateAsync({ type: "nodebuffer" });
  const vfs = await extractZip(buf);
  assert.equal(vfs.get("a.md").toString(), "# A");
});
```

**Step 2: Run → FAIL** (`Cannot find module extract.mjs`). `node --test test/extract.test.mjs`

**Step 3: Create `extract.mjs`** — copy `~/repos/md-to-pdf-beautifully/lib/bundle/extract.ts` verbatim, then delete the two `export type` lines (`VFile`, `Vfs`) and the `: Promise<Vfs>` / `: Vfs` / `: string` return annotations and `(p: string)` param type. Resulting file:

```js
import JSZip from "jszip";

const MAX_TOTAL = 50 * 1024 * 1024;
const MAX_ENTRIES = 500;

function normalize(p) {
  const norm = p.replace(/\\/g, "/").replace(/^\.?\/+/, "");
  if (norm.startsWith("/") || norm.includes("..")) {
    throw new Error(`Unsafe zip entry: ${p}`);
  }
  return norm;
}

export async function extractZip(buf) {
  const zip = await JSZip.loadAsync(buf);
  const vfs = new Map();
  let total = 0;
  let count = 0;
  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    if (++count > MAX_ENTRIES) throw new Error("Zip has too many entries");
    const safe = normalize(name);
    const bytes = Buffer.from(await entry.async("arraybuffer"));
    total += bytes.length;
    if (total > MAX_TOTAL) throw new Error("Zip uncompressed size too large");
    vfs.set(safe, bytes);
  }
  return vfs;
}

export function singleMd(name, buf) {
  const vfs = new Map();
  vfs.set(name || "index.md", buf);
  return vfs;
}

export function pickEntry(vfs) {
  const mdFiles = [...vfs.keys()].filter((p) => /\.(md|markdown)$/i.test(p));
  if (mdFiles.length === 0) throw new Error("No markdown files found");
  const byName = (n) =>
    mdFiles.find((p) => p.toLowerCase() === n) ??
    mdFiles.find((p) => p.toLowerCase().endsWith("/" + n));
  return (
    byName("readme.md") ||
    byName("index.md") ||
    mdFiles.sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b))[0]
  );
}
```

**Step 4: Run → PASS.**

**Step 5: Commit:** `test(md-to-pdf): port bundle/extract with caps + zip-slip tests`

---

## Task 2: Port `bundle/resolve.ts` → `resolve.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/bundle/resolve.mjs`
- Test: `skills/md-to-pdf/scripts/test/resolve.test.mjs`

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileSlug, isExternal, resolveRel, dataUriFor, buildFileSlugs } from "../lib/bundle/resolve.mjs";

test("fileSlug strips ext + slugifies", () => {
  assert.equal(fileSlug("docs/My File.md"), "docs-my-file");
});
test("isExternal", () => {
  assert.equal(isExternal("https://x.com"), true);
  assert.equal(isExternal("mailto:a@b.c"), true);
  assert.equal(isExternal("./local.md"), false);
});
test("resolveRel joins posix-style", () => {
  assert.equal(resolveRel("docs/a.md", "../img/x.png"), "img/x.png");
});
test("dataUriFor builds base64 data uri", () => {
  const v = new Map([["x.png", Buffer.from("PNG")]]);
  assert.match(dataUriFor(v, "x.png"), /^data:image\/png;base64,/);
  assert.equal(dataUriFor(v, "missing.png"), null);
});
test("buildFileSlugs unique per file", () => {
  const m = buildFileSlugs(["a.md", "a.md"]);
  assert.equal(m.size, 1);
});
```

**Step 2: Run → FAIL.**

**Step 3: Create `resolve.mjs`** — copy `lib/bundle/resolve.ts`, remove `import type { Vfs }`, the `Record<string,string>` annotation, all param/return type annotations, and `export type FileSlugMap`:

```js
import GithubSlugger from "github-slugger";
import path from "node:path";

const MIME = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".bmp": "image/bmp", ".ico": "image/x-icon",
};

export function fileSlug(filePath) {
  const slug = filePath
    .replace(/\.(md|markdown)$/i, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return slug || "doc";
}

export function isExternal(href) {
  return /^([a-z]+:|\/\/|mailto:|tel:)/i.test(href);
}

export function resolveRel(fromFile, target) {
  const dir = path.posix.dirname(fromFile);
  const joined = path.posix.normalize(path.posix.join(dir, target));
  return joined.replace(/^\.\//, "");
}

export function dataUriFor(vfs, key) {
  const buf = vfs.get(key);
  if (!buf) return null;
  const ext = path.posix.extname(key).toLowerCase();
  const mime = MIME[ext] || "application/octet-stream";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export function buildFileSlugs(mdFiles) {
  const slugger = new GithubSlugger();
  const map = new Map();
  for (const f of mdFiles) map.set(f, slugger.slug(fileSlug(f)));
  return map;
}
```

**Step 4: Run → PASS.**

**Step 5: Commit:** `test(md-to-pdf): port bundle/resolve`

---

## Task 3: Port `render/mdToHtml.ts` → `mdToHtml.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/render/mdToHtml.mjs`
- Test: `skills/md-to-pdf/scripts/test/mdToHtml.test.mjs`

**Step 1: Failing test** (assert deterministic HTML structure, not Chrome):

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderBundle } from "../lib/render/mdToHtml.mjs";

test("simple.md → article with slugged headings + title", async () => {
  const src = readFileSync(new URL("../test-fixtures/simple.md", import.meta.url));
  const vfs = new Map([["simple.md", src]]);
  const { html, title } = await renderBundle(vfs, "simple.md");
  assert.match(html, /<article id="simple">/);
  assert.match(html, /id="simple--/);            // prefixed heading ids
  assert.ok(title.length > 0);
});

test("mermaid fence → div.mermaid-wrapper > pre.mermaid", async () => {
  const vfs = new Map([["m.md", Buffer.from("```mermaid\ngraph TD;A-->B;\n```\n")]]);
  const { html } = await renderBundle(vfs, "m.md");
  assert.match(html, /<div class="mermaid-wrapper"><pre class="mermaid">/);
});

test("cross-.md link rewritten to in-doc anchor", async () => {
  const vfs = new Map([
    ["a.md", Buffer.from("[to b](b.md#sec)")],
    ["b.md", Buffer.from("## Sec")],
  ]);
  const { html } = await renderBundle(vfs, "a.md");
  assert.match(html, /href="#b--sec"/);
});
```

**Step 2: Run → FAIL.**

**Step 3: Create `mdToHtml.mjs`** — copy `lib/render/mdToHtml.ts`, then strip TS only:
- Delete `import type { Element, Root } from "hast";` and `import type { Plugin } from "unified";`.
- Change `import { buildFileSlugs, dataUriFor, isExternal, resolveRel, type FileSlugMap } from "../bundle/resolve";` → `from "../bundle/resolve.mjs";` (drop `type FileSlugMap`).
- Delete `import type { Vfs } from "../bundle/extract";`.
- Remove every type annotation: `: Plugin<[], Root>`, `(tree: Root)`, `(node: Element)`, `as Element`, `as string[] | undefined`, `as { value?: string }`, `as string | undefined`, the `opts: {…}` and `: Promise<string>` / `: Promise<{…}>` signatures, the `(currentFile: string, vfs: Vfs, fileSlugs: FileSlugMap)` / `(filePathSlug: string)` params. Keep the non-null assertions by replacing `fileSlugs.get(filePath)!` → `fileSlugs.get(filePath)` and `vfs.get(f)!` → `vfs.get(f)` and `vfs.get(entry)!` → `vfs.get(entry)`.
- Logic, plugin order, and string templates stay **identical**.

(The full transformed file is the source with the above deletions applied — no behavioral edits. Verify by diffing structure: same `unified().use(...)` chain in the same order.)

**Step 4: Run → PASS** (all 3 tests).

**Step 5: Commit:** `test(md-to-pdf): port render/mdToHtml with pipeline tests`

---

## Task 4: Port `printCss.ts` → config-driven `printCss.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/render/printCss.mjs`
- Test: `skills/md-to-pdf/scripts/test/printCss.test.mjs`

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { printCss } from "../lib/render/printCss.mjs";

test("default A4 page rule", () => {
  const css = printCss({ pageSize: "A4", margins: { top: 22, right: 18, bottom: 24, left: 18 } });
  assert.match(css, /@page \{ size: A4; margin: 22mm 18mm 24mm 18mm; \}/);
});
test("Letter size honored", () => {
  const css = printCss({ pageSize: "Letter", margins: { top: 10, right: 10, bottom: 10, left: 10 } });
  assert.match(css, /size: Letter/);
});
test("includes toc + cover styles", () => {
  const css = printCss({ pageSize: "A4", margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  assert.match(css, /\.toc/);
  assert.match(css, /\.cover/);
});
```

**Step 2: Run → FAIL.**

**Step 3: Create `printCss.mjs`** — take the source `printCss` string body, wrap it in a function, replace the hardcoded `@page` line, and append TOC + cover rules:

```js
export function printCss({ pageSize, margins }) {
  const m = `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`;
  return `
:root { /* …unchanged :root block copied verbatim from source printCss.ts… */ }

@page { size: ${pageSize}; margin: ${m}; }

/* …everything from "html, body { background: white; }" through the
   ".anchor { display: none; }" line copied VERBATIM from
   ~/repos/md-to-pdf-beautifully/lib/render/printCss.ts… */

/* cover page */
.cover { break-after: page; height: 100%; display: flex; flex-direction: column;
  justify-content: center; text-align: center; }
.cover .cover-title { font-family: var(--serif); font-size: 34pt; font-weight: 700;
  letter-spacing: -0.02em; margin: 0 0 0.3em; }
.cover .cover-subtitle { font-family: var(--serif); font-size: 16pt; color: var(--muted);
  margin: 0 0 2em; }
.cover .cover-meta { font-family: var(--sans); font-size: 11pt; color: var(--muted); }
.cover .cover-meta div { margin: 0.15em 0; }

/* table of contents */
.toc { break-after: page; }
.toc > h2 { font-family: var(--serif); font-size: 18pt; margin: 0 0 0.8em; }
.toc ol { list-style: none; padding-left: 0; margin: 0; }
.toc ol ol { padding-left: 1.2em; }
.toc li { margin: 0.25em 0; }
.toc a { color: var(--fg); border: 0; display: flex; align-items: baseline; }
.toc a .toc-label { flex: 0 0 auto; }
.toc a .toc-dots { flex: 1 1 auto; border-bottom: 1px dotted var(--border);
  margin: 0 0.4em; transform: translateY(-0.2em); }
`;
}
```

> When implementing, paste the **exact** original `:root {…}` block and the
> middle CSS verbatim — the placeholders above mark where it goes. No rule
> from the original may be dropped or altered (it's tuned for the
> fit-to-page mermaid algorithm).

**Step 4: Run → PASS.**

**Step 5: Commit:** `feat(md-to-pdf): config-driven printCss + toc/cover styles`

---

## Task 5: Chrome detection — `pdf/chrome.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/pdf/chrome.mjs`
- Test: `skills/md-to-pdf/scripts/test/chrome.test.mjs`

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, chmodSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findChrome } from "../lib/pdf/chrome.mjs";

test("honors PUPPETEER_EXECUTABLE_PATH when it exists", () => {
  const dir = mkdtempSync(join(tmpdir(), "chr-"));
  const fake = join(dir, "chrome"); writeFileSync(fake, "#!/bin/sh\n"); chmodSync(fake, 0o755);
  assert.equal(findChrome({ PUPPETEER_EXECUTABLE_PATH: fake }), fake);
});

test("throws actionable error when nothing found", () => {
  assert.throws(
    () => findChrome({}, { candidates: ["/no/such/chrome-xyz"] }),
    /npx puppeteer browsers install chromium/
  );
});
```

**Step 2: Run → FAIL.**

**Step 3: Implement `chrome.mjs`:**

```js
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
```

**Step 4: Run → PASS.**

**Step 5: Commit:** `feat(md-to-pdf): Chrome auto-detection with actionable error`

---

## Task 6: Port PDF render → `browser.mjs` + `renderPdf.mjs` (puppeteer-core, config-driven)

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/pdf/browser.mjs`
- Create: `skills/md-to-pdf/scripts/lib/pdf/renderPdf.mjs`
- Test: `skills/md-to-pdf/scripts/test/renderPdf.test.mjs`

**Step 1: Failing test** (Chrome-gated — skips cleanly if no Chrome):

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlToPdf } from "../lib/pdf/renderPdf.mjs";
import { closeBrowser } from "../lib/pdf/browser.mjs";

let hasChrome = true;
try { (await import("../lib/pdf/chrome.mjs")).findChrome(); } catch { hasChrome = false; }

test("renders a minimal PDF", { skip: !hasChrome && "no Chrome" }, async (t) => {
  t.after(() => closeBrowser());
  const html = "<!doctype html><html><body><h1>Hi</h1>" +
    "<script>window.__mermaidReady=true</script></body></html>";
  const pdf = await htmlToPdf(html, {
    pageSize: "A4", margins: { top: 10, right: 10, bottom: 10, left: 10 },
    pageNumbers: false, header: "", footer: "",
  });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 800);
});
```

**Step 2: Run → FAIL.**

**Step 3: Implement `browser.mjs`** (port of `browser.ts`, swap `puppeteer` → `puppeteer-core` + executablePath):

```js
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
```

**Step 4: Implement `renderPdf.mjs`** — port of `renderPdf.ts`, but page format/margins/header/footer come from `cfg`:

```js
import { getBrowser } from "./browser.mjs";

function footerTemplate(cfg) {
  const parts = [];
  if (cfg.footer) parts.push(cfg.footer.replace(/[<>&]/g, ""));
  if (cfg.pageNumbers) parts.push('<span class="pageNumber"></span> / <span class="totalPages"></span>');
  if (!parts.length) return "<div></div>";
  return `<div style="font-size:8pt;color:#888;width:100%;text-align:center;font-family:'Inter Tight',sans-serif;">${parts.join(" &middot; ")}</div>`;
}

export async function htmlToPdf(html, cfg) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.emulateMediaType("print");
    const dataUrl = `data:text/html;charset=utf-8;base64,${Buffer.from(html, "utf8").toString("base64")}`;
    await page.goto(dataUrl, { waitUntil: "networkidle0", timeout: 45000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
    await page.waitForFunction("window.__mermaidReady === true", { timeout: 30000 });
    const hasHeader = !!cfg.header;
    const pdf = await page.pdf({
      format: cfg.pageSize,
      landscape: cfg.orientation === "landscape",
      printBackground: true,
      margin: {
        top: `${cfg.margins.top}mm`, bottom: `${cfg.margins.bottom}mm`,
        left: `${cfg.margins.left}mm`, right: `${cfg.margins.right}mm`,
      },
      displayHeaderFooter: true,
      headerTemplate: hasHeader
        ? `<div style="font-size:8pt;color:#888;width:100%;text-align:center;font-family:'Inter Tight',sans-serif;">${cfg.header.replace(/[<>&]/g, "")}</div>`
        : "<div></div>",
      footerTemplate: footerTemplate(cfg),
      preferCSSPageSize: true,
    });
    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
}
```

**Step 5: Run → PASS** (or skip if no Chrome — note in output which).

**Step 6: Commit:** `feat(md-to-pdf): puppeteer-core render with config-driven page/footer`

---

## Task 7: Vendor Mermaid in `template.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/render/template.mjs`
- Test: `skills/md-to-pdf/scripts/test/template.test.mjs`

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHtml } from "../lib/render/template.mjs";

const cfg = { pageSize: "A4", margins: { top: 22, right: 18, bottom: 24, left: 18 },
  mermaid: true, toc: { enabled: false }, cover: { enabled: false } };

test("no jsdelivr CDN reference (mermaid vendored)", () => {
  const html = buildHtml({ title: "T", body: "<article>x</article>", cfg });
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net/);
  assert.match(html, /window\.__mermaidReady\s*=\s*true/);
});
test("mermaid:false still sets ready flag (no hang)", () => {
  const html = buildHtml({ title: "T", body: "<article/>", cfg: { ...cfg, mermaid: false } });
  assert.match(html, /window\.__mermaidReady\s*=\s*true/);
  assert.doesNotMatch(html, /mermaid\.run/);
});
test("title is html-escaped", () => {
  const html = buildHtml({ title: "<x>", body: "", cfg });
  assert.match(html, /<title>&lt;x&gt;<\/title>/);
});
```

**Step 2: Run → FAIL.**

**Step 3: Implement `template.mjs`:**
- Read the vendored UMD bundle **once** at module load:
  `const MERMAID_JS = readFileSync(require.resolve("mermaid/dist/mermaid.min.js"))` — but ESM has no `require`; use:
  `import { createRequire } from "node:module"; const require = createRequire(import.meta.url); const MERMAID_SRC = readFileSync(require.resolve("mermaid/dist/mermaid.min.js"), "utf8");`
- Replace the source's `<script type="module"> import mermaid from CDN …` with an inline classic script: `<script>${MERMAID_SRC}</script>` followed by a second `<script>` that uses the global `window.mermaid` and runs the **verbatim** init + fit-to-page logic from `template.ts` lines 14–89 (drop the `import` line; `mermaid` is now global).
- When `cfg.mermaid === false`: emit no mermaid scripts, just `<script>window.__mermaidReady=true</script>`.
- `buildHtml({ title, body, cfg })`: keep `FONT_LINK`, call `printCss(cfg)`, inject `body` (caller already prepended cover/TOC — Task 10). Keep `safeTitle` escaping.
- The fit-to-page constants in the script must stay derived from A4-minus-margins exactly as in the source (do NOT parameterize — out of scope; the algorithm is tuned and `preferCSSPageSize` keeps it correct for A4; Letter still renders, just with the existing slack).

**Step 4: Run → PASS.**

**Step 5: Commit:** `feat(md-to-pdf): vendor mermaid locally, drop CDN dependency`

---

## Task 8: TOC — `render/toc.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/render/toc.mjs`
- Test: `skills/md-to-pdf/scripts/test/toc.test.mjs`

**Approach:** parse the already-rendered bundle HTML for heading tags with their
`id` (ids are the prefixed slugs from `mdToHtml`). Regex over `<h[1-3][^>]*id="..."...>text</h>` is sufficient and dependency-free (the HTML is generated by our own pipeline, well-formed). Strip inner anchor markup from heading text.

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildToc } from "../lib/render/toc.mjs";

const body = `<article id="d">
<h1 id="d--intro"><a class="anchor" href="#d--intro"></a>Intro</h1>
<h2 id="d--setup">Setup</h2>
<h3 id="d--deep">Deep</h3>
<h4 id="d--skip">Skip</h4>
</article>`;

test("builds nested nav with anchor links to heading ids, depth 3", () => {
  const toc = buildToc(body, { enabled: true, depth: 3 });
  assert.match(toc, /<nav class="toc">/);
  assert.match(toc, /href="#d--intro"/);
  assert.match(toc, />Intro</);
  assert.doesNotMatch(toc, /Skip/);          // h4 excluded at depth 3
  assert.match(toc, /<ol>[\s\S]*<ol>/);      // nesting present
});

test("disabled → empty string", () => {
  assert.equal(buildToc(body, { enabled: false, depth: 3 }), "");
});
test("no headings → empty string", () => {
  assert.equal(buildToc("<article id='x'></article>", { enabled: true, depth: 3 }), "");
});
```

**Step 2: Run → FAIL.**

**Step 3: Implement `toc.mjs`:**

```js
export function buildToc(bodyHtml, toc) {
  if (!toc?.enabled) return "";
  const depth = Math.min(Math.max(toc.depth ?? 3, 1), 6);
  const tags = Array.from({ length: depth }, (_, i) => "h" + (i + 1)).join("|");
  const re = new RegExp(`<(${tags})\\b[^>]*\\bid="([^"]+)"[^>]*>([\\s\\S]*?)</\\1>`, "gi");
  const items = [];
  let m;
  while ((m = re.exec(bodyHtml))) {
    const level = Number(m[1][1]);
    const id = m[2];
    const text = m[3]
      .replace(/<a\b[^>]*class="anchor"[^>]*>[\s\S]*?<\/a>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text) items.push({ level, id, text });
  }
  if (!items.length) return "";

  const minLevel = Math.min(...items.map((i) => i.level));
  let html = '<nav class="toc"><h2>Contents</h2><ol>';
  let cur = minLevel;
  for (const it of items) {
    while (cur < it.level) { html += "<ol>"; cur++; }
    while (cur > it.level) { html += "</ol>"; cur--; }
    html +=
      `<li><a href="#${it.id}">` +
      `<span class="toc-label">${escapeHtml(it.text)}</span>` +
      `<span class="toc-dots"></span></a></li>`;
  }
  while (cur > minLevel) { html += "</ol>"; cur--; }
  html += "</ol></nav>";
  return html;
}

function escapeHtml(s) {
  return s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
}
```

**Step 4: Run → PASS.**

**Step 5: Commit:** `feat(md-to-pdf): auto clickable table of contents`

---

## Task 9: Cover page — `render/coverPage.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/lib/render/coverPage.mjs`
- Test: `skills/md-to-pdf/scripts/test/coverPage.test.mjs`

**Step 1: Failing test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCover } from "../lib/render/coverPage.mjs";

test("disabled → empty", () => {
  assert.equal(buildCover({ enabled: false }, "Fallback"), "");
});
test("uses explicit title over fallback, escapes html, renders meta", () => {
  const c = buildCover(
    { enabled: true, title: "My <Doc>", subtitle: "v1", author: "Ann", date: "2026-05-18" },
    "Fallback"
  );
  assert.match(c, /<section class="cover">/);
  assert.match(c, /cover-title">My &lt;Doc&gt;</);
  assert.match(c, /cover-subtitle">v1</);
  assert.match(c, /Ann/);
  assert.match(c, /2026-05-18/);
});
test("falls back to derived title when none given", () => {
  const c = buildCover({ enabled: true }, "Derived Title");
  assert.match(c, /cover-title">Derived Title</);
});
```

**Step 2: Run → FAIL.**

**Step 3: Implement `coverPage.mjs`:**

```js
function esc(s) {
  return String(s).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
}

export function buildCover(cover, fallbackTitle) {
  if (!cover?.enabled) return "";
  const title = (cover.title && cover.title.trim()) || fallbackTitle || "Untitled";
  const meta = [];
  if (cover.author) meta.push(`<div>${esc(cover.author)}</div>`);
  if (cover.date) meta.push(`<div>${esc(cover.date)}</div>`);
  return (
    `<section class="cover">` +
    `<div class="cover-title">${esc(title)}</div>` +
    (cover.subtitle ? `<div class="cover-subtitle">${esc(cover.subtitle)}</div>` : "") +
    (meta.length ? `<div class="cover-meta">${meta.join("")}</div>` : "") +
    `</section>`
  );
}
```

**Step 4: Run → PASS.**

**Step 5: Commit:** `feat(md-to-pdf): cover page / title block`

---

## Task 10: Wire cover + TOC into `template.mjs`

**Files:**
- Modify: `skills/md-to-pdf/scripts/lib/render/template.mjs`
- Test: `skills/md-to-pdf/scripts/test/template.test.mjs` (extend)

**Step 1: Add failing test:**

```js
test("cover precedes toc precedes body", () => {
  const cfg2 = { pageSize: "A4", margins: { top: 0, right: 0, bottom: 0, left: 0 },
    mermaid: false, toc: { enabled: true, depth: 2 },
    cover: { enabled: true, title: "Doc", author: "Me" } };
  const body = '<article id="d"><h1 id="d--a">A</h1><h2 id="d--b">B</h2></article>';
  const html = buildHtml({ title: "Doc", body, cfg: cfg2, coverFallback: "Doc" });
  const iCover = html.indexOf('class="cover"');
  const iToc = html.indexOf('class="toc"');
  const iBody = html.indexOf('<article id="d"');
  assert.ok(iCover > -1 && iToc > -1 && iBody > -1);
  assert.ok(iCover < iToc && iToc < iBody);
});
```

**Step 2: Run → FAIL.**

**Step 3: Modify `buildHtml`** signature to `({ title, body, cfg, coverFallback })`; inside, compute
`const cover = buildCover(cfg.cover, coverFallback);`
`const toc = buildToc(body, cfg.toc);`
and assemble `${cover}\n${toc}\n${body}` as the document body (before the mermaid scripts). Import `buildCover` and `buildToc`.

**Step 4: Run → PASS** (this + all earlier template tests).

**Step 5: Commit:** `feat(md-to-pdf): assemble cover + toc + body in template`

---

## Task 11: CLI entrypoint — `convert.mjs`

**Files:**
- Create: `skills/md-to-pdf/scripts/convert.mjs`
- Create: `skills/md-to-pdf/scripts/lib/config.mjs` (defaults + merge + validate)
- Test: `skills/md-to-pdf/scripts/test/config.test.mjs`
- Test: `skills/md-to-pdf/scripts/test/cli.test.mjs`

**Step 1: Failing config test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveConfig } from "../lib/config.mjs";

test("defaults: A4, toc on, mermaid on, cover on", () => {
  const c = resolveConfig({});
  assert.equal(c.pageSize, "A4");
  assert.equal(c.toc.enabled, true);
  assert.equal(c.mermaid, true);
  assert.equal(c.cover.enabled, true);
  assert.deepEqual(c.margins, { top: 22, right: 18, bottom: 24, left: 18 });
});
test("user overrides merge deep", () => {
  const c = resolveConfig({ pageSize: "Letter", margins: { top: 10 }, toc: { depth: 2 } });
  assert.equal(c.pageSize, "Letter");
  assert.equal(c.margins.top, 10);
  assert.equal(c.margins.right, 18);     // untouched default
  assert.equal(c.toc.depth, 2);
});
test("rejects bad pageSize", () => {
  assert.throws(() => resolveConfig({ pageSize: "A3" }), /pageSize/);
});
```

**Step 2: Run → FAIL. Implement `config.mjs`:**

```js
const DEFAULTS = {
  pageSize: "A4",
  orientation: "portrait",
  margins: { top: 22, right: 18, bottom: 24, left: 18 },
  pageNumbers: true,
  header: "",
  footer: "",
  cover: { enabled: true, title: "", subtitle: "", author: "", date: "" },
  toc: { enabled: true, depth: 3 },
  mermaid: true,
};

export function resolveConfig(user = {}) {
  const c = {
    ...DEFAULTS, ...user,
    margins: { ...DEFAULTS.margins, ...(user.margins || {}) },
    cover: { ...DEFAULTS.cover, ...(user.cover || {}) },
    toc: { ...DEFAULTS.toc, ...(user.toc || {}) },
  };
  if (!["A4", "Letter"].includes(c.pageSize)) throw new Error(`ERROR: pageSize must be A4 or Letter (got ${c.pageSize})`);
  if (!["portrait", "landscape"].includes(c.orientation)) throw new Error(`ERROR: orientation must be portrait or landscape`);
  for (const k of ["top", "right", "bottom", "left"]) {
    if (typeof c.margins[k] !== "number" || c.margins[k] < 0) throw new Error(`ERROR: margins.${k} must be a non-negative number (mm)`);
  }
  if (typeof c.toc.depth !== "number" || c.toc.depth < 1 || c.toc.depth > 6) throw new Error("ERROR: toc.depth must be 1–6");
  return c;
}
```

Run → PASS.

**Step 3: Failing CLI test:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const run = promisify(execFile);
const CLI = new URL("../convert.mjs", import.meta.url).pathname;

test("missing input → exit 1 with ERROR line", async () => {
  await assert.rejects(
    run("node", [CLI]),
    (e) => /ERROR:/.test(e.stderr) && e.code === 1
  );
});

let hasChrome = true;
try { (await import("../lib/pdf/chrome.mjs")).findChrome(); } catch { hasChrome = false; }

test("md → pdf end to end", { skip: !hasChrome && "no Chrome" }, async () => {
  const d = mkdtempSync(join(tmpdir(), "md2pdf-"));
  const md = join(d, "doc.md");
  writeFileSync(md, "# Title\n\n## Section\n\nHello.\n");
  const out = join(d, "doc.pdf");
  await run("node", [CLI, md, "--out", out, "--no-cover", "--no-toc"]);
  assert.ok(existsSync(out));
  assert.equal(readFileSync(out).subarray(0, 5).toString(), "%PDF-");
});
```

**Step 4: Run → FAIL. Implement `convert.mjs`:**

Behavior:
- Parse argv: first non-flag = input path; flags: `--out <p>`, `--config <json-path>`, plus shorthand overrides `--page-size`, `--orientation`, `--margins t,r,b,l`, `--no-toc`, `--toc-depth N`, `--no-cover`, `--cover-title`, `--cover-author`, `--cover-date`, `--cover-subtitle`, `--header`, `--footer`, `--no-page-numbers`, `--no-mermaid`. `-h/--help` prints usage.
- Build raw user config = (config file JSON if `--config`) deep-merged with CLI shorthands; pass through `resolveConfig`.
- Input detection:
  - directory → read all `*.md/*.markdown` recursively into a VFS (key = path relative to dir); also read referenced image extensions so `dataUriFor` works.
  - `*.zip` → `extractZip`.
  - `*.md/.markdown` → `singleMd(basename)`.
  - else → `throw new Error("ERROR: unsupported input; use a .md, .zip, or directory")`.
- `entry = pickEntry(vfs)`; `{ html: body, title } = await renderBundle(vfs, entry)`.
- `coverFallback = cfg.cover.title || title`.
- `html = buildHtml({ title, body, cfg, coverFallback })`.
- `pdf = await htmlToPdf(html, cfg)`; `await closeBrowser()`.
- Output path: `--out` or `<input-stem>.pdf` in cwd. `writeFileSync(out, pdf)`.
- On success: print `Wrote <out> (<n> bytes)` to stdout, exit 0.
- Wrap everything in try/catch: on error, `process.stderr.write((msg.startsWith("ERROR")?msg:"ERROR: "+msg)+"\n"); process.exit(1);` and `await closeBrowser()` in a finally.
- Top of file: `#!/usr/bin/env node` shebang; `chmod +x convert.mjs` in commit step.

**Step 5: Run → PASS** (CLI tests; e2e skips w/o Chrome).

**Step 6: Commit:** `feat(md-to-pdf): convert.mjs CLI + config resolution + failure contract`

---

## Task 12: End-to-end fixture verification (Chrome-gated)

**Files:**
- Test: `skills/md-to-pdf/scripts/test/e2e.test.mjs`

**Step 1: Write test** — for each of `simple.md`, `mermaid-large.md`, and zipping `test-fixtures/bundle/` on the fly: run `convert.mjs`, assert PDF `%PDF-` header, `pdf.length > 3000`, and (mermaid case) that the run completed within the mermaid timeout (no throw). Skip whole file if no Chrome.

**Step 2: Run.** Expected: 3 PASS with Chrome; clean SKIP without. If mermaid case fails on timeout, that's a real defect — STOP and use superpowers:systematic-debugging (likely vendored-mermaid global wiring in Task 7).

**Step 3: Commit:** `test(md-to-pdf): end-to-end fixture coverage`

---

## Task 13: Reference docs

**Files:**
- Create: `skills/md-to-pdf/references/clarifying-questions.md`
- Create: `skills/md-to-pdf/references/config-schema.md`
- Create: `skills/md-to-pdf/references/troubleshooting.md`

**`clarifying-questions.md`** — the questions the host agent MUST ask before converting (mirror the auren-* style). Cover: output path; page size (A4/Letter, default A4); orientation (default portrait); margins mm (default 22/18/24/18); page numbers (default on); header text (default none); footer text (default none); cover page enabled (default on) + title (auto from first H1/filename — confirm/override) + subtitle/author/date (date default = today). State explicitly that **Mermaid, TOC, and theme/typography are locked defaults — do NOT ask about them** unless the user brings them up (then map to `--no-mermaid`, `--no-toc`, `--toc-depth`).

**`config-schema.md`** — document every key from `config.mjs` DEFAULTS with type, default, allowed values, and the matching CLI flag. Include a full example `config.json`.

**`troubleshooting.md`** — Chrome not found (the three remedies); Linux sandbox (`--no-sandbox` already set); first-run `npm install` slowness; large bundle caps (25/50 MB, 500 entries); mermaid syntax errors surface in console but don't fail the PDF; Letter + tuned A4 fit-to-page note.

**Commit:** `docs(md-to-pdf): clarifying questions, config schema, troubleshooting`

---

## Task 14: `SKILL.md`

**Files:**
- Create: `skills/md-to-pdf/SKILL.md`
- Create: `skills/md-to-pdf/examples/sample.md`

**Step 1:** Write `SKILL.md` with YAML frontmatter (`name: md-to-pdf`, a `description` covering triggers: "convert markdown to pdf", "md to pdf", "make a polished PDF from these docs", ".md → .pdf", ZIP/bundle/folder of markdown; and non-triggers: HTML→PDF of arbitrary sites, slide decks). `allowed-tools` limited to the Bash patterns the skill needs:

```
allowed-tools:
  - Bash(node *)
  - Bash(npm install *)
  - Bash(npx puppeteer browsers install *)
  - Bash(mkdir *)
  - Bash(test *)
  - Bash(cp *)
```

Body sections: When to use / When not to use; Prerequisites (Node ≥18, a Chrome — point to troubleshooting); **Bootstrap** (one-time `npm install --omit=dev` in `scripts/`, announce to user); **Mandatory step: read `references/clarifying-questions.md` and ask the user before converting** (this is the questions-based config — non-negotiable, like auren-* clarifying flow); Invocation (`node scripts/convert.mjs <input> --out <out.pdf> --config <cfg.json>` + write answers to a temp `cfg.json`); Failure contract (relay the single `ERROR:` line, don't silently retry); Progressive disclosure pointers to `references/`. Keep it short — detail lives in `references/`.

**Step 2:** `examples/sample.md` — a small doc exercising headings, a table, a code block, a mermaid diagram, a footnote (so users can smoke-test).

**Step 3: Verify the skill loads** — `node skills/md-to-pdf/scripts/convert.mjs --help` prints usage and exits 0.

**Commit:** `feat(md-to-pdf): SKILL.md + example doc`

---

## Task 15: Repo README + final verification

**Files:**
- Modify: `README.md` (skills table + layout block)

**Step 1:** Add a row to the README skills table:
`| [md-to-pdf](./skills/md-to-pdf) | Convert Markdown (file / ZIP / folder) into a typographically polished PDF — auto TOC, cover page, Mermaid, syntax highlighting. Questions-based page config. |`
and add `md-to-pdf/` to the repository-layout tree block.

**Step 2: Full verification (REQUIRED — use superpowers:verification-before-completion):**

```bash
cd ~/repos/agent-skills/skills/md-to-pdf/scripts
node --test                 # all suites pass (PDF/e2e skip only if no Chrome)
node convert.mjs --help     # usage, exit 0
node convert.mjs test-fixtures/simple.md --out /tmp/s.pdf && head -c5 /tmp/s.pdf   # %PDF-
```

Paste actual output into the completion report. If Chrome is unavailable in this environment, install it (`npx puppeteer browsers install chromium` and set `PUPPETEER_EXECUTABLE_PATH`) so the e2e/PDF tests actually run before claiming done — do not report success on skipped Chrome tests.

**Step 3: Commit:** `docs(md-to-pdf): list skill in README`

**Step 4:** Report status to the user and **stop before pushing** — user verifies, then `git push`.

---

## Definition of done

- `node --test` green; PDF + e2e suites genuinely executed (Chrome present), not skipped.
- `node convert.mjs test-fixtures/{simple,mermaid-large}.md` and a zipped `bundle/` all produce valid `%PDF-` files.
- No `cdn.jsdelivr.net` anywhere in `scripts/` (mermaid vendored).
- `SKILL.md` frontmatter valid; `references/` complete; README updated.
- All work committed locally; nothing pushed.
```
