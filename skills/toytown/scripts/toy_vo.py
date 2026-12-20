r"""Multi-character voice-over for a Toy Town reel, driven by <reel>/story.json.

  toy_vo.py <reel> draft             free test voice (edge-tts, no key): robotic, but good for checking timing and the pipeline
  toy_vo.py <reel> gen hero 1        one Gemini request: the narrator reads the WHOLE script (quotes included, replaced later)
  toy_vo.py <reel> gen cast          one request per pair of characters, every quoted line performed 3 ways
  toy_vo.py <reel> check hero 1      what Whisper hears, line by line, plus 8 checks of every brand mention
  toy_vo.py <reel> build 1           cut the quotes out of hero take 1, drop the best character takes in, master and re-check
  toy_vo.py <reel> listen <wav>      second opinion: Gemini listens and reports misreads, glitches and pasted-in lines

draft and build write vo/master.wav and vo/vo.json (word timings, speaker times, mouth levels).
Run with the studio's Python. Keep one hero take for the whole story: narrator lines from different takes differ in tone, and people hear it.
gen and listen send the script (and audio) to Google; draft sends the script to Microsoft's online voices.
"""
import asyncio
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf

import speech as G

KEEP, PRE, POST = 0.30, 0.14, 0.30  # longest pause kept inside narration, gap before / after a character's line
LISTENER = os.environ.get("TOYTOWN_LISTENER", "gemini-3.5-flash")


# ---------------------------------------------------------------- story
class Story:
    def __init__(self, proj):
        self.proj = os.path.abspath(proj)
        self.s = json.load(open(os.path.join(self.proj, "story.json"), encoding="utf-8"))
        self.vo = os.path.join(self.proj, "vo")
        self.raw = os.path.join(self.vo, "raw")
        os.makedirs(self.raw, exist_ok=True)
        self.hero = self.s.get("hero", "Hero")
        self.lang = self.s.get("language", "en")
        self.style = self.s.get("language_name", "English")
        self.accent = self.s.get("accent", "Natural, clear pronunciation")
        self.alias = self.s.get("aliases", {})
        self.lines = [(x["who"], x["say"], x["cap"]) for x in self.s["lines"]]
        self.bad = re.compile(self.s.get("brand_bad") or r"(?!x)x", re.I)
        self.key = re.compile(self.s.get("brand_key") or r"(?!x)x", re.I)
        for w, hi, cap in self.lines:
            a, b = len([x for x in hi.split() if G.chars(x)]), sum(self.merge(x) for x in cap.split())
            if a != b:
                sys.exit(f"story.json: {b} caption words for {a} spoken words (use 'merge' for words spoken as several): {cap}")

    def merge(self, w):
        return self.s.get("merge", {}).get(w.lower().strip(".,!?"), 1)

    def latin(self, t):  # brand names read better in Latin letters
        for a, b in self.s.get("brand_latin", []):
            t = t.replace(a, b)
        return t

    def cast_sets(self):
        who = list(dict.fromkeys(w for w, _, _ in self.lines if w != self.hero))
        pairs = [who[i:i + 2] for i in range(0, len(who), 2)]
        if pairs and len(pairs[-1]) == 1:  # Gemini wants two voices per request
            pairs[-1].append(who[0] if who[0] != pairs[-1][0] else self.hero)
        out = []
        for p in pairs:
            q = [[w, t] for w, t, _ in self.lines if w in p and w != self.hero]
            if self.hero in p:
                q.append([self.hero, next(t for w, t, _ in self.lines if w == self.hero)])
            out.append(q * 3)
        return out


# ---------------------------------------------------------------- Gemini
def request(S, contents, speech, out):
    from google.genai import types as T
    model = S.s.get("model", "flash")
    r = G.client().models.generate_content(model=G.MODELS.get(model, model), contents=contents,
                                           config=T.GenerateContentConfig(response_modalities=["AUDIO"], speech_config=speech))
    try:
        pcm = r.candidates[0].content.parts[0].inline_data.data
    except (AttributeError, IndexError, TypeError):
        pcm = None
    if not pcm:
        sys.exit("Gemini returned no audio. This happens now and then: run the same command again.")
    G.save_pcm(pcm, out)
    print(out, round(len(pcm) / 48000, 1), "s")


