# <Title>: soundtrack cue sheet (template)

Format from github.com/mromidev/claude-animated-shorts (MIT, templates/audio/cues.md). Fill it from audio.py:
`sfx.cue_table(C, v_ref)` gives the SFX table, `music.Band.cues` the music map, `mix.py` the levels, `master.py` the
master line. Keep it next to the stems so any later picture change can be re-timed without guessing.

All sound is original: synthesized in numpy by `audio/sfx_gen.py` / `audio/instruments.py`, placed by `audio/sfx.py` /
`audio/music.py`, mixed by `mix.py` (level lock, no ducking), mastered by `master.py` (one linear gain + true-peak limiter).
Voice = `vo/voice.wav`, gain only (no EQ, no compression, no pitch, never re-timed).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, exactly the picture length |
| `music.wav` / `sfx.wav` | stems before the mix (mix.py sets their level against the voice) |

## Master loudness (own BS.1770-4 meter, cross-checked with ffmpeg ebur128)
- Integrated **-14.0 LUFS**, true peak **<= -1.5 dBTP** before AAC (<= -1 dBTP in the MP4), LRA ~2-3 LU
- Music **-6.0 dB** vs the voice (gated RMS) = 50 %; SFX loudest 400 ms window <= -6 LU vs the voice
- Limiter: max gain reduction, % of samples active

## Levels per shot (work/levels.md from mix.py)
| shot | time s | voice LUFS | music LU vs voice | sfx LU vs voice | bed LU vs voice |
|---|---|---|---|---|---|

## Music map (key, tempo; what plays where and why)
| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: ... |
| ... | ... | dead stop on the twist line, low drone continues |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness);
applied = min(naive, 0) - 6 LU + distance / intensity offsets, never above -6 LU. BEDS are integrated loudness, <= -6 LU.
Sounds placed in the world get the camera-distance low-pass and more reverb (timeline.dist_fx).

| # | time s | frame | cue | what | naive LU | applied LU | measured LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|---|
