"""Exact rally-level probability engine for volleyball (rally-point scoring).

Model
-----
Each rally is won independently. The probability depends only on who serves:

    P(A wins rally | A serves) = sigmoid(d - k)
    P(A wins rally | B serves) = sigmoid(d + k)

``d`` is team A's rally edge (0 = evenly matched) and ``k`` is the league-wide
receiving advantage, ``k = logit(sideout rate)``. Under rally-point scoring
the rally winner serves next.

From these two numbers the engine computes, exactly (no simulation):
set score distribution, match set-score distribution (3:0 ... 0:3),
total-points distribution, and derived market probabilities.

References: Ferrante & Fonseca (2014), JQAS 10(2).
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from functools import lru_cache

# Scores beyond this many points in one set are treated as unreachable.
# Reaching 50 points in a 25-point set has probability far below 1e-12.
_SET_CAP = 50


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


def logit(p: float) -> float:
    return math.log(p / (1.0 - p))


@dataclass(frozen=True)
class RallyProbs:
    """Probability that team A wins a rally, split by server."""

    a_serving: float
    b_serving: float

    @classmethod
    def from_edge(cls, d: float, sideout_rate: float = 0.60) -> "RallyProbs":
        k = logit(sideout_rate)
        return cls(a_serving=sigmoid(d - k), b_serving=sigmoid(d + k))


@lru_cache(maxsize=4096)
def set_score_distribution(
    p_a_serving: float, p_b_serving: float, target: int, a_serves_first: bool
) -> dict[tuple[int, int], float]:
    """Probability of each final set score (a_points, b_points).

    Win by two once both teams reach ``target - 1``.
    """
    # state probabilities keyed by (a, b, a_serving)
    frontier: dict[tuple[int, int, bool], float] = {(0, 0, a_serves_first): 1.0}
    finals: dict[tuple[int, int], float] = {}
    for _ in range(2 * _SET_CAP):
        nxt: dict[tuple[int, int, bool], float] = {}
        for (a, b, a_srv), pr in frontier.items():
            p_a = p_a_serving if a_srv else p_b_serving
            for (na, nb, srv), q in (((a + 1, b, True), p_a), ((a, b + 1, False), 1.0 - p_a)):
                mass = pr * q
                if _is_set_over(na, nb, target):
                    finals[(na, nb)] = finals.get((na, nb), 0.0) + mass
                elif max(na, nb) < _SET_CAP:
                    key = (na, nb, srv)
                    nxt[key] = nxt.get(key, 0.0) + mass
        frontier = nxt
        if not frontier:
            break
    # Deuce chains longer than the cap carry ~1e-9 of mass; renormalise it away.
    total = sum(finals.values())
    return {k: v / total for k, v in finals.items()}


def _is_set_over(a: int, b: int, target: int) -> bool:
    return max(a, b) >= target and abs(a - b) >= 2


def set_win_prob(p_a_serving: float, p_b_serving: float, target: int, a_serves_first: bool) -> float:
    dist = set_score_distribution(p_a_serving, p_b_serving, target, a_serves_first)
    return sum(p for (a, b), p in dist.items() if a > b)


@dataclass
class MatchDistribution:
    """Full outcome distribution of a best-of-five match from team A's view."""

    set_scores: dict[tuple[int, int], float]  # (sets_a, sets_b) -> prob
    total_points: dict[int, float]  # total points in match -> prob
    point_diff: dict[int, float]  # A points - B points over the match -> prob

    @property
    def p_a_wins(self) -> float:
        return sum(p for (sa, sb), p in self.set_scores.items() if sa > sb)

    def p_set_handicap(self, line: float) -> float:
        """P(sets_a - sets_b + line > 0). Example: line=-1.5 means A wins 3:0 or 3:1."""
        return sum(p for (sa, sb), p in self.set_scores.items() if sa - sb + line > 0)

    def p_total_over(self, line: float) -> float:
        return sum(p for t, p in self.total_points.items() if t > line)

    def p_point_handicap(self, line: float) -> float:
        """P(A points - B points + line > 0) over the whole match."""
        return sum(p for d, p in self.point_diff.items() if d + line > 0)


