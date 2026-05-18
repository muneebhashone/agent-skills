# Troubleshooting

Every failure prints a single `ERROR: <reason>` line on stderr and exits 1.
Surface that line to the user verbatim, then match it below.

## 1. `ERROR: ...no Chrome/Chromium...`

Rendering uses headless Chrome via `puppeteer-core`. Chrome is **not** bundled.
Resolution order: `PUPPETEER_EXECUTABLE_PATH` → known OS install paths → else an
actionable error. Fix, in order of preference:

- Install Google Chrome / Chromium system-wide (the engine auto-detects common
  paths), **or**
- Set `PUPPETEER_EXECUTABLE_PATH=/path/to/chrome` and re-run, **or**
- Install a managed Chromium for this skill:
  ```bash
  npx puppeteer browsers install chromium
  ```

## 2. First run is slow

The PDF engine and Mermaid are vendored, but the `scripts/` deps install once
on bootstrap.
If the first invocation is slow or errors with a missing module, run a one-time
install in the skill's scripts dir:

```bash
cd skills/md-to-pdf/scripts && npm install
```

`package-lock.json` is pinned, so the install is deterministic. Subsequent runs
reuse `node_modules` and are fast (the Chrome launch is then the main cost).

## 3. Linux sandbox / running as root

The PDF engine already launches Chrome with `--no-sandbox`, so the common Linux
"running as root without --no-sandbox" crash does not apply here. If you still
see Chrome refusing to start inside a hardened container, ensure the container
allows Chrome's required syscalls (or run with the container's recommended
Chrome flags); the skill cannot relax host container policy.

## 4. Bundle too large / too many entries / unsafe paths

`.zip` and directory inputs are capped (caps from `lib/bundle/extract.mjs`):

| Condition | Cap | Error (stderr) |
|---|---|---|
| Total uncompressed size | 50 MB | `ERROR: Zip uncompressed size too large` |
| Number of file entries | 500 | `ERROR: Zip has too many entries` |
| Zip-slip (entry path is absolute or contains `..`) | rejected | `ERROR: Unsafe zip entry: <path>` |
| No markdown in the bundle | — | `ERROR: No markdown files found` |

Fix: trim the bundle (only the `.md` files and referenced images are needed),
or split into multiple smaller conversions.

## 5. Mermaid diagram syntax error

A malformed Mermaid block is **non-fatal**. The error is logged to the console;
the PDF still renders and exits 0, but that diagram is missing or blank. If a
diagram is absent from the output, check its Mermaid syntax in the source
markdown (the rest of the document is unaffected).

## 6. Letter page size and Mermaid sizing

Mermaid's fit-to-page algorithm is tuned for **A4** — the printable area is
derived from A4 minus the configured margins. Letter still renders correctly;
diagrams just use the A4-derived width/height slack rather than a Letter-exact
fit. They may be slightly more conservatively sized on Letter. This is cosmetic,
not an error.

## 7. Inline/raw HTML got stripped

Markdown is sanitized with `rehype-sanitize` (untrusted-HTML safe). Disallowed
raw HTML (scripts, event handlers, arbitrary tags/attributes) is removed from
the output. This is intentional — if a user expects raw HTML to pass through,
explain that the skill sanitizes for safety and they should express the content
as Markdown instead.

## 8. Internal `.md` and anchor links

Cross-document and heading links are rewritten to in-PDF anchors so navigation
works inside the single PDF. Links to a `.md` file that is **not** part of the
converted bundle cannot resolve to an anchor; their visible link text is
rewritten from `.md` to `.pdf`. If a user reports a "dead" internal link, check
that the target document was included in the input bundle/dir.

## 9. Fonts look different / render is slow on a poor network

The three typefaces (Inter Tight, Source Serif 4, JetBrains Mono) are fetched
from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`) at render time
— the only render-time network call (Mermaid and the JS engine are vendored, no
CDN). Offline or on a flaky network the renderer falls back to the bundled
local stacks (Georgia-class serif, system-ui sans, monospace), so the PDF still
renders and exits 0 — only the typeface changes, not the layout. A stalled font
request on a very slow network can also delay each render toward the page
timeout. This is cosmetic, not an error. For guaranteed-identical or fully
offline output, a future option is to self-host the fonts in `scripts/`.

## Quick diagnostic checklist

1. Re-read the exact `ERROR:` line — it names the failing key or resource.
2. Config validation errors → see `config-schema.md` (pageSize, orientation,
   margins, toc.depth).
3. No `ERROR:` but PDF looks wrong → likely a non-fatal Mermaid issue (#5),
   Letter sizing (#6), or sanitized HTML (#7) — none of these fail the run.
4. Nothing produced + Chrome message → #1.
