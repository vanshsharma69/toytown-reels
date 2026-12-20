# Scenes: how stage.ts works

Files in `reels/<slug>/scene/`:

| File | Holds |
|---|---|
| `config.ts` | brand, colours, caption key words, outro offer |
| `stage.ts` | actors, props and the shot list: this is what you rewrite |
| `sets.ts` | the example's sets (town square, town from above) and props: calendar, stamp, boards, podium, deck chair... |
| `worlds.ts` | eight more places, each with people, light and style (see below) |
| `kit.ts` | shapes, materials, people, faces, houses, street props |
| `dress.ts` | hair, hats and clothes: longHair puffs beanie cowboy chef crown topHat apron scarf sash glass |
| `renderer.ts` | sky, light, shadows, bloom. `DAY` is the default light |
| `Reel.tsx` | captions and outro cards |
| `vo.json` | word times |

The picture is a pure function of time. Never use Math.random(), Date or state between frames: two render workers draw frames in any order.
Use `rnd()`/`reseed()` while building, `t` while animating.

## Give every reel its own world
Don't put a new story in the example's town square. Pick or build a place that fits it. `worlds.ts` has eight to start from:

| No. | World | Style |
|---|---|---|
| 0 | moon: moon base, rocket, rover, alien | shiny plastic, hard sun, stars |
| 1 | beach: ice cream cart, palms, crab | smooth vinyl, midday |
| 2 | snow: log cabins, snowman, lights | soft clay, dusk |
| 3 | neon: city at night, robot noodle stand, wet street | plastic, neon glow |
| 4 | bakery: indoors, shelves, oven, cake | pastel clay |
| 5 | castle: knight, king, dragon | cartoon with ink outlines (`toon()`) |
| 6 | sea: submarine, octopus teacher, coral | vinyl, light from above |
| 7 | west: main street, horse sheriff | plastic, sunset |

`node stills.mjs <slug> 0,1,2,3,4,5,6,7 0.5 ToyWorlds` renders them. To use one: copy its scenery into a set in `sets.ts`, its people into `C` in `stage.ts`, and its `light`
into the `light` of your shots. `setLook('plastic' | 'vinyl' | 'clay')` must run before anything is built. `person(p, true)` makes the round vinyl body; the `Actor`
class animates faces of the block body only, so for round people keep the mood fixed per shot or stay with blocks.

## Shot list
`{a: start second, set: 'square', cam: (u, t, k) => c(position, lookAt, fov, roll), run: (t, u, k) => {...}, light?: (t, u) => ({...})}`
where t = reel time, u = seconds into the shot, k = 0..1 through it. All positions are relative to the set. Everything is hidden before each
shot runs, so a shot lists all it needs: `act('mayor', {...})` for people, `put(object, x, y, z, scale, rotation)` for props. `light` changes only the fields you give;
`NIGHT` and `HIGH` (aerial) are examples.

`act` fields: `p` position, `ry` turn, `mood` (smile awkward confident grin surprised kind annoyed), `look` [-1..1, -1..1], `talk: true` (lips follow the
voice: only for whoever is speaking), `head`, `lean`, `hop`, `walk` (a growing number), `sq` squash, `stub` stubble 0..1, `R`/`L` hand targets in torso
space (shoulder height about 0.72, face centre about y 1.27, z 0.45 in front of the face) with elbow poles `Rp`/`Lp`, `ear: 1` phone at the right ear
(with `R: EAR, Rp: EP`), `tR`/`tL` thumbs up, `hold` for a prop in front of the chest.

Helpers: `pop(t, t0)` bouncy 0→1, `hopAt(t, t0)`, `on(t, t0, d)`, `io` / `out` / `back` easing, `slam` drops a board, `puff` dust, `confetti`, `cheer`, `ring` phone arcs.

When you add, move or remove a shot, change `CUTS` at the bottom as well: captions use it so they don't hang over a cut.
`shakes` lists camera shakes as `[time, strength]`.

New set: build a group, `bake()` it (merges static parts, much faster), return moving things separately, add it to `O` and to `build` in `stage.ts`.

## People
A person is data: `skin`, `hair`, `hairStyle` (messy side slick bald none), `top`, `top2`, `pattern` (check stripe flower), `pants`, `shoe`, `glasses` (clear dark onhead),
`mustache`, `belly`, `chain`, `kurta`, `vest`, `bag`, `height`, `mood`. Add hats and hair from `dress.ts`; use `hairStyle: 'none'` under them.
Give each person one clear colour and one clear shape (a hat, a moustache, big hair) so they read at phone size. Invent new people for every story.

## Numbers that work (9:16 is narrow)
| Shot | Camera |
|---|---|
| One face | about 4.5-5 away, fov 41, height 2.1, look at y 2.1 |
| Two people, full | 8.5-9 away, fov 43, look at y 2.5 |
| Hero shot from below | height 0.95-1.3, 4.5-8 away, roll ±0.05 |
| Crowd in depth | camera height 6, look down the street, zigzag x, 1.5-2 units between people |
| Round (vinyl, clay) people | 9-9.6 away: their heads are big |

People are about 2.6 tall; two people stand at x ±0.95.

## Shot ideas that landed
A stamp hitting a calendar; a "hero shot" on rotating sun rays; a word board slamming down with a camera shake; people popping up from behind someone; one tiny
object alone in the frame, then the crowd that wants it; the viewer seeing the answer behind the hero before he does; something breaking quietly in the
background of the last line.

## Traps
- Captions sit at y 1300-1440 of 1920. Keep important props out of that band.
- Hands held at chest height disappear behind captions: thumbs up go beside the face (torso y about 1.1).
- A prop held to the lens covers the face: hold it beside the head.
- Waving arms in a group shot cover the neighbour's face: let only the people at the ends wave.
- White boards must be unlit (`MeshBasicMaterial`), or sunlight makes them bloom and the logo fades.
- If a bright scene looks foggy, raise `bloomFrom` above 1.1 or lower `exp`.
- See-through helmets need `depthWrite: false` (use `glass()`), or the face behind them disappears.
- Keep wires, flags and confetti off the logo.
- Aerial shots need a wider `span` (shadow area) and later `fog`.
- File names that differ only in capital letters break on Windows and macOS.
- Captions and signs use Poppins ExtraBold, which has Latin and Devanagari. For another script, put a bold font in `public/fonts/` and load it in `Reel.tsx`.
- The outro holds at least 3.3 s: logo board, the whole cast, then up to three cards (nothing below y 1536).
