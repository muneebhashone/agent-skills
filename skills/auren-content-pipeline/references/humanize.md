<!-- source: auren-content/lib/generation/humanize.ts:9-70, 163-175 (verbatim) -->

# Humanization rules — banned vocab + banned patterns

These two blocks are spliced into the writer prompt (and `BANNED_VOCAB_BLOCK` alone into the polish prompt). They are the single source of truth for "make this sound human." Keep them exactly as written below — short lists; long ones become noise to the model.

## Banned vocab (24 entries)

`delve`, `leverage`, `robust`, `seamless`, `elevate`, `unlock`, `harness`, `realm`, `landscape`, `navigate`, `game-changer`, `deep dive`, `double down`, `moving forward`, `at the end of the day`, `it's important to note`, `in today's fast-paced world`, `in the ever-evolving`, `crucial`, `pivotal`, `paramount`, `cutting-edge`, `revolutionize`, `transformative`.

## Banned vocab block (the exact prompt fragment)

```
Never use these words/phrases (they read as AI-generated): "delve", "leverage", "robust", "seamless", "elevate", "unlock", "harness", "realm", "landscape", "navigate", "game-changer", "deep dive", "double down", "moving forward", "at the end of the day", "it's important to note", "in today's fast-paced world", "in the ever-evolving", "crucial", "pivotal", "paramount", "cutting-edge", "revolutionize", "transformative". If you need to express the idea, find another way to say it.
```

## Banned structural patterns (5 entries)

| Name | Regex (case-insensitive) | Description |
|---|---|---|
| `not_just_but` | `\bnot just\b[^.?!]{1,80}\bbut\b` | "Not just X, but Y" construction |
| `heres_the_thing` | `\bhere's the thing\b\s*[:.]?` | "Here's the thing:" opener |
| `the_truth_is` | `\bthe truth is\b\s*[:.]?` | "The truth is:" opener |
| `let_me_explain` | `\blet me explain\b\s*[:.]?` | "Let me explain:" filler |
| `lets_dive_in` | `\blet'?s (dive|jump) in\b` | "Let's dive in" filler |

## Banned patterns block (the exact prompt fragment)

```
Never use these sentence structures (they're AI tells):
- "Not just X, but Y" construction
- "Here's the thing:" opener
- "The truth is:" opener
- "Let me explain:" filler
- "Let's dive in" filler
Also avoid: rhetorical questions opening more than one of the first three sentences; perfectly parallel triplets ("X, Y, and Z" three times in close proximity); paragraphs that are all the same length.
```

## Post-process detection (non-blocking)

After polish + sanitize, run `scripts/humanize_detect.py` to audit:

```bash
echo '{"text":"..."}' | python scripts/humanize_detect.py
# → {"banned_words": [...], "banned_patterns": [...], "flesch": 62.5}
```

If any banned items are flagged or `flesch < 40`, the source project logs a warning but ships the post anyway. The skill follows the same convention: **detection is advisory, not blocking**. The host MAY choose to re-polish if the warnings are severe.
