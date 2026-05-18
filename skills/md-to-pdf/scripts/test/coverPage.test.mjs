import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCover } from "../lib/render/coverPage.mjs";

test("disabled → empty", () => {
  assert.equal(buildCover({ enabled: false }, "Fallback"), "");
});
test("uses explicit title over fallback, escapes html, renders meta", () => {
  const c = buildCover(
    { enabled: true, title: "My <Doc>", subtitle: "v1", author: "Ann", date: "2026-05-18" },
    "Fallback"
  );
  assert.match(c, /<section class="cover">/);
  assert.match(c, /cover-title">My &lt;Doc&gt;</);
  assert.match(c, /cover-subtitle">v1</);
  assert.match(c, /Ann/);
  assert.match(c, /2026-05-18/);
});
test("falls back to derived title when none given", () => {
  const c = buildCover({ enabled: true }, "Derived Title");
  assert.match(c, /cover-title">Derived Title</);
});
