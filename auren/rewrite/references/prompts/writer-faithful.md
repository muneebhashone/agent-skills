<!-- source: auren-content/app/api/rewrite/route.ts:119-149 -->

# Writer prompt — FAITHFUL (TONE-MATCH) mode

Uses the **same writer system + user template** as polished mode, but with these `persona.*` fields **overridden** and `brandVoiceGlobal` set to `""`. The user's dump becomes the voice anchor.

## Field overrides (caller-built strings)

Let `${dump}` be the user's raw input and `${persona_original_donts}` be the persona's normal DON'Ts.

### `persona.voiceProfileMd` (override)

```
TONE-MATCH MODE. Voice anchor = the user's own writing below. Match its TONE (formal/casual, dry/punchy, technical/conversational), REGISTER (vocabulary level, slang, jargon), ENERGY (calm/intense), and POINT OF VIEW. Do NOT impose a persona-style voice on top.

User's own words (the source of truth for tone, intent, and claims):
"""
${dump}
"""

You ARE rewriting this for social. You are NOT pasting it back. The output must read like the user, on a good day, posting to the platform.
```

### `persona.dos` (override)

```
REWRITE the dump into a real social post. Required edits: build a punchy hook line, restructure for scannability, cut redundancy, hit the platform's character limits. Keep the user's vocabulary, claims, viewpoint, and intent intact. Open with the strongest beat from the dump (rephrased if needed for punch, but in the user's register).
```

### `persona.donts` (override; note the appended original donts)

```
Do NOT just paste the dump back. Do NOT keep the dump's original paragraph structure if it doesn't fit the platform. Do NOT exceed character limits. Do NOT add claims, statistics, framings, or opinions the user didn't include. Do NOT "professionalize" or soften the tone. Do NOT swap the user's vocabulary for the persona's. Do NOT add stock LinkedIn hooks like "Here's the truth", "Most people think", "Hot take". (Persona's original donts also apply: ${persona_original_donts})
```

### `persona.samplePhrases` (override)

Set to the **dump itself**, verbatim. This is the strongest signal of how the user actually writes.

### `persona.name`, `persona.role`, `persona.casualness`

Unchanged — keep the original persona values. (`casualness` still drives the register block; the persona's natural register is a reasonable fallback when matched to the user's tone.)

### `brandVoiceGlobal` (override)

Set to `""`. The brand voice must not bleed into the user-voice variant.

## Other writer fields

| Field | Value |
|---|---|
| `platform` | `"x" \| "linkedin" \| "reddit"` |
| `theme` | `dump.length > 300 ? dump.slice(0,300) + "…" : dump` |
| `weekTheme` | `""` |
| `contentType` | `"research"` |
| `storyBankEntry` | `null` |
| `signals` | from optional research step (or `[]`) |
| `hookAngle` | platform-specific TONE-MATCH angle — see below |

## `hookAngle` per platform (faithful mode)

### `x`

```
TONE-MATCH MODE for X. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a tight X post: punchy hook line + at most one or two follow-up beats. HARD LIMIT: body must be 270 characters or fewer — count and cut. Use the user's vocabulary and viewpoint, not the persona's voice. The hook should hit harder than the dump's opener but in the user's register.
```

### `linkedin`

```
TONE-MATCH MODE for LinkedIn. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a scannable LinkedIn post (600-1400 chars body). Build a real hook line in the user's voice, then break the dump's substance into short scannable lines/paragraphs. Use the user's vocabulary and viewpoint, not the persona's voice.
```

### `reddit`

```
TONE-MATCH MODE for Reddit. Preserve the user's tone, intent, and claims. Rewrite (do NOT paste) into a real Reddit post: an informative title (not a clickbait hook) plus a markdown-friendly body. Write as a community member, not a brand. NO hashtags. NO self-promo language. NO 'Hot take:' framings. Use the user's vocabulary and viewpoint.
```

## Why these overrides matter

The base writer prompt instructs the model to "write what THIS person would actually post" using `voiceProfileMd` and `samplePhrases` as the strongest signal. Faithful mode hijacks those two fields to point at the user's dump rather than the persona's archive. The model still applies all the same platform rules, banned vocab, banned patterns, and register logic — but the *voice* anchor is the user, not the persona.

The model's "DON'Ts" are also rewritten to forbid the most common rewrite failures (pasting back, adding claims, swapping vocabulary), so the model's instinct to "improve" the dump is constrained.

## Output

Same as polished writer output:

```json
{
  "hook": "...",
  "title": "",                    // reddit-only; "" on x/linkedin
  "body": "...",
  "hashtags": ["#tag", ...],
  "image_prompt": "...",
  "used_signal_ids": [...]
}
```

The caller still runs `sanitize_for_platform` on `hook`, `body`, and `title` before returning to the user.
