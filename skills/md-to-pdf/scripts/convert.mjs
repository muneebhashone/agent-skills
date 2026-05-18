#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { resolve, basename, extname, join, relative, sep, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { extractZip, singleMd, pickEntry } from "./lib/bundle/extract.mjs";
import { renderBundle } from "./lib/render/mdToHtml.mjs";
import { buildHtml } from "./lib/render/template.mjs";
import { htmlToPdf } from "./lib/pdf/renderPdf.mjs";
import { closeBrowser } from "./lib/pdf/browser.mjs";
import { resolveConfig } from "./lib/config.mjs";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".ico"]);
const MD_RE = /\.(md|markdown)$/i;

const USAGE = `Usage: convert.mjs <input.md|.zip|dir> [options]

Options:
  -o, --out <path>          Output PDF path (default: <input>.pdf in CWD)
  --config <path>           JSON config file (base user config)
  --page-size <A4|Letter>   Page size
  --orientation <portrait|landscape>
  --margins <t,r,b,l>       Margins in mm (4 comma-separated ints)
  --no-page-numbers         Disable page numbers
  --header <text>           Header text
  --footer <text>           Footer text
  --no-toc                  Disable table of contents
  --toc-depth <n>           TOC heading depth (1-6)
  --no-cover                Disable cover page
  --cover-title <t>         Cover title
  --cover-subtitle <s>      Cover subtitle
  --cover-author <a>        Cover author
  --cover-date <d>          Cover date
  --no-mermaid              Disable mermaid rendering
  -h, --help                Show this help
`;

function setDeep(obj, path, value) {
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const k = path[i];
    if (typeof cur[k] !== "object" || cur[k] === null) cur[k] = {};
    cur = cur[k];
  }
  cur[path[path.length - 1]] = value;
}

function parseArgs(argv) {
  let input = null;
  let out = null;
  let configPath = null;
  const overrides = {};
  const needsValue = new Set([
    "--out", "-o", "--config", "--page-size", "--orientation", "--margins",
    "--header", "--footer", "--toc-depth", "--cover-title", "--cover-subtitle",
    "--cover-author", "--cover-date",
  ]);

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      process.stdout.write(USAGE);
      process.exit(0);
    }
    if (needsValue.has(a)) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`ERROR: missing value for ${a}`);
      switch (a) {
        case "--out":
        case "-o":
          out = v;
          break;
        case "--config":
          configPath = v;
          break;
        case "--page-size":
          overrides.pageSize = v;
          break;
        case "--orientation":
          overrides.orientation = v;
          break;
        case "--margins": {
          const parts = v.split(",").map((s) => parseInt(s.trim(), 10));
          if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
            throw new Error("ERROR: --margins must be 4 comma-separated integers (t,r,b,l)");
          }
          overrides.margins = { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
          break;
        }
        case "--header":
          overrides.header = v;
          break;
        case "--footer":
          overrides.footer = v;
          break;
        case "--toc-depth": {
          const n = parseInt(v, 10);
          if (Number.isNaN(n)) throw new Error("ERROR: --toc-depth must be an integer");
          setDeep(overrides, ["toc", "depth"], n);
          break;
        }
        case "--cover-title":
          setDeep(overrides, ["cover", "title"], v);
          break;
        case "--cover-subtitle":
          setDeep(overrides, ["cover", "subtitle"], v);
          break;
        case "--cover-author":
          setDeep(overrides, ["cover", "author"], v);
          break;
        case "--cover-date":
          setDeep(overrides, ["cover", "date"], v);
          break;
      }
      continue;
    }
    switch (a) {
      case "--no-page-numbers":
        overrides.pageNumbers = false;
        continue;
      case "--no-toc":
        setDeep(overrides, ["toc", "enabled"], false);
        continue;
      case "--no-cover":
        setDeep(overrides, ["cover", "enabled"], false);
        continue;
      case "--no-mermaid":
        overrides.mermaid = false;
        continue;
    }
    if (a.startsWith("-")) {
      throw new Error(`ERROR: unknown option: ${a}`);
    }
    if (input === null) {
      input = a;
      continue;
    }
    throw new Error(`ERROR: unexpected argument: ${a}`);
  }
  return { input, out, configPath, overrides };
}

function deepMerge(base, ov) {
  const result = { ...base };
  for (const [k, v] of Object.entries(ov)) {
    if (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k])) {
      result[k] = deepMerge(base[k], v);
    } else {
      result[k] = v;
    }
  }
  return result;
}

function readDirVfs(dir) {
  const vfs = new Map();
  const walk = (cur) => {
    for (const name of readdirSync(cur)) {
      const full = join(cur, name);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
        continue;
      }
      const ext = extname(name).toLowerCase();
      if (MD_RE.test(name) || IMAGE_EXTS.has(ext)) {
        const rel = relative(dir, full).split(sep).join(posix.sep);
        vfs.set(rel, readFileSync(full));
      }
    }
  };
  walk(dir);
  return vfs;
}

async function buildVfs(input) {
  const st = statSync(input);
  if (st.isDirectory()) {
    return readDirVfs(input);
  }
  const ext = extname(input).toLowerCase();
  if (ext === ".zip") {
    return await extractZip(readFileSync(input));
  }
  if (MD_RE.test(input)) {
    return singleMd(basename(input), readFileSync(input));
  }
  throw new Error("ERROR: unsupported input; use a .md, .zip, or directory");
}

async function main() {
  try {
    const { input, out, configPath, overrides } = parseArgs(process.argv.slice(2));

    if (!input) {
      throw new Error("ERROR: no input given; usage: convert.mjs <input.md|.zip|dir> [--out out.pdf]");
    }
    const inputPath = resolve(input);
    if (!existsSync(inputPath)) {
      throw new Error("ERROR: input not found: " + input);
    }

    let userCfg = {};
    if (configPath) {
      if (!existsSync(configPath)) throw new Error("ERROR: config file not found: " + configPath);
      try {
        userCfg = JSON.parse(readFileSync(configPath, "utf8"));
      } catch (e) {
        throw new Error("ERROR: invalid config JSON: " + (e && e.message ? e.message : String(e)));
      }
    }
    userCfg = deepMerge(userCfg, overrides);
    const cfg = resolveConfig(userCfg);

    const vfs = await buildVfs(inputPath);
    const entry = pickEntry(vfs);

    const { html: body, title } = await renderBundle(vfs, entry);
    const coverFallback = (cfg.cover.title && cfg.cover.title.trim()) || title;
    const html = buildHtml({ title, body, cfg, coverFallback });
    const pdf = await htmlToPdf(html, cfg);

    let outPath = out;
    if (!outPath) {
      const stem = basename(entry).replace(MD_RE, "");
      outPath = resolve(process.cwd(), stem + ".pdf");
    } else {
      outPath = resolve(outPath);
    }
    writeFileSync(outPath, pdf);
    await closeBrowser().catch(() => {});
    process.stdout.write(`Wrote ${outPath} (${pdf.length} bytes)\n`);
    process.exit(0);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    process.stderr.write((msg.startsWith("ERROR") ? msg : "ERROR: " + msg) + "\n");
    await closeBrowser().catch(() => {});
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
