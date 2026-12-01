"""New 2.5D project (Windows-safe replacement for setup.sh):  python new_project.py <project_dir> [--from <existing project>]
   Copies the engine (Look v4), vendored three.js + toon.ts (types stripped), tools, and the soldier example story/audio, or
   with --from another project's own modules + script + voice (best start for a modern story: --from <kit>/example/truck).
   Installs Playwright locally (one Chromium, ~150 MB, cached after the first time)."""
import sys, shutil, subprocess, pathlib, os
K = pathlib.Path(__file__).resolve().parent.parent; P = pathlib.Path(sys.argv[1]).expanduser().resolve()
src = pathlib.Path(sys.argv[sys.argv.index('--from') + 1]).expanduser().resolve() if '--from' in sys.argv else None
if P.exists() and any(P.iterdir()): sys.exit(f'{P} is not empty')
for d in ('web/lib', 'work', 'stills', 'out', 'vo', 'src'): (P / d).mkdir(parents=True, exist_ok=True)
for f in (K / 'engine').glob('*'):
    if f.suffix in ('.js', '.html') and not f.name.endswith('.bak'): shutil.copy(f, P / 'web' / f.name)
shutil.copytree(K / 'engine/fonts', P / 'web/fonts')   # Mitr caption font (OFL), loaded by main.js
shutil.copy(K / 'vendor/three.module.js', P / 'web/lib/three.module.js')
shutil.copytree(K / 'vendor/jsm', P / 'web/lib/jsm')    # v4: three r160 addons (RoundedBoxGeometry, GLTFLoader, BufferGeometryUtils) for geo.js / glb.js
subprocess.run(['node', '-e', "const m=require('node:module'),fs=require('fs');fs.writeFileSync(process.argv[2],m.stripTypeScriptTypes(fs.readFileSync(process.argv[1],'utf8'),{mode:'transform'}))",
                str(K / 'vendor/toon.ts'), str(P / 'web/toonbase.js')], check=True, capture_output=True)
if src:
    # the other project's story, cast, sets and its own painters come along; the ENGINE (main / shade / post / motion / build /
    # geo / life / glb / face / props / boards) comes from the kit, so an old project's copy never downgrades it.
    # --keep-engine also copies that project's main.js (only for pre-world.js projects whose world lives inside main.js).
    # v4.1: EVERY project module comes along (story, cast, world, layout, its own set files ...), not a fixed list of names.
    engine = {f.name for f in (K / 'engine').glob('*.js')} - {'paint.js'} | {'toon.js', 'toonbase.js'}
    if '--keep-engine' in sys.argv: engine.discard('main.js')
    for f in sorted((src / 'web').glob('*.js')):
        if f.name not in engine: shutil.copy(f, P / 'web' / f.name)
    # ... and what the sound needs: the script, the timed lines, the voice, the cue sheet (e.g. --from kit/example/truck)
    for n in ('audio.py', 'script.json', 'script.md', 'src/lines.json', 'vo/voice.wav', 'work/cues.md'):
        if (src / n).exists(): shutil.copy(src / n, P / n)
else:
    shutil.copy(K / 'example/soldier/story.js', P / 'web/story.js'); shutil.copy(K / 'example/soldier/audio.py', P / 'audio.py')
cast = P / 'web' / ('cast.js' if (P / 'web/cast.js').exists() else 'roman.js')
# toon.js = toonbase.js + face.js (v4 face rig) + the cast file, one module scope. Rebuild after every cast edit:
#   cat web/toonbase.js web/face.js web/cast.js > web/toon.js
(P / 'web/toon.js').write_text((P / 'web/toonbase.js').read_text(encoding='utf-8') + (P / 'web/face.js').read_text(encoding='utf-8') + (cast).read_text(encoding='utf-8'), encoding='utf-8')
for f in (K / 'tools').glob('*'):
    if f.suffix in ('.mjs', '.py', '.sh') and f.name not in ('new_project.py', 'upgrade_look_v2.py', 'setup.sh'): shutil.copy(f, P / f.name)
(P / 'audio').mkdir(exist_ok=True)
for f in (K / 'tools/audio').glob('*'):
    if f.suffix in ('.py', '.md'): shutil.copy(f, P / 'audio' / f.name)   # numpy-only sound kit (dsp, sfx_gen, sfx, music, instruments, timeline)
subprocess.run('npm init -y && npm i playwright', cwd=P, shell=True, check=True, capture_output=True)
subprocess.run('npx playwright install chromium', cwd=P, shell=True, capture_output=True)
print('ready:', P, '\n  cast edits ->  cat web/toonbase.js web/face.js web/cast.js > web/toon.js   |   render:  ANGLE=d3d11 node render.mjs stills/a "0,100"')
