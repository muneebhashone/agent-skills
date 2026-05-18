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
