import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt, fit, fit_one, run_A_b2_find as F
BASE_SPACE = list(fit_one.SPACE)
SEGS = {'808': (lt.S + 'b2/fit808.txt', [(0.0, 1.9), (2.0, 3.9), (4.0, 5.9)], (0.05, 1.2)),
        'bass': (lt.S + 'fit/clip.txt', [(0.05, 2.5), (3.55, 5.0), (5.65, 6.6), (7.0, 8.2)], (0.3, 2.45)),
        'acid': (lt.S + 'b3/fitacid.txt', [(0.0, 1.84), (1.85, 3.69), (3.7, 5.5), (5.6, 7.1)], (5.6, 7.1))}
ACID = [('filter.accent', 0, 1, 'lin'), ('voice.glide', 10, 200, 'log')]
FMX = [('fm.amount', 0, 0.9, 'lin')]
def WOB(dest='filter_cutoff'):
    return ({'lfo4.on': True, 'lfo4.shape': 'sine', 'lfo4.sync': 'free', 'lfo4.rate': 2.3, 'lfo4.retrigger': True,
             'mod8.on': True, 'mod8.source': 'lfo4', 'mod8.dest': dest, 'mod8.amount': 0.4},
            [('lfo4.rate', 0.5, 10, 'log'), ('mod8.amount', 0.05, 0.9, 'lin')])
DROP = {'lfo1.on': True, 'lfo1.shape': 'drop', 'lfo1.sync': 'free', 'lfo1.retrigger': True, 'lfo1.rate': 8.0, 'mod1.on': True, 'mod1.source': 'lfo1', 'mod1.dest': 'pitch', 'mod1.amount': 0.4}
LONG = [('amp_env.attack', 0.5, 2000, 'log'), ('amp_env.decay', 30, 12000, 'log'), ('amp_env.sustain', 0, 1, 'lin'), ('amp_env.release', 5, 6000, 'log')]
D808 = (DROP, LONG + [('lfo1.rate', 0.3, 30, 'log'), ('mod1.amount', 0, 0.8, 'lin')])
CFG = {  # slot: (sources, clip, extra base, extra space)
 'Ring-Mod Bass': (['RM Noise Bass', 'Ring Mod Sub RM Weird', 'Sub With RM'], 'bass', {}, FMX),
 'Sync Bass': (['Sync Two', 'skyquake_syncbass2', 'Roller DNBA Sync'], 'bass', {}, FMX),
 'Saw Wobble Bass': (['BA_wobble', 'FILTHY_WOBBLE', 'Some_Wob'], 'bass') + WOB(),
 'Square Wobble Bass': (['Wub Square Metal Cmp Wub Up', 'Wobbler Bass', 'Wub Sharp Square'], 'bass') + WOB(),
 'FM Wobble Bass': (['Wub FM Sine Bass Bass Dist 2 Nice', 'Wub FM High', 'Wub Most Simple FM'], 'bass', WOB('fm_amount')[0], WOB()[1] + FMX),
 'Vowel Wobble Bass': (['YOI', 'SineFM_Yoink', 'Vital_Yoi'], 'bass', WOB('filter_vowel')[0], WOB()[1] + [('filter.vowel', 0, 1, 'lin')]),
 'Classic Dubstep Wobble': (['5th_Dubstep_Bass', 'BA_-_Dubstep', 'BS_Wubble'], 'bass') + WOB(),
 'Saw Rolling Bass': (['Rolling_Bass', 'DnB Bass Roller', 'Roller DNBA'], 'bass', {}, []),
 'Sub Rolling Bass': (['Psychill Bass Clean', 'Roller Further', 'Psychill Kick Bass Line 1'], 'bass', {}, []),
 'Dark Rolling Bass': (['BS_PsyTrance_Bass', 'Psychill Gritty Bass', 'Roller DNBA Mod'], 'bass', {}, []),
 'Triangle Chip Bass': (['BASS_-_NES_Triangle', 'Fake_NES_Triangle', 'Pure Triangle Sub Noise Dropper'], 'bass', {}, []),
 'Pulse Chip Bass': (['chip_bass', 'Chiptune Accident Bass', 'Bass Thumping Pulse'], 'bass', {}, []),
 'Dystopia Pulse Bass': (['DnB PWM Bass', 'Pulse_Alarm_Bass', 'Super_PWM_Reese'], 'bass', {}, []),
 'Electro Bass': (['FuNkY dUcK', 'Funkaccino', 'Funkeee'], 'bass', {}, []),
 'Booty Bass': (['808 Sub Nice Compressed Fits Nicely Bendy', '808_style', 'Bass-_-808'], '808') + D808,
 '808 Electro Sub': (['808_Factory', '808style1', '808 Bendy Potential'], '808') + D808,
}
if __name__ == '__main__':
    out = lt.S + 'b5/A.json'; R = json.load(open(out)) if os.path.exists(out) else []; done = {(r['slot'], r['name']) for r in R}
    only = sys.argv[1:]
    for slot, (names, clip, extra, xspace) in CFG.items():
        if only and slot not in only: continue
        fit.CLIP, fit.SEGS, fit.HELD = SEGS[clip]
        keep = {x[0] for x in xspace}; fit_one.SPACE = [s for s in BASE_SPACE if s[0] not in keep] + xspace
        for i, name in enumerate(names):
            if (slot, name) in done: continue
            try:
                it = F.find(name); base, tgt, meta = rip.prepare(it); base.update(extra)
                o, sc = fit.fit(base, fit_one.space_for(base), tgt, gens=16)
            except Exception as e: print('FAIL', slot, name, repr(e)[:200], flush=True); continue
            r = dict(name=name, src=it['src'], path=it['path'], author=it.get('author', ''), target=tgt, base=base, patch=o, score=sc, meta=meta, slot=slot, key=f'A{i+1}')
            R.append(r); json.dump(R, open(out, 'w'), indent=1, default=str); print(slot, r['key'], name, round(sc, 2), flush=True)
