# Dev only: oscillator tests (aliasing, sync / FM aliasing, pitch, unison) against Vital.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *

R = {}
patch('saw')
patch('sq', osc1__wave='square')
patch('sync', osc1__wave='saw', osc2__wave='saw', osc2__level=0, osc1__semi=0)  # placeholder, sync is on B
patch('syncB', osc1__level=0, osc2__level=0.8, osc2__wave='saw', osc2__sync=True, osc2__semi=19)
patch('fm', osc1__wave='saw', osc2__wave='sine', osc2__level=0, osc2__semi=12, fm__amount=0.5)
patch('uni', osc1__unison_voices=7, osc1__unison_detune=25, osc1__unison_spread=1)
gen_patches()

notes = [36, 48, 60, 72, 84, 96, 102, 108]
def held(n, dur=1.6): return script([f'0 on {n} 100', f'{dur} off {n}'], dur + 0.05)
seg = lambda y, sr=48000: y[int(0.3 * sr):int(1.3 * sr), 0]

print('\n== 1. Aliasing (saw, square), non-harmonic energy re harmonics, total | below 15 kHz | worst single alias re fundamental')
R['alias'] = {}
for kind, ltp, vp in [('saw', 'saw', {}), ('square', 'sq', None)]:
    for n in notes:
        f0 = mtof(n)
        y, _ = run_lt(ltp, held(n)); a_tot, w_tot = harmonic_split(seg(y), 48000, f0); a15, w15 = harmonic_split(seg(y), 48000, f0, 15000)
        row = f'{kind:6} note {n:3} ({f0:7.1f} Hz)  ours {a_tot:7.1f} | {a15:7.1f} | {w15:7.1f} dB'
        rec = {'ours': [a_tot, a15, w15]}
        if vp is not None:
            v, _ = run_vital(vp, held(n)); b_tot, _ = harmonic_split(seg(v), 48000, f0); b15, wv15 = harmonic_split(seg(v), 48000, f0, 15000)
            row += f'   vital {b_tot:7.1f} | {b15:7.1f} | {wv15:7.1f} dB'; rec['vital'] = [b_tot, b15, wv15]
        print(row); R['alias'][f'{kind}{n}'] = rec

print('\n== 2. Aliasing with hard sync (B +19 semis synced) and FM (B sine +12, amount 0.5): below 15 kHz')
R['sync'] = {}
for n in [48, 72, 84, 96]:
    f0 = mtof(n)
    ys, _ = run_lt('syncB', held(n)); yf, _ = run_lt('fm', held(n))
    s15, sw = harmonic_split(seg(ys), 48000, f0, 15000); f15, fw = harmonic_split(seg(yf), 48000, f0, 15000)
    print(f'note {n:3}  sync {s15:7.1f} (worst {sw:6.1f})   fm {f15:7.1f} (worst {fw:6.1f}) dB')
    R['sync'][n] = [s15, sw, f15, fw]

print('\n== 3. Pitch accuracy (cents off equal temperament, A440)')
R['pitch'] = {}
worst_o = worst_v = 0
for n in range(12, 109, 6):
    f0 = mtof(n)
    y, _ = run_lt('saw', held(n, 2.2)); v, _ = run_vital({}, held(n, 2.2))
    co = 1200 * np.log2(f0_est(y[int(0.2*48000):int(2.2*48000), 0], 48000, f0) / f0)
    cv = 1200 * np.log2(f0_est(v[int(0.2*48000):int(2.2*48000), 0], 48000, f0) / f0)
    worst_o = max(worst_o, abs(co)); worst_v = max(worst_v, abs(cv)); R['pitch'][n] = [co, cv]
print(f'worst: ours {worst_o:.3f} c, vital {worst_v:.3f} c   ' + ' '.join(f'{n}:{c[0]:+.2f}' for n, c in R['pitch'].items()))

print('\n== 4. Unison (7 voices): phase per note, mono sum')
y1, _ = run_lt('uni', held(48)); y2, _ = run_lt('uni', script(['0.0 on 48 100', '0.0 off 48', '0.01 on 48 100', '1.61 off 48'], 1.66))
v1, _ = run_vital({396: 6 / 15 * 1.0 if False else 0.375, 387: 1.0}, held(48)); v2, _ = run_vital({396: 0.375, 387: 1.0}, script(['0.0 on 48 100', '0.0 off 48', '0.01 on 48 100', '1.61 off 48'], 1.66))
def mono_loss(y):
    s = seg(y); l, r = s, y[int(0.3*48000):int(1.3*48000), 1]
    return db(((l + r) ** 2).mean() / (2 * (l ** 2 + r ** 2).mean()) )   # 0 dB = no loss when summed to mono
def corr(y): s = y[int(0.3*48000):int(1.3*48000)]; return np.corrcoef(s[:, 0], s[:, 1])[0, 1]
# per-note phase: compare the first 20 ms of two notes (different = free phases)
def first(y, t0=0): i = int(t0 * 48000); return y[i:i + 960, 0]
print(f'ours  mono sum {mono_loss(y1):+.2f} dB, L/R correlation {corr(y1):.2f}')
print(f'vital mono sum {mono_loss(v1):+.2f} dB, L/R correlation {corr(v1):.2f}')
json.dump(R, open(OUT + '/osc.json', 'w'), default=float)
