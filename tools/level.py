# Renders a patch on the audition clip at a common loudness (output.gain), checks peak and DC.
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(__file__)); import lt
AUD = lt.S + 'battle/audition.txt'; TARGET = -17.0
def loud(x):
    m = x.mean(1); return 10*np.log10((m**2).mean() + 1e-20)
def render_level(o, out):
    o = dict(o); o['output.gain'] = 0.0
    for _ in range(3):
        lt.render(o, AUD, out); x = lt.readwav(out); L = loud(x)
        g = o['output.gain'] + (TARGET - L); pk = 20*np.log10(np.abs(x).max() + 1e-12) + (g - o['output.gain'])
        if pk > -1: g -= pk + 1
        g = max(-24, min(12, g))
        if abs(g - o['output.gain']) < 0.3: break
        o['output.gain'] = round(g, 2)
    lt.render(o, AUD, out); x = lt.readwav(out)
    return o, dict(loud=round(loud(x), 2), peak=round(20*np.log10(np.abs(x).max() + 1e-12), 2), dc=float(np.abs(x.mean(0)).max()))
