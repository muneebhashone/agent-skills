# Design: `md-to-pdf` agent skill

**Date:** 2026-05-18
**Source project:** `~/repos/md-to-pdf-beautifully` (Next.js app)
**Target:** `~/repos/agent-skills/skills/md-to-pdf/`
**Status:** Validated via brainstorming, approved for full build.

## Goal

Convert the `md-to-pdf-beautifully` Next.js web app into a portable,
self-contained agent skill: a standalone Node CLI that turns Markdown (single
file, ZIP bundle, or directory) into a typographically polished PDF, with a
questions-based config layer and hardened stability.

## Decisions (from brainstorming)

| Question | Decision |
|---|---|
| Packaging | Self-contained CLI bundled in the skill. No Next.js, no server. |
| Runtime | Plain Node + `puppeteer-core`, auto-detect existing Chrome/Chromium, fallback download only if none. |
| Asked config | Page setup only (size, orientation, margins, page numbers, header/footer) + cover-page metadata. |
| Locked defaults | Mermaid **on**, clickable **TOC on**, theme & typography stay at project defaults. |
| New features | Auto clickable **TOC** (default on) + **cover page / title block**. |
| Excluded (YAGNI) | Batch/glob, YAML front-matter config. |
| Stability | Chrome auto-detect, explicit timeouts + actionable errors, preserved security caps, structured exit codes, **Mermaid vendored locally (no CDN)**. |

## Skill structure

```
skills/md-to-pdf/
  SKILL.md                      # when-to-use, prerequisites, invocation
  references/
    clarifying-questions.md     # page-setup + cover-page questions
    config-schema.md            # config object keys + defaults
    troubleshooting.md          # Chrome detection & common failures
  scripts/
    convert.mjs                 # CLI entrypoint
    lib/
      bundle/extract.mjs        # ported, behavior-preserving
      bundle/resolve.mjs        # ported
      render/mdToHtml.mjs       # ported unified pipeline
      render/template.mjs       # ported + Mermaid vendored locally
      render/printCss.mjs       # ported + .toc / .cover styles
      render/toc.mjs            # NEW
      render/coverPage.mjs      # NEW
      pdf/chrome.mjs            # NEW Chrome detection
      pdf/renderPdf.mjs         # ported, puppeteer-core
    package.json                # puppeteer-core, unified stack, jszip, mermaid
  examples/sample.md
```

## Invocation

```bash
node scripts/convert.mjs <input.md|.zip|dir> --out <out.pdf> --config <cfg.json>
```

- First run: `npm install --omit=dev` inside `scripts/` (idempotent), then
  Chrome detection. Skill announces this one-time step to the user.
- Failure contract: non-zero exit + single-line `ERROR: <reason>` on stderr.
  Agent relays, does not silently retry.

## Questions-based config flow

SKILL.md mandates: before converting, read `clarifying-questions.md` and ask
the user. Defaults pre-filled so "use defaults" is a valid answer.

1. Output `.pdf` path (default: input name + `.pdf`).
2. Page size A4/Letter (A4), orientation (portrait), margins mm (22/24/18/18).
3. Page numbers on/off (on), footer text (none).
4. Running header text (none).
5. Cover page: enabled (on if title found); title (auto: first H1 / filename,
   confirm/override), subtitle, author, date (today).

Answers → single config JSON written to a temp file → passed via `--config`.

## Config schema

```jsonc
{
  "pageSize": "A4",            // A4 | Letter
  "orientation": "portrait",   // portrait | landscape
  "margins": { "top": 22, "right": 24, "bottom": 18, "left": 18 }, // mm
  "pageNumbers": true,
  "header": "",
  "footer": "",
  "cover": { "enabled": true, "title": "", "subtitle": "", "author": "", "date": "" },
  "toc":   { "enabled": true, "depth": 3 },   // locked-default, overridable
  "mermaid": true                              // locked-default, overridable
}
```

## Engine port

Mechanical, behavior-preserving `.ts` → `.mjs`:

- `lib/bundle/*`, `lib/render/*`, `lib/pdf/*` → `scripts/lib/`. Strip types,
  keep logic identical.
- Drop Next.js `app/` and API route; `convert.mjs` replaces request handling
  with arg/config parsing + file I/O.
- **Preserved verbatim:** unified pipeline (remark-parse → gfm → rehype → raw →
  sanitize → slug → link/image rewrite → pretty-code → stringify), multi-`.md`
  concatenation, and the post-render fit-to-page Mermaid algorithm.
- **Mermaid vendoring:** inline/`file://` `node_modules/mermaid/dist/mermaid.min.js`
  in `template.mjs` instead of the jsDelivr CDN. Removes the only render-time
  network dependency.

## New features

### TOC (`render/toc.mjs`)
After slug assignment, walk hast, collect h1–h{depth} (default depth 3), build
nested `<nav class="toc">` with intra-document anchor links (reuse existing
slug + file-namespacing so bundle anchors don't collide). Injected after the
cover page. Print CSS: `.toc` styles + leader dots.

### Cover page (`render/coverPage.mjs`)
Standalone first-page `<section class="cover">` (title/subtitle/author/date),
forced `break-after: page`. Title resolution: explicit config → first H1 of
entry doc → input filename.

## Chrome detection (`pdf/chrome.mjs`)

Order:
1. `PUPPETEER_EXECUTABLE_PATH`
2. `puppeteer-core` channel detection
3. Known OS paths: `google-chrome`, `chromium`, `chromium-browser`,
   macOS `Google Chrome.app`
4. None → actionable error: suggest `npx puppeteer browsers install chromium`

Detected path cached per process.

## Implementation order (test-first)

1. Scaffold skill dir + `package.json` + bootstrap.
2. Port engine `.ts` → `.mjs`; verify output against existing
   `test-fixtures/` (simple.md, mermaid-large.md, bundle/).
3. Mermaid vendoring; re-verify mermaid fixture.
4. Chrome detection module.
5. TOC feature + tests.
6. Cover page feature + tests.
7. `convert.mjs` CLI + config parsing + failure contract.
8. `clarifying-questions.md`, `config-schema.md`, `troubleshooting.md`, `SKILL.md`.
9. End-to-end verification on all fixtures; update repo `README.md` table.

## Out of scope

Batch/glob conversion, YAML front-matter config, serverless deployment,
alternative themes/font pickers.
