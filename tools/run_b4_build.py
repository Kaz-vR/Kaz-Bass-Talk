import sys, os, json, types; sys.path.insert(0, os.path.dirname(__file__)); import build_battle, lt, run_A_b4
L = json.load(open(lt.S + 'b4/learned.json'))
T = {'Tritone Bass': 'G'}
def short(n): return n.replace('_', ' ')[:22].strip()
from collections import Counter
def roots(c): return [n for n, _ in Counter(c['name'].split(' x ')).most_common(2)] + [c['name'].split(' x ')[0]]
Bm = types.SimpleNamespace(B={})
for slot, d in L.items():
    st = d['info']['stats']; n = len(d['info']['family'])
    fam = f"learned from {n} pro presets in this family (median attack {st['attack_ms']:.0f} ms, tail {st['tail_ms']:.0f} ms, movement {st['move_mid']:.2f}, beating {st['beat_hz']:.1f} Hz)"
    Bm.B[slot] = [(f"{short(roots(c)[0])} × {short(roots(c)[1])}",
                   f"bred from {roots(c)[0]} × {roots(c)[1]}; closest pro: {c['near']}; {fam}", T.get(slot, 'A'), c['patch']) for c in d['pick']]
for b in Bm.B.get('Tritone Bass', []):
    b[3].update({'osc2.semi': 6, 'osc2.level': max(0.3, float(b[3].get('osc2.level', 0) or 0))})
imp = lambda s: ('bass', (0.3, 1.85))
R = build_battle.build(lt.S + 'b4', Bm, lt.S + 'battle/audition.txt', 'longbass3', template=lambda s: T.get(s, 'A'), out='bat.json', improve=imp)
for j in R: print(j['slot'], j['key'], j['name'], round(float(j['stats']['loud']), 1), round(float(j['stats']['peak']), 1), flush=True)
