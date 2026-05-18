import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderBundle } from "../lib/render/mdToHtml.mjs";

test("simple.md → article with slugged headings + title", async () => {
  const src = readFileSync(new URL("../test-fixtures/simple.md", import.meta.url));
  const vfs = new Map([["simple.md", src]]);
  const { html, title } = await renderBundle(vfs, "simple.md");
  assert.match(html, /<article id="simple">/);
  assert.match(html, /id="simple--/);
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
  assert.match(html, /href="#b--sec"/);
});
