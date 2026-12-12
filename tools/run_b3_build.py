import sys, os; sys.path.insert(0, os.path.dirname(__file__)); import build_battle, b3_b, lt, run_A_b3
ACID = ('Acid Bass', 'TB-303 Acid Line', 'TB-303 Squelch', 'Pursuit Screamer Bass')
T = {'FM Growl Bass': 'B', 'Vowel Bass': 'A', 'Moog Thick': 'A', 'Taurus Pedal Bass': 'D'}
imp = lambda s: ('acid', (7.6, 9.1)) if s in ACID else ('bass', (0.3, 1.85))
G = [(lt.S + 'battle/audition.txt', [s for s in run_A_b3.CFG if s not in ACID], 'bat_bass.json'), (lt.S + 'b3/audacid.txt', list(ACID), 'bat_acid.json')]
for aud, slots, out in G:
    R = build_battle.build(lt.S + 'b3', b3_b, aud, 'longbass2', template=lambda s: T.get(s, 'A'), slots=slots, out=out, improve=imp)
    for j in R: print(j['slot'], j['key'], j['name'], round(float(j['stats']['loud']), 1), round(float(j['stats']['peak']), 1), j['note'][:140] if j['key'][0] == 'C' else '', flush=True)
