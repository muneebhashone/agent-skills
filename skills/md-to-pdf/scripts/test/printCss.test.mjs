import { test } from "node:test";
import assert from "node:assert/strict";
import { printCss } from "../lib/render/printCss.mjs";

test("default A4 page rule", () => {
  const css = printCss({ pageSize: "A4", margins: { top: 22, right: 18, bottom: 24, left: 18 } });
  assert.match(css, /@page \{ size: A4; margin: 22mm 18mm 24mm 18mm; \}/);
});
test("Letter size honored", () => {
  const css = printCss({ pageSize: "Letter", margins: { top: 10, right: 10, bottom: 10, left: 10 } });
  assert.match(css, /size: Letter/);
});
test("includes toc + cover styles", () => {
  const css = printCss({ pageSize: "A4", margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  assert.match(css, /\.toc/);
  assert.match(css, /\.cover/);
});
