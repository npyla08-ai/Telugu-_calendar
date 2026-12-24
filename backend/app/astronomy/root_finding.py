"""Numerical bracketed root-finding utilities with 360-degree wraparound support."""

from typing import Callable


def normalize_deg(angle: float) -> float:
    """Normalize an angle in degrees into [0, 360)."""
    return angle % 360.0


def signed_angle_diff(angle_deg: float, target_deg: float) -> float:
    """Signed shortest angular difference (angle - target) in [-180, 180)."""
    return ((angle_deg - target_deg + 180.0) % 360.0) - 180.0


def brent_root(
    fn: Callable[[float], float],
    a: float,
    b: float,
    tol: float = 1e-7,
    max_iter: int = 80,
) -> float:
    """Find root of continuous scalar function fn in [a, b] where fn(a)*fn(b) <= 0.

    Pure-Python implementation of Brent's method (Van Wijngaarden-Dekker-Brent)
    so astronomical transition finding has zero third-party solver license constraints.
    tol is in days (1e-7 days ~= 8.6 milliseconds).
    """
    fa = fn(a)
    fb = fn(b)
    if fa == 0.0:
        return a
    if fb == 0.0:
        return b
    if fa * fb > 0.0:
        raise ValueError(f"Root not bracketed: f({a})={fa}, f({b})={fb}")

    c = a
    fc = fa
    d = b - a
    e = d

    for _ in range(max_iter):
        if fb * fc > 0.0:
            c = a
            fc = fa
            d = b - a
            e = d
        if abs(fc) < abs(fb):
            a, b, c = b, c, b
            fa, fb, fc = fb, fc, fb

        tol1 = 2.0 * 2.220446049250313e-16 * abs(b) + 0.5 * tol
        xm = 0.5 * (c - b)
        if abs(xm) <= tol1 or fb == 0.0:
            return b

        if abs(e) >= tol1 and abs(fa) > abs(fb):
            s = fb / fa
            if a == c:
                p = 2.0 * xm * s
                q = 1.0 - s
            else:
                q = fa / fc
                r = fb / fc
                p = s * (2.0 * xm * q * (q - r) - (b - a) * (r - 1.0))
                q = (q - 1.0) * (r - 1.0) * (s - 1.0)
            if p > 0.0:
                q = -q
            p = abs(p)
            min1 = 3.0 * xm * q - abs(tol1 * q)
            min2 = abs(e * q)
            if 2.0 * p < (min1 if min1 < min2 else min2):
                e = d
                d = p / q
            else:
                d = xm
                e = d
        else:
            d = xm
            e = d

        a = b
        fa = fb
        if abs(d) > tol1:
            b += d
        else:
            b += tol1 if xm >= 0.0 else -tol1
        fb = fn(b)

    return b
