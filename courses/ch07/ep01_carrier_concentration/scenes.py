"""Custom scenes for ch07-ep01. Each class name matches `custom:` in lecture.yaml.
Line indices passed to cue()/play_until() refer to that scene's narration list."""
import numpy as np
from manim import (DOWN, LEFT, ORIGIN, RIGHT, UP, Arrow, Brace, Create, DashedLine, Dot,
                   FadeIn, FadeOut, GrowFromEdge, Indicate, Line, Polygon, Rectangle,
                   ReplacementTransform, Transform, ValueTracker, VGroup, VMobject, Write,
                   always_redraw, linear, smooth)

from bandgap.visuals.base import THEME, NarratedScene, eq, ko
from bandgap.visuals.components import electrons_cloud, energy_axes, fermi_dirac

KT = 1.0               # energy unit = kT
EF, EC, EV = 0.0, 3.0, -9.0   # Ec − EF = 3kT, Eg = 12kT (교재 Fig 7.5 과 동일한 축소)


class Hook(NarratedScene):
    def construct(self):
        # lattice of "atoms" on the left
        atoms = VGroup(*[Dot([x * 0.42 - 5.4, y * 0.42 - 1.6, 0], radius=0.06, color=THEME["dim"])
                         for x in range(10) for y in range(10)])
        box = Rectangle(width=4.4, height=4.4, color=THEME["dim"]).move_to(atoms)
        lab = ko("Si  1 cm³", 26, THEME["dim"]).next_to(box, UP)
        n_atoms = eq(r"\sim 5\times10^{22}\ \text{atoms}", 46).move_to(RIGHT * 2.8 + UP * 1.4)
        self.play(FadeIn(box), FadeIn(lab), FadeIn(atoms, lag_ratio=0.01), run_time=1.5)
        self.play(Write(n_atoms), run_time=1.0)

        self.cue(1)
        free = Dot(atoms[57].get_center(), radius=0.11, color=THEME["electron"])
        n_e = eq(r"\sim 10^{10}\ \text{electrons in CB}", 46, THEME["electron"]).next_to(n_atoms, DOWN, buff=0.6)
        self.play(atoms.animate.set_opacity(0.25), FadeIn(free, scale=2), run_time=0.8)
        self.play(Write(n_e), run_time=1.0)

        self.cue(2)
        ratio = eq(r"\frac{10^{10}}{5\times10^{22}}\approx 2\times10^{-13}", 44, THEME["accent"]).next_to(n_e, DOWN, buff=0.6)
        self.play(FadeIn(ratio, shift=UP * 0.2), run_time=0.8)

        self.cue(3)
        self.play(FadeOut(VGroup(atoms, box, lab, free, n_atoms, n_e, ratio)), run_time=0.6)
        ans = VGroup(ko("앉을 수 있는 자리의 수", 40, THEME["cb"], weight="BOLD"),
                     ko("×", 44, THEME["fg"]),
                     ko("그 자리가 차 있을 확률", 40, THEME["accent"], weight="BOLD")).arrange(RIGHT, buff=0.35)
        formula = eq(r"n(E)=g_c(E)\,f_F(E)", 56).next_to(ans, DOWN, buff=0.8)
        self.play(FadeIn(ans[0], shift=UP * 0.2), run_time=0.6)
        self.play(FadeIn(ans[1]), FadeIn(ans[2], shift=UP * 0.2), run_time=0.6)
        self.play(Write(formula), run_time=1.0)
        self.finish()


def _curve(ax, xs_of_e, e_lo, e_hi, color, n=200, width=3):
    es = np.linspace(e_lo, e_hi, n)
    pts = [ax.c2p(xs_of_e(e), e) for e in es]
    m = VMobject(color=color, stroke_width=width)
    m.set_points_smoothly(pts)
    return m


def _area(ax, xs_of_e, e_lo, e_hi, color, n=200, opacity=0.45):
    es = np.linspace(e_lo, e_hi, n)
    pts = [ax.c2p(0, e_lo)] + [ax.c2p(xs_of_e(e), e) for e in es] + [ax.c2p(0, e_hi)]
    return Polygon(*pts, stroke_width=0, fill_color=color, fill_opacity=opacity)


