<!-- source: auren-content/app/api/rewrite/route.ts:39-222 -->

# Rewrite flow

## Inputs the host validates

- `dump`: trimmed; 1 to 8000 chars.
- `personaId` or full `persona`: must resolve to an active persona record.
- `factCheck`: boolean, default `false`.
- `businessProfile`: required only when `factCheck === true`.

## Step 1 — optional research (fact-check)

When `factCheck === true` AND a business profile is available:

1. Fill the research prompt ([`prompts/research.md`](prompts/research.md)) with:
   - `region`, `icp`, `services`, `brandPillars` — from business profile
   - `weeklyFocus = "Verify and surface supporting evidence (or contradictions) for these claims:\n\n" + dump`
   - `targetSegment = persona.role || persona.name`
2. Call the LLM with `task: "research"`, `maxTokens: 2200`, and (for Perplexity-family models) `extraBody: { search_recency_filter: "month" }`.
3. Assign integer ids 1..N to the returned signals.
4. Build two arrays:
   - `signals_for_writer = [ {id, summary, sourceUrl}, ... ]` — passed to every writer call.
   - `signals_for_response = signals.filter(s => !!s.source_url)` — returned to the caller, omitting the assigned id.

**Failure handling:** if the research call throws (no model access, web search down, JSON parse fail), log a warning and continue with `signals = []`. The rewrite proceeds without grounding rather than erroring out.

When `factCheck === false`: skip the call. `signals = []`.

## Step 2 — six parallel writer calls

For each `(platform, kind)` in:

```
(linkedin, polished), (linkedin, faithful),
(x, polished),        (x, faithful),
(reddit, polished),   (reddit, faithful)
```

Build the writer prompt using the writer-prompt template (same as content-pipeline, see [`prompts/writer-polished.md`](prompts/writer-polished.md) and [`prompts/writer-faithful.md`](prompts/writer-faithful.md) for the per-mode field overrides) with:

| Field | Polished mode | Faithful mode |
|---|---|---|
| `persona.name` | persona.name | persona.name |
| `persona.role` | persona.role | persona.role |
| `persona.voiceProfileMd` | persona.voiceProfileMd | **synthesized TONE-MATCH block (see writer-faithful.md)** |
| `persona.dos` | persona.dos | **synthesized REWRITE-required-edits block** |
| `persona.donts` | persona.donts | **synthesized "do not paste back, do not add claims" block (with persona's original donts appended)** |
| `persona.samplePhrases` | persona.samplePhrases | **the dump itself** |
| `persona.casualness` | persona.casualness | persona.casualness |
| `brandVoiceGlobal` | business profile's voiceGlobal | **empty string** (don't impose brand on user voice) |
| `platform` | (one of x/linkedin/reddit) | same |
| `theme` | `dump.length > 300 ? dump.slice(0,300) + "…" : dump` | same |
| `hookAngle` | polishedAngle (see below) | faithfulAngleFor(platform) (see below) |
| `weekTheme` | `""` | `""` |
| `signals` | from step 1 (or `[]`) | same |
| `contentType` | `"research"` | `"research"` |
| `storyBankEntry` | `null` | `null` |
| `subreddit` | undefined (caller may pass for Reddit) | same |

Call LLM with `task: "write"`, `maxTokens: 1200`. All 6 calls in parallel.

### Polished angle (single string)

```
Rewrite the user's dump. Keep their angle and claims, but sharpen the hook and tighten the prose into the persona's voice. Make it scroll-stopping for the platform.
```

### Faithful angles (one per platform)

**`x`:**
```
TONE-MATCH MODE for X. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a tight X post: punchy hook line + at most one or two follow-up beats. HARD LIMIT: body must be 270 characters or fewer — count and cut. Use the user's vocabulary and viewpoint, not the persona's voice. The hook should hit harder than the dump's opener but in the user's register.
```

**`linkedin`:**
```
TONE-MATCH MODE for LinkedIn. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a scannable LinkedIn post (600-1400 chars body). Build a real hook line in the user's voice, then break the dump's substance into short scannable lines/paragraphs. Use the user's vocabulary and viewpoint, not the persona's voice.
```

**`reddit`:**
```
TONE-MATCH MODE for Reddit. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a real Reddit post: an informative title (not a clickbait hook) plus a markdown-friendly body. Write as a community member, not a brand. NO hashtags. NO self-promo language. NO 'Hot take:' framings. Use the user's vocabulary and viewpoint.
```

(Note: each faithful angle contains the literal em dash `—`. This is the only place in the rewrite skill where an em dash appears intentionally; it's in the angle text the model reads, not in the output. The sanitizer scrubs the output anyway.)

## Step 3 — sanitize and shape

For each variant result:

1. `cleanHook = sanitize_for_platform(platform, result.hook)`
2. `cleanBody = sanitize_for_platform(platform, result.body)`
3. For Reddit only: `cleanTitle = sanitize_for_platform("reddit", result.title || result.hook)`
4. Build the variant object:

```js
variant = {
  hook: platform === "reddit" && cleanTitle ? cleanTitle : cleanHook,
  body: cleanBody,
  hashtags: platform === "reddit" ? [] : (result.hashtags ?? []),
  title: platform === "reddit" ? cleanTitle : undefined,
  imagePrompt: (result.image_prompt ?? "").trim(),
  imageUrl: ""
}
```

Note that on Reddit, the variant's `hook` is set equal to the cleaned title — there is no separate hook concept.

## Step 4 — return

```js
return {
  linkedin: { polished: ..., faithful: ... },
  x:        { polished: ..., faithful: ... },
  reddit:   { polished: ..., faithful: ... },
  signals:  signals_for_response   // [] when factCheck off
}
```
