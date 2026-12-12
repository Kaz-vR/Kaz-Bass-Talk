# What a sound lacks, measured: renders it once and reads the parts of the LORN recipe that it has or misses.
import numpy as np, os, tempfile, lt
def feats(o, script, held):
    fd, w = tempfile.mkstemp(suffix='.wav', dir=lt.S + 'fit/tmp'); os.close(fd)
    lt.render(o, script, w); x = lt.readwav(w); sr = 48000; os.remove(w)
    x = np.asarray(x, float)
    if x.ndim == 1: x = np.stack([x, x], 1)
    if x.shape[0] == 2 and x.shape[1] != 2: x = x.T
    m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2
    N = 2048; hop = 1024
    def spec(sig, a, b):
        seg = sig[int(a*sr):int(b*sr)]; fr = []
        for i in range(0, len(seg) - N, hop): fr.append(np.abs(np.fft.rfft(seg[i:i+N] * np.hanning(N)))**2)
        return np.array(fr)
    f = np.fft.rfftfreq(N, 1/sr)
    Sm = spec(m, *held); Ss = spec(s, *held)
    tot = Sm.sum() + 1e-12
    hi = Sm[:, f > 4000].sum() / tot
    edges = np.geomspace(200, 5000, 17); bands = np.array([[Sm[:, (f >= edges[i]) & (f < edges[i+1])].sum(1) for i in range(16)]]).squeeze().T
    lb = 10*np.log10(bands + 1e-12); lb = lb - lb.mean(1, keepdims=True)  # shape only, level removed
    motion = float(np.std(lb, 0).mean())
    up = f > 250; width = float(np.sqrt(Ss[:, up].sum() / (Sm[:, up].sum() + 1e-12)))
    return dict(hi=float(hi), motion=motion, width=width)
def parts(o):
    lv = lambda k: o.get(k, 0) or 0
    tonal = sum([lv('osc1.level') > 0.05, lv('osc2.level') > 0.05]) + (o.get('osc1.unison_voices', 1) > 1 and lv('osc1.level') > 0.05)
    return dict(layers=tonal, texture=lv('texture.level') > 0.02 or lv('noise.level') > 0.02, drift=lv('voice.analog'),
                sat=bool(o.get('dist.on')) or lv('drive.amount') > 0.25, space=bool(o.get('reverb.on')) and lv('reverb.mix') > 0.03)
