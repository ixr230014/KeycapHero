#!/usr/bin/env python3
"""Re-split a single-file index.html (e.g. the live artifact) into src/. Normally not needed:
src/ is the source of truth. Use only to re-import a build that was edited outside the repo.
Usage: python3 tools/split.py path/to/index.html"""
import sys, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
MODS = [  # (file, first line of the module's first statement, as a regex on that line)
 ('00-core.js', r'^const \$=s=>document\.querySelector'),
 ('10-dsp.js', r'^/\* -+ colour helpers'),
 ('20-charting.js', r'^/\* -+ charting -+'),
 ('30-transcribe.js', r'^/\* -+ AI note transcription'),
 ('31-stems.js', r'^/\* -+ AI stem split'),
 ('32-split-charts.js', r'^// beat grid with straight 16ths'),
 ('40-tab.js', r'^/\* -+ Guitar Pro tab import'),
 ('45-drums.js', r'^/\* -+ drums -+'),
 ('50-state.js', r'^/\* -+ state -+'),
 ('60-game.js', r'^/\* -+ game -+'),
 ('65-practice.js', r'^/\* -+ practice:'),
 ('70-band.js', r'^/\* -+ effects -+'),
 ('80-render.js', r'^/\* -+ rendering -+'),
 ('81-shader.js', r'^/\* -+ background: one self-contained WebGL'),
 ('82-visualizers.js', r'^/\* -+ visualizer stack'),
 ('85-hud.js', r'^/\* visor HUD'),
 ('86-draw.js', r'^function draw\(t,now\)'),
 ('90-input.js', r'^/\* -+ input -+'),
 ('95-library.js', r'^/\* -+ UI wiring -+'),
 ('96-menus.js', r'^/\* pause menu'),
]
s = open(sys.argv[1], encoding='utf-8').read()
L = s.split('\n')
def find(rx, start=0):
    hits = [i for i in range(start, len(L)) if re.search(rx, L[i])]
    assert hits, rx
    return hits[0]
cs = find(r'^<style>$'); ce = find(r'^</style>$', cs)
gs = find(r'^<script>$', find(r'^</main>$')); assert L[gs+1] == '{'
ge = len(L) - 1 - L[::-1].index('</script>'); assert L[ge-1] == '}'
starts = [find(rx, gs) for _, rx in MODS]
assert starts == sorted(starts) and starts[0] == gs + 2, starts
shell = L[:cs+1] + ['@@CSS@@'] + L[ce:gs+2] + ['@@GAME@@'] + L[ge-1:]
(R/'src/shell.html').write_text('\n'.join(shell), encoding='utf-8')
(R/'src/style.css').write_text('\n'.join(L[cs+1:ce]) + '\n', encoding='utf-8')
gd = R/'src/game'
for f in gd.glob('*.js'): f.unlink()
ends = starts[1:] + [ge-1]
for (name, _), a, b in zip(MODS, starts, ends):
    (gd/name).write_text('\n'.join(L[a:b]) + '\n', encoding='utf-8')
print('split into', len(MODS), 'modules')