class DosTimesFermi(NarratedScene):
    """Recreates textbook Fig. 7.5 panel by panel, in sync with narration."""

    def construct(self):
        yr = [-12, 8, 2]
        kw = dict(y_range=yr, x_len=2.8, y_len=5.4)
        ax_a, la = energy_axes([0, 3.2, 1], y_label="E", **kw)
        ax_b, lb = energy_axes([0, 1.15, 0.5], y_label="E", **kw)
        ax_c, lc = energy_axes([0, 2.6, 1], y_label="E", **kw)
        panels = VGroup(VGroup(ax_a, la), VGroup(ax_b, lb), VGroup(ax_c, lc)).arrange(RIGHT, buff=1.3)
        panels.move_to(UP * 0.15)
        titles = VGroup(eq(r"g(E)", 34), eq(r"f_F(E)", 34, THEME["accent"]),
                        eq(r"n(E)=g_c f_F", 34, THEME["cb"]))
        for t, p in zip(titles, panels):
            t.next_to(p, DOWN, buff=0.2)

        def hlines(ax):
            g = VGroup()
            for e, c, lab in [(EC, THEME["cb"], "E_c"), (EV, THEME["vb"], "E_v"), (EF, THEME["accent"], "E_F")]:
                ln = DashedLine(ax.c2p(0, e), ax.c2p(ax.x_range[1], e), color=c, stroke_width=2,
                                dash_length=0.08)
                g.add(ln, eq(lab, 24, c).next_to(ln, LEFT, buff=0.08).shift(LEFT * 0.25))
            return g

        # (a) density of states
        gc = lambda e: 0.75 * np.sqrt(max(e - EC, 0))
        gv = lambda e: 0.75 * np.sqrt(max(EV - e, 0))
        ca = _curve(ax_a, gc, EC, 8, THEME["cb"])
        va = _curve(ax_a, gv, -12, EV, THEME["vb"])
        self.play(Create(ax_a), FadeIn(la), FadeIn(hlines(ax_a)), run_time=1.0)
        self.play(Create(ca), Create(va), FadeIn(titles[0]), run_time=1.6)

        # (b) Fermi–Dirac
        self.cue(1)
        fb = _curve(ax_b, lambda e: fermi_dirac(e, EF, KT), -12, 8, THEME["accent"])
        hb = _curve(ax_b, lambda e: 1 - fermi_dirac(e, EF, KT), -12, 8, THEME["vb"], width=2)
        hb.set_stroke(opacity=0.6)
        half = DashedLine(ax_b.c2p(0.5, -12), ax_b.c2p(0.5, 8), color=THEME["dim"], stroke_width=1.5)
        half_l = eq(r"\tfrac12", 26, THEME["dim"]).next_to(ax_b.c2p(0.5, 8), UP, buff=0.1)
        self.play(Create(ax_b), FadeIn(lb), FadeIn(hlines(ax_b)), run_time=0.8)
        self.play(Create(fb), FadeIn(titles[1]), run_time=1.4)
        self.play(FadeIn(half), FadeIn(half_l), Indicate(Dot(ax_b.c2p(0.5, EF), color=THEME["accent"])), run_time=0.8)

        # (c) product
        self.cue(2)
        S = 2.3 / (np.sqrt(0.5) * np.exp(-3.5))       # scale so the electron peak fills the panel
        ne = lambda e: S * 0.75 * np.sqrt(max(e - EC, 0)) * fermi_dirac(e, EF, KT) / 0.75
        cc = _curve(ax_c, ne, EC, 8, THEME["cb"])
        self.play(Create(ax_c), FadeIn(lc), FadeIn(hlines(ax_c)), run_time=0.8)
        self.play(Create(cc), FadeIn(titles[2]), run_time=1.4)

        self.cue(3)
        area = _area(ax_c, ne, EC, 8, THEME["cb"])
        n0 = eq(r"n_0", 38, THEME["cb"]).move_to(ax_c.c2p(1.6, 5.2))
        peak = Arrow(ax_c.c2p(2.5, EC + 0.5), ax_c.c2p(2.32, EC + 0.5), buff=0, color=THEME["fg"],
                     stroke_width=3, max_tip_length_to_length_ratio=0.5)
        peak_l = eq(r"\text{peak}: E_c+\tfrac{kT}{2}", 24).next_to(ax_c.c2p(1.2, EC), DOWN, buff=0.35)
        self.play(FadeIn(area), Write(n0), run_time=1.0)
        self.play(FadeIn(peak), FadeIn(peak_l), run_time=0.6)

        self.cue(4)
        self.play(Create(hb), run_time=0.8)
        ph = lambda e: 60 * S * np.sqrt(max(EV - e, 0)) * (1 - fermi_dirac(e, EF, KT))
        cp = _curve(ax_c, ph, -12, EV, THEME["vb"])
        ap = _area(ax_c, ph, -12, EV, THEME["vb"])
        p0 = VGroup(eq(r"p_0", 34, THEME["vb"]), ko("(×60)", 20, THEME["vb"])).arrange(RIGHT, buff=0.1)
        p0.move_to(ax_c.c2p(1.4, -10.5))
        self.play(Create(cp), FadeIn(ap), FadeIn(p0), run_time=1.2)
        self.finish()


