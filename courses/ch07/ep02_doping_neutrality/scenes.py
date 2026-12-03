"""Custom scenes for ch07-ep02 (§7.5–7.8). Class names match `custom:` in lecture.yaml."""
import numpy as np
from manim import (DOWN, LEFT, RIGHT, UP, Axes, Create, DashedLine, Dot, FadeIn, FadeOut,
                   Line, Rectangle, ReplacementTransform, Text, ValueTracker, VGroup, Write,
                   always_redraw, smooth)
from scipy.optimize import brentq
from scipy.special import expit

from bandgap.physics.constants import eg_si, kB_eV, nc_si, ni_si, nv_si
from bandgap.visuals.base import THEME, NarratedScene, eq, ko

EG, KT = 1.12, 0.02585


class DopingTilt(NarratedScene):
    """Pure Si → add P donors → electrons leave donor level, EF climbs toward Ec."""

    def construct(self):
        H = 4.0
        y0 = -2.0
        y = lambda e: y0 + e / EG * H          # e measured from Ev
        x0, x1 = -6.3, -1.3
        cb = Line([x0, y(EG), 0], [x1, y(EG), 0], color=THEME["cb"], stroke_width=5)
        vb = Line([x0, y(0), 0], [x1, y(0), 0], color=THEME["vb"], stroke_width=5)
        labs = VGroup(eq("E_c", 30, THEME["cb"]).next_to(cb, LEFT, buff=0.12),
                      eq("E_v", 30, THEME["vb"]).next_to(vb, LEFT, buff=0.12))
        ef = ValueTracker(EG / 2 - 0.0128)
        fl = always_redraw(lambda: DashedLine([x0, y(ef.get_value()), 0], [x1, y(ef.get_value()), 0],
                                              color=THEME["accent"], stroke_width=4))
        fl_l = always_redraw(lambda: eq("E_F", 30, THEME["accent"]).next_to([x0, y(ef.get_value()), 0], LEFT, buff=0.12))

        nlab = eq(r"n_0=p_0=n_i\approx1.5\times10^{10}", 40).move_to([3.2, 1.6, 0])
        self.add(cb, vb, labs)
        self.play(FadeIn(fl), FadeIn(fl_l), Write(nlab), run_time=1.2)
        dop = VGroup(ko("+ phosphorus", 28, THEME["cb"], weight="BOLD"),
                     eq(r"N_d=10^{16}\ \text{cm}^{-3}", 36, THEME["cb"])).arrange(RIGHT, buff=0.3)
        dop.move_to([3.2, 2.7, 0])
        self.play(FadeIn(dop, shift=DOWN * 0.2), run_time=0.8)

        # donor level + bound electrons
        self.cue(1)
        ed = EG - 0.045
        xs = np.linspace(x0 + 0.35, x1 - 0.35, 8)
        dashes = VGroup(*[Line([x - 0.18, y(ed), 0], [x + 0.18, y(ed), 0], color=THEME["cb"], stroke_width=3)
                          for x in xs])
        ed_l = eq("E_d", 26, THEME["cb"]).next_to(dashes, RIGHT, buff=0.15)
        es = VGroup(*[Dot([x, y(ed) + 0.1, 0], radius=0.07, color=THEME["electron"]) for x in xs])
        self.play(Create(dashes), FadeIn(ed_l), FadeIn(es), run_time=1.0)
        rng = np.random.default_rng(1)
        self.play(*[e.animate.move_to([x + rng.uniform(-0.2, 0.2), y(EG) + 0.25 + rng.uniform(0, 0.5), 0])
                    for e, x in zip(es, xs)], run_time=1.4)
        plus = VGroup(*[ko("+", 22, THEME["cb"]).move_to([x, y(ed) - 0.18, 0]) for x in xs])
        self.play(FadeIn(plus), run_time=0.5)

        # counts
        self.cue(2)
        n_new = eq(r"n_0\approx N_d=10^{16}", 42, THEME["electron"]).move_to([3.2, 1.3, 0])
        p_new = eq(r"p_0=\frac{n_i^2}{n_0}=2.25\times10^{4}", 42, THEME["hole"]).next_to(n_new, DOWN, buff=0.5)
        self.play(ReplacementTransform(nlab, n_new), run_time=1.0)
        self.play(FadeIn(p_new, shift=UP * 0.2), run_time=0.8)

        # EF rises to Ec - 0.206 eV
        self.cue(3)
        self.play(ef.animate.set_value(EG - 0.206), run_time=2.0, rate_func=smooth)
        gap = DashedLine([x1 + 1.05, y(EG), 0], [x1 + 1.05, y(EG - 0.206), 0], color=THEME["dim"])
        gap_l = eq(r"0.206\ \text{eV}", 26, THEME["dim"]).next_to(gap, RIGHT, buff=0.1)
        self.play(FadeIn(gap), FadeIn(gap_l), run_time=0.6)

        # three questions
        self.cue(4)
        qs = VGroup(ko("① donor는 정말 다 ionization될까?", 26),
                    ko("② 전자는 정확히 몇 개?", 26),
                    ko("③ Fermi level은 어디에?", 26)).arrange(DOWN, buff=0.3, aligned_edge=LEFT)
        qs.move_to([3.2, -1.9, 0])
        for q in qs:
            self.play(FadeIn(q, shift=RIGHT * 0.2), run_time=0.5)
        self.finish()


