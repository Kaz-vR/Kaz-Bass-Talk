# Website textures (dev only)

`tx.py` and `tx2.py` draw every texture with noise (needs numpy and Pillow): `mkdir tx && python3 tx.py [name ...]` writes to `tx/`.
`skins.mjs` holds the CSS of the 20 looks shown to the owner on 27 Dec and of the picked mix. The website uses (tx name → `website/assets/skin/`):
leak-t → leak, fog-d → fog-presets, fog-s → fog-specs, conc → concrete, conc-r → concrete-red, crk-h → crack, crk-r → crack-red,
paint-b → paint, wear → wear, g1 / g2 → grain-1 / grain-2 (the PNGs saved as WebP).
