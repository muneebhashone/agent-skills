# Clarifying questions (host MUST run before the pipeline)

A single post needs: persona, platform, content type, theme, hook angle, and (for some types) a signal or story-bank entry. When invoked standalone (not downstream of `auren-research-strategy`), most of these come from the user. **Before running the 5-step pipeline, the host MUST elicit the gaps below.**

The recommended interaction tool depends on the host:
- **Claude Code**: `AskUserQuestion`
- **Claude API / Agent SDK**: a structured tool-call returning answers
- **OpenAI Apps / generic**: the platform's question primitive
- **Batch mode**: apply defaults; log assumptions.

## Priority 1 — hard blockers (refuse to run without)

| # | Question | Header | Trigger | Default if pressed |
|---|---|---|---|---|
| 1 | "What kind of post is this — current trend/news (research), personal anecdote (story), light observational (fun), or contrarian take (opinion)?" | Content type | `content_type` missing OR user says "write a post" with no genre hint | Pick `research` if there are signals; `story` if the user supplied an anecdote in the prompt; otherwise ask. |
| 2 | "Which platform — LinkedIn, X, or Reddit?" | Platform | `platform` missing | Don't default. If the user gives ambiguous text ("a tweet" = X, "a LinkedIn post" = linkedin, "a Reddit post" = reddit), accept that. |
| 3 | "Whose voice — which persona?" | Persona | Multiple personas exist; user didn't name one | If only one persona is registered, use it silently. Otherwise list names and ask. |
| 4 | "What's the post about? (one or two sentences)" | Theme | `theme` and `hook_angle` both missing | Required. |

### Content-type-conditional follow-ups

When the user picks **`research`**:
- "Got any recent signals/articles/posts to ground this on? If not I'll skip citations." → if no, accept `signals: []`. If yes, accept URLs or summaries.

When the user picks **`story`**:
- "Tell me the story — what happened, where, when, who, what broke?" → required. The user's answer becomes the `storyBankEntry.body`.
- Optional: "Anything we should keep verbatim vs. paraphrase?"

When the user picks **`opinion`**:
- "What's the take — what practice or pattern are you pushing back on?"
- Reminder (only if the user's framing hits a hard guardrail): "Heads up — politics, religion, naming individuals, and protected-group references are out. OK to reframe at the practice level?"

When the user picks **`fun`**:
- No follow-up. Use the theme as the seed.

## Priority 2 — soft blockers (smart defaults, offer override)

| # | Question | Default | When to ask |
|---|---|---|---|
| 5 | "When does this go out? (day + time)" | "Next weekday morning in the persona's region" — auto-fill `scheduled_for` so rationale can reason about timing | Skip unless user offers a time. |
| 6 | "For Reddit posts: which subreddit?" | Pick from persona's `subreddits[]` based on theme | Reddit only. If persona has no list, ASK. |
| 7 | "Persona casualness — formal, conversational, casual?" | Persona's stored `casualness` value (or 50) | Skip unless user says "make it more casual" or "more formal". Map: formal=20, conversational=50, casual=75. |

## Priority 3 — optional

| # | Question | Trigger |
|---|---|---|
| 8 | "Any past posts I should match the energy of?" | User mentions "like the last one" or supplies a sample. Fills `topPerformers`. |
| 9 | "Want me to generate an image prompt for it?" | Default yes; writer returns one in `image_prompt`. Set to "" if user says no. |
| 10 | "Want the rationale + alt hooks too?" | Default yes. If the user wants just the post text, skip step 2 (hook critic) and step 5 (rationale) to save tokens. |

## Ambiguity heuristics — ask instead of assume

| Sign | Action |
|---|---|
| User pastes a story but didn't say "story" | Confirm: "Got it — write this as a first-person story for LinkedIn?" Don't reclassify silently. |
| User says "make a post about [breaking news]" with no signals supplied | Offer: "Want me to pull current signals first (via auren-research-strategy)? Or are you supplying the framing?" |
| User says "punchy opinion" but no specific target | Ask: "Punching at what — a framework, a hiring pattern, a hype cycle?" Vague contrarianism produces karma-farming output. |
| User picks Reddit but the persona's voice profile says "thought leader" | Warn once: "Reddit punishes brand-speak; the post will be rewritten as a community member, not an executive. OK?" |
| User picks LinkedIn + fun + low casualness | Confirm: "Fun + formal-LinkedIn is awkward; want to bump casualness or switch type?" |
| Same persona + same platform + 3rd request today | Ask: "Last two posts were also Maya on LinkedIn — want me to rotate to a different persona or platform?" |

## Smart defaults summary

If the user is clearly impatient ("just write it"):

```
content_type      = "research" if signals exist, else "fun"
platform          = whichever the user named in the prompt; else ask once
persona           = the only one registered, or ask
scheduled_for     = tomorrow at 09:00 local
storyBankEntry    = null (unless content_type === "story", in which case ask)
topPerformers     = null
image_prompt      = generate (writer returns one by default)
alt_hooks         = generate (hook critic runs)
rationale         = generate (rationale runs)
```

Announce defaults that materially shape output: "Going with research type on LinkedIn for Maya; no story behind it. Say the word if you want a different angle."

## Pre-ship preview

After step 5 (rationale) and before returning, the host SHOULD show the user:

1. The final `hook` + `body` (truncated to 500 chars for X/LinkedIn, 1000 for Reddit)
2. The two `alt_hooks` (one-liners)
3. A one-sentence summary from `rationale.viralityLever`

Then: "Ship as-is, swap the hook for alt #1 or #2, or regenerate?"

This is the most common point where the user changes their mind. Catching it before the post hits a queue saves a regenerate cycle.
