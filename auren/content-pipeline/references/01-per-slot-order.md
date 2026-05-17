# Per-slot order

```
slot ──► [1 writer]──► draft
                          │
                          ├──► [2 hook critic]──► alt_hooks    (parallel with 3)
                          │
                          └──► [3 polish]──► polished
                                                │
                                                ▼
                                          [4 sanitize.py]
                                                │
                                                ▼
                                       [5 rationale]──► rationale + citations
```

Steps 2 and 3 are **safe to run in parallel** — both read the writer's draft and neither writes back to the other. The host MAY fan them out simultaneously to halve latency.

Steps 4 (sanitize) and 5 (rationale) must run in order: rationale receives the sanitized, polished text so its citations refer to the actual final post.

## Step ordering rules

| Rule | Reason |
|---|---|
| Writer runs first, alone | All other steps depend on its draft. |
| Hook critic uses the **draft** hook, not the polished one | Polish only tweaks length and AI-tells; the angle stays. Critic generates alternates from the angle. |
| Polish runs on the **draft** body, not on critic output | The body never sees critic alternates. Alt-hooks are a side-output the caller can swap in. |
| Sanitize runs on the **polished** output (hook, body, title) | Last line of defense — even though prompts forbid em dashes and Reddit inline markdown, models slip them in occasionally. |
| Rationale runs on the **sanitized polished** output | So citations describe what actually ships. |

## Retry rules

| Failure | Action |
|---|---|
| Writer returns non-JSON | Retry once with "Your last response was not valid JSON. Return ONLY the JSON object." |
| Writer returns `used_signal_ids` containing an id not in input | Drop the unknown id; do not retry. |
| Writer omits `title` on Reddit, or omits `hook` | Retry once with "On Reddit, both `title` and `hook` are required; set `hook` equal to `title`." |
| Polish over-edits and changes claims | Re-prompt with the draft body and "Do NOT change the substance. Only do the cleanup listed in the system block." |
| Sanitize finds the LLM left an em dash in critical content | sanitize.py already strips it. No retry needed. |
| Rationale cites a `source_id` not in the supplied signals | Drop that citation; do not retry. |

## Concurrency

The source project runs N slots in parallel with a pool. For a portable skill this is the host agent's concern; the per-slot logic is single-threaded and idempotent. Recommended pool size: **3** (source project default), max 10.
