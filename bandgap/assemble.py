"""Stage 4 — mux each scene with its audio, concatenate, attach soft subtitles."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from .spec import Episode


def _probe_dur(p: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "json", str(p)], capture_output=True, text=True, check=True)
    return float(json.loads(r.stdout)["format"]["duration"])


def run(ep: Episode, videos: dict[str, Path], quality: str, burn: bool = False) -> Path:
    timings = json.loads((ep.build / "timings.json").read_text())
    seg_dir = ep.build / "segments"
    seg_dir.mkdir(parents=True, exist_ok=True)
    segs = []
    for sc in ep.scenes:
        v, a = videos[sc.id], ep.build / "audio" / f"{sc.id}.wav"
        dur = timings[sc.id]["duration"]
        pad = max(0.0, dur - _probe_dur(v))
        seg = seg_dir / f"{sc.id}.mp4"
        # clone last frame if the animation came up short; cut to audio length exactly
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(v), "-i", str(a),
                        "-vf", f"tpad=stop_mode=clone:stop_duration={pad:.3f},fps=30,format=yuv420p",
                        "-af", "aresample=48000", "-t", f"{dur:.3f}",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                        "-c:a", "aac", "-b:a", "192k", str(seg)], check=True)
        segs.append(seg)
    lst = ep.build / "segments.txt"
    lst.write_text("".join(f"file '{s.resolve()}'\n" for s in segs))
    ep.output.mkdir(parents=True, exist_ok=True)
    final = ep.output / f"{ep.id}{'' if quality == 'final' else '_' + quality}.mp4"
    srt = ep.output / f"{ep.id}.srt"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst)]
    if burn:
        style = "FontName=Noto Sans CJK KR,FontSize=20,Outline=1,MarginV=28"
        cmd += ["-vf", f"subtitles={srt}:force_style='{style}'", "-c:v", "libx264", "-crf", "18",
                "-c:a", "copy"]
    else:
        cmd += ["-i", str(srt), "-map", "0", "-map", "1", "-c", "copy", "-c:s", "mov_text",
                "-metadata:s:s:0", "language=kor"]
    cmd += ["-movflags", "+faststart", str(final)]
    subprocess.run(cmd, check=True)
    print(f"video: {final}  ({_probe_dur(final):.1f}s)")
    return final
