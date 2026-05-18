import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveConfig } from "../lib/config.mjs";

test("defaults: A4, toc on, mermaid on, cover on", () => {
  const c = resolveConfig({});
  assert.equal(c.pageSize, "A4");
  assert.equal(c.toc.enabled, true);
  assert.equal(c.mermaid, true);
  assert.equal(c.cover.enabled, true);
  assert.deepEqual(c.margins, { top: 22, right: 18, bottom: 24, left: 18 });
});
test("user overrides merge deep", () => {
  const c = resolveConfig({ pageSize: "Letter", margins: { top: 10 }, toc: { depth: 2 } });
  assert.equal(c.pageSize, "Letter");
  assert.equal(c.margins.top, 10);
  assert.equal(c.margins.right, 18);
  assert.equal(c.toc.depth, 2);
});
test("rejects bad pageSize", () => {
  assert.throws(() => resolveConfig({ pageSize: "A3" }), /pageSize/);
});
