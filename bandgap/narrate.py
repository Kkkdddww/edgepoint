"""Stage 1 — narration. Audio comes FIRST; its timings drive animation and subtitles.

Writes build/audio/<scene>.wav and build/timings.json:
  {scene_id: {"duration": s, "lines": [{"start": s, "end": s, "text": ...}, ...]}}
Lines are cached by (backend, voice, spoken text) so re-runs only re-synthesize edits.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import wave
from pathlib import Path

from . import tts
from .spec import Episode

LEAD_IN = 0.4    # silence before first line of a scene
GAP = 0.35       # silence between lines
TAIL = 0.8       # silence after last line (lets the final animation breathe)


def wav_duration(p: Path) -> float:
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


def _silence(path: Path, dur: float) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    f"anullsrc=r={tts.SR}:cl=mono", "-t", f"{dur:.3f}", str(path)], check=True)


def run(ep: Episode, backend: str | None = None) -> dict:
    backend = backend or ep.voice.get("backend", "edge")
    synth = tts.BACKENDS[backend]
    cache = ep.build / "tts_cache"
    audio = ep.build / "audio"
    cache.mkdir(parents=True, exist_ok=True)
    audio.mkdir(parents=True, exist_ok=True)

    timings = {}
    for sc in ep.scenes:
        parts: list[Path] = []
        t = LEAD_IN
        sil_lead = cache / f"sil_{LEAD_IN}.wav"
        _silence(sil_lead, LEAD_IN)
        parts.append(sil_lead)
        lines = []
        for i, ln in enumerate(sc.lines):
            key = hashlib.sha1(json.dumps([backend, ep.voice, ln.say], ensure_ascii=False,
                                          sort_keys=True).encode()).hexdigest()[:16]
            clip = cache / f"{key}.wav"
            if not clip.exists():
                print(f"  tts[{backend}] {sc.id}#{i}: {ln.say[:40]}…")
                synth(ln.say, clip, ep.voice)
            d = wav_duration(clip)
            lines.append({"start": round(t, 3), "end": round(t + d, 3), "text": ln.text})
            parts.append(clip)
            gap = (GAP if i < len(sc.lines) - 1 else TAIL) + ln.pause
            g = cache / f"sil_{gap:.3f}.wav"
            if not g.exists():
                _silence(g, gap)
            parts.append(g)
            t += d + gap
        if not sc.lines:  # visual-only scene
            hold = float(sc.args.get("hold", 3.0))
            g = cache / f"sil_{hold:.3f}.wav"
            _silence(g, hold)
            parts.append(g)
            t += hold
        lst = ep.build / f"concat_{sc.id}.txt"
        lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
        out = audio / f"{sc.id}.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                        "-i", str(lst), "-c", "copy", str(out)], check=True)
        timings[sc.id] = {"duration": round(wav_duration(out), 3), "lines": lines}
    (ep.build / "timings.json").write_text(json.dumps(timings, ensure_ascii=False, indent=1))
    total = sum(v["duration"] for v in timings.values())
    print(f"narration: {len(ep.scenes)} scenes, {total:.1f}s total ({backend})")
    return timings
