# md-to-pdf Smoke Test

A small representative document that exercises the conversion engine: the H1
above becomes the cover / TOC title, the sections below produce TOC entries,
and the blocks here cover tables, syntax highlighting, Mermaid, blockquotes,
and footnotes.

## Overview

This file is a self-contained fixture. Converting it should produce a PDF with
a clickable table of contents and every feature below rendered correctly.[^1]

> A blockquote renders with the engine's editorial pull-quote styling — useful
> for callouts and emphasis.

### Feature Matrix

| Feature             | Source syntax        | Rendered as              |
|---------------------|----------------------|--------------------------|
| Headings → TOC      | `#`, `##`, `###`     | Clickable TOC entries    |
| Code block          | fenced ```` ``` ```` | Shiki syntax highlight   |
| Diagram             | ```` ```mermaid ```` | Fit-to-page SVG          |
| Footnote            | `[^id]`              | In-PDF linked note       |

## Code Sample

A fenced code block validates Shiki syntax highlighting:

```js
export function greet(name) {
  const msg = `Hello, ${name}!`;
  console.log(msg);
  return msg;
}
```

## Diagram

A Mermaid fenced block is rendered to SVG and scaled to fit the page:

```mermaid
flowchart LR
  A[Markdown] --> B{convert.mjs}
  B --> C[HTML + TOC]
  C --> D[Headless Chrome]
  D --> E[Polished PDF]
```

## Conclusion

If the cover (when enabled), TOC, table, highlighted code, diagram, blockquote,
and footnote all appear, the engine is healthy.

[^1]: Footnotes are rewritten into working in-PDF links so the reference and
its definition stay navigable inside the single PDF.
