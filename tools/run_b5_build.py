import sys, os, json, types; sys.path.insert(0, os.path.dirname(__file__)); import build_battle, lt, run_A_b5
L = json.load(open(lt.S + 'b5/learned.json'))
T = {'Booty Bass': 'E', '808 Electro Sub': 'E'}
def short(n): return n.replace('_', ' ')[:22].strip()
from collections import Counter
def roots(c): return [n for n, _ in Counter(c['name'].split(' x ')).most_common(2)] + [c['name'].split(' x ')[0]]
Bm = types.SimpleNamespace(B={})
for slot, d in L.items():
    st = d['info']['stats']; n = len(d['info']['family'])
    fam = f"learned from {n} pro presets in this family (median attack {st['attack_ms']:.0f} ms, tail {st['tail_ms']:.0f} ms, movement {st['move_mid']:.2f}, beating {st['beat_hz']:.1f} Hz)"
    Bm.B[slot] = [(f"{short(roots(c)[0])} × {short(roots(c)[1])}",
                   f"bred from {roots(c)[0]} × {roots(c)[1]}; closest pro: {c['near']}; {fam}", T.get(slot, 'A'), c['patch']) for c in d['pick']]
D8 = ('Booty Bass', '808 Electro Sub')
imp = lambda s: ('808', (0.05, 1.0)) if s in D8 else ('bass', (0.3, 1.85))
R = []
for aud, slots, out in [(lt.S + 'battle/audition.txt', [s for s in run_A_b5.CFG if s not in D8], 'bat_bass.json'), (lt.S + 'b2/aud808.txt', list(D8), 'bat_808.json')]:
    R += build_battle.build(lt.S + 'b5', Bm, aud, 'longbass4', template=lambda s: T.get(s, 'A'), slots=slots, out=out, improve=imp)
for j in R: print(j['slot'], j['key'], j['name'], round(float(j['stats']['loud']), 1), round(float(j['stats']['peak']), 1), flush=True)
