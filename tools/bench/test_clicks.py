# Dev only: clicks (note on / off, retrigger, legato, voice stealing, patch switches) against Vital.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
sr = 48000
LP = dict(filter__on=True, filter__type='lowpass 12', filter__cutoff=300, filter__resonance=0, filter__keytrack=0)
patch('c_a0', **LP, amp_env__attack=0, amp_env__release=5)
patch('c_a1', **LP, amp_env__attack=1, amp_env__release=5)
patch('c_r0', **LP, amp_env__attack=1, amp_env__release=0)
patch('c_mono', **LP, voice__polyphony=1, voice__legato=False, amp_env__attack=1, amp_env__release=5)
patch('c_leg', **LP, voice__polyphony=1, voice__legato=True, amp_env__attack=1, amp_env__release=5)
patch('c_poly2', **LP, voice__polyphony=2, amp_env__attack=1, amp_env__release=300)
patch('c_sw', **LP, amp_env__attack=1, amp_env__release=5)
gen_patches()
VLP = {114: 1.0, 116: 0.0, 113: 0.0, 104: v_cutoff(300), 111: 0.5, 115: 0.0}

def hf(y, cut=4000):
    x = y[:, 0]; X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr); X[f < cut] = 0; return np.fft.irfft(X, len(x))
def click(y, t, ref=(0.3, 0.5)):
    """Peak of the >4 kHz residue within 6 ms of t, dB re the RMS of the steady note."""
    h = hf(y); i = int(t * sr); w = int(0.006 * sr)
    pk = np.abs(h[max(0, i - w):i + w]).max(); base = np.sqrt((y[int(ref[0]*sr):int(ref[1]*sr), 0] ** 2).mean())
    return 20 * np.log10(pk / base + 1e-12)
tests = [
    ('note on, attack 0', 'c_a0', {}, ['0.1 on 36 100', '0.8 off 36'], 0.1, (0.3, 0.5)),
    ('note on, attack 1 ms', 'c_a1', {48: v_time(0.001)}, ['0.1 on 36 100', '0.8 off 36'], 0.1, (0.3, 0.5)),
    ('note off, release 5 ms', 'c_a1', {48: v_time(0.001)}, ['0.1 on 36 100', '0.8 off 36'], 0.8, (0.3, 0.5)),
    ('note off, release 0', 'c_r0', {48: v_time(0.001), 52: 0.0}, ['0.1 on 36 100', '0.8 off 36'], 0.8, (0.3, 0.5)),
    ('mono retrigger', 'c_mono', {48: v_time(0.001), 432: 0.0}, ['0.1 on 36 100', '0.6 on 43 100', '0.6 off 36', '1.2 off 43'], 0.6, (0.3, 0.5)),
    ('mono legato', 'c_leg', {48: v_time(0.001), 432: 0.0, 154: 1.0}, ['0.1 on 36 100', '0.6 on 43 100', '0.6 off 36', '1.2 off 43'], 0.6, (0.3, 0.5)),
    ('voice steal (2 voices, 3rd note)', 'c_poly2', {48: v_time(0.001), 52: v_time(0.3), 432: v_voices(2)}, ['0.1 on 36 100', '0.3 on 40 100', '0.6 on 43 100', '1.2 off 36', '1.2 off 40', '1.2 off 43'], 0.6, (0.4, 0.55)),
    ('same note again while held', 'c_a1', {48: v_time(0.001)}, ['0.1 on 36 100', '0.6 on 36 100', '1.2 off 36'], 0.6, (0.3, 0.5)),
]
R = {}
print('== 11. Clicks: peak of the >4 kHz residue at the event, dB re the steady note (lower is cleaner)')
for name, lp, vp, ev, t, ref in tests:
    y, _ = run_lt(lp, script(ev, t + 0.6)); v, _ = run_vital({**VLP, **vp}, script(ev, t + 0.6))
    co, cv = click(y, t, ref), click(v, t, ref); R[name] = [co, cv]
    print(f'{name:34} ours {co:7.1f}   vital {cv:7.1f}')
print('\n== 15. Switches while a note plays (ours: the engine ducks discrete changes)')
for name, pid, val in [('filter type -> sem', 'filter.type', 8), ('osc wave saw -> square', 'osc1.wave', 7), ('filter off', 'filter.on', 0), ('polyphony 8 -> 1', 'voice.polyphony', 1)]:
    y, _ = run_lt('c_sw', script(['0.1 on 36 100', f'0.6 set {IDX[pid]} {val}', '1.2 off 36'], 1.3))
    print(f'{name:34} ours {click(y, 0.6):7.1f}')
v, _ = run_vital(VLP, script(['0.1 on 36 100', '0.6 set 113 0.5', '1.2 off 36'], 1.3)); print(f'{"filter model -> diode":34} vital {click(v, 0.6):7.1f}')
v, _ = run_vital(VLP, script(['0.1 on 36 100', '0.6 set 114 0', '1.2 off 36'], 1.3)); print(f'{"filter off":34} vital {click(v, 0.6):7.1f}')
json.dump(R, open(OUT + '/clicks.json', 'w'), default=float)
