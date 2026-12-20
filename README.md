# Toy Town: a Claude skill for 3D story reels

Type an idea, get a finished vertical video: blocky toy people in a colourful 3D town, a different voice for every character, lip-sync, word captions,
sound effects and a brand outro. It suits "In this town..." style stories, funny skits and small-business ads for Instagram Reels, YouTube Shorts and TikTok.

<table>
<tr>
<td width="25%"><img src="docs/images/moon.jpg" alt="Moon base, plastic toys"></td>
<td width="25%"><img src="docs/images/beach.jpg" alt="Beach, vinyl toys"></td>
<td width="25%"><img src="docs/images/snow.jpg" alt="Snow village, clay"></td>
<td width="25%"><img src="docs/images/neon.jpg" alt="Neon city at night"></td>
</tr>
<tr>
<td width="25%"><img src="docs/images/bakery.jpg" alt="Bakery, pastel clay"></td>
<td width="25%"><img src="docs/images/castle.jpg" alt="Castle, cartoon with ink outlines"></td>
<td width="25%"><img src="docs/images/sea.jpg" alt="Under the sea"></td>
<td width="25%"><img src="docs/images/west.jpg" alt="Wild west at sunset"></td>
</tr>
</table>

<p align="center"><em>Eight worlds, all rendered with this skill and included in it. Start from one, or ask for your own.</em></p>

Claude writes the story and the 3D scenes as code (Remotion + three.js) and your own computer renders them. **No AI video credits are used.**

## What you need

| | |
|---|---|
| **Claude** | [Claude Code](https://code.claude.com/docs/en/setup) in the terminal, desktop app or an IDE. It needs a paid plan (**Pro, Max, Ultra, Team or Enterprise**) or a Claude Console account with credits. The free claude.ai plan does not include Claude Code. |
| **Computer** | Windows, macOS or Linux, 8 GB RAM, a few GB of free disk. A graphics card helps but isn't required. |
| **Programs** | [Python](https://www.python.org/downloads/) 3.10+, [Node.js](https://nodejs.org) 18+, [FFmpeg](https://ffmpeg.org/download.html) (full build) |
| **Voice** | A [Gemini API key](https://aistudio.google.com/apikey) for the final voices, 3-5 requests per reel. Without a key you still get a free, robotic draft voice. |

Tested on Windows 11. macOS and Linux should work but haven't been tested yet: [tell us how it went](../../issues).

## Install

In Claude Code:

```
/plugin marketplace add vanshsharma69/toytown-reels
/plugin install toytown@toytown-reels
```

Or copy the folder [`skills/toytown`](skills/toytown) to `~/.claude/skills/toytown`. Step-by-step help: [docs/installation.md](docs/installation.md).

## Use

Open Claude Code in any folder and write something like:

- `toytown`
- `Make a toytown reel about a man who buys a gym membership and never goes`
- `In this town nobody is allowed to say "Monday". Make it a 30 second reel in English.`
- `A toytown ad for my bakery, in the pastel clay style. The joke: everyone claims the last cake.`
- `Make it on the moon base, with an alien who delivers pizza.`

Claude then works in four steps and stops after the first two for your OK:

1. **Script**: three ideas with a hook and a joke, then one full script.
2. **Voice**: every character gets their own voice; software checks each word.
3. **Scenes**: about 30 shots timed to the spoken words.
4. **Render**: sound effects, mix, quality check, finished 1080x1920 mp4.

The first time, Claude also sets up a `toytown-studio` folder and downloads the packages it needs.

## Cost

| Part | Cost |
|---|---|
| This skill | Free, MIT licence |
| Claude | Your normal plan usage. Writing 30 shots is a long task, so expect it to use a good part of a Pro session. |
| Voices | Gemini Flash had a free tier in December 2026; Pro voices are paid. See [current prices](https://ai.google.dev/gemini-api/docs/pricing). |
| Rendering | Free, on your computer. A 50 second reel took 8-9 minutes on a laptop with 8 GB RAM. |
| Remotion | Free for individuals and companies of up to 3 people. Larger companies need a [Remotion licence](https://www.remotion.dev/docs/license). |

## Documentation

- [Installation](docs/installation.md): every step, updating and removing
- [Customizing](docs/customizing.md): your brand, your own town and characters, other languages
- [How it works](docs/how-it-works.md): files, tools and design choices
- [Troubleshooting](docs/troubleshooting.md)
- [Contributing](CONTRIBUTING.md) and [changelog](CHANGELOG.md)

## Privacy

The script is sent to Google when you make the final voice, and to Microsoft's online voices when you make a draft voice. If you run the extra "listen" check,
the audio goes to Google too. Claude sees your files as in any Claude Code session. The skill itself collects nothing. Your API key stays in your own
environment variables.

## Please use it fairly

Make your own characters: don't copy people, logos or assets from games, toys or films. Only use a brand you're allowed to speak for, and check that the
claims in your ad are true.

## Licence

[MIT](LICENSE). Other software it uses has its own licences: [THIRD_PARTY.md](THIRD_PARTY.md).

This is an independent community project. It is not made or endorsed by Anthropic, Google, Remotion, Roblox or Meta.
