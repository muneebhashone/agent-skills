#!/usr/bin/env python3
# Source: auren-content/lib/generation/humanize.ts (buildRegister + describeRegister)
"""Compute the casualness register and render the writer-prompt block.

Reads JSON from stdin:
    {"casualness": 60, "platform": "linkedin"}

Writes JSON to stdout:
    {
      "register": { "effective": ..., "contractions": ..., "fragmentsAllowed": ...,
                    "conjunctionStartsAllowed": ..., "commaSplicesAllowed": ...,
                    "slang": ..., "fleschTarget": ..., "avgSentenceLen": ... },
      "block":    "Casualness register (effective N/100):\n- Contractions: ...\n..."
    }
"""

from __future__ import annotations

import json
import sys
from typing import Dict


PLATFORM_MULTIPLIER = {"reddit": 1.2, "x": 1.0, "linkedin": 0.7}


def _clamp(n: int, lo: int, hi: int) -> int:
    return max(lo, min(hi, n))


def build_register(casualness: float, platform: str) -> Dict[str, object]:
    mult = PLATFORM_MULTIPLIER.get(platform, 1.0)
    effective = _clamp(round(casualness * mult), 0, 100)

    contractions = "heavy" if effective >= 70 else "natural" if effective >= 35 else "rare"
    slang = "liberal" if effective >= 70 else "moderate" if effective >= 40 else "minimal"

    fragments_allowed = effective >= 30
    conjunction_starts_allowed = effective >= 30
    comma_splices_allowed = effective >= 60

    if platform == "x":
        flesch_target = 60 + round(effective * 0.15)
    elif platform == "reddit":
        flesch_target = 55 + round(effective * 0.20)
    else:  # linkedin and anything else
        flesch_target = 50 + round(effective * 0.15)

    avg_sentence_len = 12 if effective >= 70 else 16 if effective >= 40 else 20

    return {
        "effective": effective,
        "contractions": contractions,
        "fragmentsAllowed": fragments_allowed,
        "conjunctionStartsAllowed": conjunction_starts_allowed,
        "commaSplicesAllowed": comma_splices_allowed,
        "slang": slang,
        "fleschTarget": flesch_target,
        "avgSentenceLen": avg_sentence_len,
    }


def describe_register(r: Dict[str, object]) -> str:
    if r["contractions"] == "heavy":
        c = "use them throughout (don't, won't, it's, you're, that's)"
    elif r["contractions"] == "natural":
        c = "use them where they sound natural"
    else:
        c = "rare; only when it would be stilted otherwise"

    frag = (
        "allowed and encouraged for emphasis. Like this."
        if r["fragmentsAllowed"]
        else "avoid; write complete sentences."
    )
    conj = (
        "allowed when it improves flow." if r["conjunctionStartsAllowed"] else "avoid."
    )
    splice = (
        "occasional ones are fine in a casual mood, they make prose feel breathy."
        if r["commaSplicesAllowed"]
        else "avoid."
    )
    if r["slang"] == "liberal":
        s = "use freely where it fits the persona and audience."
    elif r["slang"] == "moderate":
        s = "ok in moderation if it fits the persona."
    else:
        s = "minimal; stay close to plain language."

    lines = [
        f"Casualness register (effective {r['effective']}/100):",
        f"- Contractions: {c}.",
        f"- Sentence fragments: {frag}",
        f"- Sentence openings with And/But/So: {conj}",
        f"- Comma splices: {splice}",
        f"- Slang/industry shorthand: {s}",
        f"- Vary sentence length aggressively. Mix one-word punches with longer sentences. Aim for an average of ~{r['avgSentenceLen']} words but never feel uniform.",
        f"- Target reading ease: ~{r['fleschTarget']} on the Flesch scale (higher = simpler). If a reader needs a thesaurus, you've gone wrong.",
    ]
    return "\n".join(lines)


def _selftest() -> None:
    r = build_register(60, "linkedin")
    assert r["effective"] == 42, r
    assert r["contractions"] == "natural", r
    assert r["fragmentsAllowed"] is True, r
    assert r["commaSplicesAllowed"] is False, r

    r2 = build_register(80, "reddit")
    assert r2["effective"] == 96, r2
    assert r2["contractions"] == "heavy", r2
    assert r2["slang"] == "liberal", r2

    r3 = build_register(20, "linkedin")
    assert r3["effective"] == 14, r3
    assert r3["contractions"] == "rare", r3
    assert r3["fragmentsAllowed"] is False, r3

    block = describe_register(r)
    assert block.startswith("Casualness register"), block
    print("ok", file=sys.stderr)


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        _selftest()
        return 0
    payload = json.load(sys.stdin)
    reg = build_register(
        float(payload.get("casualness", 50)),
        str(payload.get("platform", "linkedin")),
    )
    out = {"register": reg, "block": describe_register(reg)}
    json.dump(out, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
