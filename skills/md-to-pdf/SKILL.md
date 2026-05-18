---
name: md-to-pdf
description: Convert a Markdown file, a folder of Markdown, or a .zip of Markdown into one typographically polished PDF. Use when the user says "convert markdown to pdf", "md to pdf", ".md → .pdf", "turn this markdown / these docs into a polished PDF", "make a PDF from this README", or hands you a folder/zip of `.md` files to merge into a single PDF. Auto clickable TOC, optional cover page, Mermaid diagrams rendered & fit-to-page, Shiki syntax highlighting, internal `.md`/anchor links rewritten to in-PDF links, images inlined. Do NOT use for arbitrary website/HTML→PDF, slide-deck generation, or non-Markdown sources (docx/PPTX/plain HTML).
allowed-tools:
  - Bash(node *)
  - Bash(npm install *)
  - Bash(npm ci *)
  - Bash(npx puppeteer browsers install *)
  - Bash(mkdir *)
  - Bash(test *)
  - Bash(cp *)
  - Bash(cat *)
---

# md-to-pdf

Turn one Markdown file — or a whole folder / `.zip` of Markdown — into a single
typographically polished PDF. The engine builds a clickable table of contents,
an optional cover page, renders Mermaid fenced diagrams (fit-to-page), applies
Shiki syntax highlighting to fenced code, rewrites internal `.md` and anchor
links into working in-PDF links, and inlines referenced images. Bundle inputs
run through hardened caps (size / entry-count / zip-slip). The PDF engine and
Mermaid are vendored in `scripts/` (no CDN) — no global install. The only
render-time network use is the web-font stylesheet/files (Inter Tight, Source
Serif 4, JetBrains Mono) from Google Fonts; offline or on a flaky network this
degrades gracefully to bundled fallback stacks (Georgia-class serif, system-ui
sans, monospace) so a valid PDF still renders — only the typeface changes.

## When to use

- "Convert this README / `report.md` to a PDF."
- "md → pdf", ".md to .pdf", "make a polished PDF from this doc."
- "Turn this folder of markdown docs into one PDF" (folder or `.zip` → single PDF).
- A docs directory or `.zip` of `.md` files that should merge into one document
  with a TOC and cover.

**Do NOT use for:** arbitrary website / HTML → PDF, slide-deck / presentation
generation, or non-Markdown sources (`.docx`, `.pptx`, raw `.html`). This skill
only ingests Markdown (`.md` / `.markdown`), or a folder / `.zip` of it.

## Prerequisites

- **Node ≥ 18.**
- **A Chrome / Chromium.** Rendering uses headless Chrome via `puppeteer-core`;
  Chrome is **not** bundled. The engine auto-detects common install paths (and
  honors `PUPPETEER_EXECUTABLE_PATH`). If none is found it exits with a single
  actionable `ERROR:` line — see [`references/troubleshooting.md`](references/troubleshooting.md) §1.

The PDF engine itself is vendored in `scripts/`; only its npm deps need a
one-time install (next section).

## Bootstrap (one-time)

The skill's `scripts/` has its own pinned dependencies. Install them once before
the first conversion — **announce this one-time step to the user**. It is
idempotent: skip it if `scripts/node_modules/` already exists.

```bash
test -d skills/md-to-pdf/scripts/node_modules || (cd skills/md-to-pdf/scripts && npm ci)
```

Use `npm ci` (deterministic, `package-lock.json` is pinned); `npm install`
also works. This installs node deps only — it does not download Chrome (Chrome
is auto-detected; if absent, see troubleshooting §1).

## MANDATORY: ask the clarifying questions first

This is non-negotiable. Before invoking the converter, the host **MUST** read
[`references/clarifying-questions.md`](references/clarifying-questions.md) and ask
the user the **output-location**, **page-setup**, and **cover-metadata**
questions documented there. This is the skill's questions-based configuration.

Do **NOT** ask about Mermaid, the table of contents, or theme/fonts — those are
locked-on defaults; only act on them if the user raises them. Every question has
a default, so the user may answer "use the defaults" and you proceed with the
defaults unchanged (announce what was defaulted).

## Invocation

Command shape:

```bash
node skills/md-to-pdf/scripts/convert.mjs <input.md|.zip|dir> --out <out.pdf> [--config cfg.json] [flags]
```

After collecting the user's answers, pass them either way (CLI flags
deep-merge **on top of** `--config`, so you can mix both):

1. **Temp config JSON** — write the changed keys to e.g. `/tmp/md2pdf-cfg.json`
   and pass `--config /tmp/md2pdf-cfg.json`. Full key list:
   [`references/config-schema.md`](references/config-schema.md).
2. **Shorthand flags** — common ones: `--out`, `--page-size <A4|Letter>`,
   `--orientation <portrait|landscape>`, `--margins t,r,b,l`,
   `--no-page-numbers`, `--header <t>`, `--footer <t>`, `--no-cover`,
   `--cover-title <t>`, `--cover-subtitle <s>`, `--cover-author <a>`,
   `--cover-date <d>`. (`--no-toc` / `--toc-depth` / `--no-mermaid` exist but
   are locked defaults — only use if the user explicitly asked.) Full set:
   `--help` or [`references/config-schema.md`](references/config-schema.md).

Concrete example:

```bash
node skills/md-to-pdf/scripts/convert.mjs ./report.md \
  --out ~/report.pdf --page-size Letter \
  --cover-title "Q3 Report" --cover-author "Jane Doe"
```

## Failure contract

- **Success:** exit 0, stdout prints exactly `Wrote <path> (<n> bytes)`.
- **Failure:** exit non-zero, stderr prints **one** `ERROR: <reason>` line.
  Relay that line to the user **verbatim**. Do **NOT** silently retry.
- The most common first-run failure is **no Chrome found** → point the user to
  [`references/troubleshooting.md`](references/troubleshooting.md) §1
  (install Chrome, set `PUPPETEER_EXECUTABLE_PATH`, or
  `npx puppeteer browsers install chromium`).

## Progressive disclosure

- [`references/clarifying-questions.md`](references/clarifying-questions.md) —
  the exact questions to ask the user (output / page setup / cover) before
  converting, with defaults and the flag each maps to. **Read this first.**
- [`references/config-schema.md`](references/config-schema.md) — every config
  key, type, default, CLI flag, the merge precedence, and the exact validation
  `ERROR:` messages.
- [`references/troubleshooting.md`](references/troubleshooting.md) — failure
  diagnosis: no Chrome, slow first run, bundle caps, Mermaid syntax errors,
  Letter sizing, sanitized HTML, internal links.

## Verification

Quick self-checks (no Chrome needed for the first; second needs Chrome):

```bash
node skills/md-to-pdf/scripts/convert.mjs --help    # exit 0, prints usage

node skills/md-to-pdf/scripts/convert.mjs skills/md-to-pdf/examples/sample.md \
  --out /tmp/sample.pdf --no-cover
test -f /tmp/sample.pdf && head -c5 /tmp/sample.pdf   # expect: %PDF-
```
