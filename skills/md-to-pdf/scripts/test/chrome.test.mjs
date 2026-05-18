import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, chmodSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findChrome } from "../lib/pdf/chrome.mjs";

test("honors PUPPETEER_EXECUTABLE_PATH when it exists", () => {
  const dir = mkdtempSync(join(tmpdir(), "chr-"));
  const fake = join(dir, "chrome"); writeFileSync(fake, "#!/bin/sh\n"); chmodSync(fake, 0o755);
  assert.equal(findChrome({ PUPPETEER_EXECUTABLE_PATH: fake }), fake);
});

test("throws actionable error when nothing found", () => {
  assert.throws(
    () => findChrome({}, { candidates: ["/no/such/chrome-xyz"] }),
    /npx puppeteer browsers install chromium/
  );
});
