import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt, fit, fit_one, run_A_b2_find as F
BASE_SPACE = list(fit_one.SPACE)
SEGS = {'bass': (lt.S + 'fit/clip.txt', [(0.05, 2.5), (3.55, 5.0), (5.65, 6.6), (7.0, 8.2)], (0.3, 2.45)),
        'acid': (lt.S + 'b3/fitacid.txt', [(0.0, 1.84), (1.85, 3.69), (3.7, 5.5), (5.6, 7.1)], (5.6, 7.1))}
ACID = [('filter.accent', 0, 1, 'lin'), ('voice.glide', 10, 200, 'log')]
FMX = [('fm.amount', 0, 0.9, 'lin')]
CFG = {
 'FM Growl Bass': (['FM_Growl', 'FM_Growl_2', 'Dispersed_FM_Growl'], 'bass', FMX),
 'Vowel Bass': (['YOI_Formant', 'Formant_Growl', 'Bernard_YOI_BASS'], 'bass', [('filter.vowel', 0, 1, 'lin')]),
 'Acid Bass': (['303_Acid', 'BS.SU_Acid', 'crunchy_acid_bass'], 'acid', ACID),
 'TB-303 Acid Line': (['TB303_Bass_Line_Emulator', 'VT_303', 'Grungy-303'], 'acid', ACID),
 'TB-303 Squelch': (['Squelch', 'Squelchboi', 'Squelcher'], 'acid', ACID),
 'Pursuit Screamer Bass': (['NB_-High_Testosterone_Acidbass', 'Stronk_Acid', 'Too_Much_Acid'], 'acid', ACID),
 'Moog Saw': (['Moogish Bright', 'Planet Fat', 'Mooga'], 'bass', []),
 'Moog Square': (['Fuzzy Square', 'PW Me', 'Moogy_B'], 'bass', []),
 'Moog Thick': (['Double Moog', 'BS.SU_Dirty_Moog', 'zZ-mamamoogya'], 'bass', []),
 'Minimoog Bass (Are Friends Electric?-style)': (["Bob's Bass", 'Fundamental', 'Little Grey One'], 'bass', []),
 'Taurus Pedal Bass': (['Tauruz', 'Soft Belly', 'Low Five Bass'], 'bass', []),
 'SH-101 Bass': (['Basic Boogie Bass 1', 'Bass Runner', 'Sawk'], 'bass', []),
 'Juno Sub Bass': (['Juno Skritch', 'zZ-Juno_60', 'zZ-SineJuno'], 'bass', []),
 'Hyperion Analog Bass (Gesaffelstein-style)': (['Miston_-_Cyberbass', 'cyber_long_bass', 'Pure Aggression - bass'], 'bass', []),
 'Sovietwave Analog Bass': (['Synthwave_Bass_Layer', 'Basic_Synthwave_Bass', 'Future Retro'], 'bass', []),
}
if __name__ == '__main__':
    out = lt.S + 'b3/A.json'; R = json.load(open(out)) if os.path.exists(out) else []; done = {(r['slot'], r['name']) for r in R}
    only = sys.argv[1:]
    for slot, (names, clip, xspace) in CFG.items():
        if only and slot not in only: continue
        fit.CLIP, fit.SEGS, fit.HELD = SEGS[clip]
        keep = {x[0] for x in xspace}; fit_one.SPACE = [s for s in BASE_SPACE if s[0] not in keep] + xspace
        for i, name in enumerate(names):
            if (slot, name) in done: continue
            try:
                it = F.find(name); base, tgt, meta = rip.prepare(it)
                o, sc = fit.fit(base, fit_one.space_for(base), tgt, gens=16)
            except Exception as e: print('FAIL', slot, name, repr(e)[:200], flush=True); continue
            r = dict(name=name, src=it['src'], path=it['path'], author=it.get('author', ''), target=tgt, base=base, patch=o, score=sc, meta=meta, slot=slot, key=f'A{i+1}')
            R.append(r); json.dump(R, open(out, 'w'), indent=1, default=str); print(slot, r['key'], name, round(sc, 2), flush=True)
