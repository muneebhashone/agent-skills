#!/usr/bin/env python3
# Source: auren-content/lib/generation/humanize.ts (detectAITells, fleschReadingEase)
"""Post-process audit for AI tells.

Reads JSON from stdin:
    {"text": "..."}

Writes JSON to stdout:
    {"banned_words": [...], "banned_patterns": [...], "flesch": 62.5}

Advisory — the source project logs a warning but ships the post anyway.
"""

from __future__ import annotations

import json
import re
import sys
from typing import List


BANNED_WORDS = (
    "delve",
    "leverage",
    "robust",
    "seamless",
    "elevate",
    "unlock",
    "harness",
    "realm",
    "landscape",
    "navigate",
    "game-changer",
    "deep dive",
    "double down",
    "moving forward",
    "at the end of the day",
    "it's important to note",
    "in today's fast-paced world",
    "in the ever-evolving",
    "crucial",
    "pivotal",
    "paramount",
    "cutting-edge",
    "revolutionize",
    "transformative",
)

BANNED_PATTERNS = (
    ("not_just_but", re.compile(r"\bnot just\b[^.?!]{1,80}\bbut\b", re.IGNORECASE)),
    ("heres_the_thing", re.compile(r"\bhere's the thing\b\s*[:.]?", re.IGNORECASE)),
    ("the_truth_is", re.compile(r"\bthe truth is\b\s*[:.]?", re.IGNORECASE)),
    ("let_me_explain", re.compile(r"\blet me explain\b\s*[:.]?", re.IGNORECASE)),
    ("lets_dive_in", re.compile(r"\blet'?s (dive|jump) in\b", re.IGNORECASE)),
)


def detect_banned_words(text: str) -> List[str]:
    lower = text.lower()
    found = []
    for w in BANNED_WORDS:
        if " " in w or "'" in w:
            if w.lower() in lower:
                found.append(w)
        else:
            pattern = r"\b" + re.escape(w) + r"\b"
            if re.search(pattern, text, flags=re.IGNORECASE):
                found.append(w)
    return found


def detect_banned_patterns(text: str) -> List[str]:
    return [name for name, rgx in BANNED_PATTERNS if rgx.search(text)]


def _count_syllables(word: str) -> int:
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    if len(w) <= 3:
        return 1
    # Strip common silent endings: matches the TS regex behaviour
    stripped = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w)
    stripped = re.sub(r"^y", "", stripped)
    groups = re.findall(r"[aeiouy]+", stripped)
    return max(1, len(groups) if groups else 1)


def flesch_reading_ease(text: str) -> float:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return 100.0
    sentences = max(1, len([s for s in re.split(r"[.!?]+(?:\s|$)", cleaned) if s]))
    words = [w for w in cleaned.split() if re.search(r"[a-zA-Z]", w)]
    word_count = max(1, len(words))
    syllables = max(1, sum(_count_syllables(w) for w in words))
    score = (
        206.835
        - 1.015 * (word_count / sentences)
        - 84.6 * (syllables / word_count)
    )
    return round(score * 10) / 10


def detect_ai_tells(text: str) -> dict:
    return {
        "banned_words": detect_banned_words(text),
        "banned_patterns": detect_banned_patterns(text),
        "flesch": flesch_reading_ease(text),
    }


def _selftest() -> None:
    r = detect_ai_tells(
        "Let's leverage this robust solution to delve into the landscape."
    )
    assert "leverage" in r["banned_words"], r
    assert "robust" in r["banned_words"], r
    assert "delve" in r["banned_words"], r
    assert "landscape" in r["banned_words"], r
    assert "lets_dive_in" not in r["banned_patterns"], r  # not "dive in" here

    r2 = detect_ai_tells("Here's the thing: it works. Let's dive in.")
    assert "heres_the_thing" in r2["banned_patterns"], r2
    assert "lets_dive_in" in r2["banned_patterns"], r2

    fr = flesch_reading_ease(
        "The cat sat on the mat. The dog ran. We went home."
    )
    assert fr > 80, fr  # short simple sentences => high Flesch
    print("ok", file=sys.stderr)


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        _selftest()
        return 0
    payload = json.load(sys.stdin)
    out = detect_ai_tells(str(payload.get("text", "")))
    json.dump(out, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
