# Workflow order

The four LLM calls form a directed dependency graph. **Research and
feedback-analysis run in parallel**; brief-suggester depends on both;
strategy depends on brief-suggester (and consumes the same signals).

```
        ┌──────────────┐
        │ 1. Research  │──────────┐
        └──────────────┘          │
                                  ├──► 3. Brief suggester ──► 4. Strategy
        ┌──────────────────────┐  │
        │ 2. Feedback analysis │──┘
        └──────────────────────┘
```

## 1. Research

**Input:** business profile + `weekly_focus` + `target_segment`.

On the FIRST iteration of a fresh week, `weekly_focus` and `target_segment`
are not yet decided. Pass a placeholder string (e.g. the previous week's
focus, or `"the active quarterly objective stated below"`) — the research
prompt is robust to a loose focus; what matters is the business context
(region, ICP, services, brand pillars).

After step 3 returns a sharper brief, you MAY re-run research with the new
focus if the first batch felt off-topic. The pipeline tolerates either:
research-then-brief, or rough-research-then-brief-then-research-again.

**Output:** array of 8–12 signals, each with `source_url`, `summary`, `kind`
(`trend`|`competitor`|`news`). The host assigns integer ids 1..N so later
prompts can cite them by id.

**Recency contract:** the prompt rejects items older than 7 days. The host
should set the model's web-search recency hint when supported (Perplexity:
`extraBody: { search_recency_filter: "week" }`).

## 2. Feedback analysis

**Input:** up to 40 prior posts with metrics:

```
{ id, platform, persona, hook, body, impressions, likes, comments, reposts, qualitative_note }
```

**Output:** `{ summary, what_works[], what_misses[], recommendations[], top_performers[] }`.

The `summary` + each `recommendations[i]` are concatenated by the host into
a single multi-line `performance_digest` string that gets passed into
steps 3 and 4.

**Skip the call when** you have fewer than 3 prior posts. Pass
`performance_digest = ""` instead.

## 3. Brief suggester

**Input:** business profile, active quarterly goal (or null), recent briefs
(last 4 — to avoid repetition), recent posts (last ~20 — to know what was
already said), signals from step 1, the `performance_digest` from step 2,
and a personas summary.

**Output:** `{ focus, target_segment, notes, reasoning, alt_angles[] }`.

The host picks the chosen brief (or substitutes an alt angle / human edit)
and forwards `{ focus, target_segment, notes }` to step 4.

## 4. Strategy

**Input:** business profile, active goal, the chosen brief, the personas
(full voice profiles + cadence), `content_mix` counts (computed via
`scripts/content_mix.py`), signals, story bank, performance digest, ISO
week.

**Output:** `{ week_theme, reasoning, slots[] }`.

`total_slots = Σ_personas Σ_platforms cadence[platform]` — this is the
required `slots.length`. The strategy prompt enforces this and the per-type
quota; the caller MUST validate on return.

## Re-run rules

- If step 4 returns a wrong slot count or wrong type quota: re-prompt
  with a one-line correction ("you returned 7 slots, expected 8").
- If step 4 cites a `story_bank_id` that violates persona scoping: replace
  with `null` and accept the slot (the writer will fall back to persona
  voice alone).
- If step 4 cites a `signal_id` not in the supplied list: drop the id from
  `signal_ids` and accept the slot.