def gen(S, kind, n="1"):
    from google.genai import types as T
    voice = lambda v: T.VoiceConfig(prebuilt_voice_config=T.PrebuiltVoiceConfig(voice_name=v))
    s = S.s
    if kind == "hero":
        body = "\n\n".join(S.latin(t) if w == S.hero else f'"{t}"' for w, t, _ in S.lines)
        style = (f"Read this {S.style} Instagram reel as {s['hero_is']}, telling a true story to a close friend: warm, soft, natural, amused, "
                 "a light smile in the voice, conversational, never like an advertisement or announcer. Lively but comfortable pace, about "
                 f"{s.get('seconds', 45)} seconds in total. Soft, clean, close-mic studio sound. The lines in quotation marks are other people talking: "
                 f"leave a clear half-second pause before and after each quoted line. {S.accent}, every word crisp and complete. "
                 f"In the last paragraph the narrator is still the same friend chatting at the same relaxed pace. {s.get('say_notes', '')} "
                 "Say exactly these words, nothing more:")
        request(S, style + "\n\n" + body, T.SpeechConfig(voice_config=voice(s["voices"][S.hero])), os.path.join(S.raw, f"hero{n}.wav"))
        return
    for i, q in enumerate(S.cast_sets(), 1):
        names = list(dict.fromkeys(w for w, _ in q))
        style = (f"Audition takes for a funny {S.style} Instagram reel. Each character repeats the same lines; every repeat is a fresh, slightly different "
                 "natural delivery. Soft, clean, close-mic studio sound; nobody shouts. " + " ".join(f"{w} {s['cast'].get(w, 'is a friendly narrator')}." for w in names) +
                 f" {S.accent}, every word crisp and complete. Leave a clear one-second silence between turns. "
                 "Say exactly the words written and do not read the speaker names:")
        sp = T.SpeechConfig(multi_speaker_voice_config=T.MultiSpeakerVoiceConfig(speaker_voice_configs=[T.SpeakerVoiceConfig(speaker=w, voice_config=voice(s["voices"][w])) for w in names]))
        p = os.path.join(S.raw, f"cast{i}.wav")
        request(S, style + "\n" + "\n".join(f"{w}: {t}" for w, t in q), sp, p)
        json.dump(q, open(p[:-4] + ".json", "w", encoding="utf-8"), ensure_ascii=False)


def listen(S, wav, extra=""):
    from google.genai import types as T
    who = "; ".join(f"{w}: {d}" for w, d in {S.hero: S.s["hero_is"], **S.s["cast"]}.items())
    r = G.client().models.generate_content(model=LISTENER, contents=[T.Part.from_bytes(data=open(wav, "rb").read(), mime_type="audio/wav"),
        f"You are a strict {S.style} dialogue editor ({S.accent} is expected). "
        "Compare this recording with the script. List ONLY real problems with timestamps: words mispronounced, "
        "swallowed, added or missing (write what you hear), glitches, robotic delivery, lines that sound pasted in (other room, volume or tone), rushed joins. "
        f"Do not invent problems. Then say whether each character sounds like a different person of the right age ({who}), transcribe in IPA every mention of the brand "
        f"({S.s.get('brand_name', 'none')}), and rate naturalness 1-10. {extra}\nSCRIPT:\n" + "\n".join(f"{w}: {t}" for w, t, _ in S.lines)],
        config=T.GenerateContentConfig(temperature=0))
    print(r.text)


# ---------------------------------------------------------------- listening and cutting
def load(p):
    x, sr = sf.read(p, dtype="float64")
    assert np.abs(x).max() <= 1, "audio must stay in -1..1 floats"
    return (x if x.ndim == 1 else x.mean(axis=1)), sr


def hear(S, x, sr, lang=None):
    t, w = G.transcribe(G.to_wav(x, sr), lang or S.lang)
    return t, [{**h, "word": G.to_script(h["word"], S.alias)} for h in w]