def n_over_nd(T, Nd=1e15, ion=0.045):
    """Electron density / Nd for n-type Si: neutrality with incomplete ionization + Eg(T) (Fig 7.6)."""
    kt = kB_eV * T
    Eg = eg_si(T)
    Nc, Nv = nc_si(T), nv_si(T)

    def f(x):  # x = Ec - EF (eV); return log-ish residual n0 - p0 - Nd+
        n0 = Nc * np.exp(-x / kt)
        p0 = Nv * np.exp(-(Eg - x) / kt)
        ndp = Nd * expit(-((ion - x) / kt + np.log(2)))  # Nd+ = Nd / (1 + 2 e^{(EF-Ed)/kT})
        return n0 - p0 - ndp

    with np.errstate(over="ignore", under="ignore"):
        x = brentq(f, -0.3, Eg + 0.3, xtol=1e-12)
        return Nc * np.exp(-x / kt) / Nd


class FreezeOut(NarratedScene):
    """Fig 7.6: n0/Nd vs T for Nd = 1e15 — freeze-out, extrinsic, intrinsic."""

    def construct(self):
        ax = Axes(x_range=[0, 700, 100], y_range=[0, 2.0, 0.5], x_length=10.5, y_length=5.0, tips=False,
                  axis_config={"color": THEME["dim"], "stroke_width": 2, "font_size": 22},
                  x_axis_config={"numbers_to_include": list(range(0, 701, 100))},
                  y_axis_config={"numbers_to_include": [0, 0.5, 1.0, 1.5, 2.0]})
        ax.move_to(DOWN * 0.2 + RIGHT * 0.3)
        xl = eq("T\\ (\\text{K})", 28, THEME["dim"]).next_to(ax.x_axis, DOWN, buff=0.45)
        yl = eq("n_0/N_d", 30, THEME["dim"]).next_to(ax.y_axis, LEFT, buff=0.3).rotate(np.pi / 2)
        one = DashedLine(ax.c2p(0, 1), ax.c2p(700, 1), color=THEME["dim"], stroke_width=1.5)
        title = VGroup(ko("Si, phosphorus", 24, THEME["dim"]), eq(r"N_d=10^{15}\ \text{cm}^{-3}", 32)).arrange(RIGHT, buff=0.25)
        title.to_corner(UP + LEFT, buff=0.6)
        self.play(Create(ax), FadeIn(xl), FadeIn(yl), FadeIn(one), FadeIn(title), run_time=1.4)

        Ts = np.linspace(15, 700, 400)
        vals = np.array([n_over_nd(T) for T in Ts])
        t_max = Ts[np.argmax(vals > 2.0)] if (vals > 2.0).any() else 700

        def seg(t0, t1):
            m = (Ts >= t0) & (Ts <= min(t1, t_max))
            return ax.plot_line_graph(Ts[m], np.minimum(vals[m], 2.0), add_vertex_dots=False,
                                      line_color=THEME["fg"], stroke_width=4)

        def band(t0, t1, color, label, ly):
            r = Rectangle(width=ax.c2p(t1, 0)[0] - ax.c2p(t0, 0)[0], height=ax.c2p(0, 2)[1] - ax.c2p(0, 0)[1],
                          fill_color=color, fill_opacity=0.10, stroke_width=0)
            r.move_to(ax.c2p((t0 + t1) / 2, 1.0))
            lab = ko(label, 22, color, weight="BOLD").move_to(ax.c2p((t0 + t1) / 2, ly))
            return r, lab

        self.cue(1)
        r1, l1 = band(0, 100, THEME["cb"], "freeze-out", 1.75)
        self.play(FadeIn(r1), FadeIn(l1), Create(seg(15, 100)), run_time=1.6)

        self.cue(2)
        r2, l2 = band(100, 500, THEME["good"], "extrinsic (saturation)", 1.5)
        self.play(FadeIn(r2), FadeIn(l2), Create(seg(100, 500)), run_time=2.0)
        op = ko("← 소자 동작 영역", 20, THEME["good"]).move_to(ax.c2p(300, 1.25))
        self.play(FadeIn(op), run_time=0.5)

        self.cue(3)
        r3, l3 = band(500, 700, THEME["vb"], "intrinsic", 1.75)
        ni_m = (Ts > 300) & (ni_si(Ts) / 1e15 <= 2.0)
        ni_curve = ax.plot_line_graph(Ts[ni_m], ni_si(Ts[ni_m]) / 1e15, add_vertex_dots=False,
                                      line_color=THEME["vb"], stroke_width=3)
        ni_l = eq("n_i/N_d", 26, THEME["vb"]).move_to(ax.c2p(470, 0.55))
        self.play(FadeIn(r3), FadeIn(l3), Create(seg(500, 700)), run_time=1.6)
        self.play(Create(ni_curve), FadeIn(ni_l), run_time=1.0)
        mark = DashedLine(ax.c2p(566, 0), ax.c2p(566, 2), color=THEME["vb"], stroke_width=2)
        mark_l = eq(r"\approx566\ \text{K}", 24, THEME["vb"]).next_to(ax.c2p(566, 0), UP, buff=0.15).shift(LEFT * 0.55)
        self.play(Create(mark), FadeIn(mark_l), run_time=0.6)
        self.finish()


