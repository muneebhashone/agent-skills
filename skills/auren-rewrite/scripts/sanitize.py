#!/usr/bin/env python3
# Source: auren-content/lib/generation/text-sanitize.ts
# (Same as skills/auren-content-pipeline/scripts/sanitize.py; copied so
#  the rewrite skill ships independently.)
"""Belt-and-suspenders cleanup after the LLM writer step.

Reads JSON from stdin:
    {"platform": "reddit" | "linkedin" | "x", "text": "..."}

Writes JSON to stdout:
    {"text": "...cleaned..."}
"""

from __future__ import annotations

import json
import re
import sys


EM_DASH = "—"
EN_DASH = "–"

_BOLD_STAR = re.compile(r"\*\*(\S(?:.*?\S)?)\*\*", re.DOTALL)
_BOLD_UNDER = re.compile(r"__(\S(?:.*?\S)?)__", re.DOTALL)
_ITAL_STAR = re.compile(r"(?<!\*)\*(\S(?:.*?\S)?)\*(?!\*)", re.DOTALL)
_ITAL_UNDER = re.compile(r"(?<!_)_(\S(?:.*?\S)?)_(?!_)", re.DOTALL)
_CODE = re.compile(r"`([^`\n]+)`")


def strip_dashes(s: str) -> str:
    return s.replace(EM_DASH, ", ").replace(EN_DASH, "-")


def strip_inline_markdown(s: str) -> str:
    s = _BOLD_STAR.sub(r"\1", s)
    s = _BOLD_UNDER.sub(r"\1", s)
    s = _ITAL_STAR.sub(r"\1", s)
    s = _ITAL_UNDER.sub(r"\1", s)
    s = _CODE.sub(r"\1", s)
    return s


def sanitize_for_platform(platform: str, text: str) -> str:
    out = strip_dashes(text)
    if platform == "reddit":
        out = strip_inline_markdown(out)
    return out


def _selftest() -> None:
    assert strip_dashes("a — b") == "a ,  b"
    assert strip_dashes("range 5–10") == "range 5-10"
    assert strip_inline_markdown("a **bold** b") == "a bold b"
    assert (
        sanitize_for_platform("reddit", "**bold** — done")
        == "bold ,  done"
    )
    assert (
        sanitize_for_platform("linkedin", "**bold** — done")
        == "**bold** ,  done"
    )
    print("ok", file=sys.stderr)


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        _selftest()
        return 0
    payload = json.load(sys.stdin)
    out = sanitize_for_platform(
        str(payload.get("platform", "")),
        str(payload.get("text", "")),
    )
    json.dump({"text": out}, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
