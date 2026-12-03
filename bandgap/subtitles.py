"""Stage 3 — subtitles straight from the script + TTS timings (no ASR needed:
we already know every word and when it was spoken)."""
from __future__ import annotations

import re

from .spec import Episode

MAX_CHARS = 34  # per subtitle line (Korean reads ~ 15 chars/s)


def _ts(t: float, sep=",") -> str:
    h, r = divmod(t, 3600)
    m, s = divmod(r, 60)
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d}{sep}{int(round((s % 1) * 1000)) % 1000:03d}"


def _chunks(text: str) -> list[str]:
    """Split long lines at clause boundaries so each cue fits on ≤2 rows."""
    if len(text) <= MAX_CHARS * 2:
        return [text]
    parts = re.split(r"(?<=[,.?!·])\s+|(?<=고)\s+|(?<=면)\s+|(?<=서)\s+", text)
    out, cur = [], ""
    for p in parts:
        if cur and len(cur) + len(p) + 1 > MAX_CHARS * 2:
            out.append(cur)
            cur = p
        else:
            cur = f"{cur} {p}".strip()
    if cur:
        out.append(cur)
    return out


def cues(ep: Episode, timings: dict):
    offset = 0.0
    for sc in ep.scenes:
        t = timings[sc.id]
        for ln in t["lines"]:
            chunks = _chunks(ln["text"])
            total = sum(len(c) for c in chunks)
            s = ln["start"]
            for c in chunks:
                d = (ln["end"] - ln["start"]) * len(c) / total
                yield offset + s, offset + s + d, c
                s += d
        offset += t["duration"]


def write(ep: Episode, timings: dict):
    ep.output.mkdir(parents=True, exist_ok=True)
    srt, vtt = [], ["WEBVTT", ""]
    for i, (a, b, txt) in enumerate(cues(ep, timings), 1):
        srt += [str(i), f"{_ts(a)} --> {_ts(b)}", txt, ""]
        vtt += [f"{_ts(a, '.')} --> {_ts(b, '.')}", txt, ""]
    (ep.output / f"{ep.id}.srt").write_text("\n".join(srt), encoding="utf-8")
    (ep.output / f"{ep.id}.vtt").write_text("\n".join(vtt), encoding="utf-8")
    # YouTube-style chapter list
    off, ch = 0.0, []
    for sc in ep.scenes:
        ch.append(f"{_ts(off)[3:8]} {sc.title}")
        off += timings[sc.id]["duration"]
    (ep.output / "chapters.txt").write_text("\n".join(ch) + "\n", encoding="utf-8")
