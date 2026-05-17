---
name: auren-research-strategy
description: Plan a week of social-media content end-to-end. Pulls last-7-days research signals, analyzes prior post performance, suggests a weekly brief, and produces a slot-by-slot WeekPlan ready for a writer. Use when the user asks to "plan content for the week", "decide what to post", "build a content calendar", "research what's trending and turn it into a plan", or supplies a business profile + personas + a target ISO week. Stateless — caller supplies business profile, personas, prior-post metrics, story bank, and content-type mix. Pairs with auren-content-pipeline (which renders each slot into a finished post).
---

# auren-research-strategy

Four LLM workflows that together turn a business profile + an ISO week into a
structured **WeekPlan** (slot list).

| Step | Purpose | Prompt | Model task | Temp |
|------|---------|--------|------------|------|
| 1. Research | Pull 8–12 last-7-days signals (trends/competitor/news) | [`references/prompts/research.md`](references/prompts/research.md) | `research` (web-search capable) | 0.2 |
| 2. Feedback analysis | Distill patterns from prior post metrics | [`references/prompts/feedback-analysis.md`](references/prompts/feedback-analysis.md) | `feedback-analysis` | 0.3 |
| 3. Brief suggester | Propose this week's focus + target segment | [`references/prompts/brief-suggester.md`](references/prompts/brief-suggester.md) | `strategy` | 0.5 |
| 4. Strategy | Distribute personas/platforms/types into dated slots | [`references/prompts/strategy.md`](references/prompts/strategy.md) | `strategy` | 0.5 |

Workflow order is documented in [`references/01-workflow-order.md`](references/01-workflow-order.md).

## Clarify before you run

**This skill is interactive by design.** Real users don't supply 15 perfectly-shaped JSON fields up front — they say "plan next week's content" and expect the host to fill the gaps by asking. **Before filling any prompt, the host MUST elicit the missing inputs** following [`references/clarifying-questions.md`](references/clarifying-questions.md).

In short:

1. **Priority 1 — refuse to run without:** ISO week, business profile, at least one persona.
2. **Priority 2 — apply smart defaults but offer override:** total slot count (default `Σ persona.cadence`), content-type mix (default `50/20/15/15`), active quarterly goal (default `null`).
3. **Priority 3 — only ask when relevant:** prior-post metrics, story bank, recent brief focuses.

When the user says "just plan it", apply every default and announce the assumptions in one sentence. When the user is iterating, ask one batch of questions, never a barrage. After step 4 returns the WeekPlan, show the `week_theme` + slot-type breakdown and offer to regenerate or edit before handing slots downstream.

## When to use

- "Plan next week's content"
- "What should we post this week?"
- "Build a calendar from these personas + trends"
- "Suggest a content focus for ISO week 2026-W21"

## When NOT to use

