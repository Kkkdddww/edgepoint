"""Reusable physics visuals. Keep these generic; episode-specific scenes compose them."""
from __future__ import annotations

import numpy as np
from manim import (DOWN, LEFT, RIGHT, UP, Axes, DashedLine, Dot, Line, VGroup,
                   ValueTracker, always_redraw)

from .base import THEME, eq, ko


def band_diagram(width=5.0, ec=1.4, ev=-1.4, ef=0.0, labels=True) -> VGroup:
    """Flat-band E vs x: Ec, Ev, EF (dashed amber)."""
    cb = Line([-width / 2, ec, 0], [width / 2, ec, 0], color=THEME["cb"], stroke_width=5)
    vb = Line([-width / 2, ev, 0], [width / 2, ev, 0], color=THEME["vb"], stroke_width=5)
    fl = DashedLine([-width / 2, ef, 0], [width / 2, ef, 0], color=THEME["accent"], stroke_width=3)
    g = VGroup(cb, vb, fl)
    if labels:
        g.add(eq("E_c", 34, THEME["cb"]).next_to(cb, RIGHT),
              eq("E_v", 34, THEME["vb"]).next_to(vb, RIGHT),
              eq("E_F", 34, THEME["accent"]).next_to(fl, RIGHT))
    return g


def fermi_dirac(x, ef, kt):
    return 1.0 / (1.0 + np.exp((x - ef) / kt))


def energy_axes(x_range, y_range, x_len, y_len, x_label="", y_label="E"):
    """Axes with ENERGY ON THE VERTICAL axis (textbook convention for band pictures)."""
    ax = Axes(x_range=x_range, y_range=y_range, x_length=x_len, y_length=y_len,
              tips=False, axis_config={"color": THEME["dim"], "stroke_width": 2,
                                       "include_ticks": False})
    labs = VGroup()
    if y_label:
        labs.add(eq(y_label, 30, THEME["dim"]).next_to(ax.y_axis, UP, buff=0.1))
    if x_label:
        labs.add(eq(x_label, 28, THEME["dim"]).next_to(ax.x_axis, RIGHT, buff=0.1))
    return ax, labs


def electrons_cloud(n: int, x0: float, x1: float, y0: float, y1: float, color, seed=0, r=0.05):
    rng = np.random.default_rng(seed)
    return VGroup(*[Dot([rng.uniform(x0, x1), rng.uniform(y0, y1), 0], radius=r, color=color)
                    for _ in range(n)])
