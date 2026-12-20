# story.json and sfx.json

## story.json: the script and the voices

| Field | Meaning |
|---|---|
| `language` | Whisper language code of the spoken text (`en`, `hi`, `es`...) |
| `language_name`, `accent` | Used in the voice prompt, for example `"English"` and `"Natural, clear English"`, or `"Hinglish"` and `"Native Hindi pronunciation"` |
| `model` | `flash` (default, had a free tier in December 2026) or `pro` (better acting, paid). Any other value is sent to Gemini as the model id |
| `hero` | Name of the narrator in `lines` |
| `hero_is`, `cast` | Who they are, in one sentence each: age, manner, how they talk. `cast` sentences start with "is" |
| `seconds` | Target length of the whole voice-over |
| `say_notes` | Acting and pronunciation notes for the narrator, especially the brand name |
| `voices` | Gemini voice per person. Good set: lively narrator Puck, loud older man Algenib, practical woman Kore, street-smart man Zubenelgenubi, calm elderly man Charon. All names: https://ai.google.dev/gemini-api/docs/speech-generation |
| `draft_voices` | edge-tts voice, rate and pitch per person, for `toy_vo.py draft`. List: `edge-tts --list-voices` |
| `lines` | `who`, `say` (exactly what is spoken), `cap` (the caption) |
| `merge` | Caption words that are spoken as several words: `{"24": 2, "toytown.example": 4}` |
| `brand_name` | For the listening report |
| `brand_latin` | `[[script spelling, spelling sent to Gemini]]`. English brand names read better in Latin letters |
| `brand_key` | Regular expression that finds the brand in what Whisper hears |
| `brand_bad` | Regular expression of wrong pronunciations to reject |
| `aliases` | How Whisper spells English words, mapped back to the script's spelling: `{"toytown": "टॉय टाउन"}` |

For most languages `say` and `cap` are the same text. They differ when people read another script than the voice needs, for example Hindi in Devanagari for `say` and in Roman
letters for `cap`. `cap` must have the same number of words as `say`, after `merge`; the tool stops with the line that doesn't match. The four `brand_` fields may stay empty.

Write `say` in the language's own script: pronunciation is better than with Roman letters.

## vo.json: written by the tool

`words` (`w` caption word, `s`/`e` start and end in seconds, `sp` speaker, `line`), `segs` (when each person speaks), `mouth` (lip level 0-2 per frame) and `dur`.
Copy it to `scene/vo.json` after every `build` or `draft`.

## sfx.json: the sound effects

`{"end": END, "outro": OUTRO, "music": "", "events": [[time, sound, dB], ...]}` with the same `END` and `OUTRO` as `stage.ts`.

Sounds: boing ring clink flip thud step sad fanfare pop pop2 tick click whoosh whoosh_short stamp shimmer ding.
Levels: -5 to -8 for the big landing of the scene, -10 to -14 normal, -19 to -25 for quick repeats. Two to four sounds per second at the busiest.
