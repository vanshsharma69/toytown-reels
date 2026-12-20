"""Frame check of a finished reel: black frames, frozen runs, one-frame pops and the list of cuts.

  toy_qa.py <video.mp4>

A "pop" is a frame unlike both neighbours while those two match. A camera shake can trigger it, so look at the frame first."""
import subprocess
import sys

import numpy as np

W, H = 108, 192


def main(path):
    rate = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path],
                          capture_output=True, text=True, check=True).stdout.strip().strip(",")
    a, b = map(float, rate.split("/"))
    fps = a / b
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    F = []
    while chunk := p.stdout.read(W * H * 3):
        F.append(np.frombuffer(chunk, np.uint8).reshape(H, W, 3))

    def diff(x, y):
        return np.abs(x.astype(np.int16) - y).mean()
    black = sum(f.mean() < 12 for f in F)
    d = [diff(x, y) for x, y in zip(F, F[1:])]
    d2 = [diff(x, y) for x, y in zip(F, F[2:])]
    print(f"{len(F)} frames, {len(F) / fps:.2f}s | black frames: {black}")
    run, frozen = 0, []
    for i, v in enumerate(d):
        run = run + 1 if v < .02 else 0
        if run == 5:
            frozen.append(round((i - 4) / fps, 2))
    print("frozen from (s):", frozen or "none")
    print("pops at (s):", [round((i + 1) / fps, 2) for i in range(len(d2)) if min(d[i], d[i + 1]) > 6 and d2[i] < .5 * min(d[i], d[i + 1])] or "none")
    cuts = [round((i + 1) / fps, 2) for i, v in enumerate(d) if v > 22 and v > 2 * max(d[max(0, i - 1):i] + d[i + 1:i + 2], default=0)]  # fast camera moves don't count
    print(f"{len(cuts)} hard cuts at (s):", cuts)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
