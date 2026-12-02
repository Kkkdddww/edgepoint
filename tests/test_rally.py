import random

import pytest

from edgepoint.market.novig import multiplicative, overround, power, shin
from edgepoint.volley.rally import (
    RallyProbs,
    implied_edge,
    match_distribution,
    set_score_distribution,
    match_win_prob,
    set_win_prob,
)


def test_set_distribution_sums_to_one_and_scores_are_legal():
    dist = set_score_distribution(0.4, 0.62, 25, True)
    assert sum(dist.values()) == pytest.approx(1.0, abs=1e-12)
    for a, b in dist:
        hi, lo = max(a, b), min(a, b)
        assert (hi == 25 and lo <= 23) or (hi > 25 and hi - lo == 2)


def test_even_teams_are_even():
    md = match_distribution(RallyProbs.from_edge(0.0))
    assert md.p_a_wins == pytest.approx(0.5, abs=1e-12)
    assert md.set_scores[(3, 0)] == pytest.approx(md.set_scores[(0, 3)], abs=1e-12)


def test_match_distribution_sums_to_one():
    md = match_distribution(RallyProbs.from_edge(0.2))
    for table in (md.set_scores, md.total_points, md.point_diff):
        assert sum(table.values()) == pytest.approx(1.0, abs=1e-10)


def test_stronger_team_wins_more_and_monotone():
    probs = [match_distribution(RallyProbs.from_edge(d)).p_a_wins for d in (-0.2, 0.0, 0.1, 0.3)]
    assert probs == sorted(probs)


def test_derived_markets_consistent():
    md = match_distribution(RallyProbs.from_edge(0.15))
    assert md.p_set_handicap(-0.5) == pytest.approx(md.p_a_wins)
    assert md.p_set_handicap(-1.5) == pytest.approx(md.set_scores[(3, 0)] + md.set_scores[(3, 1)])
    assert 0.0 < md.p_total_over(180.5) < 1.0


def test_implied_edge_round_trip():
    d = implied_edge(0.68)
    assert match_distribution(RallyProbs.from_edge(d)).p_a_wins == pytest.approx(0.68, abs=1e-6)


def test_set_prob_matches_simulation():
    pa, pb = 0.42, 0.66
    rng = random.Random(7)
    wins, n = 0, 40000
    for _ in range(n):
        a = b = 0
        a_srv = True
        while not (max(a, b) >= 25 and abs(a - b) >= 2):
            if rng.random() < (pa if a_srv else pb):
                a, a_srv = a + 1, True
            else:
                b, a_srv = b + 1, False
        wins += a > b
    assert wins / n == pytest.approx(set_win_prob(pa, pb, 25, True), abs=0.01)


@pytest.mark.parametrize("method", [multiplicative, power, shin])
def test_novig_methods_sum_to_one(method):
    odds = [1.45, 2.35]
    probs = method(odds)
    assert sum(probs) == pytest.approx(1.0, abs=1e-9)
    assert probs[0] > probs[1]


def test_shin_moves_mass_toward_favourite():
    odds = [1.25, 3.20]
    assert shin(odds)[0] > multiplicative(odds)[0]
    assert overround(odds) > 0


def test_fast_match_prob_agrees_with_full_distribution():
    r = RallyProbs.from_edge(0.17)
    assert match_win_prob(r) == pytest.approx(match_distribution(r).p_a_wins, abs=1e-12)
