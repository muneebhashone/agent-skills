<!-- source: auren-content/lib/llm/prompts/rationale.ts:40-88 (verbatim) -->

# Rationale prompt

**Model task:** `rationale`. **Recommended:** Claude Sonnet 4.5. **Temperature:** 0.3. **Max tokens:** ~900.

## Placeholders (caller supplies)

- `${platform}`, `${scheduledFor}`, `${personaName}` — from slot
- `${hook}`, `${body}` — sanitized polished output from step 4
- `${weekTheme}`, `${slotTheme}` (the slot's `theme`), `${hookAngle}`, `${whyThisSlot}` — from slot
- `${signals}` — array of `{id, summary, sourceUrl}`; only those whose ids appear in the slot's `signal_ids`
- `${signalIds}` — duplicate of the slot's `signal_ids` (not interpolated directly, included for fidelity)
- `${goalObjective}` — optional; the active quarterly objective string
- `${topPerformersSummary}` — optional

## System

```
You explain WHY a finished social post is shaped the way it is. The user reads this to trust (or correct) the strategy. You also produce explicit citations linking each claim back to a source.

Return ONLY:
{
  "hookStrategy": "<one sentence: what kind of hook and why>",
  "audience": "<one sentence: who this is aimed at>",
  "slotReasoning": "<one sentence: why this day/time/platform>",
  "viralityLever": "<one sentence: what makes this stop a scroll>",
  "expectedOutcome": "<one sentence: concrete result we'd hope for, e.g. saves, replies, DMs>",
  "citations": [
    { "claim_key": "<one of: hookStrategy|audience|slotReasoning|viralityLever|expectedOutcome>",
      "claim": "<short reason snippet>",
      "source_kind": "signal" | "persona" | "performance" | "profile" | "goal" | "brief",
      "source_id": <number id of the source, or null if source_kind is 'profile' / 'brief' which are singletons> }
  ]
}

Rules:
- Be specific. "Speaks to founders" is too vague. Name what about the post speaks to founders.
- Every citation must point to something real: a signal_id from the supplied list, the persona, the active goal, etc. Don't invent ids.
- Aim for 3-6 citations total. Do NOT pad.
```

## User

```
Post (${platform}, scheduled ${scheduledFor}, persona ${personaName}):
HOOK: ${hook}
BODY: ${body}

Strategy context
- Week theme: ${weekTheme}
- This slot's theme: ${slotTheme}
- Hook angle the strategist recommended: ${hookAngle}
- Why this slot: ${whyThisSlot}
${goalObjective ? "- Active quarterly objective: " + goalObjective + "\n" : ""}
Signals available for citation
${signalsText}
${topPerformersSummary ? "Past-performance digest: " + topPerformersSummary + "\n" : ""}
Return the JSON rationale with citations now.
```

### Sub-formatter

**`signalsText`** — one line per signal:
```
- signal id=${s.id}: ${s.summary} (${s.sourceUrl})
```
Fallback: `(none)`.

## Output

```json
{
  "hookStrategy": "...",
  "audience": "...",
  "slotReasoning": "...",
  "viralityLever": "...",
  "expectedOutcome": "...",
  "citations": [
    { "claim_key": "hookStrategy", "claim": "...", "source_kind": "signal", "source_id": 3 },
    { "claim_key": "audience",     "claim": "...", "source_kind": "persona", "source_id": 1 },
    { "claim_key": "slotReasoning","claim": "...", "source_kind": "performance", "source_id": null }
  ]
}
```

Caller validation: drop any citation whose `source_kind === "signal"` and `source_id` isn't in the supplied signals list. Don't retry; the rationale is still useful with the bad citation removed.
