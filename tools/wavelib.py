import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import lt, harm, numpy as np
from concurrent.futures import ThreadPoolExecutor
waves = lt.DEF['osc1.wave']['options']; jobs = []
for w in waves:
    if w == 'string': continue
    if w == 'pulse':
        for pw in np.arange(0.05, 0.51, 0.025): jobs.append({'osc1.wave': w, 'osc1.pulse_width': round(float(pw), 3)})
    else:
        for t in np.linspace(0, 1, 11): jobs.append({'osc1.wave': w, 'osc1.wt_pos': round(float(t), 2)})
def run(ij):
    i, o = ij; out = lt.S + f'fit/tmp/wl{i}.wav'; lt.render(dict(o, **{'amp_env.release': 5}), lt.S + 'fit/hold.txt', out)
    x = lt.readwav(out); os.remove(out); m = x.mean(1)[int(0.3*48000):int(1.5*48000)]
    return dict(over=o, prof=harm.profile(m, 440*2**((36-69)/12)).round(2).tolist())
with ThreadPoolExecutor(4) as ex: lib = list(ex.map(run, enumerate(jobs)))
json.dump(lib, open(lt.S + 'fit/wavelib.json', 'w')); print(len(lib))
