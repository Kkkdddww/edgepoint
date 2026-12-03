"""NarratedScene: a Manim Scene that knows when each narration line starts.

    class MyScene(NarratedScene):
        scene_id = "dos_times_fermi"          # must match lecture.yaml
        def construct(self):
            self.play(Create(axes))           # free animation during line 0
            self.cue(1)                       # wait until line 1 starts speaking
            self.play_until(2, Write(eq))     # stretch animation to end exactly at line 2
            self.finish()                     # hold until scene audio ends

The pipeline exports BANDGAP_TIMINGS (timings.json) and BANDGAP_SCENE (scene id)
and BANDGAP_ARGS (template args as JSON) before calling manim.
"""
from __future__ import annotations

import json
import os

from manim import (DOWN, LEFT, RIGHT, UP, FadeIn, FadeOut, Line, MathTex, Rectangle,
                   Scene, Text, VGroup, config)

THEME = dict(
    bg="#0E1117", fg="#E6E8EE", dim="#8A90A2", accent="#F5B83D",   # amber = Fermi level
    cb="#4EA8FF", vb="#FF6B6B", electron="#4EA8FF", hole="#FF6B6B",
    good="#5BD49A", font="Noto Sans CJK KR",
)
config.background_color = THEME["bg"]


def ko(text: str, size: float = 30, color: str | None = None, weight: str = "NORMAL", **kw) -> Text:
    """Korean/English body text (Pango). Use eq() for math."""
    return Text(text, font=THEME["font"], font_size=size, color=color or THEME["fg"],
                weight=weight, **kw)


def eq(tex: str, size: float = 44, color: str | None = None, **kw) -> MathTex:
    return MathTex(tex, font_size=size, color=color or THEME["fg"], **kw)


class NarratedScene(Scene):
    scene_id: str | None = None

    def setup(self):
        sid = self.scene_id or os.environ.get("BANDGAP_SCENE")
        path = os.environ.get("BANDGAP_TIMINGS")
        self.args = json.loads(os.environ.get("BANDGAP_ARGS", "{}"))
        if path and sid:
            t = json.load(open(path, encoding="utf-8"))[sid]
            self.lines = t["lines"]
            self.total = t["duration"]
        else:  # standalone `manim` preview without the pipeline
            self.lines = [{"start": 2.0 * i, "end": 2.0 * i + 1.8, "text": ""} for i in range(30)]
            self.total = 60.0
        self.add_watermark()

    # ---- timing helpers -------------------------------------------------
    def t_line(self, i: int) -> float:
        return self.lines[i]["start"] if i < len(self.lines) else self.total

    def cue(self, i: int) -> None:
        """Wait until narration line i begins."""
        dt = self.t_line(i) - self.time
        if dt > 1 / config.frame_rate:
            self.wait(dt)

    def play_until(self, i: int, *anims, min_time: float = 0.3, **kw) -> None:
        """Play animations so they end exactly when line i begins."""
        rt = max(min_time, self.t_line(i) - self.time)
        self.play(*anims, run_time=rt, **kw)

    def finish(self) -> None:
        dt = self.total - self.time
        if dt > 1 / config.frame_rate:
            self.wait(dt)

    # ---- chrome ---------------------------------------------------------
    def add_watermark(self):
        mark = Text("BANDGAP", font=THEME["font"], font_size=16, color=THEME["dim"],
                    weight="BOLD").to_corner(UP + RIGHT, buff=0.3)
        self.add(mark)

    def header(self, title: str, kicker: str = "") -> VGroup:
        t = ko(title, 36, weight="BOLD").to_corner(UP + LEFT, buff=0.55)
        bar = Rectangle(width=0.08, height=t.height * 1.1, fill_color=THEME["accent"],
                        fill_opacity=1, stroke_width=0).next_to(t, LEFT, buff=0.18)
        g = VGroup(bar, t)
        if kicker:
            k = ko(kicker, 18, THEME["accent"]).next_to(t, UP, buff=0.12, aligned_edge=LEFT)
            g.add(k)
        return g
