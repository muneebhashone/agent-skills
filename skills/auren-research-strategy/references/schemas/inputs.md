# Input schemas (caller-supplied)

All four prompts consume structured JSON the caller must assemble. This file documents the canonical shapes.

## Business profile (shared across all four prompts)

```jsonc
{
  "region": "North America",                          // string
  "icp": "Series-A SaaS founders, 10-50 engineers",   // string
  "services": ["AI integration", "MLOps audits"],      // string[]
  "brandPillars": "...",                              // string
  "antiGoals": "...",                                 // string
  "voiceGlobal": "..."                                // string; default brand voice
}
```

## Active quarterly goal (optional, shared)

```jsonc
{
  "objective": "Book 12 discovery calls with Series-A founders in Q2",
  "narrative": "We're moving up-market...",
  "successMetrics": "12 calls, 4 SQLs, 1 closed-won"
}
```
Pass `null` if there is no active goal.

## 1. Research input

```jsonc
{
  "region": "...", "icp": "...", "services": [...], "brandPillars": "...",
  "weeklyFocus": "string; the angle for the week (placeholder OK on first pass)",
  "targetSegment": "string; who this week targets (placeholder OK on first pass)"
}
```

## 2. Feedback-analysis input

```jsonc
{
  "posts": [
    {
      "id": 12,
      "platform": "x" | "linkedin" | "reddit",
      "persona": "Jane",
      "hook": "...",
      "body": "...",                  // first 280 chars are sent
      "impressions": 5400,
      "likes": 88,
      "comments": 12,
      "reposts": 4,
      "qualitativeNote": "got us a real lead from the CTO of ..."
    }
  ]                                   // up to 40 entries
}
```

Skip the call entirely when `posts.length < 3`.

## 3. Brief-suggester input

```jsonc
{
  "isoWeek": "2026-W21",
  "region": "...", "icp": "...", "services": [...], "brandPillars": "...",
  "antiGoals": "...", "voiceGlobal": "...",
  "activeGoal": { "objective": "...", "narrative": "...", "successMetrics": "..." } | null,
  "recentBriefs": [
    { "isoWeek": "2026-W20", "focus": "..." }
  ],                                  // last 4
  "recentPosts": [
    { "persona": "Jane", "platform": "x", "hook": "...", "createdAt": "2026-05-14T10:00:00Z" }
  ],                                  // last ~20
  "signals": [
    { "id": 1, "summary": "...", "kind": "trend", "sourceUrl": "https://..." }
  ],                                  // from step 1
  "performanceDigest": "string; from step 2; may be empty",
  "personasSummary": [
    { "name": "Jane", "role": "Founder", "cadence": { "x": 3, "linkedin": 2 } }
  ]
}
```

## 4. Strategy input

```jsonc
{
  "isoWeek": "2026-W21",
  "region": "...", "icp": "...", "services": [...], "brandPillars": "...",
  "antiGoals": "...", "voiceGlobal": "...",
  "activeGoal": { ... } | null,
  "brief": { "focus": "...", "targetSegment": "...", "notes": "..." },
  "personas": [
    {
      "id": 1,
      "name": "Jane", "role": "Founder",
      "voiceProfileMd": "...long markdown voice profile...",
      "platforms": ["x", "linkedin"],
      "cadence": { "x": 3, "linkedin": 2 },
      "subreddits": ["r/SaaS", "r/Entrepreneur"]   // optional
    }
  ],
  "signals": [ { "id": 1, "summary": "...", "sourceUrl": "...", "kind": "trend" } ],
  "performancePatterns": "string; may be empty",
  "contentMix": { "research": 4, "story": 2, "fun": 1, "opinion": 1 },   // counts, NOT %
  "storyBank": [
    {
      "id": 1, "kind": "story" | "hot_take",
      "title": "...", "body": "...",
      "tags": ["onboarding", "agentic"],
      "personaId": 1                            // or null for global
    }
  ]
}
```

`contentMix` counts come from `scripts/content_mix.py compute_mix_slot_counts(percentages, total_slots)` where `total_slots = Σ_personas Σ_platforms cadence`.
