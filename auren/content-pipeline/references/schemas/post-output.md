# Post output schema

After all five steps, the skill returns one composite object per slot:

```jsonc
{
  // ---- final shipping content ----
  "hook": "Sequoia's Bryan Schreier: 'Most AI features at Series-A get to 70% and stall.' Yesterday. 8k impressions.",
  "title": "",                                // reddit only; "" on x/linkedin
  "body": "...polished, sanitized body text...",
  "hashtags": ["#aiengineering"],
  "image_prompt": "Aspect ratio: 4:5. Size: 1024x1280 px. ...",

  // ---- alternates (from hook critic) ----
  "alt_hooks": [
    { "hook": "Spent 6 weeks on the last 30%. The first 70% took 6 days.", "reasoning": "Concrete number + contrarian tradeoff." },
    { "hook": "Why does every Series-A AI feature stall in week 3?",        "reasoning": "Question hook that bites — Reddit-style for LinkedIn." }
  ],

  // ---- explainability ----
  "rationale": {
    "hookStrategy":   "Lead with a respected VC's framing, then ground it in a concrete client number — proof outranks novelty for this audience.",
    "audience":       "Series-A founders whose AI feature is at the 70% accuracy stall.",
    "slotReasoning":  "Tuesday 8:30am Eastern is the LinkedIn founder-feed peak; concise quote opens scrollable.",
    "viralityLever":  "Co-sign a known authority, then differentiate with operator detail.",
    "expectedOutcome":"3-5 inbound DMs from founders identifying with the 70% stall."
  },
  "citations": [
    { "claim_key": "hookStrategy",   "claim": "Schreier post drove 8k impressions yesterday", "source_kind": "signal",      "source_id": 3 },
    { "claim_key": "audience",       "claim": "ICP matches Maya's voice profile",              "source_kind": "persona",     "source_id": 1 },
    { "claim_key": "slotReasoning",  "claim": "Founder-feed LinkedIn timing pattern",          "source_kind": "performance", "source_id": null },
    { "claim_key": "viralityLever",  "claim": "Builds on Sequoia's reach",                     "source_kind": "signal",      "source_id": 3 }
  ],

  // ---- traceability ----
  "used_signal_ids": [3]
}
```

## Reddit-specific fields

When `platform === "reddit"`:

- `title` is the primary feed-visible field; `hook = title`.
- `hashtags` is always `[]`.
- Inline markdown (`**`, `*`, `__`, backticks) is stripped from `body` by `scripts/sanitize.py`.

## Hard constraints (caller MUST verify)

| Field | Constraint |
|---|---|
| `hook`, `body`, `title` | Contain no `—` (U+2014) or `–` (U+2013). |
| `body` on Reddit | Contains no `**`, paired `*`, `__`, or backticks. |
| `used_signal_ids` | Every id is in the supplied `signals` input. |
| `citations[].source_id` (when `source_kind === "signal"`) | In the supplied `signals` input. |
| `hashtags.length` | `<= 2` on X, `<= 3` on LinkedIn, `=== 0` on Reddit. |
