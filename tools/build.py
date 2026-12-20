#!/usr/bin/env python3
"""Build Keycap Hero from src/.
  python3 tools/build.py            -> dist/artifact/ (single-file index.html + assets, for the claude.ai artifact)
  python3 tools/build.py --pages    -> also rebuilds docs/ (GitHub Pages: multiplayer hooks + web loader)
  python3 tools/build.py --check F  -> exit 1 unless the built artifact index.html equals file F byte for byte
The artifact build is the game as is. The Pages build adds tools/mp_hooks.py anchors, mp.js, trystero.js,
the ONNX runtime and coi-serviceworker (cross-origin isolation on GitHub Pages)."""
import sys, pathlib, shutil, hashlib, re
R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R/'tools')); import mp_hooks

def game_html():
    shell = (R/'src/shell.html').read_text(encoding='utf-8')
    css = (R/'src/style.css').read_text(encoding='utf-8')[:-1]
    js = ''.join(f.read_text(encoding='utf-8') for f in sorted((R/'src/game').glob('*.js')))[:-1]
    assert shell.count('@@CSS@@') == 1 and shell.count('@@GAME@@') == 1
    return shell.replace('@@CSS@@', css).replace('@@GAME@@', js)

ART_ASSETS = ['bp.js', 'sep.js', 'ss.js', 'model', 'sep']          # served beside index.html in the artifact
WEB_ASSETS = ART_ASSETS + ['mp.js', 'trystero.js', 'ort', 'coi-serviceworker.min.js', 'NOTICE.txt']
WEB_HEAD = """<script>/*web build*/window.__ortURL=new URL('ort/ort.min.js',location.href).href;window.__ortWP=window.__ORTP=new URL('ort/',location.href).href;
window.coi={coepCredentialless:()=>true,quiet:true};</script>
<script src="coi-serviceworker.min.js"></script>
"""

def copy(names, dst):
    for n in names:
        p = R/'assets'/n; q = dst/n
        if p.is_dir(): shutil.copytree(p, q, dirs_exist_ok=True)
        else: shutil.copy2(p, q)

def main(a):
    html = game_html()
    if '--check' in a:
        want = open(a[a.index('--check')+1], encoding='utf-8').read()
        ok = html == want
        print('artifact build', 'MATCHES' if ok else 'DIFFERS from', a[a.index('--check')+1]); sys.exit(0 if ok else 1)
    d = R/'dist/artifact'; shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
    (d/'index.html').write_text(html, encoding='utf-8'); copy(ART_ASSETS, d)
    ver = re.search(r'\d{10}-[0-9a-f]{4}', html)
    print('dist/artifact/index.html', len(html.encode()), 'bytes, sha256', hashlib.sha256(html.encode()).hexdigest()[:16])
    if '--pages' in a:
        w = mp_hooks.patch(html)
        i = w.index('<head>') + len('<head>\n'); w = w[:i] + WEB_HEAD + '\n' + w[i:]
        d = R/'docs'; copy(WEB_ASSETS, d); (d/'.nojekyll').touch()
        (d/'index.html').write_text(w, encoding='utf-8'); print('docs/index.html rebuilt')
if __name__ == '__main__': main(sys.argv[1:])
