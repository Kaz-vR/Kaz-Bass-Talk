import sys, os, json, glob; sys.path.insert(0, os.path.dirname(__file__)); import learn, fit, lt, run_A_b5
PAT = {'Ring-Mod Bass': r'ring.?mod|\brm\b|rm_', 'Sync Bass': r'sync', 'Saw Wobble Bass': r'wob|wub|dubstep', 'Square Wobble Bass': r'wob|wub|square',
       'FM Wobble Bass': r'fm.*w[ou]b|w[ou]b.*fm', 'Vowel Wobble Bass': r'yoi|vowel|talk|formant|yoink', 'Classic Dubstep Wobble': r'dubstep|wob|wub',
       'Saw Rolling Bass': r'roll|roller', 'Sub Rolling Bass': r'roll|psychill|psy', 'Dark Rolling Bass': r'roll|psy|dark',
       'Triangle Chip Bass': r'triangle|nes|chip', 'Pulse Chip Bass': r'chip|pulse|nes|8.?bit', 'Dystopia Pulse Bass': r'pwm|pulse',
       'Electro Bass': r'funk|electro|boogie', 'Booty Bass': r'808', '808 Electro Sub': r'808'}
T = {'Booty Bass': 'E', '808 Electro Sub': 'E'}
EK = lambda s: dict(drop808=s in ('Booty Bass', '808 Electro Sub'), wobble='obble' in s)
learn.POOL[:] = [r for f in glob.glob(lt.S + '*/A.json') for r in json.load(open(f))]
A = json.load(open(lt.S + 'b5/A.json')); out = lt.S + 'b5/learned.json'
R = json.load(open(out)) if os.path.exists(out) else {}
for slot, (names, clip, extra, _) in run_A_b5.CFG.items():
    if slot in R: continue
    fit.CLIP, fit.SEGS, fit.HELD = run_A_b5.SEGS[clip]
    pick, info = learn.learn(slot, [r for r in A if r['slot'] == slot], PAT[slot], T.get(slot, 'A'), log=lambda m: print(m[:200], flush=True), ek=EK(slot))
    R[slot] = dict(info=info, pick=[{k: v for k, v in c.items() if k != 'desc'} for c in pick])
    json.dump(R, open(out, 'w'), indent=1, default=str)
    print(slot, 'family', len(info['family']), 'parents', info['parents'][:6], flush=True)
