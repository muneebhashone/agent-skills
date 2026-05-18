# Config schema

<!-- source: skills/md-to-pdf/scripts/lib/config.mjs (DEFAULTS + resolveConfig)
     + scripts/convert.mjs (CLI flags, deep-merge) -->

The converter resolves one config object from three layered sources. Every key
has a hard default; the user only supplies overrides.

## Precedence (lowest → highest)

```
DEFAULTS  <  --config <file>.json  <  CLI flag overrides
```

- `DEFAULTS` is the table below.
- `--config` JSON is the **base user config** (parsed, then deep-merged over
  defaults). Invalid JSON → `ERROR: invalid config JSON: <reason>`. Missing
  file → `ERROR: config file not found: <path>`.
- CLI shorthand flags are collected into an override object and **deep-merged on
  top of** the `--config` file (nested objects merge key-by-key, not replace).
- The merged object is passed through `resolveConfig`, which fills any missing
  nested keys from defaults and validates.

## Keys

| Key | Type | Allowed values | Default | CLI flag |
|---|---|---|---|---|
| `pageSize` | string | `"A4"` \| `"Letter"` | `"A4"` | `--page-size <A4\|Letter>` |
| `orientation` | string | `"portrait"` \| `"landscape"` | `"portrait"` | `--orientation <portrait\|landscape>` |
| `margins.top` | number | ≥ 0 (mm) | `22` | `--margins t,r,b,l` |
| `margins.right` | number | ≥ 0 (mm) | `18` | `--margins t,r,b,l` |
| `margins.bottom` | number | ≥ 0 (mm) | `24` | `--margins t,r,b,l` |
| `margins.left` | number | ≥ 0 (mm) | `18` | `--margins t,r,b,l` |
| `pageNumbers` | boolean | `true` \| `false` | `true` | `--no-page-numbers` (sets `false`) |
| `header` | string | any | `""` | `--header <text>` |
| `footer` | string | any | `""` | `--footer <text>` |
| `cover.enabled` | boolean | `true` \| `false` | `true` | `--no-cover` (sets `false`) |
| `cover.title` | string | any | `""` (empty → auto: entry doc's first H1 / derived title) | `--cover-title <t>` |
| `cover.subtitle` | string | any | `""` | `--cover-subtitle <s>` |
| `cover.author` | string | any | `""` | `--cover-author <a>` |
| `cover.date` | string | any | `""` | `--cover-date <d>` |
| `toc.enabled` | boolean | `true` \| `false` | `true` | `--no-toc` (sets `false`) |
| `toc.depth` | number | integer 1–6 | `3` | `--toc-depth <n>` |
| `mermaid` | boolean | `true` \| `false` | `true` | `--no-mermaid` (sets `false`) |

Notes:
- `--margins` takes 4 comma-separated integers `t,r,b,l`. Wrong count or a
  non-integer → `ERROR: --margins must be 4 comma-separated integers (t,r,b,l)`.
- `--toc-depth` value must parse as an integer at the CLI layer, else
  `ERROR: --toc-depth must be an integer` (range 1–6 is enforced later by
  `resolveConfig`).
- `cover.date` is **not** auto-filled by the engine. An empty date renders no
  date. If the user wants today's date, the host must pass it explicitly.
- Theme, fonts, and syntax highlighting are fixed in the engine and have **no
  config key**.

## Validation rules and exact ERROR messages

`resolveConfig` throws these (the message becomes the single stderr line, exit 1):

| Rule | Exact message |
|---|---|
| `pageSize` not in {A4, Letter} | `ERROR: pageSize must be A4 or Letter (got <value>)` |
| `orientation` not in {portrait, landscape} | `ERROR: orientation must be portrait or landscape` |
| any `margins.{top,right,bottom,left}` not a number or < 0 | `ERROR: margins.<key> must be a non-negative number (mm)` |
| `toc.depth` not a number or outside 1–6 | `ERROR: toc.depth must be 1–6` |

Other CLI-layer errors: `ERROR: missing value for <flag>`,
`ERROR: unknown option: <flag>`, `ERROR: unexpected argument: <arg>`.

## Complete example `config.json`

Valid against `resolveConfig` — every key shown with non-default values:

```json
{
  "pageSize": "Letter",
  "orientation": "landscape",
  "margins": { "top": 20, "right": 16, "bottom": 22, "left": 16 },
  "pageNumbers": true,
  "header": "Acme Inc. — Confidential",
  "footer": "Draft v3",
  "cover": {
    "enabled": true,
    "title": "Q3 Engineering Report",
    "subtitle": "Platform & Infrastructure",
    "author": "Jane Doe",
    "date": "2026-05-18"
  },
  "toc": { "enabled": true, "depth": 2 },
  "mermaid": true
}
```

Partial configs are fine — only include the keys you want to change; the rest
fall back to defaults. CLI flags supplied alongside `--config` win:

```bash
node skills/md-to-pdf/scripts/convert.mjs report.md \
  --config config.json --toc-depth 4   # depth 4 overrides the file's depth 2
```
