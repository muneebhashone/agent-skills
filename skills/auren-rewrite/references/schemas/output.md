# Output schema

```jsonc
{
  "linkedin": {
    "polished": {
      "hook": "...",
      "body": "...",
      "hashtags": ["#one", "#two"],
      "title": null,                       // always null/omitted on linkedin
      "imagePrompt": "Aspect ratio: 4:5. Size: 1024x1280 px. ...",
      "imageUrl": ""                       // reserved; skill never sets non-empty
    },
    "faithful": { /* same shape */ }
  },
  "x": {
    "polished": {
      "hook": "...",
      "body": "...",
      "hashtags": ["#one"],
      "title": null,
      "imagePrompt": "Aspect ratio: 16:9. Size: 1536x864 px. ...",
      "imageUrl": ""
    },
    "faithful": { /* same shape */ }
  },
  "reddit": {
    "polished": {
      "hook": "<same string as title>",    // Reddit: hook === title
      "body": "...",
      "hashtags": [],                      // always empty on reddit
      "title": "...",                      // required; 1-300 chars
      "imagePrompt": "",                   // usually empty for text subs
      "imageUrl": ""
    },
    "faithful": { /* same shape */ }
  },
  "signals": [
    { "summary": "...", "sourceUrl": "https://..." },
    ...
  ]                                        // [] when factCheck off
}
```

## Hard constraints

| Field | Rule |
|---|---|
| All `hook`, `body`, `title` fields | No `—` or `–`. (Sanitizer strips.) |
| All Reddit `body` fields | No `**`, paired `*`, `__`, or backticks. (Sanitizer strips.) |
| `linkedin.*.hashtags.length` | `<= 3` |
| `x.*.hashtags.length` | `<= 2` |
| `reddit.*.hashtags` | `=== []` |
| `reddit.*.title` | Non-empty; equals the variant's `hook`. |
| `signals` | `===[]` when input `factCheck === false`. When `factCheck === true`, includes only signals whose `source_url` is non-empty. |

## Six variants are always returned

Even if a particular `(platform, kind)` produces a weak result, the skill returns all six. The caller picks which to ship. If the LLM returns invalid JSON for one variant, the skill should retry that variant once with a JSON-mode correction; on persistent failure, return a placeholder variant with empty strings and a note in `signals` (or surface the error to the caller — implementation choice, but never silently drop a variant).
