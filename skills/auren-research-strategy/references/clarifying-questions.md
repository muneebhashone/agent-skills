# Clarifying questions (host MUST run before the pipeline)

The four LLM steps need ~15 input fields. Real users rarely supply them all upfront. **Before the host agent fills the prompts, it MUST elicit the gaps below, in priority order.** Don't ask everything at once — ask only what's actually missing, batch related questions together, and apply smart defaults silently.

The recommended interaction tool depends on the host:
- **Claude Code**: `AskUserQuestion`
- **Claude API / Agent SDK**: a structured tool-call that returns answers
- **OpenAI Apps / generic**: the platform's question primitive
- **No interactive UI** (batch / cron): apply every default and proceed; log assumptions.

## Priority 1 — hard blockers (refuse to run without)

These can't be guessed.

| # | Question | Header | Trigger | Default if user says "don't care" |
|---|---|---|---|---|
| 1 | "Which ISO week are we planning?" | ISO week | Always, if not supplied | The week starting next Monday in the user's timezone (compute it). |
| 2 | "Do you have a business profile (region, ICP, services, brand pillars, anti-goals, brand voice) saved, or do you want to give me one now?" | Business profile | First-time use, or no profile in memory | Walk the user through the 6 fields one at a time. Use Priority-1 sub-questions below. |
| 3 | "Which persona(s) are posting this week?" | Personas | `personas` is missing or empty | List any personas the host already knows about; require at least one. |

### Priority 1.2 sub-questions (business profile, first-time only)

Ask one at a time. Once captured, persist in memory for future runs.

| Field | Question |
|---|---|
| `region` | "What region are you targeting? (e.g. North America, EU, global)" |
| `icp` | "Who's your ideal customer? Be specific — role, company stage, pain." |
| `services` | "What services do you sell? (comma-separated, e.g. 'AI integration sprints, MLOps audits')" |
| `brandPillars` | "What are your brand pillars? Two or three sentences max." |
| `antiGoals` | "What do you explicitly NOT talk about? (politics, hype, etc.)" |
| `voiceGlobal` | "What's your default brand voice in one sentence? (e.g. 'Direct. Specific. Numbers over adjectives.')" |

## Priority 2 — soft blockers (apply smart defaults, but offer to override)

These can be defaulted, but offer the choice once.

| # | Question | Default | When to ask |
|---|---|---|---|
| 4 | "How many total posts this week?" | Compute `Σ persona.cadence`. If personas have no cadence, ask. | When personas have no cadence or user wants to override. |
| 5 | "What's the content-type mix? (research / story / fun / opinion)" | `50 / 20 / 15 / 15` percent | First run; offer to save the user's choice for future runs. |
| 6 | "Do you have a quarterly goal we should ladder up to?" | `null` (the brief-suggester will note the absence in its reasoning) | Always offer once, then remember. |

## Priority 3 — optional enrichers (only ask when relevant)

Only ask if the user has indicated they have the data.

| # | Question | Trigger |
|---|---|---|
| 7 | "Do you have metrics from prior posts (impressions, likes, comments)? Paste/upload and I'll fold them in." | User mentions past performance, or this is the 2nd+ week of planning |
| 8 | "Do you have a story bank — first-person anecdotes or 'hot takes' we can draw from?" | User asks for story or opinion slots, or this is the 2nd+ week |
| 9 | "Last 4 brief focuses (to avoid repetition)?" | This is the 2nd+ week of planning with the same brand |
| 10 | "Last ~20 recent post hooks (so I don't repeat what was already said)?" | User has prior posts but didn't supply them at #7 |

## Ambiguity heuristics — when to ask instead of assume

| Sign | Action |
|---|---|
| User says "plan content" with no week, no personas | Ask Priority-1 #1, #3 first. |
| User has 2+ personas with overlapping cadence | Confirm slot count before proceeding. |
| User says "trending posts this week" but no quarterly goal | Ask Priority-2 #6 once; if declined, proceed and note in reasoning. |
| User wants Reddit slots but persona has no `subreddits[]` | Ask: "Which subreddits does ${persona.name} actually post in?" |
| User says "more fun stuff this week" | Ask: "Bump fun above 15%? What should we cut — research or opinion?" |
| User asks for a wildly different mix (e.g. 100% opinion) | Confirm once: "All-opinion weeks tend to underperform; want to keep some research mixed in?" |
| Story bank empty AND content mix requests story slots | Ask: "Story slots need anecdotes. Tell me 1-2 stories now, or drop those slots and bump research?" |

## Smart defaults summary

If the user is clearly impatient ("just plan it"), apply these and proceed:

```
isoWeek          = next Monday-Sunday in user's TZ
contentMix       = { research: 50, story: 20, fun: 15, opinion: 15 }
totalSlots       = Σ persona.cadence values (or 5 if cadence is missing)
activeGoal       = null
recentBriefs     = []
recentPosts      = []
storyBank        = []
performanceDigest = "(no prior data)"
factCheckSignals = []   # research step still runs — it doesn't need user input
```

Always announce what was defaulted: "Going with the 50/20/15/15 mix; no quarterly goal; no story bank — say so if you'd like to change."

## Post-plan confirmations (after Strategy returns)

After step 4 returns a WeekPlan, the host SHOULD offer the user a short confirmation step before handing slots to `auren-content-pipeline`:

1. Show `week_theme` + `reasoning` + slot count breakdown by type.
2. Ask: "Looks good, regenerate the plan, or edit slots one at a time?"
3. If "edit": offer to swap a slot's persona, platform, content_type, signal_ids, or story_bank_id.

Don't render posts until the plan is accepted — re-rendering all slots is expensive.
