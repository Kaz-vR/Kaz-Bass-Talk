# Harmonic profile of a held note: dB of harmonics 1..H, normalised to total, from a mono segment.
import numpy as np
SR = 48000
def profile(m, f0, H=48):
    n = len(m); w = np.hanning(n); F = np.abs(np.fft.rfft(m*w)); fr = np.fft.rfftfreq(n, 1/SR)
    a = []
    for k in range(1, H+1):
        f = k*f0
        if f > 20000: a.append(1e-9); continue
        j = (fr > f - f0*0.3) & (fr < f + f0*0.3); a.append(F[j].max() if j.any() else 1e-9)
    a = np.array(a)**2; return 10*np.log10(a/a.sum() + 1e-12)
def pdist(p, q):  # spectral-shape distance on dB profiles, floor -60 dB, weight low harmonics more
    w = 1/np.sqrt(np.arange(1, len(p)+1)); p = np.maximum(p, -60); q = np.maximum(q, -60)
    return float((np.abs(p - q)*w).sum()/w.sum())
