# Dev only: a reverb impulse response's measures. python3 verb_ir.py <ir.wav> [...]
#   RT60 (broadband and per octave, from the Schroeder curve -5..-35 dB), curve bend (dB off a straight line),
#   mode ringing (spectral kurtosis of the decay-flattened late tail: 2.0 is pure noise, higher = rings on modes),
#   L/R correlation.
import sys, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__))
from bench_lib import read_wav, bh
def bandpass(x, sr, lo, hi):
    n = len(x); X = np.fft.rfft(np.concatenate([x, np.zeros(n)])); f = np.fft.rfftfreq(2 * n, 1 / sr)
    c = np.sqrt(lo * hi); u = np.log2(np.maximum(f, 1) / c) / np.log2(hi / lo)   # -0.5..0.5 inside the band
    w = np.where(np.abs(u) < 1, 0.5 + 0.5 * np.cos(np.pi * u), 0); return np.fft.irfft(X * w, 2 * n)[:n]
def rt(e, sr):
    edc = np.cumsum(e[::-1])[::-1]; edc = 10 * np.log10(edc / edc[0] + 1e-30); t = np.arange(len(edc)) / sr
    i5, i35 = np.argmax(edc < -5), np.argmax(edc < -35); fit = np.polyfit(t[i5:i35], edc[i5:i35], 1)
    return -60 / fit[0], np.abs(edc[i5:i35] - np.polyval(fit, t[i5:i35])).max()
def measure(y, sr=48000):
    m = y.mean(1); e = (y ** 2).sum(1); r, bend = rt(e, sr)
    bands = {f'{c}': rt(bandpass(m, sr, c / 1.414, c * 1.414) ** 2, sr)[0] for c in [125, 500, 1000, 4000]}
    # ringing: 0.3-1.3 s, flattened by the 1 kHz-ish decay, kurtosis of the periodogram per 1/3 octave, 300 Hz-6 kHz
    a, b = int(0.3 * sr), int(1.3 * sr); seg = m[a:b]; t = np.arange(len(seg)) / sr
    seg = seg * 10 ** (3 * t / r); X = np.abs(np.fft.rfft(seg * bh(len(seg)))) ** 2; f = np.fft.rfftfreq(len(seg), 1 / sr)
    ks = []; c = 300
    while c < 6000:
        p = X[(f >= c) & (f < c * 1.26)]; ks.append((p ** 2).mean() / p.mean() ** 2); c *= 1.26
    corr = np.corrcoef(y[int(0.05*sr):int(1.5*sr), 0], y[int(0.05*sr):int(1.5*sr), 1])[0, 1]
    return r, bend, bands, float(np.mean(ks)), float(np.max(ks)), corr
if __name__ == '__main__':
    for p in sys.argv[1:]:
        r, bend, bands, km, kx, c = measure(read_wav(p))
        print(f'{p.split("/")[-1]:24} RT60 {r:5.2f} s (125 {bands["125"]:.2f} / 500 {bands["500"]:.2f} / 1k {bands["1000"]:.2f} / 4k {bands["4000"]:.2f}), bend {bend:4.1f} dB, ringing {km:4.2f} (worst band {kx:4.2f}), L/R {c:+.2f}')
