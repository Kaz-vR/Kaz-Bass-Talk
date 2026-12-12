import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import learn, fit, lt, run_A_b3
PAT = {'FM Growl Bass': r'fm.?growl|growl.?fm|fm_?bass|fm.*bass|dx', 'Vowel Bass': r'vowel|yoi|formant|talk|wah', 'Acid Bass': r'acid|303|squelch', 'TB-303 Acid Line': r'303|acid',
       'TB-303 Squelch': r'squelch|303|acid', 'Pursuit Screamer Bass': r'acid|scream', 'Moog Saw': r'moog|analog', 'Moog Square': r'square|moog|pulse|pw',
       'Moog Thick': r'moog|analog|thick', 'Minimoog Bass (Are Friends Electric?-style)': r'moog|analog|boogie', 'Taurus Pedal Bass': r'taur|pedal|low five|soft belly|straight sub',
       'SH-101 Bass': r'101|boogie|funk|analog', 'Juno Sub Bass': r'juno|analog', 'Hyperion Analog Bass (Gesaffelstein-style)': r'cyber|aggress|industrial|dirt',
       'Sovietwave Analog Bass': r'synthwave|retro|80s'}
T = {'FM Growl Bass': r'growl|fm', 'Vowel Bass': r'vowel|yoi|formant|talk|wah', 'Acid Bass': r'acid|303|squelch', 'TB-303 Acid Line': r'303|acid', 'TB-303 Squelch': r'squelch|acid|303',
       'Pursuit Screamer Bass': r'acid|scream', 'Moog Saw': r'moog|analog|saw', 'Moog Square': r'square|moog|pulse', 'Moog Thick': r'moog|thick|fat',
       'Minimoog Bass (Are Friends Electric?-style)': r'moog|mini|analog', 'Taurus Pedal Bass': r'taur|pedal|sub|deep', 'SH-101 Bass': r'101|boogie|funk|analog',
       'Juno Sub Bass': r'juno|sub', 'Hyperion Analog Bass (Gesaffelstein-style)': r'cyber|dark|aggress|industrial', 'Sovietwave Analog Bass': r'synthwave|retro|80s'}
T = {'FM Growl Bass': 'B', 'Taurus Pedal Bass': 'D'}
A = json.load(open(lt.S + 'b3/A.json')); out = lt.S + 'b3/learned.json'
R = json.load(open(out)) if os.path.exists(out) else {}
for slot, (names, clip, _) in run_A_b3.CFG.items():
    if slot in R: continue
    fit.CLIP, fit.SEGS, fit.HELD = run_A_b3.SEGS[clip]
    pick, info = learn.learn(slot, [r for r in A if r['slot'] == slot], PAT[slot], T.get(slot, 'A'), log=lambda m: print(m, flush=True))
    R[slot] = dict(info=info, pick=[{k: v for k, v in c.items() if k != 'desc'} for c in pick])
    json.dump(R, open(out, 'w'), indent=1, default=str)
    print(slot, 'family', len(info['family']), 'picked', [(c['name'], round(c['fam'], 2), round(c['nov'], 2), c['near']) for c in pick], flush=True)
