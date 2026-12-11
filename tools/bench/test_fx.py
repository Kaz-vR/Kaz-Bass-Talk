# Dev only: reverb (decay, echo density, ringing, stereo) and chorus against Vital.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
sr = 48000
burst = dict(amp_env__attack=0.5, amp_env__decay=4, amp_env__sustain=0, amp_env__release=3)
for t in ['room', 'plate', 'hall', 'cathedral']:
    patch('rv_' + t, **burst, reverb__on=True, reverb__mix=1, reverb__type=t, reverb__decay=2.5, reverb__predelay=0, reverb__lowcut=20)
patch('dry_burst', **burst)
patch('ch', chorus__on=True, chorus__mix=0.5, chorus__depth=0.5, chorus__lowcut=20)
patch('ch_ens', chorus__on=True, chorus__mix=0.5, chorus__depth=0.5, chorus__mode='ensemble', chorus__lowcut=20)
patch('ch_dry')
gen_patches()
sc = script(['0.05 on 60 120', '0.06 off 60'], 4.0)

def analyse(y, t0=0.05):
    x = y[int(t0 * sr):]; m = x.mean(1)
    edc = np.cumsum((x ** 2).sum(1)[::-1])[::-1]; edc = 10 * np.log10(edc / edc[0] + 1e-30)
    t = np.arange(len(edc)) / sr
    i5, i35 = np.argmax(edc < -5), np.argmax(edc < -35); fit = np.polyfit(t[i5:i35], edc[i5:i35], 1)
    rt60 = -60 / fit[0]; curv = np.abs(edc[i5:i35] - np.polyval(fit, t[i5:i35])).max()
    # echo density (Abel & Huang): fraction of samples outside one std in 20 ms windows, normalised; time it reaches 0.9
    w = int(0.02 * sr); ned = []
    for k in range(0, int(0.3 * sr), int(0.002 * sr)):
        s = m[k:k + w]; sd = s.std() + 1e-20; ned.append((np.abs(s) > sd).mean() / 0.3173)
    ned = np.array(ned); tdense = (np.argmax(ned > 0.9) * 2) if (ned > 0.9).any() else 999
    # ringing: late tail spectrum (0.4-1.4 s), peaks over a 1/3-octave-smoothed floor, 300 Hz-8 kHz
    tail = m[int(0.4 * sr):int(1.4 * sr)]; f, X = spectrum(tail, sr); XdB = 10 * np.log10(X + 1e-30)
    band = (f > 300) & (f < 8000); sm = np.array([np.median(XdB[(f > fi / 1.12) & (f < fi * 1.12)]) for fi in f[band][::20]])
    ring = (XdB[band][::20] - sm).max()
    L, Rr = x[int(0.1*sr):int(1.5*sr), 0], x[int(0.1*sr):int(1.5*sr), 1]; corr = np.corrcoef(L, Rr)[0, 1]
    return rt60, curv, tdense, ring, corr
print('== 17. Reverb (decay set to 2.5 s, 100% wet, a short burst in)')
print(f'{"":16}{"RT60 s":>8}{"curve dB":>10}{"dense ms":>10}{"ringing dB":>12}{"L/R corr":>10}')
R = {}
for t in ['room', 'plate', 'hall', 'cathedral']:
    y = run_lt('rv_' + t, sc)[0]; a = analyse(y); R['ours ' + t] = a
    print(f'ours {t:11}' + f'{a[0]:8.2f}{a[1]:10.1f}{a[2]:10.0f}{a[3]:12.1f}{a[4]:10.2f}')
for size in [0.5, 0.8]:
    v = run_vital({48: 0.0, 50: v_time(0.004), 54: 0.0, 52: v_time(0.003), 445: 1.0, 440: 1.0, 439: v_verb_decay(2.5), 550: size}, sc)[0]; a = analyse(v); R[f'vital size {size}'] = a
    print(f'vital size {size:<5}' + f'{a[0]:8.2f}{a[1]:10.1f}{a[2]:10.0f}{a[3]:12.1f}{a[4]:10.2f}')
# chorus: width, mono loss, level
print('\n== 16. Chorus (mix 0.5) on a held C3 saw')
def chorus_stats(y):
    s = y[int(0.5*sr):int(2.5*sr)]; l, r = s[:, 0], s[:, 1]
    mono = db(((l + r) ** 2).mean() / (2 * (l ** 2 + r ** 2).mean())); corr = np.corrcoef(l, r)[0, 1]
    # modulation smoothness: the level envelope (10 ms) should wobble slowly, not flutter
    w = int(0.01 * sr); e = np.sqrt(np.convolve(l ** 2, np.ones(w) / w, 'valid'))[::w]; flutter = db(np.var(np.diff(e)) / np.mean(e) ** 2)
    return mono, corr, flutter
hs = script(['0 on 48 100', '2.6 off 48'], 2.7)
for p in ['ch_dry', 'ch', 'ch_ens']:
    a = chorus_stats(run_lt(p, hs)[0]); print(f'ours {p:8} mono sum {a[0]:+6.2f} dB, L/R corr {a[1]:5.2f}, level flutter {a[2]:6.1f} dB')
for name, d in [('vital dry', {}), ('vital chorus', {8: 1.0, 4: 0.5})]:
    a = chorus_stats(run_vital(d, hs)[0]); print(f'{name:13} mono sum {a[0]:+6.2f} dB, L/R corr {a[1]:5.2f}, level flutter {a[2]:6.1f} dB')
json.dump(R, open(OUT + '/fx.json', 'w'), default=float)