def match_distribution(rally: RallyProbs, p_a_serves_first_set: float = 0.5) -> MatchDistribution:
    """Exact best-of-five distribution.

    Sets 1-4 are played to 25, set 5 to 15. The first server alternates between
    sets 1-4 and is decided by a toss for set 1 and set 5.
    """
    pa, pb = rally.a_serving, rally.b_serving
    # Per-set outcome tables: list of (a_won_set, a_pts, b_pts, prob)
    tables = {}
    for target in (25, 15):
        for first in (True, False):
            dist = set_score_distribution(pa, pb, target, first)
            tables[(target, first)] = [(a > b, a, b, p) for (a, b), p in dist.items()]

    # state: (sets_a, sets_b, total_points, point_diff) -> prob, tracked per toss outcome
    set_scores: dict[tuple[int, int], float] = {}
    totals: dict[int, float] = {}
    diffs: dict[int, float] = {}
    for a_first_set1, w1 in ((True, p_a_serves_first_set), (False, 1.0 - p_a_serves_first_set)):
        if w1 == 0.0:
            continue
        states: dict[tuple[int, int, int, int], float] = {(0, 0, 0, 0): w1}
        for set_no in range(1, 6):
            nxt: dict[tuple[int, int, int, int], float] = {}
            for (sa, sb, tot, dif), pr in states.items():
                if sa == 3 or sb == 3:
                    nxt[(sa, sb, tot, dif)] = nxt.get((sa, sb, tot, dif), 0.0) + pr
                    continue
                if set_no == 5:
                    branches = [(True, 0.5), (False, 0.5)]
                    target = 15
                else:
                    a_first = a_first_set1 if set_no % 2 == 1 else not a_first_set1
                    branches = [(a_first, 1.0)]
                    target = 25
                for first, wf in branches:
                    for a_won, ap, bp, p in tables[(target, first)]:
                        key = (sa + a_won, sb + (not a_won), tot + ap + bp, dif + ap - bp)
                        nxt[key] = nxt.get(key, 0.0) + pr * wf * p
            states = nxt
        for (sa, sb, tot, dif), pr in states.items():
            set_scores[(sa, sb)] = set_scores.get((sa, sb), 0.0) + pr
            totals[tot] = totals.get(tot, 0.0) + pr
            diffs[dif] = diffs.get(dif, 0.0) + pr
    return MatchDistribution(set_scores=set_scores, total_points=totals, point_diff=diffs)


def match_win_prob(rally: RallyProbs, p_a_serves_first_set: float = 0.5) -> float:
    """Fast path: probability that A wins the match, without score distributions."""
    pa, pb = rally.a_serving, rally.b_serving
    w = {(t, f): set_win_prob(pa, pb, t, f) for t in (25, 15) for f in (True, False)}
    w5 = 0.5 * (w[(15, True)] + w[(15, False)])
    total = 0.0
    for a_first_set1, wt in ((True, p_a_serves_first_set), (False, 1.0 - p_a_serves_first_set)):
        states = {(0, 0): wt}
        for set_no in range(1, 6):
            p = w5 if set_no == 5 else w[(25, a_first_set1 if set_no % 2 == 1 else not a_first_set1)]
            nxt: dict[tuple[int, int], float] = {}
            for (sa, sb), pr in states.items():
                if sa == 3 or sb == 3:
                    nxt[(sa, sb)] = nxt.get((sa, sb), 0.0) + pr
                    continue
                nxt[(sa + 1, sb)] = nxt.get((sa + 1, sb), 0.0) + pr * p
                nxt[(sa, sb + 1)] = nxt.get((sa, sb + 1), 0.0) + pr * (1 - p)
            states = nxt
        total += sum(pr for (sa, sb), pr in states.items() if sa == 3)
    return total


def implied_edge(p_a_wins: float, sideout_rate: float = 0.60, tol: float = 1e-9) -> float:
    """Invert the engine: rally edge d that reproduces a target match-win probability.

    Used to turn a market's moneyline into a full set of fair prices for the other
    markets (set handicap, totals), and so to check those markets for consistency.
    """
    if not 0.0 < p_a_wins < 1.0:
        raise ValueError("p_a_wins must be strictly between 0 and 1")
    lo, hi = -3.0, 3.0
    while hi - lo > tol:
        mid = (lo + hi) / 2
        if match_win_prob(RallyProbs.from_edge(mid, sideout_rate)) < p_a_wins:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
