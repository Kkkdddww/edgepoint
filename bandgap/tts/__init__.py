"""Pluggable TTS backends. Each backend turns one line of text into a mono 24 kHz WAV.

  edge    — Microsoft Edge neural voices (ko-KR-InJoonNeural / SunHiNeural). Free, needs internet.
  espeak  — espeak-ng, fully offline, robotic. For sandboxes/CI only.
  silent  — no audio; duration estimated from text length. For fast visual iteration.

Add a new backend (e.g. a voice clone of the lecturer: CosyVoice / F5-TTS / ElevenLabs)
by writing synth(text, out_wav, voice_cfg) and registering it in BACKENDS.
"""
from __future__ import annotations

import asyncio
import os
import subprocess
import tempfile
from pathlib import Path

SR = 24000


def _to_wav(src: Path, dst: Path) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
                    "-ac", "1", "-ar", str(SR), str(dst)], check=True)


def silent(text: str, out: Path, cfg: dict) -> None:
    # Korean narration ~ 6.5 syllables/s; latin chars count less.
    hangul = sum(1 for c in text if "가" <= c <= "힣")
    other = sum(1 for c in text if c.isalnum()) - hangul
    dur = max(1.0, hangul / 6.5 + other / 14.0)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    f"anullsrc=r={SR}:cl=mono", "-t", f"{dur:.2f}", str(out)], check=True)


def espeak(text: str, out: Path, cfg: dict) -> None:
    with tempfile.TemporaryDirectory() as td:
        raw = Path(td) / "raw.wav"
        subprocess.run(["espeak-ng", "-v", cfg.get("espeak_voice", "ko"),
                        "-s", str(cfg.get("espeak_speed", 165)), "-w", str(raw), text], check=True)
        _to_wav(raw, out)


def edge(text: str, out: Path, cfg: dict) -> None:
    import edge_tts  # optional dependency: pip install 'bandgap[edge]'

    async def run(mp3: Path):
        c = edge_tts.Communicate(text, cfg.get("voice", "ko-KR-InJoonNeural"),
                                 rate=cfg.get("rate", "+0%"), pitch=cfg.get("pitch", "+0Hz"),
                                 proxy=os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy"))
        await c.save(str(mp3))

    with tempfile.TemporaryDirectory() as td:
        mp3 = Path(td) / "a.mp3"
        asyncio.run(run(mp3))
        _to_wav(mp3, out)


BACKENDS = {"edge": edge, "espeak": espeak, "silent": silent}
