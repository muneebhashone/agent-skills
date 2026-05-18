import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

test("renders footer + page numbers, sanitizes header", { skip: !hasChrome && "no Chrome" }, async (t) => {
  t.after(() => closeBrowser());
  const html =
    '<!doctype html><html><body><h1>P1</h1>' +
    '<div style="page-break-before:always">P2</div>' +
    "<script>window.__mermaidReady=true</script></body></html>";
  const pdf = await htmlToPdf(html, {
    pageSize: "A4",
    margins: { top: 10, right: 10, bottom: 15, left: 10 },
    pageNumbers: true,
    footer: "Conf",
    header: "<script>x</script>&z",
  });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 2000);

  let hasPdftotext = true;
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
  } catch {
    hasPdftotext = false;
  }
  if (!hasPdftotext) {
    console.log("pdftotext not available - skipping text extraction assertions");
    return;
  }

  const tmp = join(tmpdir(), `md-to-pdf-test-${process.pid}-${Date.now()}.pdf`);
  try {
    writeFileSync(tmp, pdf);
    const text = execFileSync("pdftotext", [tmp, "-"], { encoding: "utf8" });
    assert.ok(text.includes("Conf"), "footer text 'Conf' present");
    assert.ok(text.includes("1 / 2"), "page number '1 / 2' present");
    assert.ok(text.includes("2 / 2"), "page number '2 / 2' present");
    assert.ok(!text.includes("<"), "no '<' in extracted text (header sanitized)");
    assert.ok(!text.includes(">"), "no '>' in extracted text (header sanitized)");
    assert.ok(!text.includes("&"), "no '&' in extracted text (header sanitized)");
  } finally {
    rmSync(tmp, { force: true });
  }
});
