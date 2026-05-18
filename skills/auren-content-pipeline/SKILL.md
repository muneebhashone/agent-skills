---
name: auren-content-pipeline
description: "Turn ONE planned content slot into a polished social-media post (LinkedIn / X / Reddit) with alternate hooks and an explainable rationale. Runs five sub-steps per slot: writer (in persona voice) → hook critic (2 alternates) → polish (length + AI-tell cleanup) → deterministic sanitizer (strip em/en dashes, strip Reddit inline markdown) → rationale + citations. Use when the user has a slot spec (persona, platform, content_type, theme, signals) and wants a finished post. Pair with auren-research-strategy upstream when planning a whole week; use standalone when the user already has a single brief in hand."
---

# auren-content-pipeline

Five sub-steps per slot. Three LLM calls + one Python sanitizer + one more LLM call.

| # | Step | Kind | Prompt | Model task | Temp |
|---|------|------|--------|------------|------|
| 1 | Writer | LLM | [`references/prompts/writer.md`](references/prompts/writer.md) | `write` | 0.8 |
| 2 | Hook critic | LLM | [`references/prompts/hook-critic.md`](references/prompts/hook-critic.md) | `hook` | 0.9 |
| 3 | Polish | LLM | [`references/prompts/polish.md`](references/prompts/polish.md) | `polish` | 0.4 |
| 4 | Sanitize | code | [`scripts/sanitize.py`](scripts/sanitize.py) | — | — |
| 5 | Rationale | LLM | [`references/prompts/rationale.md`](references/prompts/rationale.md) | `rationale` | 0.3 |

Detailed ordering, retry rules, and parallelism notes: [`references/01-per-slot-order.md`](references/01-per-slot-order.md).

## Clarify before you run

**Standalone invocations are conversational.** When this skill is called downstream of `auren-research-strategy`, the slot input is already complete. When the user invokes it directly ("write me a LinkedIn post"), several fields are missing or ambiguous, and the host MUST clarify before filling the writer prompt. See [`references/clarifying-questions.md`](references/clarifying-questions.md).

In short:

1. **Priority 1 — refuse to run without:** content type (`research` / `story` / `fun` / `opinion`), platform, persona, theme.
2. **Content-type-conditional follow-ups:** `story` needs the actual story body; `opinion` needs the take; `research` benefits from a signal but works without.
3. **Priority 2 — defaults exist:** `scheduled_for` defaults to next weekday morning; subreddit picked from persona; casualness defaults to persona's stored value.
4. **Ambiguity guardrails:** user pastes a story without saying "story" → confirm before reclassifying. User picks LinkedIn + fun + low-casualness → flag the mismatch. User says "punchy opinion" with no target → ask what they're pushing back on.

After step 5, show the final hook + body + alt-hooks + virality lever and offer "ship / swap-hook / regenerate" before declaring done. That preview catches ~80% of "actually, make it shorter" moments.

## When to use

- A planned slot (from **auren-research-strategy** or hand-written) needs a real post.
- The user has a `{persona, platform, content_type, theme, hook_angle, signals[]}` shaped input.
- The user wants `{hook, body, hashtags, image_prompt, alt_hooks[], rationale, citations[]}` back.

## When NOT to use

- Planning a whole week (use **auren-research-strategy**).
- Rewriting a user dump into platform variants (use **auren-rewrite**).
- Generating images (out of scope; the writer returns an `image_prompt` string but does not call an image model).

## How the host agent uses this skill

The skill ships:

1. **Verbatim prompts** in `references/prompts/*.md`. The writer prompt is the most complex — it composes a system message from a platform-rules block, a content-type-rules block, banned-vocab text, banned-pattern text, and a register block. Reference files cover each piece:
   - [`references/platform-rules.md`](references/platform-rules.md) — X / LinkedIn / Reddit rule blocks (verbatim)
   - [`references/humanize.md`](references/humanize.md) — banned vocab + banned patterns (verbatim list)
   - [`references/register-calc.md`](references/register-calc.md) — how `casualness × platform_multiplier` produces the register block
