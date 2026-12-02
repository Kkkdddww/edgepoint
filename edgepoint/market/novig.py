"""Turn decimal odds into probabilities with the bookmaker margin removed.

Three methods, because no single one is right for every market
(Štrumbelj 2014, IJF 30(4)). For Proto odds the final choice should be the one
that calibrates best on recorded history.
"""

from __future__ import annotations

import math


def overround(odds: list[float]) -> float:
    """Sum of inverse odds minus one. 0.10 means a 10% margin."""
    return sum(1.0 / o for o in odds) - 1.0


def multiplicative(odds: list[float]) -> list[float]:
    inv = [1.0 / o for o in odds]
    s = sum(inv)
    return [x / s for x in inv]


def power(odds: list[float], tol: float = 1e-12) -> list[float]:
    """Find k so that sum((1/o)^k) = 1."""
    inv = [1.0 / o for o in odds]
    lo, hi = 1.0, 10.0
    if sum(inv) < 1.0:
        lo, hi = 0.01, 1.0
    while hi - lo > tol:
        k = (lo + hi) / 2
        if sum(x**k for x in inv) > 1.0:
            lo = k
        else:
            hi = k
    k = (lo + hi) / 2
    return [x**k for x in inv]


def shin(odds: list[float], tol: float = 1e-12) -> list[float]:
    """Shin (1993) probabilities. Solves for the insider share z by bisection."""
    inv = [1.0 / o for o in odds]
    s = sum(inv)
    if s <= 1.0:
        return [x / s for x in inv]

    def probs(z: float) -> list[float]:
        return [
            (math.sqrt(z * z + 4 * (1 - z) * x * x / s) - z) / (2 * (1 - z)) for x in inv
        ]

    lo, hi = 0.0, 0.5
    while hi - lo > tol:
        z = (lo + hi) / 2
        if sum(probs(z)) > 1.0:
            lo = z
        else:
            hi = z
    return probs((lo + hi) / 2)
