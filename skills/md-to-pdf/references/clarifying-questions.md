# Clarifying questions (host MUST run before converting)

`md-to-pdf` is mostly a one-shot: the user has a `.md` (or `.zip` / dir) and wants
a PDF. But page setup and the cover page change the output materially and cannot
be guessed well. **The host MUST elicit these before invoking `convert.mjs`.**

The recommended interaction tool depends on the host:
- **Claude Code**: `AskUserQuestion`
- **Claude API / Agent SDK**: a structured tool-call returning answers
- **OpenAI Apps / generic**: the platform's question primitive
- **Batch mode**: apply defaults; log assumptions.

Every question below ships with a default, so the user can answer "use defaults"
and the host proceeds with the table's default column unchanged.

## Priority 1 — output location

| # | Question | Header | Default |
|---|---|---|---|
| 1 | "Where should the PDF go?" | Output | `<input-stem>.pdf` in the current working directory. The input stem is the entry markdown file's name minus `.md`/`.markdown`. Maps to `--out <path>`. |

## Priority 2 — page setup (defaults exist, offer override)

| # | Question | Header | Default | Flag |
|---|---|---|---|---|
| 2 | "Page size — A4 or US Letter?" | Page size | `A4` | `--page-size A4\|Letter` |
| 3 | "Portrait or landscape?" | Orientation | `portrait` | `--orientation portrait\|landscape` |
| 4 | "Custom margins (mm), or the defaults?" | Margins | top 22 / right 18 / bottom 24 / left 18 (mm) | `--margins 22,18,24,18` (order: top,right,bottom,left) |
| 5 | "Page numbers on the footer — yes or no?" | Page numbers | on | `--no-page-numbers` to disable |
| 6 | "Any running footer text?" | Footer | none (empty) | `--footer "<text>"` |
| 7 | "Any running header text?" | Header | none (empty) | `--header "<text>"` |

## Priority 3 — cover page

The cover is **on by default**. Ask these as a group; if the user says "no cover",
skip the rest and use `--no-cover`.

| # | Question | Header | Default | Flag |
|---|---|---|---|---|
| 8 | "Include a cover page?" | Cover | on | `--no-cover` to disable |
| 9 | "Cover title?" | Title | AUTO — the first H1 of the entry doc, else the filename. **Confirm the auto-detected title with the user or take an override.** | `--cover-title "<t>"` |
| 10 | "Cover subtitle?" | Subtitle | none (empty) | `--cover-subtitle "<s>"` |
| 11 | "Author name for the cover?" | Author | none (empty) | `--cover-author "<a>"` |
| 12 | "Date on the cover?" | Date | none (empty). **If the user wants a date but doesn't give one, the host fills today's date** (the skill does NOT auto-insert a date). | `--cover-date "<d>"` |

> Title fallback detail: if `--cover-title` is empty, the engine uses the entry
> document's first H1 (or derived title) automatically. You only need to ask if
> you want to override that, but it is good practice to surface the detected
> title so the user can correct it.

## Do NOT ask about these

These are locked-on defaults. **Do not raise them proactively.** Only act if the
user brings them up:

| Topic | Locked default | If the user asks |
|---|---|---|
| Mermaid diagrams | rendered (on), vendored locally | map "no diagrams" → `--no-mermaid` |
| Table of contents | on, depth 3 | "no TOC" → `--no-toc`; "deeper/shallower TOC" → `--toc-depth N` (1–6) |
| Theme / fonts / syntax highlighting | fixed: Source Serif 4 (body), Inter Tight (headings), JetBrains Mono (code), Shiki highlighting | not configurable — say so plainly |

## How to pass answers

1. Collect the answers into a temp config JSON (any keys the user changed from
   default), e.g. `/tmp/md2pdf-cfg.json`:
   ```json
   { "pageSize": "Letter", "cover": { "title": "Q3 Report", "author": "Jane Doe" } }
   ```
2. Invoke the converter, passing the config and/or equivalent CLI flags. CLI
   flags deep-merge **on top of** the config file, so either path works:
   ```bash
   node skills/md-to-pdf/scripts/convert.mjs report.md \
     --out ~/report.pdf --config /tmp/md2pdf-cfg.json
   ```
   or purely with flags:
   ```bash
   node skills/md-to-pdf/scripts/convert.mjs report.md \
     --out ~/report.pdf --page-size Letter \
     --cover-title "Q3 Report" --cover-author "Jane Doe"
   ```
3. On success: stdout prints `Wrote <path> (<n> bytes)`, exit 0. On any failure:
   stderr prints a single `ERROR: <reason>` line, exit 1. Surface that line to
   the user verbatim and consult `troubleshooting.md`.

## Smart defaults summary

If the user is clearly impatient ("just make a PDF"):

```
out          = <input-stem>.pdf in CWD
pageSize     = A4
orientation  = portrait
margins      = 22,18,24,18 (mm)
pageNumbers  = on
header/footer= none
cover        = on, title auto-detected from first H1
toc/mermaid  = on (locked)
```

Announce what was defaulted: "Generating an A4 portrait PDF with an
auto-titled cover. Say the word for Letter, landscape, custom margins, or to
drop the cover."