2. **Schemas** in `references/schemas/` for slot input and post output.
3. **Task → model recommendations** in [`references/models.md`](references/models.md).
4. **Python helpers** (stdlib only, no deps):
   - [`scripts/register.py`](scripts/register.py) — `build_register(casualness, platform)` returns the dict the writer & polish prompts splice in.
   - [`scripts/sanitize.py`](scripts/sanitize.py) — deterministic dash + Reddit-markdown cleanup applied AFTER the polish step.
   - [`scripts/humanize_detect.py`](scripts/humanize_detect.py) — non-blocking detector that flags surviving AI tells (banned words / patterns / Flesch score). Use as a post-process audit; warn but don't reject.

## Per-slot data flow

```
slot_input  = { persona, platform, content_type, theme, hook_angle,
                week_theme, signals[], subreddit?, story_bank_entry?,
                brand_voice_global, top_performers? }

1. register   = scripts/register.py build_register(persona.casualness, platform)
   writer_msg = fill(writer prompt, slot_input, register, banned-vocab, banned-patterns)
   draft      = LLM(writer_msg)
                 → { hook, title, body, hashtags, image_prompt, used_signal_ids }

2. critic_msg = fill(hook-critic prompt, platform, draft.hook, draft.body, persona)
   alts       = LLM(critic_msg) → { alt_hooks: [ {hook, reasoning}, {hook, reasoning} ] }

3. polish_msg = fill(polish prompt, platform, draft.hook, draft.body, draft.hashtags,
                     draft.title?, subreddit?, persona.donts, persona.casualness)
   polished   = LLM(polish_msg)
                 → { hook, title, body, hashtags }

4. polished.hook  = scripts/sanitize.py sanitize_for_platform(platform, polished.hook)
   polished.body  = scripts/sanitize.py sanitize_for_platform(platform, polished.body)
   polished.title = (reddit only) sanitize_for_platform("reddit", polished.title)

5. rationale_msg = fill(rationale prompt, polished, slot_input)
   rationale     = LLM(rationale_msg)
                    → { hookStrategy, audience, slotReasoning, viralityLever,
                        expectedOutcome, citations[] }

return {
  hook: polished.hook,
  title: polished.title,       // reddit only
  body: polished.body,
  hashtags: polished.hashtags,
  image_prompt: draft.image_prompt,
  alt_hooks: alts.alt_hooks,
  rationale: { hookStrategy, audience, slotReasoning, viralityLever, expectedOutcome },
  citations: rationale.citations,
  used_signal_ids: draft.used_signal_ids
}
```

The five steps are sequential per slot, but **slots are independent of each other** — multiple slots from a WeekPlan can be processed concurrently.

## Hard contracts

- **Em/en dashes are forbidden in output.** The writer and polish prompts forbid them; `scripts/sanitize.py` strips any survivors. The skill MUST run sanitize.py before returning.
- **Reddit posts must contain no inline emphasis markdown** (`**bold**`, `*italic*`, `_..._`, backticks). Polish strips them in-prompt; sanitize.py strips them again.
- **No invented signal IDs.** The writer's `used_signal_ids` and the rationale's `citations[].source_id` (when `source_kind === "signal"`) MUST reference signal ids the caller actually supplied.
- **`title` is Reddit-only.** Writer leaves it empty for X / LinkedIn; on Reddit, `hook` is set equal to `title` (Reddit doesn't have a separate hook concept).

## File map

```
SKILL.md
references/
  clarifying-questions.md      # what to ask the user before running the pipeline
  01-per-slot-order.md         # narrative + retry rules
  prompts/
    writer.md                  # verbatim from auren-content/lib/llm/prompts/writer.ts
    hook-critic.md             # verbatim from hook-critic.ts
    polish.md                  # verbatim from polish.ts
    rationale.md               # verbatim from rationale.ts
  platform-rules.md            # X / LinkedIn / Reddit hard rules (verbatim)
  humanize.md                  # banned vocab + banned patterns (verbatim)
  register-calc.md             # casualness × platform → register
  schemas/
    slot-input.md
    post-output.md
  models.md
scripts/
  register.py                  # build_register(casualness, platform)
  sanitize.py                  # strip dashes + Reddit inline markdown
  humanize_detect.py           # banned-word/pattern detection + Flesch score
examples/
  one-slot-end-to-end.json
```
