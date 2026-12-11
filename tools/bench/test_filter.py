# Dev only: main filter tests (response, resonance tuning, level loss, stability under fast moves).
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
R = {}
patch('dry')
for res in [0, 0.5, 0.9, 1.0]:
    for kt in [0, 1]:
        patch(f'lp_r{res}_k{kt}', filter__on=True, filter__type='lowpass', filter__cutoff=1000, filter__resonance=res, filter__keytrack=kt)
for t in ['lowpass 12', 'sem', 'ms-20', 'diode', 'highpass', 'bandpass']:
    patch('t_' + t.replace(' ', ''), filter__on=True, filter__type=t, filter__cutoff=1000, filter__resonance=0.9, filter__keytrack=0)
patch('sweep', filter__on=True, filter__type='lowpass', filter__cutoff=200, filter__resonance=0.95, filter__keytrack=0)
gen_patches()
N = 24; f0 = mtof(N); sr = 48000
sc = script([f'0 on {N} 100', f'1.6 off {N}'], 1.65)
def harms(y):
    f, X = spectrum(y[int(0.3*sr):int(1.3*sr), 0], sr); out = []
    k = 1
    while k * f0 < 20000:
        m = np.abs(f - k * f0) <= 6; out.append(X[m].sum()); k += 1
    return np.array(out)
def resp(y, ref): return db(harms(y) / harms(ref))
def peak_freq(r):
    i = int(np.argmax(r));
    if 0 < i < len(r) - 1:
        a, b, c = r[i-1], r[i], r[i+1]; d = 0.5 * (a - c) / (a - 2*b + c)
    else: d = 0
    return (i + 1 + d) * f0
def slope(r):  # dB / octave between 2x and 4x the cutoff (1 kHz)
    k2, k4 = int(round(2000 / f0)) - 1, int(round(4000 / f0)) - 1; return r[k4] - r[k2]
def rms(y): return db((y[int(0.3*sr):int(1.3*sr), 0] ** 2).mean())

dry, _ = run_lt('dry', sc); vdry, _ = run_vital({}, sc)
print('== 5-7. Low-pass 24 at 1 kHz on a saw at 32.7 Hz')
VF = {114: 1.0, 116: 0.0625, 113: 0.0, 104: v_cutoff(1000), 111: 0.5}
for res, vres in [(0, 0.0), (0.5, 0.5), (0.9, 0.9), (1.0, 1.0)]:
    y, _ = run_lt(f'lp_r{res}_k0', sc); r = resp(y, dry)
    d = dict(VF); d[115] = vres; v, _ = run_vital(d, sc); rv = resp(v, vdry)
    k1 = int(round(1000 / f0)) - 1
    print(f'res {res:3}: ours  at 1k {r[k1]:6.1f} dB, peak {peak_freq(r):6.0f} Hz ({r.max():+5.1f} dB), slope {slope(r):6.1f} dB/oct, bass {r[0]:+6.1f} dB, level {rms(y)-rms(dry):+6.1f} dB')
    print(f'          vital at 1k {rv[k1]:6.1f} dB, peak {peak_freq(rv):6.0f} Hz ({rv.max():+5.1f} dB), slope {slope(rv):6.1f} dB/oct, bass {rv[0]:+6.1f} dB, level {rms(v)-rms(vdry):+6.1f} dB')
    R[f'lp{res}'] = dict(ours=[float(r[k1]), peak_freq(r), float(r.max()), slope(r), float(r[0])], vital=[float(rv[k1]), peak_freq(rv), float(rv.max()), slope(rv), float(rv[0])])

print('\n== resonance tuning across cutoffs (res 0.9, peak frequency vs set cutoff, cents)')
for fc in [250, 500, 1000, 2000, 4000, 8000]:
    patch(f'fc{fc}', filter__on=True, filter__type='lowpass', filter__cutoff=fc, filter__resonance=0.9, filter__keytrack=0)
gen_patches()
for fc in [250, 500, 1000, 2000, 4000, 8000]:
    y, _ = run_lt(f'fc{fc}', sc); r = resp(y, dry)
    d = dict(VF); d[104] = v_cutoff(fc); d[115] = 0.9; v, _ = run_vital(d, sc); rv = resp(v, vdry)
    po, pv = peak_freq(r), peak_freq(rv)
    print(f'{fc:5} Hz: ours peak {po:7.0f} ({1200*np.log2(po/fc):+6.0f} c, {r.max():+5.1f} dB)   vital {pv:7.0f} ({1200*np.log2(pv/fc):+6.0f} c, {rv.max():+5.1f} dB)')

print('\n== keytrack 1: cutoff follows the note (C1 -> C3 should move the peak 2 octaves)')
for n in [24, 48]:
    s2 = script([f'0 on {n} 100', f'1.6 off {n}'], 1.65); y, _ = run_lt('lp_r0.9_k1', s2); d0, _ = run_lt('dry', s2)
    ff, X = spectrum(y[int(0.3*sr):int(1.3*sr), 0], sr); _, X0 = spectrum(d0[int(0.3*sr):int(1.3*sr), 0], sr)
    fn = mtof(n); ks = np.arange(1, int(20000 / fn)); hr = np.array([X[np.abs(ff - k*fn) <= 6].sum() / X[np.abs(ff - k*fn) <= 6].sum() if False else X[np.abs(ff-k*fn)<=6].sum()/X0[np.abs(ff-k*fn)<=6].sum() for k in ks])
    i = np.argmax(hr); print(f'note {n}: peak near {ks[i]*fn:6.0f} Hz')

print('\n== other types at res 0.9 (peak, level change, bass)')
for t in ['lowpass 12', 'sem', 'ms-20', 'diode', 'highpass', 'bandpass']:
    y, _ = run_lt('t_' + t.replace(' ', ''), sc); r = resp(y, dry)
    print(f'{t:11} peak {peak_freq(r):6.0f} Hz {r.max():+6.1f} dB, level {rms(y)-rms(dry):+6.1f} dB, bass {r[0]:+6.1f} dB, finite {np.isfinite(y).all()}')

print('\n== 8. Fast cutoff moves at res 0.95 (20 ms sweeps 50 Hz <-> 18 kHz, host ramps)')
cut = IDX['filter.cutoff']; lines = [f'0 on 36 100']
vl = ['0 on 36 100']
t = 0.1
for i in range(40):
    a, b = (50, 18000) if i % 2 == 0 else (18000, 50)
    lines.append(f'{t:.3f} ramp {cut} {a} {b} 0.02'); vl.append(f'{t:.3f} ramp 104 {v_cutoff(a)} {v_cutoff(b)} 0.02'); t += 0.025
lines.append(f'{t+0.3:.3f} off 36'); vl.append(f'{t+0.3:.3f} off 36')
y, _ = run_lt('sweep', script(lines, t + 0.4)); d = dict(VF); d[115] = 0.95; d[104] = v_cutoff(200); v, _ = run_vital(d, script(vl, t + 0.4))
st, _ = run_lt('sweep', script(['0 on 36 100', f'{t+0.3:.3f} off 36'], t + 0.4)); vst, _ = run_vital(d, script(['0 on 36 100', f'{t+0.3:.3f} off 36'], t + 0.4))
print(f'ours  peak {abs(y).max():.3f} (static {abs(st).max():.3f}), finite {np.isfinite(y).all()}')
print(f'vital peak {abs(v).max():.3f} (static {abs(vst).max():.3f}), finite {np.isfinite(v).all()}')
json.dump(R, open(OUT + '/filter.json', 'w'), default=float)
