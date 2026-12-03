"""Template scenes driven entirely by lecture.yaml `args`. No Python needed per episode.

Every element that should appear "when the narrator says it" takes an `at:` line index.
"""
from __future__ import annotations

from manim import (DOWN, LEFT, RIGHT, UP, UL, Create, FadeIn, FadeOut, GrowFromEdge,
                   Indicate, LaggedStart, Line, ReplacementTransform, RoundedRectangle,
                   SurroundingRectangle, VGroup, Write, config)

from bandgap.visuals.base import THEME, NarratedScene, eq, ko


class TitleCard(NarratedScene):
    """args: kicker, title, subtitle, source"""

    def construct(self):
        a = self.args
        kicker = ko(a.get("kicker", ""), 24, THEME["accent"], weight="BOLD")
        title = ko(a["title"], 60, weight="BOLD")
        sub = ko(a.get("subtitle", ""), 28, THEME["dim"])
        g = VGroup(kicker, title, sub).arrange(DOWN, buff=0.35, aligned_edge=LEFT)
        g.to_edge(LEFT, buff=1.2)
        rule = Line(LEFT, RIGHT, color=THEME["accent"], stroke_width=4)
        rule.width = g.width * 0.35
        rule.next_to(g, DOWN, buff=0.4, aligned_edge=LEFT)
        src = ko(a.get("source", ""), 18, THEME["dim"]).to_corner(DOWN + LEFT, buff=0.6)
        self.play(FadeIn(kicker, shift=UP * 0.2), run_time=0.5)
        self.play(Write(title), run_time=1.2)
        self.play(FadeIn(sub), GrowFromEdge(rule, LEFT), FadeIn(src), run_time=0.8)
        self.finish()


class KeyPoints(NarratedScene):
    """args: header, kicker, points: [{at, text, tex?}]"""

    def construct(self):
        a = self.args
        self.add(self.header(a["header"], a.get("kicker", "")))
        items = []
        for p in a["points"]:
            row = VGroup(ko("•", 30, THEME["accent"]), ko(p["text"], 30))
            if p.get("tex"):
                row.add(eq(p["tex"], 38, THEME["accent"]))
            row.arrange(RIGHT, buff=0.25)
            items.append((p.get("at", 0), row))
        col = VGroup(*[r for _, r in items]).arrange(DOWN, buff=0.5, aligned_edge=LEFT)
        if col.width > config.frame_width - 2:
            col.scale_to_fit_width(config.frame_width - 2)
        col.next_to(self.header(a["header"]), DOWN, buff=0.8).to_edge(LEFT, buff=1.0)
        for at, row in items:
            self.cue(at)
            self.play(FadeIn(row, shift=RIGHT * 0.3), run_time=0.6)
        self.finish()


class EquationCard(NarratedScene):
    """A derivation told in steps.
    args: header, kicker, steps: [{at, tex, note?, highlight?}], box_last: bool
    Each step replaces the previous equation; notes accumulate underneath.
    """

    def construct(self):
        a = self.args
        hdr = self.header(a["header"], a.get("kicker", ""))
        self.add(hdr)
        cur = None
        note = None
        for st in a["steps"]:
            self.cue(st.get("at", 0))
            new = eq(st["tex"], st.get("size", 54)).move_to(UP * 0.4)
            if new.width > config.frame_width - 1.5:
                new.scale_to_fit_width(config.frame_width - 1.5)
            anims = [Write(new) if cur is None else ReplacementTransform(cur, new)]
            nn = None
            if st.get("note"):
                nn = ko(st["note"], 28, THEME["dim"]).next_to(new, DOWN, buff=0.7)
                anims.append(FadeIn(nn, shift=UP * 0.2) if note is None
                             else ReplacementTransform(note, nn))
            elif note is not None:
                anims.append(FadeOut(note))
            self.play(*anims, run_time=1.0)
            cur, note = new, nn
        if a.get("box_last") and cur is not None:
            box = SurroundingRectangle(cur, color=THEME["accent"], buff=0.25, corner_radius=0.1)
            self.play(Create(box), run_time=0.6)
        self.finish()


class QnA(NarratedScene):
    """args: question, answer, at_answer"""

    def construct(self):
        a = self.args
        self.add(self.header("Q & A · 여기서 드는 의문"))
        q = VGroup(ko("Q.", 40, THEME["accent"], weight="BOLD"),
                   ko(a["question"], 32)).arrange(RIGHT, buff=0.3, aligned_edge=UP)
        ans = VGroup(ko("A.", 40, THEME["good"], weight="BOLD"),
                     ko(a["answer"], 28, line_spacing=1.0)).arrange(RIGHT, buff=0.3, aligned_edge=UP)
        g = VGroup(q, ans).arrange(DOWN, buff=0.8, aligned_edge=LEFT).to_edge(LEFT, buff=1.0)
        if g.width > config.frame_width - 2:
            g.scale_to_fit_width(config.frame_width - 2)
        self.play(FadeIn(q, shift=RIGHT * 0.3), run_time=0.7)
        self.cue(a.get("at_answer", 1))
        self.play(FadeIn(ans, shift=RIGHT * 0.3), run_time=0.7)
        self.finish()


