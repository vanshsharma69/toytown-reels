# Installation

## 1. Claude Code

Install [Claude Code](https://code.claude.com/docs/en/setup) and sign in. You need a Pro, Max, Ultra, Team or Enterprise plan, or a Claude Console account.
The free plan does not include Claude Code.

The skill runs programs on your computer, so it doesn't work in an ordinary claude.ai chat.

## 2. Python, Node.js and FFmpeg

| | Windows | macOS ([Homebrew](https://brew.sh)) | Ubuntu / Debian |
|---|---|---|---|
| Python 3.10+ | `winget install Python.Python.3.12` | `brew install python` | `sudo apt install python3 python3-venv` |
| Node.js 18+ | `winget install OpenJS.NodeJS.LTS` | `brew install node` | [nodejs.org](https://nodejs.org/en/download) |
| FFmpeg | `winget install Gyan.FFmpeg` | `brew install ffmpeg` | `sudo apt install ffmpeg` |

Open a new terminal afterwards so the programs are found. If a package manager gives you an FFmpeg without `drawtext`, the setup check will say so; use a
full build.

## 3. The skill

**As a plugin (recommended, easy to update).** In Claude Code:

```
/plugin marketplace add vanshsharma69/toytown-reels
/plugin install toytown@toytown-reels
```

**By hand.** Download this repository and copy `skills/toytown` to one of these places:

- `~/.claude/skills/toytown` (Windows: `C:\Users\<you>\.claude\skills\toytown`) for all your projects
- `<project>/.claude/skills/toytown` for one project

Start a new Claude Code session and type `toytown`.

## 4. A Gemini API key (for the final voices)

1. Create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Save it as the environment variable `GEMINI_API_KEY`:
   - Windows PowerShell: `setx GEMINI_API_KEY "your-key"`
   - macOS / Linux: add `export GEMINI_API_KEY="your-key"` to `~/.zshrc` or `~/.bashrc`
3. Restart Claude Code.

Don't paste the key into the chat and don't save it in a project file. You can skip this step and use the draft voice first.

## 5. First run

Claude creates a `toytown-studio` folder in your project and asks before downloading the packages. This happens once. To do it yourself:

```
python <skill folder>/scripts/setup_studio.py toytown-studio --install
```

Two more downloads happen on first use: a headless Chrome for rendering and a Whisper speech model (about 1.5 GB) for checking the voice.

## Update and remove

- Plugin: `/plugin marketplace update toytown-reels`, or `/plugin uninstall toytown@toytown-reels`
- By hand: replace or delete the `toytown` skill folder

Your reels live in `toytown-studio/reels` and are not touched. Run `setup_studio.py` again after an update to refresh the studio files.
