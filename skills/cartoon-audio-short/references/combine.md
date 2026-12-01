# What to combine from other skills and projects

The owner's note (16 Nov 2026): "we have many skills like lemo opuscar … we can use that to combine". This is the map of
what was taken, what can still be taken, and what must not be. Check a licence line here before copying code.

## Already in the kit (Look v4)

| From | Licence | What | Where it lives now |
|---|---|---|---|
| `~/lemo-opuscar` `core/lib.js:18-42` | MIT (LemoLab) | overshoot-free multi-key interpolation | `motion.js` `track()` |
| `~/lemo-opuscar` `styles/hd-2d` (idea) | MIT | lit billboards, practical lights that cast character shadows, a fill that follows the hero | lamp pool + card shadow proxy in `main.js`, pillow normal in `shade.js` |
| `~/lemo-opuscar` `styles/tilt-shift/demo/sky.js:61-80` (idea) | MIT | environment baked from the scene's own sky, no HDRI download | reflection probes (`envFor`, `ENV`) |
| `~/lemo-opuscar` `styles/teardown` `parts.js` (idea), `~/diorama/templates/geometry.js` (idea) | MIT | rounded lofts, chamfered boxes | `geo.js` (`rbox`, `rrect`, `extrude`, `roundBox`) |
| `~/.claude/skills/chonimate` `template/src/rig/char.tsx:158-319` | ours | features sliding round a turning head, face parts as numbers | `face.js` (`turnK`, values) |
| `~/.claude/skills/chonimate` `scripts/chono.py:445-464` | ours | one mouth track per speaker | `tools/lines2js.py` (`TALK`) |
| `~/.claude/skills/cartoon-3d-short` `templates/bridge/build.ts:31-46, 424-470` (idea) | MIT (mromidev) | GLB props turned into two-tone toon | `glb.js` `loadGLB` |
| `~/shorts/garbage-truck/web/truck.js` | ours | `ribbon`, `sidePanel`, `roundBox` | `geo.js` |
| three.js r160 `examples/jsm` | MIT | RoundedBoxGeometry, GLTFLoader, BufferGeometryUtils | `kit/vendor/jsm/` (from the npm cache, `tar --force-local`) |

## Deliberately not taken

- **lemo-opuscar's photographic stack** (GTAO, HDRI lighting, RectArea softboxes, MeshPhysical materials, the IMI video
  look). The owner chose "cartoon ink look, upgraded" on 16 Nov 2026. RectArea lights also cannot light the two-tone Lambert.
  If the owner later asks for the soft realistic look, build it as a separate mode; do not bend the ink look toward it.
- **lemo-opuscar's addons folder**: it is three r170. This kit is r160. Take addons only from the r160 package.
- **OpenMontage** (`~/OpenMontage`, AGPL-3.0): ideas only, never code. Its reviewer and voice-direction checklists are worth
  reading before a long explainer.

## Still on the shelf (ideas for a later pass)

| Idea | Source | Effort |
|---|---|---|
| 3D-anchored labels with leader lines and perspective dimension lines for Stage 5 explainers | `~/lemo-opuscar/styles/teardown/demo/src/overlay.js:37-86` (MIT) | medium: restyle to Mitr and the calm caption kinds |
| Exploded views with wave-staggered lift and mechanical landing | `~/lemo-opuscar/styles/teardown/demo/src/main.js:162-181` | medium |
| Walkers that pick front / back by walk direction | `cartoon-3d-short` `cast.ts:161-165` | small (the owner's rule is "always the front", so only for crowd extras seen from behind) |
| Mocap timing for walks and dances | `~/OpenMontage/ink-theater/mocap/bvh2clip.mjs` (AGPL: re-implement, CMU data is free) | medium |
| Glossy floors (planar reflection at half size), height fog, light shafts, glare streaks | this plan's optional items | small-medium each |

## Real 3D models (second tier)

Procedural props (`props.js`) are the default. For a hero prop that must look real:

1. **Blender MCP** (server `blender`, user-level): Blender 4.5.14 is portable at
   `~/Tools/blender-4.5.14-windows-x64/blender.exe` and must be **opened by the owner** with the MCP add-on running.
   `search_assets` → `import_asset` (Poly Haven / Poly Pizza, CC0 only) → decimate to ≤ 5k triangles → export GLB ≤ 2 MB.
   `generate_3d` may cost the owner a credit: only when they ask.
2. Or fetch a CC0 GLB with **Node** (`fetch`): curl and Python TLS fail on this PC.
3. Put it in the project's `web/assets/models/` and list file, source URL and licence in `SOURCES.md` next to it.
4. `const m = await loadGLB(K, './assets/models/x.glb', { h: 0.45, colors: { shade: '#e8c05a' } })` in an async `build`.
   At most ~3 per episode. Check the ink (`HASH='#e'`): a dense or faceted mesh draws a line on every facet; decimate and
   pass `smooth: true`.

Models already on disk (all CC0): `~/lemo-opuscar/core/assets/polyhaven/` (desk lamp arm, tea set, 2 studio HDRIs: the HDRIs
are not for this look).

## Machine notes that decide what is possible

- Intel UHD, ~5 GB free RAM, C: nearly full: one renderer at a time, no 4K default, clean frame folders only with the owner's OK.
- Network: Node `fetch` and `uv` work; curl and Python `requests` fail TLS unless `truststore.inject_into_ssl()` is used
  (the chonimate venv has it; `tts_en.py` uses it). No web search.
