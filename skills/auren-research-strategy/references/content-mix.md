# Content mix

Four content types: `research`, `story`, `fun`, `opinion`. Each weekly plan slot is exactly one of these. The strategy prompt enforces per-type quotas as a hard constraint.

## Default percentages (source project)

```
research:  50
story:     20
fun:       15
opinion:   15
```

Sum is always exactly 100.

## Conversion to slot counts

`total_slots = Σ_personas Σ_platforms cadence[platform]`

The percentage mix is converted into integer counts that sum to `total_slots` via **Hamilton's largest-remainder method**:

1. For each type, compute `raw = pct * total_slots / 100`.
2. Floor each. The floors will under-count.
3. Distribute the remaining `total_slots - Σ floors` slots one at a time to the types with the largest fractional remainders.

Use [`scripts/content_mix.py`](../scripts/content_mix.py):

```bash
echo '{"mix":{"research":50,"story":20,"fun":15,"opinion":15},"total_slots":8}' \
  | python scripts/content_mix.py
# → {"research": 4, "story": 2, "fun": 1, "opinion": 1}
```

## Per-type semantics (from the strategy prompt)

| Type | What |
|---|---|
| `research` | Current trend / news / competitor move from this week's signals. Concrete numbers and named companies. The default informative beat. |
| `story` | First-person, scene-like anecdote drawn from the story bank entry. Specific moments, names, stakes. Reader should feel "I've been there." No moral-of-the-story closer. |
| `fun` | Light, observational, relatable. One sharp observation, one twist. Don't manufacture relatability and don't punch down at people or groups. |
| `opinion` | Hard-hitting contrarian take on industry / business-culture practices. Anger about PRACTICES is fine. **HARD GUARDRAILS:** no politics, no religion, no ethics-as-identity, no protected-group refs, no naming individuals, no slurs. Punch up at processes, not people. |

## Required pairings

- `story` slot **must** cite a `story_bank_id`.
- `opinion` slot **should** cite a `story_bank_id` of kind `hot_take` when one matches the angle.
- `research` slot **must** cite at least one `signal_id` when signals are provided.
- `fun` and `opinion` slots may cite zero signals.

## Persona scoping for story-bank entries

- Entry with `personaId = null` → global; usable by any persona.
- Entry with `personaId = X` → only usable by persona X.

The strategy prompt enforces this; the caller validates after parsing.
