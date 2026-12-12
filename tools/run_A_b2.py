import sys, os, json, glob; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt, fit, fit_one
BASE_SPACE = list(fit_one.SPACE)
SEGS = {'bass': (lt.S + 'fit/clip.txt', [(0.05, 2.5), (3.55, 5.0), (5.65, 6.6), (7.0, 8.2)], (0.3, 2.45)),
        '808': (lt.S + 'b2/fit808.txt', [(0.0, 1.9), (2.0, 3.9), (4.0, 5.9)], (0.05, 1.2)),
        'boom': (lt.S + 'b2/fitboom.txt', [(0.0, 4.9), (5.0, 9.9)], (0.3, 4.0))}
LONG = [('amp_env.attack', 0.5, 2000, 'log'), ('amp_env.decay', 30, 12000, 'log'), ('amp_env.sustain', 0, 1, 'lin'), ('amp_env.release', 5, 6000, 'log')]
DROP = {'lfo1.on': True, 'lfo1.shape': 'drop', 'lfo1.sync': 'free', 'lfo1.retrigger': True, 'lfo1.rate': 4.0, 'mod1.on': True, 'mod1.source': 'lfo1', 'mod1.dest': 'pitch', 'mod1.amount': 0.1}
CFG = {  # slot: (sources, clip, extra base, extra space)
 'Sine Sub': (['Pure Sub', 'DnB Subsine Bass', 'BS.SU_Sub'], 'bass', {}, []),
 'Supersaw Bass': (['BS.SU_Supersaw_Bass', 'Thick Supersaw Basic', 'JP-8000_Supersaw'], 'bass', {}, []),
 '808': (['Vital_808', 'BA_-_Sub808', 'Basic808'], '808', DROP, LONG + [('lfo1.rate', 0.3, 30, 'log'), ('mod1.amount', 0, 0.6, 'lin')]),
 'Cinematic Boom': (['zZ-Boom', 'Impact Sawdown', 'Shepard_Tone_Impact'], 'boom', {}, LONG),
 'Sync': (['skyquake_syncbass1', 'Sync One', 'Drill In Sync'], 'bass', {}, [('fm.amount', 0, 0.6, 'lin')]),
 'FM': (['FM_Bass', 'FM_Gritty_Bass', 'Bass FM Analog'], 'bass', {}, [('fm.amount', 0, 0.9, 'lin')]),
 'Ring-mod': (['RM_Growl', 'YOI_Ring_Mod', 'Red Bulletin'], 'bass', {}, [('fm.amount', 0, 0.6, 'lin')]),
 'Wavefold': (['Simple_Growl', 'SR288_-_Buzzy_Bass', 'Vowel_Growl'], 'bass', {'dist.on': True, 'dist.type': 'wavefolder', 'dist.drive': 0.3, 'dist.mix': 1, 'dist.clean_below': 120}, [('dist.drive', 0, 0.9, 'lin')]),
 'Neurobass': (['Neuro_Bass', 'BS_Neurosurgery', 'Neurobass'], 'bass', {}, [('fm.amount', 0, 0.6, 'lin')]),
}
def find(name):
    S = json.load(open(lt.S + 'b2/sources.json'))
    for s in S:
        if s['name'] == name: return s
    for p in glob.glob(os.path.expanduser('~/.u-he/TyrellN6/Presets/TyrellN6/*/*.h2p')):
        if os.path.basename(p)[:-4] == name: return {'src': 'n6', 'name': name, 'path': p, 'author': ''}
    for p in glob.glob(lt.S + 'vitaldl/**/*.vital', recursive=True):
        if os.path.basename(p)[:-6] == name:
            d = json.loads(open(p, 'rb').read().rstrip(b'\0')); return {'src': 'vital/' + p.split('/vitaldl/')[1].split('/')[0], 'name': name, 'path': p, 'author': d.get('author', '')}
    raise KeyError(name)
out = lt.S + 'b2/A.json'; R = json.load(open(out)) if os.path.exists(out) else []; done = {(r['slot'], r['name']) for r in R}
only = sys.argv[1:]
for slot, (names, clip, extra, xspace) in CFG.items():
    if only and slot not in only: continue
    fit.CLIP, fit.SEGS, fit.HELD = SEGS[clip]
    keep = {x[0] for x in xspace}; fit_one.SPACE = [s for s in BASE_SPACE if s[0] not in keep] + xspace
    for i, name in enumerate(names):
        if (slot, name) in done: continue
        try:
            it = find(name); base, tgt, meta = rip.prepare(it); base.update(extra)
            o, sc = fit.fit(base, fit_one.space_for(base), tgt, gens=16)
        except Exception as e: print('FAIL', slot, name, repr(e)[:200], flush=True); continue
        r = dict(name=name, src=it['src'], path=it['path'], author=it.get('author', ''), target=tgt, base=base, patch=o, score=sc, meta=meta, slot=slot, key=f'A{i+1}')
        R.append(r); json.dump(R, open(out, 'w'), indent=1, default=str); print(slot, r['key'], name, round(sc, 2), flush=True)
