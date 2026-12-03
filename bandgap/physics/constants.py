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


# Si model used by checks and figures (Table 7.2 values; Varshni Eg(T), §7.4)
def eg_si(T):
    return 1.170 - 4.73e-4 * T**2 / (T + 636.0)


def nc_si(T):
    return 2.8e19 * (T / 300.0) ** 1.5


def nv_si(T):
    return 1.04e19 * (T / 300.0) ** 1.5


def ni_si(T):
    return (nc_si(T) * nv_si(T)) ** 0.5 * 2.718281828459045 ** (-eg_si(T) / (2 * kB_eV * T))
