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
