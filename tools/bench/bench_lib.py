# Dev only (tools/bench): shared helpers for the Vital comparison bench. Runs scripts through
# lt_bench (our C++ engine) and vst_bench (a reference VST2 plugin), reads the WAVs back.
import json, os, subprocess, numpy as np

S = os.environ.get('BENCH_DIR', '/tmp/claude-0/s/121059821706/scratchpad')
OUT = os.path.join(S, 'b'); os.makedirs(OUT, exist_ok=True)
LT_BIN = os.path.join(S, 'lt_bench'); VST_BIN = os.path.join(S, 'vst_bench')
VITAL = os.path.join(S, 'vital-pkg/VitalInstaller/lib/vst/Vital.so')
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

PATCHES = {}
def patch(name, **over):
    PATCHES[name] = {k.replace('__', '.'): v for k, v in over.items()}
    return name
def P(d):  # dict form, keys with dots
    return d

def gen_patches():
    spec = os.path.join(OUT, 'spec.json'); json.dump(PATCHES, open(spec, 'w'))
    r = subprocess.run(['npx', 'tsx', 'tools/bench/lt-params.ts', spec, os.path.join(OUT, 'p')], cwd=REPO, capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr)
    for l in r.stderr.splitlines():
        if 'asked' in l: print('  WARN', l)
    IDX.clear(); IDX.update(json.load(open(os.path.join(OUT, "p", "index.json"))))
IDX = {}

def script(lines, end):
    return '\n'.join(lines + [f'{end} end']) + '\n'

def read_wav(p):
    d = open(p, 'rb').read(); return np.frombuffer(d[44:], dtype=np.float32).reshape(-1, 2).astype(np.float64)

_n = [0]
def run_lt(pname, scr, sr=48000):
    _n[0] += 1; sp = os.path.join(OUT, f's{_n[0]}.txt'); wp = os.path.join(OUT, f'lt{_n[0]}.wav')
    open(sp, 'w').write(scr)
    r = subprocess.run([LT_BIN, os.path.join(OUT, 'p', pname + '.txt'), sp, wp, str(sr)], capture_output=True, text=True, check=True)
    return read_wav(wp), float(r.stdout.split()[1])

VITAL_BASE = {387: 0.0, 52: 0.1118}   # no phase randomization; release 5 ms (attack is already ~0)
def run_vital(params, scr, sr=48000):
    _n[0] += 1; sp = os.path.join(OUT, f's{_n[0]}.txt'); wp = os.path.join(OUT, f'v{_n[0]}.wav')
    open(sp, 'w').write(scr)
    allp = dict(VITAL_BASE); allp.update(params)
    r = subprocess.run([VST_BIN, VITAL, sp, wp, str(sr)] + [f'p{k}={v}' for k, v in allp.items()], capture_output=True, text=True, check=True)
    return read_wav(wp), float(r.stdout.split()[1])

# Vital value helpers (from the host's display scans)
def v_cutoff(hz): return (69 + 12 * np.log2(hz / 440) - 8) / 128
def v_time(sec): return (sec / 32) ** 0.25            # envelope times
def v_verb_decay(sec): return 0.5 + np.log2(sec) / 12
def v_voices(n): return (n - 1) / 31

def mtof(n): return 440 * 2 ** ((n - 69) / 12)
def db(x): return 10 * np.log10(np.maximum(x, 1e-30))

def bh(n):
    a = [0.35875, 0.48829, 0.14128, 0.01168]; t = np.arange(n) / n * 2 * np.pi
    return a[0] - a[1] * np.cos(t) + a[2] * np.cos(2 * t) - a[3] * np.cos(3 * t)

def spectrum(x, sr):
    w = bh(len(x)); X = np.abs(np.fft.rfft(x * w)) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); return f, X

def f0_est(x, sr, guess):
    f, X = spectrum(x, sr); m = (f > guess * 0.8) & (f < guess * 1.25); i = np.argmax(np.where(m, X, 0))
    a, b, c = np.log(X[i - 1] + 1e-30), np.log(X[i] + 1e-30), np.log(X[i + 1] + 1e-30); d = 0.5 * (a - c) / (a - 2 * b + c)
    return (i + d) * (f[1] - f[0])

def harmonic_split(x, sr, f0, band_hi=None, width_bins=8):
    """Energy on the harmonics of f0 vs everything else (aliases, noise), in the band up to band_hi."""
    f, X = spectrum(x, sr); bw = f[1] - f[0]; hi = band_hi or sr / 2
    mask = np.zeros(len(f), bool)
    k = 1
    while k * f0 < sr / 2:
        mask |= np.abs(f - k * f0) <= width_bins * bw; k += 1
    band = (f > 20) & (f < hi)
    harm = X[mask & band].sum(); other = X[~mask & band]
    worst = other.max() if other.size else 0
    fund = X[np.abs(f - f0) <= width_bins * bw].sum()
    return db(other.sum() / harm), db(worst / fund)
