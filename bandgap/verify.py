"""Physics verification — every number the narrator says must be reproducible.

lecture.yaml:
  checks:
    - name: "Si N_c at 300 K"
      expr: "2*(2*pi*1.08*m0*k*300/h**2)**1.5 * 1e-6"   # python, SI constants in scope
      expect: 2.8e19
      rtol: 0.03          # default 0.02
      level: error        # error (blocks build) | warn
      note: "..."
"""
from __future__ import annotations

import math

import numpy as np
from scipy import integrate, optimize, special

from .physics import constants as C
from .spec import Episode


def _ns():
    ns = {k: getattr(C, k) for k in dir(C) if not k.startswith("_")}
    ns.update(np=np, math=math, quad=lambda f, a, b: integrate.quad(f, a, b)[0],
              gamma=special.gamma, brentq=optimize.brentq, exp=np.exp, log=np.log, sqrt=np.sqrt, pi=np.pi,
              fd_half=lambda eta: 2 / np.sqrt(np.pi) * integrate.quad(
                  lambda x: np.sqrt(x) * special.expit(eta - x), 0, np.inf)[0])
    return ns


def run(ep: Episode) -> tuple[list[dict], bool]:
    results, ok = [], True
    for c in ep.checks:
        level = c.get("level", "error")
        try:
            got = float(eval(c["expr"], _ns()))  # noqa: S307 — trusted, repo-authored
            exp = float(c["expect"])
            rtol = float(c.get("rtol", 0.02))
            passed = math.isclose(got, exp, rel_tol=rtol)
            err = abs(got - exp) / abs(exp) if exp else abs(got)
        except Exception as e:  # noqa: BLE001
            got, exp, passed, err = None, c.get("expect"), False, str(e)
        status = "PASS" if passed else ("FAIL" if level == "error" else "WARN")
        if status == "FAIL":
            ok = False
        results.append(dict(name=c["name"], got=got, expect=exp, err=err, status=status,
                            note=c.get("note", "")))
        g = f"{got:.4g}" if isinstance(got, float) else got
        e = f"{err:.1%}" if isinstance(err, float) else err
        print(f"  [{status}] {c['name']}: got {g}, expect {exp:.4g} ({e})")
    return results, ok
