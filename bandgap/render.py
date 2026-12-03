"""Stage 2 — animation. Renders one Manim video per scene, length locked to its narration."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from .spec import Episode

QUALITY = {  # name: (manim flags)
    "draft": ["-ql"],                                       # 854x480 @15fps — fast iteration
    "final": ["-r", "1920,1080", "--frame_rate", "30"],    # 1080p30
}
TEMPLATES = Path(__file__).parent / "visuals" / "templates.py"


def run(ep: Episode, quality: str = "draft", only: list[str] | None = None) -> dict[str, Path]:
    timings = ep.build / "timings.json"
    if not timings.exists():
        raise SystemExit("run narration first (bandgap narrate)")
    media = ep.build / "media"
    out = {}
    for sc in ep.scenes:
        if only and sc.id not in only:
            continue
        if sc.template:
            file, cls = TEMPLATES, sc.template
        else:
            f, cls = sc.custom.split(":")
            file = ep.dir / f
        env = dict(os.environ, BANDGAP_TIMINGS=str(timings), BANDGAP_SCENE=sc.id,
                   BANDGAP_ARGS=json.dumps(sc.args, ensure_ascii=False),
                   PYTHONPATH=str(Path(__file__).resolve().parent.parent))
        name = f"{sc.id}_{quality}"
        cmd = [sys.executable, "-m", "manim", "render", *QUALITY[quality], "--disable_caching",
               "--progress_bar", "none", "-v", "WARNING",
               "--media_dir", str(media), "-o", name, str(file), cls]
        print(f"  manim {sc.id} ({cls}, {quality})")
        subprocess.run(cmd, check=True, env=env)
        hits = list(media.rglob(f"{name}.mp4"))
        if not hits:
            raise RuntimeError(f"no video for {sc.id}")
        out[sc.id] = max(hits, key=lambda p: p.stat().st_mtime)
    return out
