import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { renderBundle } from "../lib/render/mdToHtml.mjs";
import { buildHtml } from "../lib/render/template.mjs";
import { htmlToPdf } from "../lib/pdf/renderPdf.mjs";
import { closeBrowser } from "../lib/pdf/browser.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));

let hasChrome = true;
let findChrome;
try {
  findChrome = (await import("../lib/pdf/chrome.mjs")).findChrome;
  findChrome();
} catch {
  hasChrome = false;
}

test("vendored mermaid renders end-to-end via file:// goto", { skip: !hasChrome && "no Chrome" }, async (t) => {
  t.after(() => closeBrowser());

  const fixture = join(__dirname, "..", "test-fixtures", "mermaid-large.md");
  const buf = readFileSync(fixture);
  const vfs = new Map([["m.md", buf]]);
  const { html, title } = await renderBundle(vfs, "m.md");

  const cfg = {
    pageSize: "A4",
    orientation: "portrait",
    margins: { top: 22, right: 18, bottom: 24, left: 18 },
    pageNumbers: true,
    header: "",
    footer: "",
    mermaid: true,
    toc: { enabled: false },
    cover: { enabled: false },
  };

  const docHtml = buildHtml({ title, body: html, cfg });

  const t0 = Date.now();
  const pdf = await htmlToPdf(docHtml, cfg);
  const renderMs = Date.now() - t0;
  console.log(`mermaid integration render time: ${renderMs}ms`);

  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-", "output is a real PDF");
  assert.ok(pdf.length > 5000, `pdf.length ${pdf.length} > 5000`);
  assert.ok(renderMs < 30000, `render time ${renderMs}ms well under 30s`);

  const tmpPdf = join(tmpdir(), `md2pdf-it-${randomUUID()}.pdf`);
  const tmpHtml = join(tmpdir(), `md2pdf-it-${randomUUID()}.html`);
  let proofBrowser;
  try {
    writeFileSync(tmpPdf, pdf);
    writeFileSync(tmpHtml, docHtml, "utf8");

    let hasPdfinfo = true;
    try {
      execFileSync("pdfinfo", ["-v"], { stdio: "ignore" });
    } catch {
      hasPdfinfo = false;
    }
    if (hasPdfinfo) {
      const info = execFileSync("pdfinfo", [tmpPdf], { encoding: "utf8" });
      const pagesMatch = info.match(/Pages:\s*(\d+)/);
      assert.ok(pagesMatch, "pdfinfo reports a Pages count");
      assert.ok(Number(pagesMatch[1]) >= 1, `pdf has >= 1 page (got ${pagesMatch[1]})`);
    } else {
      console.log("pdfinfo not available - skipping Pages assertion");
    }

    // Direct render proof: launch Chrome on the SAME buildHtml output and
    // confirm every .mermaid-wrapper produced an <svg> with no mermaid errors.
    const puppeteer = (await import("puppeteer-core")).default;
    proofBrowser = await puppeteer.launch({
      executablePath: findChrome(),
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await proofBrowser.newPage();
    const consoleErrors = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(String(e)));

    await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: "networkidle0", timeout: 45000 });
    await page.waitForFunction("window.__mermaidReady === true", { timeout: 30000 });

    const svgCount = await page.evaluate(
      () => document.querySelectorAll(".mermaid-wrapper svg").length
    );
    const wrapperCount = await page.evaluate(
      () => document.querySelectorAll(".mermaid-wrapper").length
    );
    console.log(`mermaid render proof: svgCount=${svgCount} wrapperCount=${wrapperCount}`);

    assert.ok(svgCount >= 1, `at least one rendered svg (got ${svgCount})`);
    assert.equal(svgCount, wrapperCount, "one svg per .mermaid-wrapper (all diagrams rendered)");

    const mermaidErrors = consoleErrors.filter((e) => /mermaid/i.test(e));
    assert.equal(
      mermaidErrors.length,
      0,
      `no mermaid errors in console (${JSON.stringify(mermaidErrors)})`
    );

    await page.close();
  } finally {
    if (proofBrowser) await proofBrowser.close();
    rmSync(tmpPdf, { force: true });
    rmSync(tmpHtml, { force: true });
  }
});
