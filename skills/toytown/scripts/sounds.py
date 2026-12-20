"""Every sound effect, synthesized here, so there are no samples to license. make(name) returns mono floats at 48 kHz."""
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(5)


def _t(d):
    return np.arange(int(d * SR)) / SR


def _env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def _band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _noise(d, lo, hi, shape):
    n = int(d * SR)
    return _band(rng.standard_normal(n), lo, hi) * shape(np.arange(n) / n)


def _tone(f0, f1, d, a=0.004, dec=0.12, harm=(1,)):
    t = _t(d)
    ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR
    return sum(np.sin(ph * (k + 1)) * h for k, h in enumerate(harm)) * np.minimum(1, t / a) * np.exp(-t / dec)


def boing():  # rubbery spring for things that pop up
    t = _t(0.42)
    f = 210 + 190 * np.exp(-t * 5) * np.sin(2 * np.pi * 11 * t) + 260 * t
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13) * np.minimum(1, t / 0.005)


def ring():  # short phone ring: two bursts
    t = _t(0.62)
    g = np.convolve(((t < 0.24) | ((t > 0.32) & (t < 0.56))).astype(float), np.ones(240) / 240, "same")
    return (np.sin(2 * np.pi * 1180 * t) + np.sin(2 * np.pi * 1480 * t)) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 22 * t))) * g


def clink():
    return _tone(2850, 2800, 0.22, 0.001, 0.05, (1, .5, .3)) + _tone(4300, 4280, 0.22, 0.001, 0.03)


def flip():
    return _noise(0.17, 900, 5200, lambda k: np.sin(np.pi * k) ** 1.5)


def thud():
    a, b = _tone(150, 46, 0.42, 0.002, 0.12, (1, .35)), _noise(0.16, 120, 1800, lambda k: (1 - k) ** 4)
    a[: len(b)] += b * 0.8
    return a


def step():
    return _noise(0.07, 250, 1500, lambda k: (1 - k) ** 3)


def sad():  # wah-wah
    return np.concatenate([_tone(392, 370, 0.17, 0.01, 0.2, (1, .5, .3)), _tone(330, 262, 0.34, 0.01, 0.22, (1, .5, .3))])


def fanfare():
    out = np.zeros(int(0.9 * SR))
    for i, f in enumerate((523, 659, 784, 1047)):
        x, o = _tone(f, f, 0.6, 0.004, 0.2, (1, .45, .22, .1)), int(i * 0.075 * SR)
        x = x[: len(out) - o]
        out[o:o + len(x)] += x
    return out


def pop():
    return _tone(950, 320, 0.09, 0.002, 0.03)


def pop2():
    return _tone(1400, 600, 0.09, 0.002, 0.03)


def tick():
    return _tone(2400, 1800, 0.04, 0.001, 0.012)


def click():
    n = int(0.03 * SR)
    return _band(rng.standard_normal(n), 2000, 7000) * _env(n, 0.0005, 0.006)


def whoosh(d=0.5):
    n = int(d * SR)
    z, t = rng.standard_normal(n), np.arange(n) / n
    return (_band(z, 300, 1200) * (1 - t) + _band(z, 1500, 6000) * t) * np.sin(np.pi * t) ** 2


def whoosh_short():
    return whoosh(0.28)


def stamp():
    n = int(0.5 * SR)
    z = _band(rng.standard_normal(n), 80, 1500) * _env(n, 0.001, 0.03)
    return _tone(110, 45, 0.5, 0.002, 0.12) + 0.6 * z / (np.abs(z).max() + 1e-9)


def shimmer():
    t = _t(1.3)
    x = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(5, 11) * t)) for f in rng.uniform(2500, 7000, 14))
    return x * np.sin(np.pi * np.minimum(t / 1.3, 1)) ** 1.5


def ding():
    t = _t(1.0)
    return (np.sin(2 * np.pi * 1318.5 * t) + 0.6 * np.sin(2 * np.pi * 1975.5 * t)) * _env(len(t), 0.003, 0.35)


ALL = {f.__name__: f for f in (boing, ring, clink, flip, thud, step, sad, fanfare, pop, pop2, tick, click, whoosh, whoosh_short, stamp, shimmer, ding)}


def make(name):
    """Peak-normalized, with a short fade so nothing clicks at the end."""
    x = np.asarray(ALL[name](), dtype="float64")
    x = x / (np.abs(x).max() + 1e-9)
    f = min(96, len(x) // 4)
    x[-f:] *= np.linspace(1, 0, f)
    return x
