"""SI constants (CODATA 2018) + common semiconductor parameters used in checks."""
from math import pi

q = 1.602176634e-19      # C
k = 1.380649e-23         # J/K
kB_eV = 8.617333262e-5   # eV/K
h = 6.62607015e-34       # J s
hbar = h / (2 * pi)
m0 = 9.1093837015e-31    # kg
eps0 = 8.8541878128e-12  # F/m
c = 2.99792458e8

T300 = 300.0
kT300 = kB_eV * T300     # 0.02585 eV
