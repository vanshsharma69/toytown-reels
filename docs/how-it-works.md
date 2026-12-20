# How it works

```
idea -> story.json -> toy_vo.py -> master.wav + vo.json -> stage.ts -> render.mjs -> silent.mp4 -> toy_finish.py -> reel.mp4
         (script)     (voices)     (sound + word times)    (shots)     (pictures)                  (sound effects, mix)
```

## Files

```
skills/toytown/
  SKILL.md               the steps Claude follows
  references/            script advice, scene guide, file formats (read only when needed)
  scripts/
    setup_studio.py      checks the computer, creates the studio
    new_reel.py          copies the example into a new reel
    toy_vo.py            voices: draft, generate, check, build
    speech.py            Gemini requests, Whisper, matching words to the script
    master_vo.py         clean voice master with a clipping guard
    sounds.py            17 synthesized sound effects
    toy_finish.py        mix and final mp4
    toy_qa.py            black, frozen and popping frames
  assets/
    studio/              package.json, render and review tools
    reel/                a complete example: story, 3D code, eight worlds, sample brand

toytown-studio/          created on your computer
  node_modules/ .venv/
  reels/<name>/          one folder per video
```

## Design choices

- **Code instead of AI video.** Characters look the same in every shot, text is always readable, and one shot can be changed without touching the others.
- **The voice comes first.** Every action in `stage.ts` is timed to a word in `vo.json`, so the voice has to be final before the shots are built.
- **One narrator take.** The narrator reads the whole script in one request, including the other characters' lines. Those are then cut out and replaced with
  the characters' own recordings. The narrator's tone stays the same from start to end.
- **The voice is checked by listening.** Whisper transcribes the result and the tool compares it with the script line by line. Brand names are checked eight
  times, because speech models often get them wrong.
- **Pictures depend only on time.** Every frame is a pure function of its time, so several workers can render in any order and a single shot can be rendered again.
- **No downloaded assets.** Houses, people and props are built from simple shapes in code, and sound effects are synthesized, so there is nothing to license.
