<!-- source: auren-content/lib/generation/humanize.ts:74-161 (verbatim) -->

# Register calculation — casualness × platform → prompt block

Every persona has a `casualness` score in `[0, 100]`. The platform applies a multiplier; the **effective casualness** drives a handful of register decisions (contractions, fragments, conjunctions, comma splices, slang tolerance, Flesch target, average sentence length).

## Platform multipliers

```
reddit:   1.2   (rewards natural speech)
x:        1.0
linkedin: 0.7   (rewards measured tone)
```

`effective = clamp(round(casualness * multiplier), 0, 100)`

## Decision table

| Field | Rule |
|---|---|
| `contractions` | `effective >= 70` → `"heavy"`; `>= 35` → `"natural"`; else `"rare"` |
| `slang` | `effective >= 70` → `"liberal"`; `>= 40` → `"moderate"`; else `"minimal"` |
| `fragmentsAllowed` | `effective >= 30` |
| `conjunctionStartsAllowed` | `effective >= 30` |
| `commaSplicesAllowed` | `effective >= 60` |
| `fleschTarget` (X) | `60 + round(effective * 0.15)` |
| `fleschTarget` (Reddit) | `55 + round(effective * 0.20)` |
| `fleschTarget` (LinkedIn) | `50 + round(effective * 0.15)` |
| `avgSentenceLen` (words) | `effective >= 70` → 12; `>= 40` → 16; else 20 |

Computed by [`scripts/register.py`](../scripts/register.py).

## Register block (exact prompt fragment, with placeholders filled by `register.py`)

```
Casualness register (effective ${effective}/100):
- Contractions: ${
    contractions === "heavy" ? "use them throughout (don't, won't, it's, you're, that's)" :
    contractions === "natural" ? "use them where they sound natural" :
                                 "rare; only when it would be stilted otherwise"
  }.
- Sentence fragments: ${fragmentsAllowed ? "allowed and encouraged for emphasis. Like this." : "avoid; write complete sentences."}
- Sentence openings with And/But/So: ${conjunctionStartsAllowed ? "allowed when it improves flow." : "avoid."}
- Comma splices: ${commaSplicesAllowed ? "occasional ones are fine in a casual mood, they make prose feel breathy." : "avoid."}
- Slang/industry shorthand: ${
    slang === "liberal" ? "use freely where it fits the persona and audience." :
    slang === "moderate" ? "ok in moderation if it fits the persona." :
                           "minimal; stay close to plain language."
  }
- Vary sentence length aggressively. Mix one-word punches with longer sentences. Aim for an average of ~${avgSentenceLen} words but never feel uniform.
- Target reading ease: ~${fleschTarget} on the Flesch scale (higher = simpler). If a reader needs a thesaurus, you've gone wrong.
```

`register.py` outputs both the structured dict and a pre-rendered block string so the caller can splice either form directly into the writer prompt.

## Examples

| persona casualness | platform | effective | contractions | fragments | flesch | avg sent |
|---|---|---|---|---|---|---|
| 50 | linkedin | 35 | natural | no  | 55 | 20 |
| 50 | x        | 50 | natural | yes | 68 | 16 |
| 50 | reddit   | 60 | natural | yes | 67 | 16 |
| 80 | linkedin | 56 | natural | yes | 58 | 16 |
| 80 | reddit   | 96 | heavy   | yes | 74 | 12 |
| 20 | linkedin | 14 | rare    | no  | 52 | 20 |
