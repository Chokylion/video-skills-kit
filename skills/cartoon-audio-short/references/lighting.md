# Lighting reference (Look v4)

The owner's rule: light is **smooth**. It slides across the character and the set as the camera moves, and glow never
blinks. This file is how to get that. Numbers for the reference look are still in `look-spec.md`.

## A light preset

`story.js` exports `LIGHTS` (named presets) and `lightFor(shot, f)`. A preset is one object:

| Field | What it does | Typical |
|---|---|---|
| `az`, `el` | where the sun stands, in degrees. **`az` is not the compass of `AZ`:** `az 0` = east (+x), `az 90` = south (+z), so compass bearing = `az + 90` (a sun in the WSW = `az 175`). With `rel: true` it is relative to the shot's average camera heading instead: 0 = backlight, +90 = screen right | day 75 / 48, golden 6 / 7 |
| `lit`, `shade`, `lift3` | colour of sunlit / shaded surfaces (linear RGB) and a small floor added in shade | day `[1.58,1.5,1.33]` / `[.3,.29,.36]` |
| `shadeLo` | v4: shade colour of faces that look **down** (ground bounce). Leave out = same as `shade` | a warmer, slightly brighter `shade` |
| `term`, `lambert`, `sideK`, `bounce`, `wsat` | terminator softness and small form terms | 0.2 / 0.35 / 0.84 |
| `shadowExt` | fixed shadow frustum half-size in metres (interiors). Leave out = fitted to the camera | 5-16 |
| `shadowSoft` | v4: shadow edge softness in **centimetres** | day 2, golden 3, interior 4 |
| `actorShadow` | cards cast real sun shadows (through their light-facing proxy) | golden hour |
| `lamps` | v4: practical lights, see below | |
| `bloom` | glow: a number (intensity) or `{ intensity, radius, halo }` | 0.5 |
| `charTint`, `charShade`, `charGrad`, `bodyGrad`, `sideTint`, `cardGain`, `cardPt` | card colour, shade floor, side-shading strength, lamp response | |
| `grade`, `gradeAmt`, `sky5`, `cloud`, `clouds`, `cloudDrift`, `sunSprite`, `fog`, `fogNear`, `fogFar`, `sky*` | grade, sky, clouds, fog | |

