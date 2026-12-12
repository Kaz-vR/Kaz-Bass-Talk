# Fits our engine's continuous params so a patch's render matches a source render (same clip).
import numpy as np, os, sys, json
sys.path.insert(0, os.path.dirname(__file__)); import lt
SR = 48000
CLIP = lt.S + 'fit/clip.txt'
SEGS = [(0.05, 2.5), (3.55, 5.0), (5.65, 6.6), (7.0, 8.2)]   # held C2, held E1, G2, staccato run
HELD = (0.3, 2.45)
EDG = np.geomspace(30, 16000, 41)
def frames(m, n=2048, hop=480):
    k = np.arange(0, len(m) - n, hop); w = np.hanning(n)
    return np.abs(np.fft.rfft(np.stack([m[i:i+n]*w for i in k]), axis=1))**2
FR = np.fft.rfftfreq(2048, 1/SR)
BI = np.clip(np.digitize(FR, EDG) - 1, -1, 39)
def bandsum(P):
    out = np.zeros((P.shape[0], 40))
    for b in range(40): out[:, b] = P[:, BI == b].sum(1)
    return out + 1e-12
def describe(x):
    m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2
    M = bandsum(frames(m)); Sd = bandsum(frames(s))
    t = np.arange(M.shape[0]) * 480 / SR + 1024 / SR
    lvl = 10*np.log10(M.sum(1).mean())
    d = {}
    spec, env, side = [], [], []
    for a, b in SEGS:
        k = (t >= a) & (t < b)
        spec.append(10*np.log10(M[k].mean(0)) - lvl)
        side.append(np.clip(10*np.log10(Sd[k].mean(0) / M[k].mean(0)), -40, 10))
        e3 = np.stack([M[k][:, :12].sum(1), M[k][:, 12:26].sum(1), M[k][:, 26:].sum(1)], 1)
        env.append(np.maximum(10*np.log10(e3) - lvl, -70))
    k = (t >= HELD[0]) & (t < HELD[1]); Mh = 10*np.log10(M[k])
    G = [Mh[:, i:i+5].mean(1) for i in range(5, 40, 5)]
    d['spec'] = np.array(spec); d['side'] = np.array(side); d['env'] = env
    d['move'] = np.array([g.std() for g in G]); d['lvl'] = lvl
    return d
def dist(a, b):
    ds = np.abs(np.maximum(a['spec'], -80) - np.maximum(b['spec'], -80)).mean()
    dw = np.abs(a['side'] - b['side'])[:, 8:].mean()
    de = np.mean([np.abs(x[:min(len(x), len(y))] - y[:min(len(x), len(y))]).mean() for x, y in zip(a['env'], b['env'])])
    dm = np.abs(a['move'] - b['move']).mean()
    return ds + 0.5*dw + 0.5*de + 0.8*dm
def fit(base, space, target_wav, gens=14, lam=8, seed=1, log=None):
    """space: [(id, lo, hi, 'log'|'lin'|'int')]. ES over normalized coordinates."""
    from concurrent.futures import ThreadPoolExecutor
    rng = np.random.default_rng(seed); T = describe(lt.readwav(target_wav))
    def dec(u):
        o = dict(base)
        for (pid, lo, hi, kind), v in zip(space, np.clip(u, 0, 1)):
            o[pid] = lo*(hi/lo)**v if kind == 'log' else lo + (hi-lo)*v
            if kind == 'int': o[pid] = int(round(o[pid]))
        return o
    def enc(o):
        u = []
        for pid, lo, hi, kind in space:
            v = float(o.get(pid, (lo+hi)/2)); v = min(max(v, lo), hi)
            u.append(np.log(v/lo)/np.log(hi/lo) if kind == 'log' else (v-lo)/(hi-lo))
        return np.array(u)
    def score(u, i):
        out = lt.S + f'fit/tmp/c{os.getpid()}_{i}.wav'; lt.render(dec(u), CLIP, out)
        r = dist(describe(lt.readwav(out)), T); os.remove(out); return r
    u = enc(base); best = score(u, 0); sig = 0.15
    with ThreadPoolExecutor(4) as ex:
        for g in range(gens):
            C = [np.clip(u + rng.normal(0, sig, len(u)), 0, 1) for _ in range(lam)]
            sc = list(ex.map(score, C, range(lam)))
            j = int(np.argmin(sc))
            if sc[j] < best: best, u = sc[j], C[j]; sig = min(0.3, sig*1.2)
            else: sig *= 0.7
            if log: print(f'  gen {g} best {best:.3f} sig {sig:.3f}', file=log, flush=True)
    return dec(u), best
