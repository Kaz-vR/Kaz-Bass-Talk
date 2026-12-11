# Dev only: smoothing (zipper noise under coarse automation), envelope shapes, glide, velocity.
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import *
sr = 48000
LP = dict(filter__on=True, filter__type='lowpass', filter__cutoff=600, filter__resonance=0.3, filter__keytrack=0)
patch('z', **LP)
patch('zs', osc1__wave='sine')
patch('env', amp_env__attack=100, amp_env__decay=300, amp_env__sustain=0.5, amp_env__release=300, osc1__wave='sine')
patch('glide', osc1__wave='sine', voice__polyphony=1, voice__legato=True, voice__glide=200)
patch('vel03', voice__velocity=0.3, osc1__wave='sine'); patch('vel1', voice__velocity=1, osc1__wave='sine')
gen_patches()
VLP = {114: 1.0, 116: 0.0625, 113: 0.0, 104: v_cutoff(600), 111: 0.5, 115: 0.3}

def steps(pid, a, b, t0, dur, every):
    out = []; n = int(dur * sr / every)
    for i in range(n + 1): out.append(f'{t0 + i * every / sr:.6f} set {pid} {a + (b - a) * i / n}')
    return out
def hfres(x, y, lo=1000):
    d = x[:, 0] - y[:, 0]; D = np.fft.rfft(d); f = np.fft.rfftfreq(len(d), 1 / sr); D[f < lo] = 0
    return db((np.fft.irfft(D, len(d)) ** 2).mean() / (y[:, 0] ** 2).mean())
print('== 14. Zipper: automation in 1024-sample steps against a smooth ramp; residue above 1 kHz re the signal (lower = smoother)')
cases = [('level 0.2 -> 0.8', 'osc1.level', 0.2, 0.8, 382, 0.3, 0.9, 'z'),
         ('cutoff 300 -> 3000 Hz', 'filter.cutoff', 300, 3000, 104, v_cutoff(300), v_cutoff(3000), 'z'),
         ('fine tune -50 -> +50 c (sine)', 'osc1.fine', -50, 50, 393, 0.25, 0.75, 'zs')]
R = {}
for name, pid, a, b, vid, va, vb, lp in cases:
    base = ['0 on 48 100', '2.0 off 48']
    co = run_lt(lp, script(base + steps(IDX[pid], a, b, 0.5, 1.0, 1024), 2.1))[0]; fo = run_lt(lp, script(base + steps(IDX[pid], a, b, 0.5, 1.0, 16), 2.1))[0]
    cv = run_vital(VLP if lp == 'z' else {}, script(base + steps(vid, va, vb, 0.5, 1.0, 1024), 2.1))[0]; fv = run_vital(VLP if lp == 'z' else {}, script(base + steps(vid, va, vb, 0.5, 1.0, 16), 2.1))[0]
    R[name] = [hfres(co, fo), hfres(cv, fv)]
    print(f'{name:30} ours {R[name][0]:7.1f}   vital {R[name][1]:7.1f} dB')

print('\n== 12. Envelope (attack 100 ms, decay 300 ms to 0.5, release 300 ms): level at fractions of each stage (dB re peak)')
y = run_lt('env', script(['0 on 69 100', '1.0 off 69'], 1.6))[0][:, 0]
v = run_vital({48: v_time(0.1), 50: v_time(0.3), 54: 0.5, 52: v_time(0.3)}, script(['0 on 69 100', '1.0 off 69'], 1.6))[0][:, 0]
def envc(x):
    w = int(0.001 * sr); e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')); return e / e.max()
eo, ev = envc(y), envc(v)
for stage, t0, dur in [('attack', 0, 0.1), ('decay', 0.1, 0.3), ('release', 1.0, 0.3)]:
    pts = [0.1, 0.25, 0.5, 0.75, 1.0]
    so = ' '.join(f'{20*np.log10(eo[int((t0+p*dur)*sr)]+1e-9):6.1f}' for p in pts); sv = ' '.join(f'{20*np.log10(ev[int((t0+p*dur)*sr)]+1e-9):6.1f}' for p in pts)
    print(f'{stage:8} ours {so}   vital {sv}')

print('\n== 12b. Glide 200 ms, C3 -> C4 legato: semitones reached at 25/50/100/200/300 ms, and steps in the pitch curve')
y = run_lt('glide', script(['0 on 48 100', '0.5 on 60 100', '0.5 off 48', '1.2 off 60'], 1.25))[0][:, 0]
A = np.fft.fft(y); A[len(A)//2:] = 0; A[1:len(A)//2] *= 2; z = np.fft.ifft(A); ph = np.unwrap(np.angle(z)); fi = np.diff(ph) * sr / (2 * np.pi)
fi = np.convolve(fi, np.ones(96) / 96, 'same'); st = 12 * np.log2(np.maximum(fi, 1) / mtof(48))
print('  ' + ' '.join(f'{t}ms:{st[int((0.5 + t/1000)*sr)]:5.2f}' for t in [25, 50, 100, 200, 300]))
d = np.abs(np.diff(st[int(0.5*sr):int(0.8*sr)])); print(f'  largest jump between samples {d.max():.4f} semitones (a smooth curve stays well under 0.01)')

print('\n== 13. Velocity: level at velocity 20 / 64 / 100 / 127, dB re 127')
for p in ['vel03', 'vel1']:
    lv = [db((run_lt(p, script([f'0 on 60 {vv}', '0.6 off 60'], 0.65))[0][int(0.2*sr):int(0.5*sr), 0] ** 2).mean()) for vv in [20, 64, 100, 127]]
    print(f'ours  {p}: ' + ' '.join(f'{x - lv[-1]:6.1f}' for x in lv))
lv = [db((run_vital({458: 1.0}, script([f'0 on 60 {vv}', '0.6 off 60'], 0.65))[0][int(0.2*sr):int(0.5*sr), 0] ** 2).mean()) for vv in [20, 64, 100, 127]]
print('vital track 100%: ' + ' '.join(f'{x - lv[-1]:6.1f}' for x in lv))
json.dump(R, open(OUT + '/smooth.json', 'w'), default=float)
