# Input schema (caller-supplied)

```jsonc
{
  "dump": "string; 1-8000 chars (trimmed); the user's raw thoughts",
  "persona": {
    "name": "Maya",
    "role": "Co-founder & technical lead",
    "voiceProfileMd": "...long markdown voice profile...",
    "dos": "Quote log lines. Cite specific durations. Use first-person plural for client work.",
    "donts": "No motivational openers. No 'excited to announce'. No buzzwords.",
    "samplePhrases": "We shipped Tuesday. Reverted Wednesday. The fix landed Thursday at 4am.",
    "casualness": 60                  // 0-100
  },
  "factCheck": false,                 // default
  "businessProfile": {                // required only when factCheck === true
    "region": "North America",
    "icp": "Series-A SaaS founders, 10-50 engineers",
    "services": ["AI integration", "MLOps audits"],
    "brandPillars": "Operator-grade, evidence-led, anti-hype.",
    "voiceGlobal": "Direct. Specific. Numbers over adjectives."
  }
}
```

## Validation

| Field | Rule |
|---|---|
| `dump` | Required. Trim first. Reject if length 0 or > 8000. |
| `persona` | Required. Reject if persona is inactive (caller's responsibility). |
| `persona.casualness` | Optional but recommended; default 50. |
| `factCheck` | Optional; default `false`. |
| `businessProfile` | Optional. Required only when `factCheck === true` AND the caller wants signals. If omitted, fact-check is silently skipped. |
| `businessProfile.services` | Array of strings (or `[{name: string}]` from the source schema, which the caller maps to `[name, ...]`). |

The persona shape matches `auren-content-pipeline`'s persona schema exactly. Skills can share persona definitions across rewrite, content-pipeline, and research-strategy.
