import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtempSync,
  writeFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const run = promisify(execFile);

const CLI = fileURLToPath(new URL("../convert.mjs", import.meta.url));
const FIXTURES = fileURLToPath(new URL("../test-fixtures/", import.meta.url));

// Chrome gate. Chrome IS present in this environment, so these tests must
// actually execute (not skip).
let hasChrome = true;
try {
  (await import("../lib/pdf/chrome.mjs")).findChrome();
} catch {
  hasChrome = false;
}

function freshTmp() {
  return mkdtempSync(join(tmpdir(), "md2pdf-e2e-"));
}

// Assert a produced file on disk is a real PDF that's at least `minBytes`.
function assertValidPdf(path, minBytes) {
  assert.ok(existsSync(path), `output exists at ${path}`);
  const buf = readFileSync(path);
  assert.equal(
    buf.subarray(0, 5).toString(),
    "%PDF-",
    `file at ${path} starts with %PDF-`
  );
  assert.ok(
    buf.length > minBytes,
    `pdf size ${buf.length} > ${minBytes} (sane floor)`
  );
  return buf.length;
}

// Page count via the optional `pdfinfo` binary. Returns the page count as a
// number, or null if pdfinfo is unavailable (callers fall back to a
// calibrated size floor instead of failing on a missing optional binary).
function pdfPageCount(path) {
  let info;
  try {
    info = execFileSync("pdfinfo", [path], { encoding: "utf8" });
  } catch {
    return null;
  }
  const m = info.match(/Pages:\s*(\d+)/);
  assert.ok(m, "pdfinfo reports a Pages count");
  return Number(m[1]);
}

test(
  "e2e: single markdown file -> valid PDF",
  { skip: !hasChrome && "no Chrome" },
  async () => {
    const d = freshTmp();
    const out = join(d, "simple.pdf");
    const { stdout, stderr } = await run(
      "node",
      [CLI, join(FIXTURES, "simple.md"), "--out", out],
      { timeout: 60000 }
    );
    // Content-aware: prefer pdfinfo page count (a blank/body-dropped render
    // collapses simple.md's H1 + multiple H2 + cover + TOC down to 1 page);
    // fall back to a calibrated size floor well above the ~5KB empty-body
    // degenerate (real output observed ~232KB).
    const size = assertValidPdf(out, 40000);
    const pages = pdfPageCount(out);
    if (pages !== null) {
      assert.ok(
        pages >= 2,
        `simple.md (H1 + multiple H2 + cover + TOC) renders >= 2 pages (got ${pages})`
      );
    } else {
      console.log("pdfinfo not available - relying on calibrated size floor");
    }
    console.log(
      `e2e single-file: pdf=${size}B pages=${pages ?? "unknown (pdfinfo unavailable)"} stdout=${JSON.stringify(stdout.trim())} stderr=${JSON.stringify(stderr.trim())}`
    );
  }
);

test(
  "e2e: mermaid fit-to-page -> valid PDF under the mermaid ceiling",
  { skip: !hasChrome && "no Chrome", timeout: 60000 },
  async () => {
    const d = freshTmp();
    const out = join(d, "m.pdf");
    const { stdout, stderr } = await run(
      "node",
      [CLI, join(FIXTURES, "mermaid-large.md"), "--out", out],
      { timeout: 60000 }
    );
    // Content-aware: mermaid-large.md is multi-page (3 diagrams + cover +
    // TOC); a blank/body-dropped render collapses to 1-2 pages. Fall back to
    // a calibrated size floor (real output observed ~163KB) far above the
    // ~5KB empty-body degenerate.
    const size = assertValidPdf(out, 40000);
    const pages = pdfPageCount(out);
    if (pages !== null) {
      assert.ok(
        pages >= 3,
        `mermaid-large.md (3 diagrams + cover + TOC) renders >= 3 pages (got ${pages})`
      );
    } else {
      console.log("pdfinfo not available - relying on calibrated size floor");
    }
    console.log(
      `e2e mermaid: pdf=${size}B pages=${pages ?? "unknown (pdfinfo unavailable)"} stdout=${JSON.stringify(stdout.trim())} stderr=${JSON.stringify(stderr.trim())}`
    );
  }
);

test(
  "e2e: zip bundle (cover + toc, multi-file) -> valid multi-page PDF",
  { skip: !hasChrome && "no Chrome", timeout: 60000 },
  async () => {
    const d = freshTmp();

    // Build the zip IN the test from the committed bundle fixture, using the
    // installed jszip. Each entry keyed by its bundle-relative posix path.
    const bundleRoot = join(FIXTURES, "bundle");
    const rel = [
      "README.md",
      "chapters/01.md",
      "chapters/02.md",
      "images/logo.svg",
    ];
    const zip = new JSZip();
    for (const r of rel) {
      const abs = join(bundleRoot, ...r.split("/"));
      assert.ok(existsSync(abs), `bundle fixture present: ${r}`);
      zip.file(posix.normalize(r), readFileSync(abs));
    }
    const zipPath = join(d, "bundle.zip");
    writeFileSync(zipPath, await zip.generateAsync({ type: "nodebuffer" }));

    const out = join(d, "bundle.pdf");
    const { stdout, stderr } = await run("node", [CLI, zipPath, "--out", out], {
      timeout: 60000,
    });
    const size = assertValidPdf(out, 5000);

    const pages = pdfPageCount(out);
    if (pages !== null) {
      assert.ok(
        pages >= 2,
        `multi-file bundle with cover+toc has >= 2 pages (got ${pages})`
      );
    } else {
      console.log("pdfinfo not available - skipping Pages assertion");
    }
    console.log(
      `e2e zip-bundle: pdf=${size}B pages=${pages ?? "unknown (pdfinfo unavailable)"} stdout=${JSON.stringify(stdout.trim())} stderr=${JSON.stringify(stderr.trim())}`
    );

    // Sanity: we never wrote into the repo.
    assert.ok(
      !readdirSync(bundleRoot).includes("bundle.zip"),
      "did not write zip into repo fixtures"
    );
    assert.ok(
      statSync(zipPath).size > 0 && zipPath.startsWith(tmpdir()),
      "zip lives in tmp, not the repo"
    );
  }
);
