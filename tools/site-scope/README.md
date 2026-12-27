# Oscilloscope looks (dev only)

The 20 looks for the website's oscilloscope shown to the owner on 27 Dec (`looks.py`, stills) and four of them moving (`move.py`: long exposure,
burnt film; `move2.py`: nixie wire, sparks). Long exposure was live for a short while (`long-exposure.js`, how to use it: commit "the oscilloscope is a long exposure"); the owner then put the original oscilloscope back, and after that picked nixie version 6, heat (`nixie.py`, moving: `heat.py`), which `website/scope.js` draws live. Needs numpy and OpenCV, `reese.json`
(the first five seconds of `website/assets/sounds/reese-bass.mp3` at 24 kHz, +-10000) and, for the moving ones, `base.png` and `rect.json`
(a screenshot of the presets part and the oscilloscope's place in it). `looks.py` also reads `../skin/tx/conc.jpg` from `tools/site-skin/`.
Six versions of the nixie wire: `nixie.py` (writes to `nix/`).
