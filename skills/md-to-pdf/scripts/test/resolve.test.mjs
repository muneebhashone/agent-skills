import { test } from "node:test";
import assert from "node:assert/strict";
import { fileSlug, isExternal, resolveRel, dataUriFor, buildFileSlugs } from "../lib/bundle/resolve.mjs";

test("fileSlug strips ext + slugifies", () => {
  assert.equal(fileSlug("docs/My File.md"), "docs-my-file");
});
test("isExternal", () => {
  assert.equal(isExternal("https://x.com"), true);
  assert.equal(isExternal("mailto:a@b.c"), true);
  assert.equal(isExternal("./local.md"), false);
});
test("resolveRel joins posix-style", () => {
  assert.equal(resolveRel("docs/a.md", "../img/x.png"), "img/x.png");
});
test("dataUriFor builds base64 data uri", () => {
  const v = new Map([["x.png", Buffer.from("PNG")]]);
  assert.match(dataUriFor(v, "x.png"), /^data:image\/png;base64,/);
  assert.equal(dataUriFor(v, "missing.png"), null);
});
test("buildFileSlugs unique per file", () => {
  const m = buildFileSlugs(["a.md", "a.md"]);
  assert.equal(m.size, 1);
});
