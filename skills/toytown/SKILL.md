---
name: toytown
description: Makes a complete "Toy Town" 3D story reel (vertical 9:16, about 30-60 s) from an idea to a finished mp4 - blocky toy people in a colourful 3D town, a different voice per character, lip-sync, word captions, sound effects and a brand outro - with Remotion and three.js code instead of AI video credits. Use it when the user says "toytown", "toy town reel" or "In this town style video", or asks for a 3D toy-character story, skit or ad for Instagram Reels, YouTube Shorts or TikTok, even if they don't name this skill.
license: MIT
compatibility: Needs Claude Code on a computer with Python 3.10+, Node.js 18+ and FFmpeg. A Gemini API key is needed for the final voices.
---

# Toy Town reel

You write a short funny story, give every character a voice, build the shots in three.js, and render a reel. Everything is rendered on the
user's computer. Only the voice uses an online service.

Talk to the user in their own language and keep it simple: many are creators, not developers. Show results, not code.

Paths used below (set them again in every new shell; on PowerShell use `$K = "..."`):
- `K` = `${CLAUDE_SKILL_DIR}` (this skill, read only)
- `STUDIO` = the workspace, by default `toytown-studio` in the current project. Run all commands from inside it.
- `PY` = `.venv/Scripts/python` on Windows, `.venv/bin/python` on macOS and Linux

## 0. Set up (first time only)

```
python "$K/scripts/setup_studio.py" toytown-studio             # checks Python, Node.js, FFmpeg; copies the studio files
python "$K/scripts/setup_studio.py" toytown-studio --install   # node_modules + .venv
```
Tell the user before `--install` that it downloads packages (well over 1 GB on disk; the first render also fetches a headless Chrome and
the first voice check a Whisper model). If the check prints a BAD line, help them install that tool first.

`GEMINI_API_KEY`: the user creates it at https://aistudio.google.com/apikey and saves it as an environment variable themselves. Never ask
them to paste a key into the chat, and never write one to a file. Without a key you can still do everything with the free `draft` voice.

## 1. Script: three ideas, then one script

Ask for the topic or brand only if you don't have it. Give three one-paragraph ideas, each with its hook line and its joke, and say which
one you would pick. Write the chosen one in full. Read `references/script.md` first.
For a brand, check every claim (prices, "free", numbers) on its own website or with the user.

**Stop for an OK.** A changed line later means re-timing every shot after it.

## 2. Voice

```
$PY "$K/scripts/new_reel.py" . <slug>          # reels/<slug>/, a copy of the example story
```
Rewrite `reels/<slug>/story.json`; `references/story-json.md` explains each field. Then:
```
$PY "$K/scripts/toy_vo.py" reels/<slug> draft          # optional: free robotic voice, to test length and timing

$PY "$K/scripts/toy_vo.py" reels/<slug> gen hero 1     # the narrator reads the whole script in one request
$PY "$K/scripts/toy_vo.py" reels/<slug> gen cast       # the characters, two per request, 3 takes of each line
$PY "$K/scripts/toy_vo.py" reels/<slug> check hero 1   # misread words and the brand name
$PY "$K/scripts/toy_vo.py" reels/<slug> build 1        # joins, masters, re-checks; writes vo/master.wav and vo/vo.json
$PY "$K/scripts/toy_vo.py" reels/<slug> listen reels/<slug>/vo/master.wav
```
`draft`, `check` and `build` listen with Whisper. Without an NVIDIA GPU that can take 5-15 minutes, so run them in the background, one at a time.

If a word is misread, take another full hero take (`gen hero 2`, then `build 2`). Don't patch single narrator lines: the tone changes and
people hear it. You can't hear the result, so say that software did the checks and name the two or three spots the user should listen to.

**Stop for an OK** on `vo/master.wav`. The shots are timed to this exact file.

## 3. Scenes

Copy `vo/vo.json` over `scene/vo.json`. Set the brand, colours, caption key words and outro offer in `scene/config.ts`, replace
`public/logo.png`, then choose a world and rewrite the people, sets and shots in `scene/stage.ts`. Read `references/scenes.md` before touching it: the cast, props, sets,
camera distances and known traps. In short:
- Give each reel its own place, people and style. `scene/worlds.ts` has eight to start from; don't reuse the example's town square or story.
- About 30 shots for 50 s: a hard cut every 1-2 s, and every shot keeps moving a little.
- Every action lands on a spoken word (times from `vo.json`). Show the joke in the picture; don't only illustrate the words.
- Frame 0 is the hook: movement from the very first frame.
- Update `END`, `OUTRO`, `CUTS` and `shakes` too.

Review, look at every sheet yourself, fix, repeat:
```
npx tsc --noEmit -p reels/<slug>/scene
node strip.mjs <slug>                 # every 18th frame -> reels/<slug>/out/strip/sheet0.jpg ...
node stills.mjs <slug> 120,900        # a few frames at full quality -> reels/<slug>/out/stills/
```
Send the user one or two sheets here if the look is new to them.

## 4. Render, sound, check

```
node render.mjs <slug>                                                        # reels/<slug>/silent.mp4
$PY "$K/scripts/toy_finish.py" reels/<slug> "reels/<slug>/<Title> v1.mp4" --phone
$PY "$K/scripts/toy_qa.py" "reels/<slug>/<Title> v1.mp4"
```
The render takes minutes: run it in the background with nothing heavy beside it, and keep the default `--concurrency 2` on computers with
8 GB of RAM or less. Meanwhile write the new story's hits into `sfx.json`. Music is optional: put a track the user has the rights to in the
reel folder and name it in `sfx.json`.
A "pop" in the QA list is often just a camera shake: look at the frames before re-rendering. To change one shot later, render only its
frames (`--frames a-b --out part.mp4`) and splice them in with FFmpeg.

Send the draft, point out the best moments with times, and list everything you invented (a sample price, a made-up shop).

## Rules
- Own characters only. Never copy characters, logos or assets from Roblox, LEGO or any other game, toy or film.
- Use a real brand's name, logo or phone number only when the user is allowed to speak for it.
- No jokes about religion, caste, race, region, bodies or real private people.
- Mark invented prices and products as SAMPLE on screen.
- Don't clone or imitate a real person's voice.
- Don't post anything. The user publishes.
