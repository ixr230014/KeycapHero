# Keycap Hero: notes for Claude

Browser rhythm game: keyboard fret lanes, auto-charting from an mp3 (DSP + in-browser AI stem split), Guitar Pro tab import, shader visuals, P2P multiplayer on the web build.
`src/` is the single source. Edit modules there, never a built `index.html`.

## Layout
- `src/shell.html`: page markup (head, menus, panels) with `@@CSS@@` and `@@GAME@@` slots.
- `src/style.css`: all CSS.
- `src/game/NN-*.js`: the game script, concatenated in filename order into ONE block-scoped `<script>{ ... }`. Every module shares one scope: no imports/exports, top-level names are visible to all later modules (and earlier ones at call time). Keep the order.

| Module | Contents |
|---|---|
| 00-core | `$`, LANES, DIFF, constants, loudness normalisation |
| 10-dsp | colour helpers, FFT, HPSS guitar layer, onsets, tempo, beat tracking |
| 20-charting | chart building, one-part-reduced-per-difficulty, open notes |
| 25-pitch | `songPitch`: Basic Pitch note strengths of the whole mix in CPU workers at load (`A.pit`, kept in IndexedDB; model/pitch.json is the ONNX file). All audio guitar charts take starts (`pitPeaks`) and pitches (`pitched`) from it; no split needed |
| 30-transcribe | Basic Pitch AI note transcription (bp.js, model/) |
| 31-stems | SCNet AI stem split (sep.js, sep/), quick DSP split, workers, IndexedDB stems, YIN, vocal/stem events |
| 32-split-charts | flow grid, `easyFrom`, `splitChart`, `reelChart` (auto part), `quickAuto` |
| 33-patterns | `patternize`: last step for charts made from audio. Groups bars that sound alike and gives them one rhythm, contour and chord set (never tabs or drums) |
| 40-tab | Guitar Pro import (alphaTab), `tabAlign` (linear, path, chroma DTW, `drumPick`), tab highlight reel |
| 41-fret-charts | Clone Hero import (.chart, .mid, .sng, .zip, song folders): readers, `chAlign` to the player's mp3, `fretChart`/`fretDrums`, reduction for missing difficulties. Lives in the `TAB` slot (`TAB.T.fr`) |
| 45-drums | drum charts, demo track stub |
| 50-state | settings `S`, state, `loadBuffer`, `trillify`, drum piece drawing. Songs start with a light `A` (`A.light`: length and loudness, no FFT) when a Clone Hero chart comes with them or no source is picked; `fullA()` runs the real analysis the first time a chart is made from audio |
| 60-game | SFX, sections, Boost phrases, ZONE meter, judging, `start`/`finish` (`introSkip`: long intros are skipped, `G.sk` is the song time playback starts at), stray taps |
| 65-practice | practice mode, Signalsmith/WSOLA stretch (ss.js), loops |
| 70-band | bandmate highways (`window.__kh.band`), VS CPU, full/compact band view |
| 80-render | geometry, song seed, graphics level (`GFX`, `GQ()<0` = low or potato, `POT()` = potato: gate new effects on it, but never the hit burst: flame, ring, sparks, key glow). Playfield scale `dpr`, HUD canvas scale `hdp` |
| 81-shader | WebGL background shader |
| 82-visualizers | visualizer stack, palettes, themes |
| 85-hud | visor HUD, gutter slams, `hudClean` |
| 86-draw | `draw`/`draw0` frame renderer, `hud`, `loop` (largest module, one function) |
| 90-input | keyboard input |
| 95-library | DDR-style song wheel, library (IndexedDB), main UI wiring |
| 96-menus | pause menu, calibration, fret layouts, key rollover test, long-job UI |

- `assets/`: files served beside index.html (bp.js, sep.js, ss.js, model/, sep/) plus web-only files (mp.js multiplayer, trystero.js, ort/, coi-serviceworker, NOTICE.txt).
- `tools/build.py`: builds; `tools/mp_hooks.py`: multiplayer hooks for the web build (text anchors, each must match once); `tools/split.py`: re-imports a single-file index.html into `src/` (only if someone edited a build directly).
- `docs/`: GitHub Pages output (built, committed). `releases/`: frozen exe zip.

## Build and publish
- `python3 tools/build.py` -> `dist/artifact/` (git-ignored). Single-file `index.html` + assets for the claude.ai artifact.
- `python3 tools/build.py --pages` -> rewrites `docs/` (adds mp_hooks, web loader header, web assets).
- `python3 tools/build.py --check FILE` -> verifies the artifact build equals FILE byte for byte.
- Artifact: slug `e4117a9e-a876-4ed0-8008-fabc8b11497c`. Publish `dist/artifact/index.html` (and any changed asset) with `publish_files`, patch mode. Version ids look like `1797736695-bd9f`.
- Pages: https://ixr230014.github.io/KeycapHero/ deploys from `main` `/docs`. Commit `docs/` to main and push.
- If a game change touches `loadBuffer`, `rechart`, `start`, `pause`, `finish` or `window.__kh={`, the mp_hooks anchors may break; the build fails loudly. Fix the anchor in `tools/mp_hooks.py`. New chart post-processing in `rechart()` must also be reachable from mp.js (it builds band charts through the bridge).

## Rules from Eli
- Never update the live artifact or Pages until Eli explicitly says push/go/ship. Work on a branch until then.
- Exe builds are abandoned (frozen). GitHub Pages is the official distribution.
- Visual/screenshot checks only when Eli asks for them in that request.
- No em-dashes anywhere (code comments, UI, messages).
- The page must name no artists or songs (it is shared with friends).
- No sounds for misses, Boost or menus. Shift power is "Boost". Zone tiers LOOSE / STEADY / DIALED / LOCKED IN / APEX. Mirror removed. Compact band view is the default. Fast single-note streams alternate adjacent keys; chords stay chords. Space is not a note input.
- Keep HUD text and the note highway readable; no faces/eyeballs, red hurt flash or hit pillars.
- Keep requests lean: read only the modules a change needs.
