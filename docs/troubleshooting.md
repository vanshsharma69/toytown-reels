# Troubleshooting

First run the check; it names what is missing:

```
python <skill folder>/scripts/setup_studio.py toytown-studio
```

| Problem | What to do |
|---|---|
| Claude doesn't use the skill | Start a new session and type `toytown`. With the plugin you can also type `/toytown:toytown`. |
| `BAD ffmpeg not found` although it is installed | Open a new terminal. On Windows, check that FFmpeg's `bin` folder is in PATH. |
| `this FFmpeg build has no drawtext` | Install a full build (Windows: `winget install Gyan.FFmpeg`). |
| `GEMINI_API_KEY is not set` | Save the key as an environment variable and restart Claude Code. See [installation](installation.md). |
| Gemini error 429 | The free limit for now or today is used up. Wait, or use `draft` in the meantime. |
| Gemini error 404 for a model | Google renamed or retired it. Put a current TTS model id in `"model"` in `story.json`. For `listen`, set `TOYTOWN_LISTENER`. |
| The brand name is said wrong | Write it in `brand_latin` the way it should sound, describe it in `say_notes`, and take a new hero take. |
| `?? ` lines in the check | Whisper heard something else. Listen to that spot: sometimes only the spelling differs. |
| The voice step takes 5-15 minutes | Word checking (Whisper) runs on the CPU unless CUDA is available. With an NVIDIA card on Windows, install a CUDA build of [PyTorch](https://pytorch.org/get-started/locally/) into the studio's `.venv`; it brings the files Whisper needs. Or set `TOYTOWN_WHISPER=small` for drafts. |
| The render stops or the computer freezes | Not enough memory. Close other programs and use `node render.mjs <name> --concurrency 1`. |
| WebGL or black picture | Set `TOYTOWN_GL` to another backend: `angle`, `angle-egl`, `egl`, `swangle` (software, slow) or `vulkan`. |
| Captions and voice don't match | `scene/vo.json` is from another voice file. Copy `vo/vo.json` over it and re-time the shots. |
| Voice is cut off at the end | `END` in `stage.ts` and `end` in `sfx.json` must be longer than the voice. |

Still stuck? [Open an issue](../../../issues) with your operating system, the command and the full error text. Remove your API key if it appears anywhere.
