#!/usr/bin/env python3
# Source: auren-content/lib/generation/content-mix.ts (computeMixSlotCounts)
"""Convert a percentage content-mix into integer slot counts.

Reads a JSON object from stdin with shape:
    {"mix": {"research": 50, "story": 20, "fun": 15, "opinion": 15},
     "total_slots": 8}

Writes a JSON object to stdout with shape:
    {"research": 4, "story": 2, "fun": 1, "opinion": 1}

Uses Hamilton's largest-remainder method so the counts sum to exactly
total_slots (when total_slots >= 0).
"""

from __future__ import annotations

import json
import sys
from typing import Dict


KEYS = ("research", "story", "fun", "opinion")


def compute_mix_slot_counts(mix: Dict[str, int], total_slots: int) -> Dict[str, int]:
    if total_slots <= 0:
        return {k: 0 for k in KEYS}

    raw = {k: (mix.get(k, 0) * total_slots) / 100 for k in KEYS}
    floors = {k: int(raw[k]) for k in KEYS}  # int() floors non-negative floats
    assigned = sum(floors.values())

    remainders = sorted(
        ((k, raw[k] - floors[k]) for k in KEYS),
        key=lambda kv: kv[1],
        reverse=True,
    )

    i = 0
    while assigned < total_slots:
        key = remainders[i % len(remainders)][0]
        floors[key] += 1
        assigned += 1
        i += 1

    return floors


def _selftest() -> None:
    out = compute_mix_slot_counts(
        {"research": 50, "story": 20, "fun": 15, "opinion": 15}, 8
    )
    assert sum(out.values()) == 8, out
    assert out["research"] >= out["story"] >= out["fun"] >= 0, out

    out2 = compute_mix_slot_counts(
        {"research": 50, "story": 20, "fun": 15, "opinion": 15}, 7
    )
    assert sum(out2.values()) == 7, out2

    out3 = compute_mix_slot_counts({"research": 100}, 5)
    assert out3 == {"research": 5, "story": 0, "fun": 0, "opinion": 0}, out3

    print("ok", file=sys.stderr)


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        _selftest()
        return 0
    payload = json.load(sys.stdin)
    counts = compute_mix_slot_counts(
        payload.get("mix") or {},
        int(payload.get("total_slots") or 0),
    )
    json.dump(counts, sys.stdout)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