`sunI` and `hemi` do nothing in the two-tone world shader (the sun's colour is normalised, ambient is zeroed). Set
brightness with `lit` / `shade`.

## Lamps (v4)

```js
night: { ...night0, cardPt: 1.2, lamps: [
  { kind: 'spot', pos: [3.0, 5.2, 3.0], to: [1.5, 0, 4.6], color: '#ffd9a0', I: 60, dist: 14, angle: 50, pen: 0.8, shadow: true, soft: 3 },
  { kind: 'point', pos: [-0.4, 2.2, 4.4], color: '#ffe2b8', I: 12, dist: 5, flick: 1 } ] }
```

- `kind` `'spot'` (default) or `'point'`. Only spots cast shadows. `to` = where a spot aims.
- `I` is in candela and **must grow with the distance** to what the lamp lights. The light falls off with `decay`
  (default 1.6) and is zero beyond `dist` (default 8 m for a spot, 4 m for a point): set `dist` ≥ 1.5 × that distance.
  Rule that fits every lamp measured so far: **`I ≈ 4.5 × d^1.6`** (d in metres from the lamp to the subject):

  | d | 0.4 m (phone on a face) | 1.5 m (desk lamp) | 3 m (ceiling fitting) | 5 m (street lamp overhead) | 8 m (lamp across the road) | 15-20 m (headlights) |
  |---|---|---|---|---|---|---|
  | `I` | 4-8 (point) | 9-15 | 25-35 | 55-70 | 110-130 | 300-500 |

  Start at the rule, then look at a still: a white or pale object right under the lamp burns out first (the white truck
  did above `I 70` at 5 m). Cards answer more weakly than walls (their colour is applied twice): raise `cardPt`
  (1.0-1.6) before raising `I`.
- `shadow: true` spots are placed first in the pool. The first one is the **key lamp**: every card's shadow proxy turns to
  it, so a character's shadow on a wall keeps its whole silhouette from any camera side.
- `flick: n` multiplies the lamp by `worldAt(f).flick[n]`, the same value that drives a flickering emissive tube.
- `lamps` may be a function of the world state, and `worldAt(f).lamps` adds more for one frame range (a torch, a beacon).
- The pool (how many spots, points and shadow spots exist) is fixed at start from the largest `lamps` array in `LIGHTS`, or
  from `export const LAMPS = { spot, point, shadow }` in `story.js`. Unused lamps are set to intensity 0.
- Pair every lamp with something that visibly glows (`emissive()` bulb) and, on floors, a `B.lightPool` or the lamp's own
  spot cone. A lamp nobody can see reads as a mistake.

## What glows

`emissive(hex, k, { glow })` makes an unlit material and tags it for the glow pass. `glow` defaults from `k`:
k ≤ 1.4 no glow (screens, boards), k 2.4 full glow (tubes, bulbs). The glow pass has **no threshold**: it draws only tagged
materials (occluded correctly by everything else, cards included) and blurs them. So:

- flicker by changing the material's colour or a lamp's `flick`; the glow fades with it instead of popping on and off;
- a lit window, LED or screen that should glow a little: `emissive('#ffd89a', 1.5, { glow: 0.35 })`;
- shader materials (the X-ray shell) glow if you set `material.userData.glow = 0.5`;
- `bloom: { intensity: 0.5, radius: 0.6, halo: 0.1 }`: `halo` is the wide warm veil (an old story's `filmAt().halo`
  lands on it). Keep `intensity` 0.4-0.7.

## Shadows

- Sun: 4096 map, 17-tap PCF, `shadowSoft` in cm. Crisp in daylight (2), softer indoors (4).
- Cards: with `actorShadow` (sun) or a shadow lamp, the shadow comes from a hidden copy of the card that faces the light.
  The visible card looks up its own shadow 0.9 m nearer the light, so the proxy never shades the card itself.
- Under every standing card: the multiply contact pool (turns with the card). Under furniture: `B.contact(parent, x, y, z, w, d)`.
  This look has no ambient occlusion; contact decals do that job.

## Light on characters

The drawing itself is painted with a fixed top light. Direction comes from the card shader:

- a **wide pillow** (blur 5 % of the card height) shades a whole head or torso from the sunlit side to the far side;
- a **narrow pillow** (1.2 %) tips the normal at the silhouette, so lamps rim-light the edge that faces them, even from behind.

Both are baked per drawing into a 120×200 map (one texture read per pixel). Nothing is redrawn when the light or camera
moves, so an orbit shows the light sliding across the face. Tune with `charGrad` / `bodyGrad` (strength) and, for tests,
`#bev=w:,w2:,k:,v:`. Keep heads at ≥ .86 value: raise `charShade` if a face goes muddy.

## Reflections (metal and glass only)

`world.js`: `export const probe = (shot) => [x, y, z]` (a point about head height in the middle of the set, or `null`).
The engine bakes one 128 px cube map per set + light preset the first time it is needed, with cards hidden, and gives it
to every `metal()` and `glass()` material. Cost per frame: none.

- `metal(color, { shininess, reflect })`: `reflect` 0.2-0.4 for painted steel, 0.5 for chrome.
- `glass(color, { opacity })`: windows, screens, water panes. Put it ≥ 3 cm in front of what it covers and set
  `mesh.userData.ndSkip = true`.
- Changing the light a lot inside one preset (a blackout)? Give the dark state its own preset name so it gets its own bake.

## Recipes

| Mood | Preset notes |
|---|---|
| Day street | `az 75 el 48`, `shadowSoft 2`, clouds drifting, no lamps, bloom off or 0.3 |
| Golden / sunrise | `rel: true, az 6-12, el 6-9`, `actorShadow`, `sunSprite`, `shadowSoft 3`, `sky5: 'golden' / 'dawn'`, bloom 0.5 |
| Night street | blue `lit` ≈ `[.5,.58,.95]`, `shade` ≈ `[.2,.22,.46]`, one shadow spot per lamp post in frame (I 50-90), emissive windows `glow .3`, bloom 0.55, `halo 0.12` |
| Night room | sun as weak moonlight from the window (`shadowExt 5`), a desk-lamp spot with `shadow: true` (I 25-35), a phone / laptop point (I 4-8, `dist 2.5`), `cardPt 1.3` |
| Dream / liminal | low contrast `lit` ≈ `shade`, emissive tubes in flicker groups, lamps optional, fog close |
| X-ray / stage | dark fog, `K.xray()` shells with `userData.glow`, counters as emissive boards, bloom 0.7 |

## Checks before the long render

- 12 consecutive frames of every shot with flickering lights or thin lines (`strip.py`): no patch that toggles.
- One still per lamp, somewhere in the film: the lamp's source is visible and glowing, the character's shadow falls where
  the lamp says. Not every shot can show its lamps (a reverse angle has them behind the lens); once per lamp is the rule.
- An orbit shot: start / middle / end stills, the lit side of the face moves with the camera.
