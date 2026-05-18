import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderBundle } from "../lib/render/mdToHtml.mjs";

test("simple.md → article with slugged headings + title", async () => {
  const src = readFileSync(new URL("../test-fixtures/simple.md", import.meta.url));
  const vfs = new Map([["simple.md", src]]);
  const { html, title } = await renderBundle(vfs, "simple.md");
  assert.match(html, /<article id="simple">/);
  // Pin a concrete heading id (slug of "## Light, on a schedule") so the
  // file-prefixed slug contract is verified, not merely the prefix.
  assert.match(html, /id="simple--light-on-a-schedule"/);
  assert.ok(title.length > 0);
});

test("mermaid fence → div.mermaid-wrapper > pre.mermaid", async () => {
  const vfs = new Map([["m.md", Buffer.from("```mermaid\ngraph TD;A-->B;\n```\n")]]);
  const { html } = await renderBundle(vfs, "m.md");
  assert.match(html, /<div class="mermaid-wrapper"><pre class="mermaid">/);
});

test("cross-.md link rewritten to in-doc anchor", async () => {
  const vfs = new Map([
    ["a.md", Buffer.from("[to b](b.md#sec)")],
    ["b.md", Buffer.from("## Sec")],
  ]);
  const { html } = await renderBundle(vfs, "a.md");
  // Bind to the LINK node specifically (anchor text "to b"), not the
  // rehype-autolink-headings wrapper around "## Sec" in b.md which also
  // emits href="#b--sec". This isolates the link-rewrite branch.
  assert.match(html, /<a href="#b--sec">to b<\/a>/);
});

test(".md link with no vfs target falls back to .pdf", async () => {
  // Only a.md exists; b.md is not in the vfs, so resolveRel target "b.md"
  // has no slug -> the else branch rewrites href to "b.pdf#sec".
  const vfs = new Map([["a.md", Buffer.from("[to b](b.md#sec)")]]);
  const { html } = await renderBundle(vfs, "a.md");
  assert.match(html, /<a href="b\.pdf#sec">to b<\/a>/);
  // Anchor text "to b" has no ".md" token, so the text-node rewrite is a
  // no-op here; the resulting markup must contain no ".md" href anywhere.
  assert.doesNotMatch(html, /href="[^"]*\.md/);
});
