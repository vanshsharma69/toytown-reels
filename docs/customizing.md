# Customizing

You can ask Claude for all of this in plain words. This page shows where things live if you want to look or edit yourself. Every reel is its own folder,
`toytown-studio/reels/<name>/`, so you can't break another reel.

## Your brand

- `public/logo.png`: your logo, wide, transparent background. It appears on the boards in the town and on the phone.
- `scene/config.ts`: website, contact line, four colours, the offer on the last card, and which caption words are yellow.

Only write offers that are true today.

## Another language

In `story.json` set `language`, `language_name` and `accent`, for example `"hi"`, `"Hinglish"` and `"Native Hindi pronunciation"`. Choose matching `draft_voices`.
Fields are explained in [story-json.md](../skills/toytown/references/story-json.md).

Captions use Poppins, which has Latin and Devanagari letters. For Tamil, Arabic, Japanese and so on, add a bold font to `public/fonts/` and load it in
`scene/Reel.tsx`. Word checking expects languages written with spaces between words, so Japanese, Chinese and Thai need extra work.

## Your own people and town

- People: `CAST` in `scene/kit.ts`. Skin, hair, clothes, glasses, moustache, height.
- Places: `scene/worlds.ts` has the eight worlds from the README, `scene/sets.ts` the town square of the example. Ask for any of them ("make it on the moon base") or for a
  new one ("a fishing village in Kerala").
- Style: shiny plastic, smooth vinyl, soft clay, or a cartoon with ink outlines.
- Light: noon, dusk, night, under water. One `light` setting changes the mood of a whole set.

## Music

None is included, because most tracks may not be redistributed. Put a track you have the rights to in the reel folder and name it in `sfx.json`:
`"music": "my-track.mp3"`. It gets quieter by itself while someone speaks.

## Voices

`voices` in `story.json` takes any Gemini voice name. `"model": "pro"` sounds more natural than `"flash"` and is paid.
