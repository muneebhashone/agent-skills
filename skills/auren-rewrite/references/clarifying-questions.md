# Clarifying questions (host MUST run before the pipeline)

Rewrite is the most low-friction of the three skills — usually the user has pasted a dump and just wants it back as posts. But there are still 2–3 decisions that change the output materially. **The host MUST elicit these before firing the 6 parallel writer calls.**

The recommended interaction tool depends on the host:
- **Claude Code**: `AskUserQuestion`
- **Claude API / Agent SDK**: a structured tool-call returning answers
- **OpenAI Apps / generic**: the platform's question primitive
- **Batch mode**: apply defaults; log assumptions.

## Priority 1 — hard blockers

| # | Question | Header | Trigger | Default |
|---|---|---|---|---|
| 1 | "Whose voice for the polished variant — which persona?" | Persona | Multiple personas registered, user didn't name one | If only one persona exists, use it silently. Otherwise list and ask. |
| 2 | "Which platforms — LinkedIn, X, Reddit, or all three?" | Platforms | User didn't name any | All three (the source project always returns 6 variants). But if the user only wants one, only return that pair — saves 4 LLM calls. |

## Priority 2 — soft blockers (defaults exist, offer override)

| # | Question | Header | Default | When to ask |
|---|---|---|---|---|
| 3 | "Should I fact-check this against the open web first? (slower, but the variants get sources)" | Fact-check | `false` | Always offer once. If user says yes AND no business profile is on file, also ask Priority-1 from `auren-research-strategy` to capture region/ICP/services/pillars. |
| 4 | "Want both modes — 'polished' (in the persona's voice) and 'faithful' (in your own voice)?" | Modes | Both | Only ask if the user said something like "rewrite this in my voice" (→ faithful only) or "make it sound like Maya" (→ polished only). |
| 5 | "For the Reddit variant, which subreddit are we writing to?" | Subreddit | The first one in persona's `subreddits[]` matching the dump's topic, else ask. | Reddit variant only. The subreddit shapes the title and body register. |

## Priority 3 — micro-clarifications

Only fire these when the dump itself is ambiguous.

| Sign | Question |
|---|---|
| Dump contains a question with no statement | "Is this a post asking the community a question, or are you sharing your answer?" |
| Dump contains numbers but no source | "These numbers — internal data, or did you see them somewhere I should cite?" |
| Dump mentions a specific person/company unflatteringly | "Want me to name them, or anonymize? (Reddit and X often work better named; LinkedIn safer anonymized.)" |
| Dump reads like a journal entry, not a post idea | "Want me to keep this personal/reflective, or sharpen into a take?" |
| Dump is 80%+ links / bullets with no narrative | "Want a quick story arc through these, or a list-format post?" |
| Dump explicitly says "draft" or "rough" | Skip the polished variant; only generate faithful. Tell the user. |

## Ambiguity heuristics — ask instead of assume

| Sign | Action |
|---|---|
| User pastes a customer review or testimonial | Confirm: "Repost this as a recommendation, or rewrite as the author?" (changes the persona/mode handling) |
| User pastes a competitor's post | DO NOT rewrite-and-attribute; ask: "Want a response/rebuttal post, or a similar-angle original?" |
| Dump is in a language other than English | Ask: "Same language for the variants, or translate to English?" |
| Dump is over 8000 chars (the hard input limit) | Ask: "Too long for one rewrite — which 2-3 angles should I pull out? Or should I just take the strongest 8000?" |
| User says "make all 6, but the X one is the priority" | Generate all 6, but spend the rationale/regenerate budget on X. |

## Smart defaults summary

If the user is clearly impatient ("just rewrite it"):

```
persona       = the only registered persona, or ask
platforms     = ["linkedin", "x", "reddit"]   # all 6 variants
modes         = ["polished", "faithful"]      # all 6 variants
factCheck     = false                          # don't slow the user down
subreddits    = persona.subreddits[0] (or null and let writer use generic Reddit rules)
```

Announce what was defaulted: "Generating all 6 variants without fact-check. Say the word for sourcing or a single platform."

## Pre-ship preview

After all 6 variants come back, the host SHOULD render a short comparison:

1. The polished + faithful **hook** for each platform (just the first line — 6 strings total)
2. Char counts for X (so the user can see if they hit the limit)
3. For Reddit: the title vs. body distinction

Then: "Want me to expand any of these, regenerate one, or are you good to ship?"

This is where users most often realize they want a 7th variant ("can you do the LinkedIn one again but shorter?") — a single targeted regenerate is cheap.

## Hard guardrails reminder

The writer prompt enforces these regardless of user input. The host doesn't need to ask, but should be aware:

- **No em / en dashes.** Sanitizer strips any survivors.
- **No Reddit inline markdown** (`**bold**`, `*italic*`, backticks). Sanitizer strips.
- **Reddit variants get zero hashtags.** Always.
- **Reddit titles ≤ 300 chars and informative**, not clickbait.
- **Faithful mode uses the user's vocabulary**, not the persona's. Don't ask the user to "make it more punchy" if you mean "rewrite in the persona's voice" — that's a switch to polished mode.
