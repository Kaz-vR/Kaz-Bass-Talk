import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import learn, fit, lt, run_A_b4
PAT = {'Fuzz Bass': r'fuzz|distort|dirt', 'Hoover Bass': r'hoover|alpha', 'Alpha Juno Hoover (Mentasm-style)': r'hoover|alpha|mentasm',
       'FM Bass': r'\bfm|fm_|dx', 'Metallic Bass': r'metal|clank', 'DX7 Bass 1': r'dx|\bfm|fm_|e-bass', 'Wavetable Bass': r'wave ?table|morph|unstable',
       'Dub Bass': r'dub(?!step)|reggae|steppa|roots', 'Reggae Roots Bass': r'reggae|roots|steppa|dub(?!step)', 'Tritone Bass': r'evil|tritone|dissonan|horror',
       'Buzzing Bass': r'buzz|machine|electric', 'Clank Bass': r'clank|metal', 'Inharmonic Bass': r'inharm|ring|bell|tearing'}
T = {'Tritone Bass': 'G'}
learn.POOL[:] = [r for f in __import__('glob').glob(lt.S + '*/A.json') for r in json.load(open(f))]
A = json.load(open(lt.S + 'b4/A.json')); out = lt.S + 'b4/learned.json'
R = json.load(open(out)) if os.path.exists(out) else {}
for slot, (names, clip, _) in run_A_b4.CFG.items():
    if slot in R: continue
    fit.CLIP, fit.SEGS, fit.HELD = run_A_b4.SEGS[clip]
    pick, info = learn.learn(slot, [r for r in A if r['slot'] == slot], PAT[slot], T.get(slot, 'A'), log=lambda m: print(m, flush=True))
    R[slot] = dict(info=info, pick=[{k: v for k, v in c.items() if k != 'desc'} for c in pick])
    json.dump(R, open(out, 'w'), indent=1, default=str)
    print(slot, 'family', len(info['family']), 'picked', [(c['name'], round(c['fam'], 2), round(c['nov'], 2), c['near']) for c in pick], flush=True)
