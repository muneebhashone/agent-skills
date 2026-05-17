---
name: auren-rewrite
description: Take a raw user dump (bullets, half-thoughts, links, claims) and rewrite it into six social-media variants — LinkedIn / X / Reddit, each in two modes. "Polished" mode rewrites in a chosen persona's voice; "Faithful" mode (TONE-MATCH) preserves the user's own voice and vocabulary. Optional fact-check pre-step grounds the rewrite with recent web research signals. Use when the user says "rewrite this", "turn this into a LinkedIn / Twitter / Reddit post", "polish this dump", "make this scroll-stopping", or pastes raw text + names a target persona. Returns six variants plus signals. Stateless — caller supplies dump, persona, and (optionally) a business profile for fact-check grounding.
---

# auren-rewrite

One user dump → six platform variants in two modes. Optionally grounded with recent web-search signals.

```
input: { dump, persona, factCheck?, businessProfile? }

   ┌──► [optional] research (last-30d signals, fact-check mode only)
   │
   ▼
  6 PARALLEL writer LLM calls
   ├─► linkedin × polished   ─┐
   ├─► linkedin × faithful   │
   ├─► x × polished          │
   ├─► x × faithful          ├──► sanitize each → return
   ├─► reddit × polished     │
   └─► reddit × faithful     ─┘

output: { linkedin: {polished, faithful},
          x:        {polished, faithful},
          reddit:   {polished, faithful},
          signals: [...] }
```

Flow details: [`references/01-flow.md`](references/01-flow.md).

## Clarify before you run

Rewrite feels low-friction — the user pastes a dump and expects a result — but 2–3 decisions still change the output materially. **The host MUST elicit these before firing the 6 parallel writer calls.** Full protocol in [`references/clarifying-questions.md`](references/clarifying-questions.md).

In short:

1. **Priority 1 — refuse to run without:** which persona (if multiple), which platforms (default all three).
2. **Priority 2 — offer once, then default:** fact-check on/off (default off), generate both modes or just one (default both), Reddit subreddit (pick from persona).
3. **Dump-content micro-clarifications:** numbers without sources → "internal or citable?"; named individuals unflatteringly → "name or anonymize?"; competitor post pasted → "response, or similar-angle original?"; non-English dump → "translate or keep language?".

When the user is clearly impatient, generate all 6 variants without fact-check and announce the assumptions in one line. After the variants return, render a 6-hook comparison + X char counts and offer "ship / regenerate one / expand any".

## When to use

- "Rewrite this into a LinkedIn post."
- "Turn this dump into a tweet and a Reddit post."
- "Polish this; keep my voice but make it shorter and punchier."
- "Fact-check this and rewrite it with sources."

## When NOT to use

- Planning a whole week of content (use **auren-research-strategy**).
- Rendering a planned slot (use **auren-content-pipeline**).

## How the host agent uses this skill

The skill ships:

1. **Two writer prompt files** in `references/prompts/`:
   - [`writer-polished.md`](references/prompts/writer-polished.md) — persona's voice; uses the persona's `voiceProfileMd`, `dos`, `donts`, `samplePhrases` directly.
   - [`writer-faithful.md`](references/prompts/writer-faithful.md) — TONE-MATCH mode; the persona's voice fields are **overridden** by a synthesized voice profile that anchors to the user's own dump. The base prompt is the same writer prompt as `auren-content-pipeline`, but with different `persona.*` fields, a different `hookAngle`, and an empty `brandVoiceGlobal`.
2. **Research prompt** in [`references/prompts/research.md`](references/prompts/research.md) — copy of the research-strategy research prompt, but with `search_recency_filter: "month"` (the source project uses `"month"` here, not `"week"`, because fact-check is for evidence, not breaking news).
3. **Platform rules** in [`references/platform-rules.md`](references/platform-rules.md) — verbatim X / LinkedIn / Reddit rule blocks; same as content-pipeline but copied so the skill is independently shippable.
4. **Schemas** in `references/schemas/` for input and output.
5. **Sanitizer** in [`scripts/sanitize.py`](scripts/sanitize.py) — same deterministic cleanup as `auren-content-pipeline/scripts/sanitize.py`.

## Hard contracts

- **Six variants, always.** Even if a variant feels weak, return all six. The caller picks what to ship.
- **Polished mode uses the persona's voice; faithful mode uses the user's voice.** Don't blend them.
- **Faithful mode overrides `persona.voiceProfileMd`** with a TONE-MATCH block that quotes the user's dump as the voice anchor. See [`references/prompts/writer-faithful.md`](references/prompts/writer-faithful.md) for the exact override text.
- **Faithful mode passes empty `brandVoiceGlobal`** so the brand voice doesn't bleed into the user-voice variant.
- **`contentType` is always `"research"`** for rewrite — even when the source dump is a personal story. The writer's content-type block is the most neutral for a one-shot rewrite; the angle field carries the mode-specific instruction.
- **All output text runs through `sanitize_for_platform`** before returning.
- **Fact-check is optional.** When off, `signals = []` and the writer gets `signals: []`. When on, the host runs research first and feeds the resulting signals to all 6 writer calls.
- **Reddit hashtags are always `[]`.** Sanitization is enforced in code, not just in the prompt.

## File map

```
SKILL.md
references/
  clarifying-questions.md          # what to ask the user before running the pipeline
  01-flow.md                       # optional research → 6 parallel writers → sanitize
  prompts/
    writer-polished.md             # full writer prompt; persona voice mode
    writer-faithful.md             # full writer prompt; TONE-MATCH mode (overrides)
    research.md                    # fact-check research prompt (search_recency=month)
  platform-rules.md                # X / LinkedIn / Reddit rule blocks
  schemas/
    input.md                       # { dump, persona, factCheck, businessProfile? }
    output.md                      # { linkedin, x, reddit, signals }
scripts/
  sanitize.py                      # strip dashes + Reddit inline markdown
examples/
  rewrite-input-output.json
```
