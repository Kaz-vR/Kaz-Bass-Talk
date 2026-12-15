# Dev only: CPU per voice, silence (CPU and noise floor), sample-rate independence, DC.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
LP = dict(filter__on=True, filter__type='lowpass', filter__cutoff=1200, filter__resonance=0.4, filter__keytrack=0.5)
patch('cpu1', **LP)
patch('cpu7', **LP, osc1__unison_voices=7)
patch('full', **LP, osc2__level=0.6, osc2__fine=7, sub__level=0.5, drive__amount=0.4, dist__on=True, dist__drive=0.4, chorus__on=True, chorus__mix=0.4, reverb__on=True, reverb__mix=0.3, voice__analog=0.25, tape__on=True, tape__wow=0.2)
patch('idle')
patch('idle_fx', chorus__on=True, chorus__mix=0.4, reverb__on=True, reverb__mix=0.3, reverb__decay=6, dist__on=True, dist__drive=0.4, tape__on=True, tape__wow=0.2)
patch('sr', filter__on=True, filter__type='lowpass', filter__cutoff=1000, filter__resonance=0.5, filter__keytrack=0, dist__on=True, dist__drive=0.5)
gen_patches()
VLP = {114: 1.0, 116: 0.0625, 113: 0.0, 104: v_cutoff(1200), 111: 0.5, 115: 0.4}
chord = [36, 43, 48, 52, 55, 60, 64, 67]
def chord_script(nv, dur=6.0): return script([f'0 on {n} 100' for n in chord[:nv]] + [f'{dur} off {n}' for n in chord[:nv]], dur + 0.1)
def best(f, k=3): return min(f() for _ in range(k))
print('== 18. CPU (% of one core, real-time 48 kHz; best of 3)')
R = {}
for name, lp, vp in [('saw + filter', 'cpu1', VLP), ('saw x7 unison + filter', 'cpu7', {**VLP, 396: 0.375})]:
    for nv in [1, 8]:
        co = best(lambda: run_lt(lp, chord_script(nv))[1] / 6.1 * 100); cv = best(lambda: run_vital(vp, chord_script(nv))[1] / 6.1 * 100)
        R[f'{name} {nv}v'] = [co, cv]; print(f'{name:24} {nv} voice(s): ours {co:6.2f}%   vital {cv:6.2f}%')
co = best(lambda: run_lt('full', chord_script(8))[1] / 6.1 * 100)
cv = best(lambda: run_vital({**VLP, 407: 1.0, 393: 0.5, 45: 1.0, 39: 0.6, 8: 1.0, 445: 1.0, 440: 0.3}, chord_script(8))[1] / 6.1 * 100)
print(f'{"full patch (2 osc, sub, drive, chorus, reverb, tape)":24}  8 voices: ours {co:6.2f}%   vital {cv:6.2f}% (2 osc, filter, distortion, chorus, reverb)')
R['full 8v'] = [co, cv]
print('\n== 19. Silence: CPU with no notes, and with FX on after a note has rung out (denormals); output level')
co = best(lambda: run_lt('idle', script([], 10))[1] / 10 * 100); cv = best(lambda: run_vital({}, script([], 10))[1] / 10 * 100)
print(f'no notes, FX off:      ours {co:6.3f}%   vital {cv:6.3f}%')
y, c = run_lt('idle_fx', script(['0 on 48 100', '0.5 off 48'], 30))
print(f'FX on, 30 s after a note (whole render {c/30*100:.3f}%); last 5 s level ours {db((y[-5*48000:]**2).mean()):7.1f} dB, finite {np.isfinite(y).all()}')
sc = script(['0 on 48 100', '0.5 off 48'] + [], 30)
def seg_cpu(lp, t0, t1):  # CPU of a stretch: render to t1 minus render to t0
    a = best(lambda: run_lt(lp, script(['0 on 48 100', '0.5 off 48'], t1))[1]); b = best(lambda: run_lt(lp, script(['0 on 48 100', '0.5 off 48'], t0))[1])
    return (a - b) / (t1 - t0) * 100
print(f'  ours CPU 20-30 s after the note (tail long gone): {seg_cpu("idle_fx", 20, 30):.3f}%   (no notes, FX on, from the start: {best(lambda: run_lt("idle_fx", script([], 10))[1])/10*100:.3f}%)')
vy, vc = run_vital({445: 1.0, 440: 0.3, 439: v_verb_decay(6), 8: 1.0, 45: 1.0}, script(['0 on 48 100', '0.5 off 48'], 30))
print(f'  vital FX on, 30 s render {vc/30*100:.3f}%, last 5 s level {db((vy[-5*48000:]**2).mean()):7.1f} dB')
print('\n== 20. Sample rate: the same patch at 44.1 / 48 / 96 kHz (harmonics of C3 up to 15 kHz, dB difference vs 48 kHz)')
def harm_db(y, sr, f0=mtof(48)):
    s = y[int(0.3*sr):int(1.3*sr), 0]; f, X = spectrum(s, sr); return np.array([db(X[np.abs(f - k*f0) <= 6].sum()) for k in range(1, int(15000 / f0))])
ref = harm_db(run_lt('sr', script(['0 on 48 100', '1.6 off 48'], 1.65), 48000)[0], 48000)
vref = harm_db(run_vital({**VLP, 104: v_cutoff(1000), 115: 0.5, 45: 1.0, 39: 0.75}, script(['0 on 48 100', '1.6 off 48'], 1.65), 48000)[0], 48000)
for s in [44100, 96000]:
    h = harm_db(run_lt('sr', script(['0 on 48 100', '1.6 off 48'], 1.65), s)[0], s); d = h - ref
    hv = harm_db(run_vital({**VLP, 104: v_cutoff(1000), 115: 0.5, 45: 1.0, 39: 0.75}, script(['0 on 48 100', '1.6 off 48'], 1.65), s)[0], s); dv = hv - vref
    print(f'{s} Hz: ours max {np.abs(d[:30]).max():5.2f} dB (first 30 harmonics), {np.abs(d).max():5.2f} dB (to 15 kHz)   vital {np.abs(dv[:30]).max():5.2f} / {np.abs(dv).max():5.2f} dB')
json.dump(R, open(OUT + '/global.json', 'w'), default=float)
