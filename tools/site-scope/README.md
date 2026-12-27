# Oscilloscope looks (dev only)

The 20 looks for the website's oscilloscope shown to the owner on 27 Dec (`looks.py`, stills) and four of them moving (`move.py`: long exposure,
burnt film; `move2.py`: nixie wire, sparks). Long exposure was picked and is drawn live by `website/scope.js`. Needs numpy and OpenCV, `reese.json`
(the first five seconds of `website/assets/sounds/reese-bass.mp3` at 24 kHz, +-10000) and, for the moving ones, `base.png` and `rect.json`
(a screenshot of the presets part and the oscilloscope's place in it). `looks.py` also reads `../skin/tx/conc.jpg` from `tools/site-skin/`.
