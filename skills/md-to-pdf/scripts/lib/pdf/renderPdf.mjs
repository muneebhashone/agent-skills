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
