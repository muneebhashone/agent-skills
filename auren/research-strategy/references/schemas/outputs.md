# Output schemas

## 1. Research output

```jsonc
{
  "signals": [
    {
      "source_url": "https://...",
      "summary": "2-3 concrete sentences with a number/name/quote/date",
      "kind": "trend" | "competitor" | "news"
    }
  ]
}
```

The host assigns integer `id` values `1..N` after parsing, so downstream prompts can reference signals by id.

## 2. Feedback-analysis output

```jsonc
{
  "summary": "2-3 sentence high-level pattern",
  "what_works": ["concrete pattern", ...],
  "what_misses": ["concrete pattern", ...],
  "recommendations": ["actionable instruction", ...],
  "top_performers": [12, 18, 21]   // <= 5 post ids
}
```

Host joins `summary` + each `recommendations[i]` into a single string used as `performanceDigest` / `performancePatterns` downstream.

## 3. Brief-suggester output

```jsonc
{
  "focus": "single sharp angle, 1 sentence",
  "target_segment": "named buyer/role/situation, 1 sentence",
  "notes": "line 1\nline 2\nline 3",        // 3-6 lines, \n-separated
  "reasoning": "2-3 sentences",
  "alt_angles": [
    { "angle": "...", "why": "...", "segment": "..." },
    { "angle": "...", "why": "...", "segment": "..." }
  ]
}
```

## 4. Strategy output (WeekPlan)

```jsonc
{
  "week_theme": "one sentence",
  "reasoning": "2-4 sentences",
  "slots": [
    {
      "persona_id": 1,
      "platform": "x" | "linkedin" | "reddit",
      "subreddit": "r/SaaS",                // Reddit only; omitted otherwise
      "scheduled_for": "2026-05-19T08:30:00-05:00",
      "content_type": "research" | "story" | "fun" | "opinion",
      "story_bank_id": 3 | null,
      "theme": "...",
      "hook_angle": "...",
      "why_this_slot": "...",
      "signal_ids": [3, 7]
    }
  ]
}
```

### Validation contract (caller MUST check after parsing)

| Check | Rule |
|---|---|
| Slot count | `slots.length === Σ persona.cadence values` |
| Content-type quota | per-type counts in `slots` exactly match `contentMix` |
| Story binding | `content_type==="story"` ⇒ `story_bank_id !== null` |
| Persona scoping | for non-null `story_bank_id`, the entry's `personaId` is `null` or equals slot's `persona_id` |
| Signal IDs | every `signal_id` is in the supplied signals list |
| Reddit subreddit | Reddit slots include a `subreddit` from the persona's allowed list |

On any failure, re-prompt with a one-line correction (e.g. "you returned 9 slots; expected 8") rather than discarding the whole plan.