class EffectiveLevel(NarratedScene):
    """The n(E) hump collapses into one level at Ec holding Nc states."""

    def construct(self):
        ax, labs = energy_axes([0, 3, 1], [-1, 8, 2], 4.5, 5.5, y_label="E")
        ax.to_edge(LEFT, buff=1.2).shift(DOWN * 0.3)
        S = 2.6 / (np.sqrt(0.5) * np.exp(-0.5))
        g = lambda e: S * np.sqrt(max(e - EC, 0)) * np.exp(-(e - EC))
        hump = _area(ax, g, EC, 8, THEME["cb"], opacity=0.5)
        edge = _curve(ax, g, EC, 8, THEME["cb"])
        ec = Line(ax.c2p(0, EC), ax.c2p(3, EC), color=THEME["cb"], stroke_width=3)
        ec_l = eq("E_c", 30, THEME["cb"]).next_to(ec, LEFT, buff=0.15).shift(LEFT * 0.2)
        ef = DashedLine(ax.c2p(0, EF), ax.c2p(3, EF), color=THEME["accent"])
        ef_l = eq("E_F", 30, THEME["accent"]).next_to(ef, LEFT, buff=0.15).shift(LEFT * 0.2)
        self.add(ax, labs, ec, ec_l, ef, ef_l)
        self.play(FadeIn(hump), Create(edge), run_time=1.2)

        self.cue(1)
        level = Rectangle(width=ax.c2p(2.6, 0)[0] - ax.c2p(0, 0)[0], height=0.16,
                          fill_color=THEME["cb"], fill_opacity=0.9, stroke_width=0)
        level.move_to(ax.c2p(1.3, EC), aligned_edge=ORIGIN)
        nc = eq(r"N_c\ \text{states}", 36, THEME["cb"]).next_to(level, UP, buff=0.25)
        self.play(ReplacementTransform(VGroup(hump, edge), level), run_time=1.6)
        self.play(FadeIn(nc, shift=DOWN * 0.2), run_time=0.6)

        self.cue(2)
        br = Brace(VGroup(ec, ef), RIGHT, color=THEME["dim"]).shift(RIGHT * 0.1)
        prob = eq(r"\times\ e^{-(E_c-E_F)/kT}", 40, THEME["accent"]).next_to(br, RIGHT, buff=0.2)
        self.play(FadeIn(br), Write(prob), run_time=1.2)
        res = eq(r"n_0=N_c\,e^{-(E_c-E_F)/kT}", 50).to_edge(RIGHT, buff=0.9).shift(UP * 2.2)
        self.play(FadeIn(res, shift=LEFT * 0.2), run_time=0.8)

        self.cue(3)
        val = eq(r"N_c(\text{Si},300\,\text{K})=2.8\times10^{19}\ \text{cm}^{-3}", 38).next_to(res, DOWN, buff=0.7)
        val.align_to(res, RIGHT)
        self.play(Write(val), run_time=1.2)
        self.finish()


