"""lecture.yaml loader.

lecture.yaml is the single source of truth for an episode: every scene owns its
narration lines and its visual, so audio, animation and subtitles can never drift
apart. See courses/ch07/ep01_carrier_concentration/lecture.yaml for an example.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


@dataclass
class Line:
    text: str          # what the subtitle shows
    say: str           # what the TTS speaks (formulas spelled out, lexicon applied)
    pause: float = 0.0  # extra silence after this line (s)


@dataclass
class Scene:
    id: str
    title: str
    lines: list[Line]
    template: str | None = None      # built-in template class (bandgap/visuals/templates.py)
    custom: str | None = None        # "scenes.py:ClassName" inside the episode folder
    args: dict = field(default_factory=dict)


@dataclass
class Episode:
    dir: Path
    id: str
    title: str
    subtitle: str
    source: dict
    voice: dict
    scenes: list[Scene]
    checks: list[dict]
    notes: dict = field(default_factory=dict)

    @property
    def build(self) -> Path:
        return self.dir / "build"

    @property
    def output(self) -> Path:
        return self.dir / "output"


def load_lexicon() -> list[tuple[re.Pattern, str]]:
    path = ROOT / "lexicon.yaml"
    if not path.exists():
        return []
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    out = []
    items = sorted((data.get("say") or {}).items(), key=lambda kv: -len(kv[0]))  # longest first
    for k, v in items:
        out.append((re.compile(re.escape(k)), v))
    return out


def _line(raw, lexicon) -> Line:
    if isinstance(raw, str):
        text, say, pause = raw, raw, 0.0
    else:
        text = raw["text"]
        say = raw.get("say", text)
        pause = float(raw.get("pause", 0.0))
    for pat, rep in lexicon:
        say = pat.sub(rep, say)
    return Line(text=text.strip(), say=say.strip(), pause=pause)


def load(episode_dir: str | Path) -> Episode:
    d = Path(episode_dir).resolve()
    data = yaml.safe_load((d / "lecture.yaml").read_text(encoding="utf-8"))
    lex = load_lexicon()
    scenes = []
    for s in data["scenes"]:
        if bool(s.get("template")) == bool(s.get("custom")):
            raise ValueError(f"scene {s['id']}: set exactly one of template/custom")
        scenes.append(Scene(
            id=s["id"], title=s.get("title", s["id"]),
            lines=[_line(x, lex) for x in s.get("narration", [])],
            template=s.get("template"), custom=s.get("custom"),
            args=s.get("args", {}) or {},
        ))
    ids = [s.id for s in scenes]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate scene ids")
    return Episode(
        dir=d, id=data["id"], title=data["title"], subtitle=data.get("subtitle", ""),
        source=data.get("source", {}), voice=data.get("voice", {}),
        scenes=scenes, checks=data.get("checks", []) or [], notes=data.get("notes") or {},
    )
