import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt, fit, fit_one, run_A_b2_find as F
BASE_SPACE = list(fit_one.SPACE)
SEGS = {'bass': (lt.S + 'fit/clip.txt', [(0.05, 2.5), (3.55, 5.0), (5.65, 6.6), (7.0, 8.2)], (0.3, 2.45)),
        'acid': (lt.S + 'b3/fitacid.txt', [(0.0, 1.84), (1.85, 3.69), (3.7, 5.5), (5.6, 7.1)], (5.6, 7.1))}
ACID = [('filter.accent', 0, 1, 'lin'), ('voice.glide', 10, 200, 'log')]
FMX = [('fm.amount', 0, 0.9, 'lin')]
FMX = [('fm.amount', 0, 0.9, 'lin')]
CFG = {
 'Fuzz Bass': (['Fuzzzy', 'Distortion_Bass', 'Simple Dirt Bass'], 'bass', []),
 'Hoover Bass': (['Hefty_Hoover', 'Hoover Thick', 'Hoover Garage'], 'bass', []),
 'Alpha Juno Hoover (Mentasm-style)': (['Accurate_Hoover', 'Accurate_Hoover_3.1', 'Psychill Alpha Bass 1'], 'bass', []),
 'FM Bass': (['FM_Middy_Bass', 'Wub FM Sine Bass Bass', 'FM_Saw'], 'bass', FMX),
 'Metallic Bass': (['Metallic_Bass', 'METALIC_BASS', 'metallic_bass'], 'bass', FMX),
 'DX7 Bass 1': (['FM_E-Bass_1', 'Basic FM 3', 'Dat_FM'], 'bass', FMX),
 'Wavetable Bass': (['MorphBass', 'MorphBass2', 'Bass Simple Unstable'], 'bass', []),
 'Dub Bass': (['BS_UKDub', 'Wub FM Sine Bass Reggae Dub Bass', 'Sub Steppas Stomp'], 'bass', []),
 'Reggae Roots Bass': (['Rattle Reggae Bass', 'Sub Digital Reggae', 'Sub Reggae B F Harm'], 'bass', []),
 'Tritone Bass': (['Approaching_Evil_1', 'Halftime Bass Kindabad Better Evil', 'Halftime Lowkey Evil'], 'bass', []),
 'Buzzing Bass': (['Machine Bass', 'Sub Sin Tri Buzz', 'Broken Machine Bass'], 'bass', []),
 'Clank Bass': (['BS.SU_Clanked', 'BS.SU_Chicago_Clanked', 'Clank_2'], 'bass', FMX),
 'Inharmonic Bass': (['Inharmonic_Hack', 'Ring Mod Sub RM', 'Tearing_Bass'], 'bass', FMX),
}
if __name__ == '__main__':
    out = lt.S + 'b4/A.json'; R = json.load(open(out)) if os.path.exists(out) else []; done = {(r['slot'], r['name']) for r in R}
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
