r"""Master an isolated voice-over: clean 48 kHz / 24-bit WAV, soft and warm, never clipped.

Usage: master_vo.py <in.wav> <out.wav> [--lufs -16] [--tp -1.5]

Chain: soxr resample to 48 kHz -> 80 Hz high-pass -> gentle warmth (+1.5 dB @ 220 Hz) and
softening (-1.5 dB @ 3.2 kHz) -> de-esser -> smooth 2.5:1 compression -> two-pass linear
loudnorm to the target LUFS -> a true-peak limiter just below the ceiling.
The result is measured; the script exits with an error (and deletes the file) if any sample
clips, the peak is above the ceiling, or a tick is left in a pause. Before the chain, short isolated
ticks inside pauses (TTS mouth clicks) are faded down to the background level; speech is untouched.
No cutting or splicing, so there are no joints to click.

Audio stays in -1..1 floats throughout: int16 samples cast to float without dividing by 32768 clip badly.
"""
import argparse
import json
import os
import re
import subprocess
import sys

import numpy as np
from scipy.io import wavfile

PRE = ("aresample=48000:resampler=soxr:precision=28,"
       "adeclick=w=40:o=75:t=2.5:b=2,"
       "highpass=f=80:poles=2,"
       "equalizer=f=220:t=q:w=1.0:g=1.5,"
       "equalizer=f=3200:t=q:w=1.4:g=-1.5,"
       "highshelf=f=6500:g=-2,"
       "deesser=i=0.7:m=0.5:f=0.5:s=o,"
       "acompressor=threshold=-22dB:ratio=2.5:attack=8:release=160:knee=4:makeup=1")


def run(args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True, text=True,
                          encoding="utf-8", errors="replace")


def measure(path):
    r = run(["-i", path, "-af", "astats=measure_perchannel=none,ebur128=peak=true", "-f", "null", "-"]).stderr
    g = lambda pat: float(re.findall(pat, r)[-1])
    return {"peak_db": g(r"Peak level dB: (-?[\d.inf]+)"), "true_peak_db": g(r"Peak:\s+(-?[\d.]+) dBFS"),
            "lufs": g(r"I:\s+(-?[\d.]+) LUFS"), "lra": g(r"LRA:\s+(-?[\d.]+) LU"),
            "flat_factor": g(r"Flat factor: (-?[\d.]+)")}


def load(path):
    sr, x = wavfile.read(path)
    scale = {np.dtype(np.int16): 2 ** 15, np.dtype(np.int32): 2 ** 31}.get(x.dtype, 1)
    x = x.astype(np.float64) / scale  # ALWAYS -1..1 floats 
    return sr, x if x.ndim == 1 else x.mean(axis=1)


def find_gap_ticks(x, sr, quiet=0.006, ratio=6.0, max_ms=6.0, min_after_ms=100):
    """Short isolated bursts inside pauses (TTS mouth clicks / digital ticks). A burst counts when the
    surrounding 40 ms is quiet and the burst is at most max_ms long; plosives (t, k, b) run straight
    into speech, so they are never matched. Bursts closer than min_after_ms to the end of the previous
    speech are kept too: that is where a word-final released t/k/f lands ("gift"), part of clear diction.
    Returns [(start_sample, end_sample, background)]."""
    b5 = int(0.005 * sr)
    m5 = len(x) // b5
    speech = np.sqrt((x[:m5 * b5].reshape(m5, b5) ** 2).mean(axis=1)) > 0.02
    blk = int(0.002 * sr)
    n = len(x) // blk
    env = np.abs(x[:n * blk]).reshape(n, blk).max(axis=1)
    ticks, ctx, guard, maxb = [], 20, 2, int(max_ms / 2)
    i = ctx
    while i < n - ctx:
        bg = np.median(np.r_[env[i - ctx:i - guard], env[i + guard + maxb:i + ctx + maxb]]) if i + ctx + maxb < n else 1
        if bg < quiet and env[i] > ratio * max(bg, 1e-5):
            j = i
            while j < n and env[j] > 3 * max(bg, 1e-5):
                j += 1
            k = i
            while k > 0 and env[k - 1] > 3 * max(bg, 1e-5):
                k -= 1
            p = (k * blk) // b5 - 1
            while p > 0 and not speech[p]:
                p -= 1
            if j - k <= maxb and ((k * blk) // b5 - p) * 5 >= min_after_ms:
                ticks.append((k * blk, j * blk, bg))
            i = j + 1
        else:
            i += 1
    return ticks


def remove_gap_ticks(x, sr):
    y = x.copy()
    pad, fade = int(0.002 * sr), int(0.002 * sr)
    ticks = find_gap_ticks(x, sr)
    for a, b, bg in ticks:
        a, b = max(0, a - pad), min(len(y), b + pad)
        g = np.ones(b - a)
        floor = min(1.0, bg / (np.abs(y[a:b]).max() + 1e-9))
        r = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, min(fade, (b - a) // 2)))
        g[:] = floor
        g[:len(r)] = 1 - (1 - floor) * r
        g[len(g) - len(r):] = floor + (1 - floor) * r
        y[a:b] *= g
    return y, ticks


def clip_stats(path):
    sr, x = load(path)
    return sr, int((np.abs(x) >= 0.999).sum()), len(find_gap_ticks(x, sr))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--lufs", type=float, default=-16)
    ap.add_argument("--tp", type=float, default=-1.5)
    ap.add_argument("--keep-failed", action="store_true")
    a = ap.parse_args()
    src = measure(a.inp)
    print("source :", json.dumps(src))
    if src["flat_factor"] > 1 or src["peak_db"] >= -0.01:
        sys.exit("source is already clipped: regenerate it, mastering cannot repair clipping")
    # 0: silence isolated ticks inside pauses (written as a properly scaled float WAV)
    sr0, x0 = load(a.inp)
    y0, ticks = remove_gap_ticks(x0, sr0)
    print(f"gap ticks removed: {len(ticks)}" + (" at " + ", ".join(f"{t[0] / sr0:.2f}s" for t in ticks) if ticks else ""))
    clean = a.out + ".clean.wav"
    wavfile.write(clean, sr0, y0.astype(np.float32))
    # pass 1: measure loudness after the tone chain
    tgt = f"loudnorm=I={a.lufs}:TP={a.tp - 0.5}:LRA=9"
    r = run(["-i", clean, "-af", f"{PRE},{tgt}:print_format=json", "-f", "null", "-"]).stderr
    m = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
    ln = (f"{tgt}:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
    lim = 10 ** ((a.tp - 0.3) / 20)
    chain = f"{PRE},{ln},aresample=192000,alimiter=limit={lim:.4f}:attack=2:release=60:level=disabled,aresample=48000:resampler=soxr"
    r = run(["-y", "-i", clean, "-af", chain, "-ac", "1", "-c:a", "pcm_s24le", a.out])
    os.remove(clean)
    if r.returncode:
        sys.exit(r.stderr[-2000:])
    out = measure(a.out)
    sr, full, left = clip_stats(a.out)
    out.update(sample_rate=sr, full_scale_samples=full, gap_ticks_left=left)
    print("master :", json.dumps(out))
    ok = full == 0 and left == 0 and out["peak_db"] <= a.tp and out["true_peak_db"] <= a.tp + 0.05
    if not ok:
        if not a.keep_failed:
            os.remove(a.out)
        sys.exit("FAILED the clipping guard" + ("" if a.keep_failed else ": file deleted"))
    print(f"OK  {a.out}  ({out['lufs']} LUFS, sample peak {out['peak_db']} dB, true peak {out['true_peak_db']} dBTP)")


if __name__ == "__main__":
    main()
