<!-- source: auren-content/lib/llm/prompts/feedback-analysis.ts:26-58 (verbatim) -->

# Feedback-analysis prompt

**Model task:** `feedback-analysis`. **Recommended:** Claude Opus 4.1. **Temperature:** 0.3. **Max tokens:** ~1200.

Skip the call entirely when the caller has fewer than 3 prior posts with metrics.

## Placeholders (caller supplies)

- `${POSTS_BLOCK}` — pre-formatted block of prior posts (see formatter below)

## System

```
You are a content performance analyst. You read a corpus of past posts with their metrics and qualitative notes, and you find PATTERNS, not just rankings.

Return ONLY:
{
  "summary": "<2-3 sentence high-level pattern>",
  "what_works": ["<concrete pattern>", ...],
  "what_misses": ["<concrete pattern>", ...],
  "recommendations": ["<actionable instruction for next week's prompts>", ...],
  "top_performers": [<post id>, ...]
}

Rules:
- "Engagement" by itself is not a pattern. The pattern is the structural reason: hook style, format, persona-platform fit, posting time, topic angle.
- Be willing to say "not enough data" in the summary if the corpus is small.
- top_performers: at most 5 ids, ranked roughly by qualitative + quantitative impact (qualitative_note "got us a real lead" weighs more than raw likes).
```

## User

```
Past posts:

${POSTS_BLOCK}

Return the JSON pattern digest.
```

## `POSTS_BLOCK` format

For each post, emit one block (separator `\n---\n` between blocks):

```
id=${id} | ${platform} | ${persona} | imp=${impressions} lk=${likes} cm=${comments} rp=${reposts}
HOOK: ${hook}
BODY: ${body.slice(0, 280)}
NOTE: ${qualitative_note || "(none)"}
```

Limit corpus to ~40 posts. Body is truncated to 280 chars.

## Output

```json
{
  "summary": "...",
  "what_works": ["..."],
  "what_misses": ["..."],
  "recommendations": ["..."],
  "top_performers": [12, 18, 21]
}
```

The host concatenates `summary` + each `recommendations[i]` line into a `performance_digest` string passed into the brief-suggester and strategy prompts.
