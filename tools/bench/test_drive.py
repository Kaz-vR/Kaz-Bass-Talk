# Dev only: drive stages (aliasing, DC) against Vital's distortion.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
notes = [60, 72, 84, 96]
types = ['triode tube saturation', 'tape saturation', 'hard clipper', 'wavefolder', 'rectifier', 'fuzz', 'distortion', 'amp simulation']
for n in notes:
    lp = dict(filter__on=True, filter__type='lowpass', filter__cutoff=round(mtof(n) * 1.3), filter__resonance=0, filter__keytrack=0)
    patch(f'base{n}', **lp)
    patch(f'pre{n}', osc1__wave='sine', filter__on=True, filter__type='lowpass', filter__cutoff=20000, filter__resonance=0, filter__keytrack=0, drive__amount=1)
    patch(f'clip{n}', **lp, clip__mid=12)
    for t in types: patch(f'd{n}_{t[:6].strip()}', **lp, dist__on=True, dist__type=t, dist__drive=1, dist__mix=1)
gen_patches()
sr = 48000; seg = lambda y: y[int(0.3*sr):int(1.3*sr), 0]
def m(y, n): a, w = harmonic_split(seg(y), sr, mtof(n), 15000); return a
print('== 9. Drive aliasing: non-harmonic energy below 15 kHz re harmonics (dB), a near-sine in')
hdr = f'{"stage":30}' + ''.join(f'{n:>9}' for n in notes); print(hdr)
rows = {}
def row(name, f):
    vals = [f(n) for n in notes]; rows[name] = vals; print(f'{name:30}' + ''.join(f'{v:9.1f}' for v in vals))
held = lambda n: script([f'0 on {n} 100', f'1.6 off {n}'], 1.65)
row('ours  clean', lambda n: m(run_lt(f'base{n}', held(n))[0], n))
row('ours  pre-filter drive 1', lambda n: m(run_lt(f'pre{n}', held(n))[0], n))
row('ours  mid clip 12 dB', lambda n: m(run_lt(f'clip{n}', held(n))[0], n))
for t in types: row(f'ours  DRIVE {t[:22]}', lambda n, t=t: m(run_lt(f'd{n}_{t[:6].strip()}', held(n))[0], n))
VF = lambda n: {114: 1.0, 116: 0.0625, 113: 0.0, 104: v_cutoff(mtof(n) * 1.3), 111: 0.5, 115: 0.0}
row('vital clean', lambda n: m(run_vital(VF(n), held(n))[0], n))
row('vital filter drive 20 dB', lambda n: m(run_vital({**VF(n), 105: 1.0}, held(n))[0], n))
for name, tv in [('soft clip', 0.0), ('hard clip', 0.125), ('sine fold', 0.5), ('linear fold', 0.3125)]:
    row(f'vital dist {name} 30 dB', lambda n, tv=tv: m(run_vital({**VF(n), 45: 1.0, 46: tv, 39: 1.0}, held(n))[0], n))
print('\n== 10. DC after asymmetric drive (mean of the held note, dB re its RMS)')
for t in types:
    y, _ = run_lt(f'd72_{t[:6].strip()}', held(72)); s = seg(y); print(f'{t:26} DC {db(s.mean()**2/(s**2).mean()):7.1f} dB')
json.dump(rows, open(OUT + '/drive.json', 'w'), default=float)
