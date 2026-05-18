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