class Summary(NarratedScene):
    """args: items: [{at, tex, gloss}], next: str"""

    def construct(self):
        a = self.args
        self.add(self.header("핵심 식, 우리말로", "SUMMARY"))
        rows = []
        for it in a["items"]:
            r = VGroup(eq(it["tex"], 40), ko(it["gloss"], 24, THEME["dim"]))
            rows.append((it.get("at", 0), r))
        tex_col_w = max(r[0].width for _, r in rows)
        for _, r in rows:
            r[1].next_to(r[0], RIGHT, buff=0.6 + tex_col_w - r[0].width)
        col = VGroup(*[r for _, r in rows]).arrange(DOWN, buff=0.55, aligned_edge=LEFT)
        col.move_to(DOWN * 0.1)
        if col.width > config.frame_width - 1.5:
            col.scale_to_fit_width(config.frame_width - 1.5)
        for at, r in rows:
            self.cue(at)
            self.play(FadeIn(r, shift=UP * 0.2), run_time=0.6)
        if a.get("next"):
            self.cue(a.get("at_next", len(self.lines) - 1))
            nx = ko("다음 ▸ " + a["next"], 24, THEME["accent"]).to_corner(DOWN + RIGHT, buff=0.6)
            self.play(FadeIn(nx), run_time=0.5)
        self.finish()


class WhyItMatters(NarratedScene):
    """'이 장을 왜 알아야 하나' — question chip on the left, answer card on the right.
    args: header, kicker, rows: [{at, q, a}], chain: [str, ...] (curriculum path, shown last), at_chain
    """

    def construct(self):
        a = self.args
        hdr = self.header(a.get("header", "왜 중요한가"), a.get("kicker", "WHY IT MATTERS"))
        self.add(hdr)
        rows = []
        CHIP_L, CHIP_W, CARD_L, CARD_W = -6.5, 4.0, -2.0, 8.6   # fixed two-column layout
        for r in a["rows"]:
            chip_t = ko(r["q"], 20, THEME["dim"])
            if chip_t.width > CHIP_W - 0.4:
                chip_t.scale_to_fit_width(CHIP_W - 0.4)
            chip = VGroup(RoundedRectangle(width=chip_t.width + 0.4, height=chip_t.height + 0.3,
                                           corner_radius=0.12, fill_color="#1C212B", fill_opacity=1,
                                           stroke_width=0), chip_t)
            card_t = ko(r["a"], 23, line_spacing=0.9)
            if card_t.width > CARD_W - 0.6:
                card_t.scale_to_fit_width(CARD_W - 0.6)
            box = RoundedRectangle(width=CARD_W, height=card_t.height + 0.45, corner_radius=0.15,
                                   fill_color="#171C25", fill_opacity=1,
                                   stroke_color=THEME["accent"], stroke_width=1.2)
            card_t.move_to(box).align_to(box, LEFT).shift(RIGHT * 0.3)
            card = VGroup(box, card_t)
            rows.append((r.get("at", 0), chip, card))
        col_cards = VGroup(*[c for _, _, c in rows]).arrange(DOWN, buff=0.35)
        col_cards.move_to([CARD_L + CARD_W / 2, -0.15, 0])
        for _, chip, card in rows:
            chip.move_to([CHIP_L + chip.width / 2, card.get_center()[1], 0])
        col_chips = VGroup(*[c for _, c, _ in rows])
        for at, chip, card in rows:
            self.cue(at)
            self.play(FadeIn(chip, shift=RIGHT * 0.2), FadeIn(card, shift=LEFT * 0.2), run_time=0.7)
        if a.get("chain"):
            self.cue(a.get("at_chain", len(self.lines) - 1))
            items = [ko(c, 20, THEME["accent"] if i == 0 else THEME["dim"], weight="BOLD" if i == 0 else "NORMAL")
                     for i, c in enumerate(a["chain"])]
            chain = VGroup()
            for i, it in enumerate(items):
                if i:
                    chain.add(ko("→", 20, THEME["dim"]))
                chain.add(it)
            chain.arrange(RIGHT, buff=0.2).to_edge(DOWN, buff=0.35)
            if chain.width > 13:
                chain.scale_to_fit_width(13)
            self.play(VGroup(col_chips, col_cards).animate.shift(UP * 0.25),
                      FadeIn(chain, shift=UP * 0.2), run_time=0.7)
        self.finish()
