"""Stage 5 — automated QA instead of a manual NLE pass.
Produces output/qa.md (timing table, physics checks, overruns) and output/contact_sheet.png."""
from __future__ import annotations

import json
import subprocess

from .spec import Episode


def run(ep: Episode, final, checks: list[dict], render_durs: dict[str, float]):
    t = json.loads((ep.build / "timings.json").read_text())
    rows, issues = [], []
    for sc in ep.scenes:
        a = t[sc.id]["duration"]
        v = render_durs.get(sc.id, 0)
        flag = ""
        if v > a + 0.15:
            flag = f"animation overruns narration by {v - a:.1f}s (tail cut)"
        elif a - v > 2.0:
            flag = f"static for last {a - v:.1f}s (freeze-frame)"
        if flag:
            issues.append(f"- `{sc.id}`: {flag}")
        wpm = sum(len(l["text"]) for l in t[sc.id]["lines"]) / max(a, 0.1)
        rows.append(f"| {sc.id} | {sc.title} | {a:.1f}s | {v:.1f}s | {wpm:.1f} | {flag} |")
    lines = [f"# QA — {ep.id}: {ep.title}", "",
             "| scene | title | audio | anim | chars/s | flag |", "|---|---|---|---|---|---|", *rows, "",
             "## Physics checks", ""]
    for c in checks:
        lines.append(f"- **{c['status']}** {c['name']} — got `{c['got']}`, expect `{c['expect']}`"
                     + (f" — {c['note']}" if c["note"] else ""))
    lines += ["", "## Issues", "", *(issues or ["- none"]), "",
              "## Human review checklist", "",
              "- [ ] 수식/기호가 교재와 일치 (부호, 첨자, 단위)",
              "- [ ] TTS가 영어 용어·기호를 자연스럽게 읽음 (lexicon.yaml 보정)",
              "- [ ] 애니메이션이 말하는 순간에 등장 (cue 타이밍)",
              "- [ ] 자막 줄바꿈/오탈자"]
    (ep.output / "qa.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    # contact sheet: one frame per ~6 s
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(final), "-vf",
                    "fps=1/6,scale=480:-1,tile=5x4:padding=6:color=0x0E1117", "-frames:v", "1",
                    str(ep.output / "contact_sheet.png")], check=True)
    print(f"qa: {ep.output / 'qa.md'} ({len(issues)} issues)")
