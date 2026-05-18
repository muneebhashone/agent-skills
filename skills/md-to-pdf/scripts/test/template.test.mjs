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