- Drafting a single post (use **auren-content-pipeline**)
- Rewriting an existing dump (use **auren-rewrite**)
- Generating images, importing metrics, or any persistence concern (out of scope; caller's responsibility)

## How the host agent uses this skill

The skill is **prompts + schemas + one helper script**. The host agent owns
LLM transport; this skill provides:

1. **Verbatim prompts** in `references/prompts/*.md` — each preserves the
   source `${var}` placeholders. Fill them from the caller-supplied JSON
   (schemas in [`references/schemas/inputs.md`](references/schemas/inputs.md)),
   send to the LLM, parse JSON output per
   [`references/schemas/outputs.md`](references/schemas/outputs.md).
2. **Task → model recommendations** in [`references/models.md`](references/models.md)
   — use Perplexity Sonar Pro for `research` (so the LLM can web-search),
   Sonnet 4.5 for `strategy`, Opus 4.1 for `feedback-analysis`. Override
   per-task when the host prefers a different model.
3. **Content-mix helper** in [`scripts/content_mix.py`](scripts/content_mix.py) —
   converts percentage mix `{research:50, story:20, fun:15, opinion:15}`
   into integer slot counts that sum to the desired total (Hamilton's
   largest-remainder method). See [`references/content-mix.md`](references/content-mix.md).

## Minimal end-to-end

```
inputs (caller-supplied):
  business_profile = { region, icp, services[], brand_pillars, anti_goals, voice_global }
  personas         = [ { id, name, role, voice_profile_md, platforms[], cadence{}, subreddits[]? }, ... ]
  iso_week         = "2026-W21"
  content_mix_pct  = { research: 50, story: 20, fun: 15, opinion: 15 }
  prior_posts      = [ { id, platform, persona, hook, body, impressions, likes, comments, reposts, qualitative_note }, ... ]   # for step 2
  recent_briefs    = [ { iso_week, focus }, ... ]    # last 4, to avoid repetition
  recent_posts     = [ { persona, platform, hook, created_at }, ... ]  # last ~20, what's already been said
  story_bank       = [ { id, kind, title, body, tags[], persona_id }, ... ]

1. signals = LLM(research prompt filled with business_profile + weekly_focus placeholder "TBD" + target_segment "TBD")
   → returns { signals: [{ source_url, summary, kind }, ...] }
   Assign integer ids 1..N to the returned signals.

2. (optional, skip if no prior_posts) performance_digest = LLM(feedback-analysis prompt with prior_posts)
   → returns { summary, what_works[], what_misses[], recommendations[], top_performers[] }
   The `summary` + `recommendations` joined as text is what gets passed forward.

3. brief = LLM(brief-suggester prompt with business_profile, active_goal, recent_briefs,
                recent_posts, signals, performance_digest_text, personas_summary)
   → returns { focus, target_segment, notes, reasoning, alt_angles[] }

4. total_slots = sum across personas of sum(cadence values)
   slot_counts  = scripts/content_mix.py compute_mix_slot_counts(content_mix_pct, total_slots)
   week_plan    = LLM(strategy prompt with business_profile, active_goal, brief, personas,
                       slot_counts, signals, story_bank, performance_digest_text, iso_week)
   → returns { week_theme, reasoning, slots[ {persona_id, platform, scheduled_for, content_type,
                                              story_bank_id|null, theme, hook_angle, why_this_slot,
                                              signal_ids[], subreddit? } ] }
```

Hand `week_plan.slots[*]` (one at a time) to **auren-content-pipeline**
along with the same `signals`, `personas`, and `story_bank` to render each
into a finished post.

## Hard contracts

- **Stateless.** The skill never reads/writes a database. The caller persists
  the WeekPlan, signals, and digests if needed.
- **Recency.** The research prompt hard-rejects anything older than 7 days
  and instructs the model to return fewer signals rather than pad. The host
  should set the model's web-search recency hint (e.g. Perplexity
  `search_recency_filter: "week"`) when available.
- **Slot quotas.** The strategy prompt requires the returned `slots` to
  contain exactly the per-type counts from `content_mix`. After the call,
  the caller MUST validate counts and re-prompt on drift.
- **Persona scoping for stories.** `story_bank_id` is only valid if the
  entry's `personaId` is `null` (global) or equals the slot's `persona_id`.
- **No invented IDs.** `signal_ids` and `story_bank_id` in the output must
  reference inputs the caller actually supplied.

## File map

```
SKILL.md                         # this file
references/
  clarifying-questions.md        # what to ask the user before running the pipeline
  01-workflow-order.md           # narrative of the 4-step flow
  prompts/
    research.md                  # verbatim from auren-content/lib/llm/prompts/research.ts
    feedback-analysis.md         # verbatim from feedback-analysis.ts
    brief-suggester.md           # verbatim from brief-suggester.ts
    strategy.md                  # verbatim from strategy.ts
  schemas/
    inputs.md                    # JSON shapes the caller supplies at each step
    outputs.md                   # JSON shapes each LLM step returns
  models.md                      # task → model + temperature mapping
  content-mix.md                 # 4-type quota semantics + Hamilton method
scripts/
  content_mix.py                 # compute_mix_slot_counts() — stdlib only
examples/
  input-strategy.json
  output-week-plan.json
```