def env(x, sr):
    w = sr // 100
    return np.sqrt((x[: len(x) // w * w].reshape(-1, w) ** 2).mean(axis=1))


def silences(x, sr, th=0.006, mn=0.12):
    q, out, i = env(x, sr) < th, [], 0
    while i < len(q):
        j = i
        while j < len(q) and q[j]:
            j += 1
        if (j - i) / 100 >= mn:
            out.append((i / 100, j / 100))
        i = max(j, i + 1)
    return out


def turns(S, x, sr, lines):
    """Start/end of every (who, text) turn: Whisper gives the rough place, the nearest real pause gives the cut."""
    _, h = hear(S, x, sr)
    W = [[w for w in t.split() if G.chars(w)] for _, t in lines]
    flat, k, rough = G.align([w for ws in W for w in ws], h, len(x) / sr), 0, []
    for ws in W:
        rough.append((float(flat[k]["start"]), float(flat[k + len(ws) - 1]["end"])))
        k += len(ws)
    sil, cuts = silences(x, sr), [0.0]
    for a, b in zip(rough, rough[1:]):
        m = (a[1] + b[0]) / 2
        near = [s for s in sil if s[0] - 0.7 <= m <= s[1] + 0.7 and s[0] > cuts[-1]]
        cuts.append(sum(max(near, key=lambda s: (s[1] - s[0]) - 0.6 * max(0, s[0] - m, m - s[1]))) / 2 if near else m)
    return list(zip(cuts, cuts[1:] + [len(x) / sr]))


def pauses(x, sr, n):
    """Split a recording of n turns at its n-1 longest pauses. Safer than `turns` when the same lines repeat, which confuses Whisper."""
    sil = [p for p in silences(x, sr) if p[0] > 0.2 and p[1] < len(x) / sr - 0.05]
    cuts = sorted(sum(p) / 2 for p in sorted(sil, key=lambda p: p[0] - p[1])[: n - 1])
    return list(zip([0.0, *cuts], [*cuts, len(x) / sr])) if len(cuts) == n - 1 else []


def trim(x, sr, th=0.004, pad=0.04):
    on = np.where(env(x, sr) > th)[0]
    return x[int(max(0, on[0] / 100 - pad) * sr): int(min(len(x) / sr, (on[-1] + 1) / 100 + pad + 0.03) * sr)]


def level(x, sr):
    e = env(x, sr)
    return np.sqrt(np.mean(e[e > 0.25 * np.percentile(e, 95)] ** 2))


def fade(x, sr, ms=8):
    n, x = int(sr * ms / 1000), x.copy()
    r = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))
    x[:n] *= r
    x[-n:] *= r[::-1]
    return x


def tighten(x, sr):
    parts, prev, n = [], 0, int(0.006 * sr)
    for a, b in silences(x, sr, 0.005, KEEP + 0.01):
        if a > 0 and b < len(x) / sr - 0.02:
            parts.append(x[prev:int((a + KEEP / 2) * sr)])
            prev = int((b - KEEP / 2) * sr)
    parts.append(x[prev:])
    y = parts[0]
    for p in parts[1:]:
        r = np.linspace(0, 1, n)
        y = np.concatenate([y[:-n], y[-n:] * (1 - r) + p[:n] * r, p[n:]])
    return y


def brand_check(S, x, sr, quiet=False):
    """Whisper leans on context, so hear each brand mention in 4 windows x 2 languages."""
    _, w = hear(S, x, sr)
    worst = 0
    for s in [float(h["start"]) for h in w if S.key.search(h["word"])]:
        r = [hear(S, x[int(max(0, s - a) * sr): int(min(len(x) / sr, s + b) * sr)], sr, l)[0] for a, b in ((.05, 1.0), (.15, 1.3), (.3, 1.7), (0, 2.2)) for l in (S.lang, "en" if S.lang != "en" else None)]
        n = sum(bool(S.bad.search(t)) for t in r)
        worst = max(worst, n)
        print(f"  brand at {s:.2f}s: {n} of 8 bad" + ("" if quiet and not n else " | " + " / ".join(r)))
    return worst


def check(S, kind, n="1"):
    x, sr = load(os.path.join(S.raw, f"{kind}{n}.wav"))
    lines = [(w, t) for w, t, _ in S.lines] if kind == "hero" else json.load(open(os.path.join(S.raw, f"{kind}{n}.json"), encoding="utf-8"))
    print(kind, n, round(len(x) / sr, 1), "s")
    for (w, t), (a, b) in zip(lines, turns(S, x, sr, lines) if kind == "hero" else pauses(x, sr, len(lines)) or turns(S, x, sr, lines)):
        said = hear(S, x[int(a * sr): int(b * sr)], sr)[0]
        m = G.similarity(t, G.to_script(said, S.alias))
        print(f"{'  ' if m > .9 else '??'} {w:7}{a:6.2f}-{b:6.2f}  {m:.2f}  {said}")
    if kind == "hero":
        brand_check(S, x, sr)


def build(S, n="1"):
    hx, sr = load(os.path.join(S.raw, f"hero{n}.wav"))
    ht = turns(S, hx, sr, [(w, t) for w, t, _ in S.lines])
    # best repeat of every character line
    pool = {}
    for f in sorted(os.listdir(S.raw)):
        if re.fullmatch(r"cast\d+\.json", f):
            q = json.load(open(os.path.join(S.raw, f), encoding="utf-8"))
            cx, csr = load(os.path.join(S.raw, f[:-5] + ".wav"))
            assert csr == sr
            for split in (lambda: pauses(cx, sr, len(q)), lambda: turns(S, cx, sr, q)):
                for (w, t), (a, b) in zip(q, split()):
                    c = cx[int(a * sr): int(b * sr)]
                    if len(c) < 0.2 * sr or env(c, sr).max() < 0.01:  # Gemini sometimes leaves out a repeat
                        continue
                    c = trim(c, sr)
                    z = np.zeros(int(0.25 * sr))
                    m = G.similarity(t, G.to_script(hear(S, np.concatenate([z, c, z]), sr)[0], S.alias))
                    if (w, t) not in pool or m > pool[(w, t)][0] + 0.02:  # first take wins ties: it is usually the most natural
                        pool[(w, t)] = (m, c, f"{f[:-5]} {a:.1f}s")
                if all(pool.get((w, t), (0,))[0] > .8 for w, t in q):
                    break
    pieces = {}
    for i, j in groups(S):
        who, text = S.lines[i][0], S.lines[i][1]
        if who == S.hero:
            pieces[i] = tighten(trim(hx[int(ht[i][0] * sr): int(ht[j][1] * sr)], sr), sr)
        elif (who, text) in pool:
            m, pieces[i], src = pool[(who, text)]
            print(f"{'  ' if m > .8 else '??'} {who}: {src}, match {m:.2f}" + ("" if m > .8 else "  <- run 'gen cast' again, this line was not said clearly in any take"))
        else:
            sys.exit(f"no take of {who} saying: {text}. Run 'gen cast' again after changing story.json.")
    assemble(S, pieces, sr)


def draft(S):
    """One edge-tts request per line. Robotic, but free and without a key."""
    import edge_tts
    sr, voices = 24000, S.s.get("draft_voices", {})
    missing = sorted({w for w, _, _ in S.lines} - set(voices))
    if missing:
        sys.exit(f'story.json: add {missing} to draft_voices, e.g. ["en-US-AndrewNeural", "+10%", "-4Hz"] (all voices: edge-tts --list-voices)')

    async def say(text, voice, rate="+0%", pitch="+0Hz"):
        for wait in (1, 2, 4, 8, 0):  # the service now and then returns nothing for a perfectly good line
            try:
                return b"".join([c["data"] async for c in edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).stream() if c["type"] == "audio"])
            except edge_tts.exceptions.NoAudioReceived:
                await asyncio.sleep(wait)
        sys.exit(f"the draft voice service returned no audio 5 times for: {text}. Try again later, or check the voice name {voice}.")
    clip = [trim(G.decode(asyncio.run(say(t, *voices[w])), sr), sr) for w, t, _ in S.lines]
    quiet = np.zeros(int(0.22 * sr))
    assemble(S, {i: np.concatenate([y for k in range(i, j + 1) for y in (clip[k], quiet)][:-1]) for i, j in groups(S)}, sr, brand=False)


