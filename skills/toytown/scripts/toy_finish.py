r"""Sound design, mix and final mp4 for a Toy Town reel.

  toy_finish.py <reel_dir> <out.mp4> [--silent file.mp4] [--phone]

Reads <reel_dir>/silent.mp4, vo/master.wav and sfx.json:
  {"end": seconds, "outro": seconds, "music": "music.mp3" or "", "events": [[time, sound, dB], ...]}
`music` is a path inside the reel folder (or absolute). Leave it empty for no music. Sound names are in sounds.py.
The mix is -14 LUFS with a -1.6 dB limiter; music ducks under the voice.
--phone also writes a smaller "<out> (phone preview).mp4" for chat apps.
"""
import argparse
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter1d

import sounds

SR = sounds.SR


def db(x):
    return 10 ** (x / 20)


def ff(*a):
    return subprocess.run(["ffmpeg", "-hide_banner", *a], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr


def music_bed(path, n, act, end, outro):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-t", str(end + 1), "-ar", str(SR), "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    mu = np.frombuffer(raw, np.float32).astype("float64").reshape(-1, 2)
    mu = np.pad(mu, ((0, max(0, n - len(mu))), (0, 0)))[:n]
    mu /= np.sqrt(np.mean(mu ** 2)) + 1e-9
    t = np.arange(n) / SR
    g = db(-29.5) * act + db(-23) * (1 - act)  # low under speech, up in the gaps and in the outro
    g = np.where(t > outro, g * np.interp(t, [outro, outro + 0.35], [1, db(4.5)]), g) * np.interp(t, [0, 0.25, end - 1.1, end], [0.3, 1, 1, 0])
    return mu * g[:, None]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("reel")
    ap.add_argument("out")
    ap.add_argument("--silent")
    ap.add_argument("--phone", action="store_true")
    a = ap.parse_args()
    P, out = a.reel, a.out
    silent = a.silent or os.path.join(P, "silent.mp4")
    with open(os.path.join(P, "sfx.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    END, OUTRO = cfg["end"], cfg["outro"]
    unknown = sorted({k for _, k, _ in cfg["events"]} - set(sounds.ALL))
    if unknown:
        sys.exit(f"sfx.json: unknown sounds {unknown}. Available: {' '.join(sounds.ALL)}")
    n = int(END * SR)
    vo, sr = sf.read(os.path.join(P, "vo", "master.wav"), dtype="float64")
    if sr != SR or np.abs(vo).max() > 1:
        sys.exit("vo/master.wav must come from toy_vo.py (build or draft)")
    vo = vo if vo.ndim == 1 else vo.mean(axis=1)
    if len(vo) > n:
        print(f"WARNING: the voice ({len(vo) / SR:.1f}s) is longer than the reel ({END}s) and gets cut off")
    voice = np.zeros(n)
    voice[: len(vo)] = vo[:n]
    fx = np.zeros(n)
    for t, k, g in cfg["events"]:
        i = int(t * SR)
        x = sounds.make(k)[: max(0, n - i)]
        fx[i: i + len(x)] += x * db(g) * 0.48
    env = np.sqrt(np.maximum(0, uniform_filter1d(voice ** 2, int(0.02 * SR))))
    act = np.clip(uniform_filter1d((env > 0.012).astype(float), int(0.22 * SR)) * 1.6, 0, 1)
    bed = np.zeros((n, 2))
    if cfg.get("music"):
        m = os.path.join(P, cfg["music"])
        if not os.path.exists(m):
            sys.exit(f'music file not found: {m} (set "music": "" for none)')
        bed = music_bed(m, n, act, END, OUTRO)
    mix = (voice + fx)[:, None] + bed
    tmp = os.path.join(P, "temp")
    os.makedirs(tmp, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    pre, fin = os.path.join(tmp, "mix_pre.wav"), os.path.join(tmp, "mix.wav")
    sf.write(pre, mix * min(1, 0.95 / np.abs(mix).max()), SR, subtype="FLOAT")
    r = ff("-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-")
    m = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
    af = f"volume={-14 - float(m['input_i']):.2f}dB,aresample=192000,alimiter=limit={db(-1.6):.4f}:attack=3:release=80:level=disabled,aresample={SR}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af", af, "-c:a", "pcm_s24le", fin], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-i", fin, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k",
                    "-movflags", "+faststart", out], check=True)
    r = ff("-i", out, "-af", "ebur128=peak=true", "-f", "null", "-")
    print("LUFS", re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1], "| true peak", re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)[-1])
    talk = act > 0.9
    rest = np.sqrt(np.mean((fx[:, None] + bed)[talk] ** 2)) if talk.any() else 0
    if rest > 0:
        print("voice over music and effects while talking: %.1f dB" % (20 * np.log10(np.sqrt(np.mean(voice[talk] ** 2)) / rest)))
    print(out)
    if a.phone:
        p = os.path.splitext(out)[0] + " (phone preview).mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:v", "libx264", "-preset", "medium", "-b:v", "4200k", "-maxrate", "6000k", "-bufsize", "8400k",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", p], check=True)
        print(p, round(os.path.getsize(p) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
