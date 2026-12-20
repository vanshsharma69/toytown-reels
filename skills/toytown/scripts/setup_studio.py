r"""Check this computer and create the Toy Town studio: the workspace that holds node_modules, the Python venv and all reels.

  setup_studio.py <studio_dir>             check the tools and copy the studio files (downloads nothing)
  setup_studio.py <studio_dir> --install   also run npm ci and create .venv with the Python packages

Safe to run again: your reels are never touched. Needs Python 3.10+, Node.js 18+ and a full FFmpeg build on PATH.
"""
import os
import re
import shutil
import subprocess
import sys

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "studio")


def output(cmd):
    exe = shutil.which(cmd[0])
    if not exe:
        return ""
    r = subprocess.run([exe, *cmd[1:]], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stdout if r.returncode == 0 else ""


def check():
    def say(good, text):
        print(("ok   " if good else "BAD  ") + text)
        return good
    ok = [say(sys.version_info >= (3, 10), f"Python {sys.version.split()[0]} (3.10 or newer)")]
    node = output(["node", "--version"]).strip()
    ok.append(say(bool(node) and int(re.search(r"\d+", node)[0]) >= 18, f"Node.js {node or 'not found, get it from https://nodejs.org'} (18 or newer)"))
    ok.append(say(bool(shutil.which("npm")), "npm"))
    for tool in ("ffmpeg", "ffprobe"):
        v = output([tool, "-version"])
        ok.append(say(bool(v), v.split(" Copyright")[0] if v else f"{tool} not found, get it from https://ffmpeg.org/download.html"))
    filters = output(["ffmpeg", "-hide_banner", "-filters"])
    missing = [x for x in ("loudnorm", "alimiter", "deesser", "adeclick", "drawtext") if f" {x} " not in filters]
    if filters and missing:
        ok.append(say(False, f"this FFmpeg build has no {', '.join(missing)}: install a full build"))
    key = bool(os.environ.get("GEMINI_API_KEY"))
    print(("ok   " if key else "--   ") + "GEMINI_API_KEY " + ("is set" if key else "is not set here (needed for the final voice; the draft voice works without it)"))
    return all(ok)


def main():
    args = [a for a in sys.argv[1:] if a != "--install"]
    if len(args) != 1 or args[0].startswith("-"):
        sys.exit(__doc__)
    if not check():
        sys.exit("Fix the BAD lines first, then run this again.")
    studio = os.path.abspath(args[0])
    os.makedirs(os.path.join(studio, "reels"), exist_ok=True)
    for f in os.listdir(ASSETS):
        shutil.copy(os.path.join(ASSETS, f), os.path.join(studio, f))
    py = os.path.join(studio, ".venv", *(("Scripts", "python.exe") if os.name == "nt" else ("bin", "python")))
    if "--install" in sys.argv:
        subprocess.run([shutil.which("npm"), "ci", "--no-audit", "--no-fund"], cwd=studio, check=True)
        if not os.path.exists(py):
            subprocess.run([sys.executable, "-m", "venv", os.path.join(studio, ".venv")], check=True)
        subprocess.run([py, "-m", "pip", "install", "-q", "-r", os.path.join(studio, "requirements.txt")], check=True)
    ready = os.path.exists(os.path.join(studio, "node_modules")) and os.path.exists(py)
    print(f"studio  {studio}\npython  {py}\n" + ("ready" if ready else "packages not installed yet: run again with --install"))


if __name__ == "__main__":
    main()