class MassAction(NarratedScene):
    """Move EF with a tracker; log-scale bars for n0 and p0 show the seesaw, product fixed."""

    def construct(self):
        LOG_NI = 10.0                 # log10 ni ≈ 10 (Si, 300 K)
        VT = 0.02585                  # kT in eV
        EGAP = 1.12
        ef = ValueTracker(0.0)        # EF − EFi in eV

        # band diagram (left)
        H = 4.6                       # screen height for Eg
        y0 = -0.4
        to_y = lambda e: y0 + e / EGAP * H   # e measured from midgap
        x0, x1 = -6.2, -2.2
        cb = Line([x0, to_y(EGAP / 2), 0], [x1, to_y(EGAP / 2), 0], color=THEME["cb"], stroke_width=5)
        vb = Line([x0, to_y(-EGAP / 2), 0], [x1, to_y(-EGAP / 2), 0], color=THEME["vb"], stroke_width=5)
        efi = DashedLine([x0, to_y(0), 0], [x1, to_y(0), 0], color=THEME["dim"], stroke_width=1.5)
        efi_l = eq("E_{Fi}", 24, THEME["dim"]).next_to(efi, LEFT, buff=0.1)
        cb_l = eq("E_c", 28, THEME["cb"]).next_to(cb, LEFT, buff=0.1)
        vb_l = eq("E_v", 28, THEME["vb"]).next_to(vb, LEFT, buff=0.1)
        fl = always_redraw(lambda: DashedLine([x0, to_y(ef.get_value()), 0], [x1, to_y(ef.get_value()), 0],
                                              color=THEME["accent"], stroke_width=4))
        fl_l = always_redraw(lambda: eq("E_F", 28, THEME["accent"]).move_to([x1 + 0.4, to_y(ef.get_value()), 0]))

        # log bars (right)
        base = -2.6
        unit = 0.21                   # screen units per decade
        ln_n = lambda: LOG_NI + ef.get_value() / (VT * np.log(10))
        ln_p = lambda: LOG_NI - ef.get_value() / (VT * np.log(10))

        def bar(xc, val_fn, color):
            return always_redraw(lambda: Rectangle(width=1.0, height=max(val_fn(), 0.01) * unit,
                                                   fill_color=color, fill_opacity=0.85, stroke_width=0)
                                 .move_to([xc, base, 0], aligned_edge=DOWN))

        bn, bp = bar(1.0, ln_n, THEME["electron"]), bar(3.0, ln_p, THEME["hole"])

        def bar_label(xc, fn, sym, color):
            return always_redraw(lambda: eq(fr"{sym}\approx10^{{{fn():.0f}}}", 30, color)
                                 .move_to([xc, base + max(fn(), 0) * unit + 0.35, 0]))

        ln_lab = bar_label(1.0, ln_n, "n_0", THEME["electron"])
        lp_lab = bar_label(3.0, ln_p, "p_0", THEME["hole"])
        floor = Line([0.2, base, 0], [3.8, base, 0], color=THEME["dim"])
        axis_note = ko("log₁₀ 농도 (cm⁻³)", 18, THEME["dim"]).next_to(floor, DOWN, buff=0.15)

        top = eq(r"p_0=N_v\,e^{-(E_F-E_v)/kT}", 40).to_edge(UP, buff=0.9).shift(RIGHT * 2.0)
        self.add(cb, vb, cb_l, vb_l, efi, efi_l)
        self.play(FadeIn(fl), FadeIn(fl_l), Write(top), run_time=1.2)
        self.play(FadeIn(floor), FadeIn(axis_note), FadeIn(bn), FadeIn(bp),
                  FadeIn(ln_lab), FadeIn(lp_lab), run_time=0.8)

        self.cue(1)
        prod = eq(r"n_0p_0=N_cN_v\,e^{-E_g/kT}=n_i^2", 40, THEME["accent"]).move_to(top)
        self.play(ReplacementTransform(top, prod), run_time=1.2)

        self.cue(2)
        self.play_until(3, ef.animate.set_value(0.33), rate_func=smooth)

        self.cue(3)
        self.play(ef.animate.set_value(-0.33), run_time=2.4, rate_func=smooth)
        const = ko("두 막대 높이의 합 = 일정 (log n₀ + log p₀ = 2 log nᵢ)", 22, THEME["accent"])
        const.next_to(prod, DOWN, buff=0.3)
        self.play(FadeIn(const), run_time=0.6)

        self.cue(4)
        self.play(ef.animate.set_value(0.0), run_time=1.0)
        step = VT * np.log(10)
        marks = VGroup()
        for k in range(1, 4):
            y = to_y(k * step)
            marks.add(Line([x1 + 0.05, y, 0], [x1 + 0.25, y, 0], color=THEME["accent"], stroke_width=3))
        rule = ko("눈금 1칸 ≈ 60 meV = 농도 10배", 22, THEME["accent"])
        rule.move_to([(x0 + x1) / 2, to_y(-EGAP / 2) - 0.55, 0])
        self.play(FadeIn(marks), FadeIn(rule), run_time=0.6)
        for k in range(1, 4):
            self.play(ef.animate.set_value(k * step), run_time=0.7, rate_func=smooth)
        self.finish()