def groups(S):
    """Consecutive narrator lines stay one uncut piece: [(first line, last line)]."""
    i, out = 0, []
    while i < len(S.lines):
        j = i
        while S.lines[i][0] == S.hero and j + 1 < len(S.lines) and S.lines[j + 1][0] == S.hero:
            j += 1
        out.append((i, j))
        i = j + 1
    return out


def assemble(S, pieces, sr, brand=True):
    """Put the pieces ({first line: audio}) in order at one level, with a breath around every character, then master."""
    spans = groups(S)
    ref = np.median([level(x, sr) for i, x in pieces.items() if S.lines[i][0] == S.hero] or [0.1])
    parts, marks, t = [], [], 0

    def add(x):
        nonlocal t
        parts.append(x)
        t += len(x)
    add(np.zeros(int(0.10 * sr)))
    for n, (i, _) in enumerate(spans):
        who, x = S.lines[i][0], pieces[i]
        if n:
            add(np.zeros(int((POST if S.lines[i - 1][0] != S.hero else PRE) * sr)))
        start = t
        add(fade(x if who == S.hero else x * ref / level(x, sr), sr))
        marks.append({"speaker": who, "start": round(start / sr, 3), "end": round(t / sr, 3)})
    add(np.zeros(int(0.35 * sr)))
    y = np.concatenate(parts)
    mix, out = os.path.join(S.vo, "mix.wav"), os.path.join(S.vo, "master.wav")
    sf.write(mix, y * min(1, 0.9 / np.abs(y).max()), sr, subtype="PCM_24")
    master(mix, out)
    write_json(S, out, marks, spans, brand)


