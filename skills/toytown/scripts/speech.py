"""Speech helpers for toy_vo.py: Gemini requests, Whisper listening, and matching what was heard to the script."""
import difflib
import io
import os
import re
import subprocess
import sys
import wave

import numpy as np

MODELS = {"flash": "gemini-2.5-flash-preview-tts", "pro": "gemini-2.5-pro-preview-tts"}
_whisper = None
_client = None


def api_key():
    k = os.environ.get("GEMINI_API_KEY")
    if not k and sys.platform == "win32":  # saved with setx, but this process started before that
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as h:
                k = winreg.QueryValueEx(h, "GEMINI_API_KEY")[0]
        except OSError:
            pass
    if not k:
        sys.exit("GEMINI_API_KEY is not set. Get a key at https://aistudio.google.com/apikey and save it as an environment variable, "
                 "or use 'draft' for a free test voice that needs no key.")
    return k


def client():
    """One client for the whole run: a temporary one is closed before its request is sent."""
    global _client
    if _client is None:
        from google import genai
        _client = genai.Client(api_key=api_key())
    return _client


def _load_whisper():
    try:
        import torch  # noqa: F401  (optional: on Windows it brings the CUDA DLLs that ctranslate2 needs)
    except ImportError:
        pass
    from faster_whisper import WhisperModel
    size = os.environ.get("TOYTOWN_WHISPER", "medium")
    try:
        m = WhisperModel(size, device="cuda", compute_type="int8_float16")
        list(m.transcribe(np.zeros(16000, np.float32), language="en")[0])  # missing CUDA files only show up here
        return m
    except (RuntimeError, ValueError):
        print("  (no usable CUDA GPU: Whisper runs on the CPU, which is slower)", flush=True)
        return WhisperModel(size, device="cpu", compute_type="int8")


def transcribe(wav, language):
    """(text, [{word, start, end}]) for WAV bytes. Uses the NVIDIA GPU when CUDA works, otherwise the CPU.
    TOYTOWN_WHISPER picks another Whisper size (small is faster and less exact)."""
    global _whisper
    if _whisper is None:
        _whisper = _load_whisper()
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], input=wav, capture_output=True, check=True).stdout
    segs, _ = _whisper.transcribe(np.frombuffer(raw, np.float32), language=language, word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    words, text = [], []
    for s in segs:
        text.append(s.text.strip())
        words += [{"word": w.word.strip(), "start": w.start, "end": w.end} for w in (s.words or [])]
    return " ".join(text), words


def chars(s):
    """Letters only. Hindi nukta and chandrabindu variants are spelling noise, not pronunciation."""
    return re.sub(r"[^\w]", "", s.replace("\u093c", "").replace("\u0901", "\u0902").lower())


def similarity(a, b):
    return difflib.SequenceMatcher(None, chars(a), chars(b), autojunk=False).ratio()


def to_script(heard, aliases):
    """Whisper writes brand and English words its own way; `aliases` maps them back to the script's spelling."""
    def key(t):
        return re.sub(r"[^\w.]", "", t.lower()).strip(".")
    table = {key(a): b for a, b in (aliases or {}).items()}
    return " ".join(table.get(key(t), t) for t in heard.split())


def align(words, heard, dur):
    """Time each script word by mapping its characters onto the words Whisper heard."""
    a = "".join(chars(w) for w in words)
    bchars, bt = [], []
    for h in heard:
        c = chars(h["word"])
        for i, ch in enumerate(c):
            bchars.append(ch)
            bt.append(h["start"] + (h["end"] - h["start"]) * i / len(c))
    blocks = difflib.SequenceMatcher(None, a, "".join(bchars), autojunk=False).get_matching_blocks()
    known = [(blk.a + k, bt[blk.b + k]) for blk in blocks for k in range(blk.size)]
    if not known:
        return [{"word": w, "start": dur * i / len(words), "end": dur * (i + 1) / len(words)} for i, w in enumerate(words)]
    xi, xt = zip(*known)
    ct = np.interp(np.arange(len(a) + 1), list(xi) + [len(a)], list(xt) + [heard[-1]["end"]])
    out, k = [], 0
    for w in words:
        n = len(chars(w))
        out.append({"word": w, "start": round(float(ct[k]), 3), "end": round(float(ct[k + n]), 3)})
        k += n
    for p, q in zip(out, out[1:]):
        p["end"] = min(p["end"], q["start"])
    return out


def save_pcm(pcm, out):
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(24000)
        w.writeframes(pcm)


def decode(data, sr=24000):
    """Any audio bytes -> mono floats in -1..1."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], input=data, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype("float64")


def to_wav(x, sr):
    import soundfile as sf
    b = io.BytesIO()
    sf.write(b, x, sr, format="WAV", subtype="PCM_16")
    return b.getvalue()
