# Contributing

Thank you for helping. Good first contributions: try the skill on macOS or Linux and report back, add a new set (a beach, a school, a village in your
country), add a sound effect, or improve a page of the docs.

## Report a problem

Open an issue with your operating system, the command, and the full error text. Remove API keys and private paths first.

## Change something

1. Fork the repository and create a branch.
2. Point Claude Code at your copy: `claude --plugin-dir <path to the repository>`.
3. Check your change:
   ```
   python skills/toytown/scripts/setup_studio.py studio --install
   python skills/toytown/scripts/new_reel.py studio test
   cd studio
   npx tsc --noEmit -p reels/test/scene
   node strip.mjs test
   ```
   Look at the contact sheets in `reels/test/out/strip`. The bundled example must still look right. `studio/` is ignored by git.
4. Add a line to `CHANGELOG.md` and open a pull request. For anything visual, include a before and an after picture.

## Rules for this repository

- Own work only: no models, textures, sounds, music or characters from games, films or other creators.
- No real brands, phone numbers or people in the example.
- No API keys, and nothing that collects data.
- `SKILL.md` stays short. Details go into `references/`, which Claude reads only when needed.
- Package versions are pinned. Change one only after rendering the example with it.
- Frames are pure functions of time: no `Math.random()` or `Date` in the scene code.

By contributing you agree that your work is published under the MIT licence.