def master(src, out):
    """master_vo.py with its clipping guard on; a faint tick it finds in a pause is faded in the mix, then mastered again."""
    import master_vo as M
    tool = M.__file__
    for _ in range(4):
        subprocess.run([sys.executable, tool, src, out, "--keep-failed"], capture_output=True, text=True)
        sr, x = M.load(out)
        left = M.find_gap_ticks(x, sr)
        if not left:
            break
        y, s2 = sf.read(src)
        for a, b, _ in left:
            a, b = int((a / sr - .003) * s2), int((b / sr + .003) * s2)
            r = .5 - .5 * np.cos(np.linspace(0, np.pi, (b - a) // 3))
            g = np.full(b - a, .03)
            g[:len(r)], g[-len(r):] = 1 - .97 * r, .03 + .97 * r
            y[a:b] *= g
        sf.write(src, y, s2, subtype="PCM_24")
    r = subprocess.run([sys.executable, tool, src, out], capture_output=True, text=True)
    print(r.stdout.strip().split("\n")[-1], r.stderr.strip()[-200:])
    if r.returncode:
        sys.exit("mastering failed")


def write_json(S, wav, marks, spans, brand=True):
    x, sr = load(wav)
    words, ok = [], True
    for (i, j), m in zip(spans, marks):
        a, b = max(0, m["start"] - .05), m["end"] + .05
        L = S.lines[i:j + 1]
        dv = [w for _, d, _ in L for w in d.split() if G.chars(w)]
        sim = -1
        for pad in (0, 0.4, 0.8):  # Whisper sometimes babbles at the end of a clip; a little silence in front makes it listen afresh
            t2, h2 = hear(S, np.concatenate([np.zeros(int(pad * sr)), x[int(a * sr): int(b * sr)]]), sr)
            m2 = G.similarity(" ".join(dv), G.to_script(t2, S.alias))
            if m2 > sim:
                sim, said = m2, t2
                h = [{**w, "start": max(0, w["start"] - pad), "end": max(0, w["end"] - pad)} for w in h2]
            if sim > .85:
                break
        ok &= sim > .85
        print(f"{'  ' if sim > .85 else '??'} {m['speaker']:7}{m['start']:6.2f}-{m['end']:6.2f}  {sim:.2f}  {said}")
        T, k = G.align(dv, h, b - a), 0
        for q, (_, _, cap) in enumerate(L):
            for w in cap.split():
                n = S.merge(w)
                words.append({"w": w, "s": round(a + float(T[k]["start"]), 3), "e": round(a + float(T[k + n - 1]["end"]), 3), "sp": m["speaker"], "line": q})
                k += n
    fps, n = 30, int(len(x) / sr * 30) + 1
    e = np.array([np.sqrt(np.mean(x[int(i / fps * sr): int((i + 1) / fps * sr)] ** 2)) if int((i + 1) / fps * sr) <= len(x) else 0 for i in range(n)])
    r = np.percentile(e, 92)
    json.dump({"dur": round(len(x) / sr, 3), "segs": marks, "words": words, "mouth": [int(v > .22 * r) + int(v > .62 * r) for v in e]},
              open(os.path.join(S.vo, "vo.json"), "w", encoding="utf-8"), ensure_ascii=False)
    worst = brand_check(S, x, sr, quiet=True) if brand else None
    print("total", round(len(x) / sr, 2), "s |", "all lines heard correctly" if ok else "LISTEN to the ?? lines", "| brand", "not checked" if worst is None else "clean" if worst <= 1 else "NOT CLEAN: use another hero take")
    print(wav)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    story, cmd, rest = Story(sys.argv[1]), sys.argv[2], sys.argv[3:]
    {"gen": gen, "check": check, "build": build, "draft": draft, "listen": listen}[cmd](story, *rest)
