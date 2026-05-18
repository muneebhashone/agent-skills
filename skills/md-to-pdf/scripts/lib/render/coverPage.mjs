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
