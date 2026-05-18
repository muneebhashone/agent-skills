import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { printCss } from "./printCss.mjs";
import { buildCover } from "./coverPage.mjs";
import { buildToc } from "./toc.mjs";

const require = createRequire(import.meta.url);
const MERMAID_SRC = readFileSync(require.resolve("mermaid/dist/mermaid.min.js"), "utf8");

const FONT_LINK = `
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
`;

function mermaidMarkupFor(cfg) {
  if (cfg.mermaid === false) {
    return `<script>window.__mermaidReady = true;</script>`;
  }
  return `<script>${MERMAID_SRC}</script>
<script>
window.__mermaidReady = false;
(async () => {
  const mermaid = window.mermaid;
  mermaid.initialize({
    startOnLoad: false,
    theme: "default",
    themeVariables: {
      fontFamily: "'Inter Tight', sans-serif",
      primaryColor: "#eef2ff",
      primaryBorderColor: "#4f46e5",
      primaryTextColor: "#111317",
      lineColor: "#5b6470",
    },
    flowchart: { htmlLabels: true, curve: "basis" },
    sequence: { useMaxWidth: true, mirrorActors: false },
    er: { useMaxWidth: true },
  });
  try {
    await mermaid.run({ querySelector: ".mermaid-wrapper > pre.mermaid" });
  } catch (e) {
    console.error("mermaid failed", e);
  }

  // Fit-to-page using SVG viewBox: resize the SVG element itself so the
  // diagram both *fills* available space (when small) and *shrinks* (when
  // oversize), preserving aspect ratio. Never overflows page width or page
  // height (A4 minus margins).
  // IMPORTANT: derive size from the print @page (A4 minus margins), NOT from
  // documentElement.clientWidth — the latter is the screen viewport and is
  // wider than the print page, which would cause horizontal clipping.
  const PX_PER_MM = 96 / 25.4;
  // Conservative factors: the printed content area is A4 minus margins, but
  // mermaid SVGs include internal padding outside the viewBox we measure
  // against, so we leave a few pixels of slack to avoid edge clipping and
  // trailing blank pages from break-inside:avoid pushing content over.
  const usableW = (210 - 18 - 18) * PX_PER_MM * 0.94;       // ≈ 618
  const usableH = (297 - 22 - 24) * PX_PER_MM * 0.90;       // ≈ 854
  const MAX_UPSCALE = 1.6;
  for (const w of document.querySelectorAll(".mermaid-wrapper")) {
    const svg = w.querySelector("svg");
    if (!svg) continue;
    const vb = svg.viewBox && svg.viewBox.baseVal;
    let natW, natH;
    if (vb && vb.width > 0 && vb.height > 0) {
      natW = vb.width;
      natH = vb.height;
    } else {
      // Force natural measurement
      svg.removeAttribute("width");
      svg.removeAttribute("height");
      svg.style.width = ""; svg.style.height = ""; svg.style.maxWidth = "none";
      const bb = svg.getBoundingClientRect();
      natW = bb.width || 1; natH = bb.height || 1;
    }
    const ratio = natW / natH;
    // Try width-bound first
    let targetW = Math.min(usableW, natW * MAX_UPSCALE);
    let targetH = targetW / ratio;
    // If too tall, become height-bound
    if (targetH > usableH) {
      targetH = usableH;
      targetW = targetH * ratio;
    }
    // Don't upscale height past cap either
    if (targetH > natH * MAX_UPSCALE) {
      targetH = natH * MAX_UPSCALE;
      targetW = targetH * ratio;
    }
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.style.maxWidth = "none";
    svg.style.width = targetW + "px";
    svg.style.height = targetH + "px";
    svg.style.transform = "";
    w.style.height = "";
    w.style.width = "";
  }
  window.__mermaidReady = true;
})();
</script>`;
}

export function buildHtml({ title, body, cfg, coverFallback }) {
  const safeTitle = title.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  const mermaidMarkup = mermaidMarkupFor(cfg);
  const cover = buildCover(cfg.cover, coverFallback);
  const toc = buildToc(body, cfg.toc);
  const docBody = `${cover}\n${toc}\n${body}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
${FONT_LINK}
<style>${printCss(cfg)}</style>
</head>
<body>
${docBody}
${mermaidMarkup}
</body>
</html>`;
}