class FermiPosition(NarratedScene):
    """Fig 7.7: EF vs doping (log axis), n-type and p-type, 60 meV/decade."""

    def construct(self):
        eq_top = eq(r"E_c-E_F=kT\ln\frac{N_c}{n_0},\qquad E_F-E_{Fi}=kT\ln\frac{n_0}{n_i}", 38)
        eq_top.to_edge(UP, buff=0.5)
        self.play(Write(eq_top), run_time=1.4)

        ax = Axes(x_range=[14, 19, 1], y_range=[0, 1.12, 0.2], x_length=7.6, y_length=4.8, tips=False,
                  axis_config={"color": THEME["dim"], "stroke_width": 2, "include_ticks": True})
        ax.move_to(DOWN * 0.55 + LEFT * 2.0)
        xt = VGroup(*[eq(f"10^{{{k}}}", 24, THEME["dim"]).next_to(ax.c2p(k, 0), DOWN, buff=0.15) for k in range(14, 20)])
        xl = ko("doping 농도 (cm⁻³)", 20, THEME["dim"]).next_to(xt, DOWN, buff=0.15)
        yl = eq("E-E_v\\ (\\text{eV})", 26, THEME["dim"]).next_to(ax.y_axis, LEFT, buff=0.2).rotate(np.pi / 2)
        ec = Line(ax.c2p(14, EG), ax.c2p(19, EG), color=THEME["cb"], stroke_width=4)
        ev = Line(ax.c2p(14, 0), ax.c2p(19, 0), color=THEME["vb"], stroke_width=4)
        efi_e = EG / 2 + 0.5 * KT * np.log(1.04 / 2.8)
        efi = DashedLine(ax.c2p(14, efi_e), ax.c2p(19, efi_e), color=THEME["dim"], stroke_width=1.5)
        bl = VGroup(eq("E_c", 26, THEME["cb"]).next_to(ec, RIGHT, buff=0.1),
                    eq("E_v", 26, THEME["vb"]).next_to(ev, RIGHT, buff=0.1),
                    eq("E_{Fi}", 24, THEME["dim"]).next_to(efi, RIGHT, buff=0.1))
        self.cue(1)
        self.play(Create(ax), FadeIn(xt), FadeIn(xl), FadeIn(yl), Create(ec), Create(ev), FadeIn(efi), FadeIn(bl),
                  run_time=1.2)
        ln = lambda k: k * np.log(10)
        n_line = ax.plot(lambda k: EG - KT * (np.log(2.8e19) - ln(k)), x_range=[14, 19], color=THEME["cb"], stroke_width=4)
        p_line = ax.plot(lambda k: KT * (np.log(1.04e19) - ln(k)), x_range=[14, 19], color=THEME["vb"], stroke_width=3)
        p_line = DashedLine(p_line.get_start(), p_line.get_end(), color=THEME["vb"], stroke_width=3)
        nl = ko("n-type", 20, THEME["cb"]).next_to(ax.c2p(14.4, EG - KT * (np.log(2.8e19) - ln(14.4))), DOWN, buff=0.15)
        pl = ko("p-type", 20, THEME["vb"]).next_to(ax.c2p(14.4, KT * (np.log(1.04e19) - ln(14.4))), UP, buff=0.15)
        self.play(Create(n_line), FadeIn(nl), run_time=1.4)
        self.play(Create(p_line), FadeIn(pl), run_time=1.2)

        # 60 meV staircase on the n-type line
        self.cue(2)
        stairs = VGroup()
        for k in range(14, 18):
            e0 = EG - KT * (np.log(2.8e19) - ln(k))
            e1 = EG - KT * (np.log(2.8e19) - ln(k + 1))
            stairs.add(Line(ax.c2p(k, e0), ax.c2p(k + 1, e0), color=THEME["accent"], stroke_width=3),
                       Line(ax.c2p(k + 1, e0), ax.c2p(k + 1, e1), color=THEME["accent"], stroke_width=3))
        rule = ko("10배마다 ≈ 60 meV", 24, THEME["accent"], weight="BOLD").next_to(ax, RIGHT, buff=1.0).shift(UP * 1.2)
        self.play(Create(stairs), FadeIn(rule), run_time=1.6)

        # example Nd = 1e16
        self.cue(3)
        e16 = EG - KT * (np.log(2.8e19) - ln(16))
        d = Dot(ax.c2p(16, e16), color=THEME["fg"], radius=0.08)
        b1 = DashedLine(ax.c2p(16, e16), ax.c2p(16, EG), color=THEME["fg"], stroke_width=2)
        ex = VGroup(eq(r"N_d=10^{16}", 30),
                    eq(r"E_c-E_F=0.206\ \text{eV}", 30, THEME["cb"]),
                    eq(r"E_F-E_{Fi}=0.347\ \text{eV}", 30, THEME["accent"])).arrange(DOWN, buff=0.2, aligned_edge=LEFT)
        ex.next_to(rule, DOWN, buff=0.6, aligned_edge=LEFT)
        self.play(FadeIn(d, scale=2), Create(b1), FadeIn(ex), run_time=1.2)

        # degenerate limit
        self.cue(4)
        k_deg = np.log10(2.8e19 * np.exp(-3))
        deg = Rectangle(width=ax.c2p(19, 0)[0] - ax.c2p(k_deg, 0)[0], height=ax.c2p(0, 1.12)[1] - ax.c2p(0, 0)[1],
                        fill_color=THEME["vb"], fill_opacity=0.12, stroke_width=0)
        deg.move_to(ax.c2p((k_deg + 19) / 2, 0.56))
        dl = ko("degenerate", 20, THEME["vb"]).move_to(ax.c2p((k_deg + 19) / 2, 0.56))
        self.play(FadeIn(deg), FadeIn(dl), run_time=0.8)
        self.finish()
