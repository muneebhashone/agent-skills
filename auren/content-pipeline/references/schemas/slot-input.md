# Slot input schema

The caller supplies one slot at a time. Most fields come from a WeekPlan slot (from **auren-research-strategy**), enriched with the full persona, the full signals array (filtered to `signal_ids`), and any matching story-bank entry.

```jsonc
{
  // ---- slot identity (from WeekPlan) ----
  "persona_id": 1,
  "platform": "x" | "linkedin" | "reddit",
  "scheduled_for": "2026-05-19T08:30:00-05:00",
  "content_type": "research" | "story" | "fun" | "opinion",
  "subreddit": "r/SaaS",            // reddit only

  // ---- inputs the writer reads ----
  "persona": {
    "name": "Maya",
    "role": "Co-founder & technical lead",
    "voiceProfileMd": "...long markdown voice profile...",
    "dos":   "Quote log lines. Cite specific durations. Use first-person plural for client work.",
    "donts": "No motivational openers. No 'excited to announce'. No buzzwords.",
    "samplePhrases": "We shipped Tuesday. Reverted Wednesday. The fix landed Thursday at 4am.",
    "casualness": 60                // 0-100; drives the register block
  },
  "brandVoiceGlobal": "Direct. Specific. Numbers over adjectives.",

  // ---- writer slot content ----
  "weekTheme":   "Demo vs. prod: the boring gap that stalls every Series-A AI feature.",
  "theme":       "Sequoia's 70%-stalls-at-Series-A observation",
  "hookAngle":   "Quote the Schreier line, then back it with a concrete client number",
  "whyThisSlot": "LinkedIn Tue 8:30 is the founder-feed sweet spot.",
  "signals": [
    { "id": 3, "summary": "Sequoia's Bryan Schreier posted yesterday: '...'", "sourceUrl": "https://x.com/example" }
  ],
  "storyBankEntry": null,           // or { kind, title, body, tags } for story / opinion slots
  "topPerformers": null,            // optional: short string of what's worked before

  // ---- rationale step needs these too ----
  "personaName": "Maya",            // duplicate of persona.name; keeps the rationale prompt clean
  "goalObjective": "Book 12 discovery calls with Series-A founders in Q2",
  "topPerformersSummary": null
}
```

### Notes

- `signals` here is **only the signals relevant to this slot** (those whose ids appear in `signal_ids` from the WeekPlan). Don't dump the whole research array.
- `storyBankEntry` is required when `content_type === "story"`. For `opinion` with a matching `hot_take`, include it. For `research` / `fun`, set to `null`.
- `persona.casualness` is a number in `[0, 100]`. If the caller's persona schema uses a string ("low" / "high"), map it to a number first.
- `subreddit` MUST be present for `platform === "reddit"` and MUST be in the persona's allowed subreddit list (caller's responsibility).
