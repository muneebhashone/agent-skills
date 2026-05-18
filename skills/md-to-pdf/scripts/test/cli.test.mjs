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
