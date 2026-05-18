import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { extractZip, singleMd, pickEntry } from "../lib/bundle/extract.mjs";

test("singleMd stores under given name", () => {
  const vfs = singleMd("a.md", Buffer.from("# hi"));
  assert.equal(vfs.get("a.md").toString(), "# hi");
});

test("pickEntry prefers readme.md then index.md then shallowest", () => {
  const v = new Map([["docs/deep/x.md", Buffer.from("")], ["index.md", Buffer.from("")]]);
  assert.equal(pickEntry(v), "index.md");
  v.set("README.md", Buffer.from(""));
  assert.equal(pickEntry(v), "README.md");
});

// NOTE ON ZIP-SLIP COVERAGE:
// JSZip 3.10.1 collapses *forward-slash* "../" segments inside loadAsync, so
// a "../evil.md" name built via the .file() API never reaches the guard.
// JSZip does NOT collapse *backslash* paths, so a Windows-style traversal
// name ("..\\evil.md") survives load. extractZip's normalize() turns "\\"
// into "/", yielding "..//evil.md", whose ".." trips the guard. We build a
// minimal STORED (uncompressed) zip carrying that poisoned name to exercise
// the zip-slip rejection end-to-end.
function maliciousZip(name, contents) {
  const nameBuf = Buffer.from(name, "utf8");
  const data = Buffer.from(contents, "utf8");
  // CRC-32 of the file data
  let crc = ~0;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  crc = (~crc) >>> 0;

  const lfh = Buffer.alloc(30);
  lfh.writeUInt32LE(0x04034b50, 0); // local file header signature
  lfh.writeUInt16LE(20, 4); // version needed
  lfh.writeUInt16LE(0, 6); // flags
  lfh.writeUInt16LE(0, 8); // method = stored
  lfh.writeUInt16LE(0, 10); // mod time
  lfh.writeUInt16LE(0, 12); // mod date
  lfh.writeUInt32LE(crc, 14);
  lfh.writeUInt32LE(data.length, 18); // compressed size
  lfh.writeUInt32LE(data.length, 22); // uncompressed size
  lfh.writeUInt16LE(nameBuf.length, 26);
  lfh.writeUInt16LE(0, 28); // extra len
  const localPart = Buffer.concat([lfh, nameBuf, data]);

  const cdh = Buffer.alloc(46);
  cdh.writeUInt32LE(0x02014b50, 0); // central dir header signature
  cdh.writeUInt16LE(20, 4); // version made by
  cdh.writeUInt16LE(20, 6); // version needed
  cdh.writeUInt16LE(0, 8); // flags
  cdh.writeUInt16LE(0, 10); // method
  cdh.writeUInt16LE(0, 12); // mod time
  cdh.writeUInt16LE(0, 14); // mod date
  cdh.writeUInt32LE(crc, 16);
  cdh.writeUInt32LE(data.length, 20);
  cdh.writeUInt32LE(data.length, 24);
  cdh.writeUInt16LE(nameBuf.length, 28);
  cdh.writeUInt16LE(0, 30); // extra len
  cdh.writeUInt16LE(0, 32); // comment len
  cdh.writeUInt16LE(0, 34); // disk number
  cdh.writeUInt16LE(0, 36); // internal attrs
  cdh.writeUInt32LE(0, 38); // external attrs
  cdh.writeUInt32LE(0, 42); // local header offset
  const centralPart = Buffer.concat([cdh, nameBuf]);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central dir signature
  eocd.writeUInt16LE(1, 8); // entries this disk
  eocd.writeUInt16LE(1, 10); // total entries
  eocd.writeUInt32LE(centralPart.length, 12); // central dir size
  eocd.writeUInt32LE(localPart.length, 16); // central dir offset

  return Buffer.concat([localPart, centralPart, eocd]);
}

test("extractZip rejects path traversal", async () => {
  const buf = maliciousZip("..\\evil.md", "x");
  // sanity: confirm JSZip preserves the poisoned (backslash) name on load
  const probe = await JSZip.loadAsync(buf);
  assert.ok(
    Object.keys(probe.files).includes("..\\evil.md"),
    "expected malicious zip to carry a backslash-traversal entry name"
  );
  await assert.rejects(() => extractZip(buf), /Unsafe zip entry/);
});

test("extractZip reads a clean zip", async () => {
  const z = new JSZip(); z.file("a.md", "# A");
  const buf = await z.generateAsync({ type: "nodebuffer" });
  const vfs = await extractZip(buf);
  assert.equal(vfs.get("a.md").toString(), "# A");
});
