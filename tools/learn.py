# Learned B: pick each slot's family of pro presets, measure them, breed new patches from fitted pro rips,
# keep what lands inside the family's sound without copying any member, pick 3 that differ.
import sys, os, json, re, glob, numpy as np; sys.path.insert(0, os.path.dirname(__file__))
import lt, fit, rip, lorn
from concurrent.futures import ThreadPoolExecutor
# the measured bass index is only used by the bass family search below; shelf.py brings its own family
_P = lt.S + 'pilot/src_all.json'
S = json.load(open(_P)) if os.path.exists(_P) else []
if S:
    FK = [k for k in S[0]['f'] if k not in ('peak_db', 'dc', 'held_rms_db')]
    X = np.array([[float(s['f'].get(k) or 0) for k in FK] for s in S]); mu, sd = X.mean(0), X.std(0) + 1e-9; Z = (X - mu) / sd
POOL = [r for f in glob.glob(lt.S + '*/A.json') for r in json.load(open(f))]
def family(srcs, pat, n=20):
    """The slot's sources, then presets that measure close to them; a name match only counts if it also measures close."""
    idx = [i for i, s in enumerate(S) if s['path'] in {r['path'] for r in srcs}]
    c = Z[idx].mean(0) if idx else Z[[i for i, s in enumerate(S) if re.search(pat, s['name'], re.I)]].mean(0)
    order = [int(i) for i in np.argsort(((Z - c)**2).sum(1))]
    named = [i for i in order if re.search(pat, S[i]['name'], re.I)]
    fam = list(dict.fromkeys(idx + named + order[:max(0, 14 - len(idx) - len(named))]))
    seen, out = set(), []
    for i in fam:
        if S[i]['name'] in seen: continue
        seen.add(S[i]['name']); out.append(S[i])
        if len(out) >= n: break
    return out
def desc_of(wav): return fit.describe(lt.readwav(wav))
def render_desc(o, tag):
    out = lt.S + f'fit/tmp/L{os.getpid()}_{tag}.wav'; lt.render(o, fit.CLIP, out); x = lt.readwav(out); os.remove(out)
    if np.abs(x).max() < 1e-4 or not np.isfinite(x).all(): return None
    return fit.describe(x)
SECT = [('osc1.',), ('osc2.', 'fm.'), ('sub.', 'noise.'), ('filter.', 'mod_env.', 'drive.'), ('amp_env.', 'voice.'), ('dist.',), ('texture.',), ('chorus.', 'reverb.', 'tape.')]
def sect(k):
    for i, s in enumerate(SECT):
        if k.startswith(s): return i
    return len(SECT)
NUM = [p['id'] for p in lt.SCHEMA if p['type'] in ('float', 'int') and p.get('min') is not None]
def breed(parents, rng):
    a, b = rng.choice(len(parents), 2, replace=False); A, B = parents[a]['patch'], parents[b]['patch']
    take = rng.random(len(SECT) + 1) < 0.5; o = {}
    for k in set(A) | set(B):
        src = B if take[sect(k)] else A; o[k] = src.get(k, A.get(k, B.get(k)))
    for k in NUM:  # small moves in the numeric params the parents set
        if k in o and rng.random() < 0.25:
            p = lt.DEF[k]; lo, hi = p['min'], p['max']; v = float(o[k])
            if lo > 0 and hi / lo > 50: v = v * np.exp(rng.normal(0, 0.25))
            else: v = v + rng.normal(0, 0.08) * (hi - lo)
            o[k] = min(hi, max(lo, v))
    return o, tuple(parents[a].get('roots', [parents[a]['name']])) + tuple(parents[b].get('roots', [parents[b]['name']]))
def learn(slot, srcs, pat, template, pop=40, gens=6, seed=7, log=print, ek={}):
    rng = np.random.default_rng(seed)
    fam = family(srcs, pat)
    have = {s['name'] for s in fam}
    fam = [dict(src=r['src'], name=r['name'], path=r['path'], f={}) for r in srcs if r['name'] not in have] + fam
    def tgt(s):
        try: return rip.prepare(s)[1]
        except Exception: return None
    with ThreadPoolExecutor(4) as ex: T = list(ex.map(tgt, fam))
    F = [(s, desc_of(t)) for s, t in zip(fam, T) if t and os.path.exists(t)]
    nn = [min(fit.dist(d, e) for t2, e in F if t2 is not s) for s, d in F]
    tau = 0.6 * float(np.median(nn))
    tag = os.path.basename(fit.CLIP).split('.')[0]
    same = (lambda t: len(os.path.basename(t)) == 16) if tag == 'clip' else (lambda t: t.endswith(f'_{tag}.wav'))
    pool = [r for r in POOL if same(r['target']) and os.path.exists(r['target'])]
    parents = sorted(pool, key=lambda r: min(fit.dist(desc_of(r['target']), d) for _, d in F) )[:10]
    ref = F + [(p, render_desc(lorn.enforce(p['patch'], template, **ek), 'p%d' % i)) for i, p in enumerate(parents)]
    ref = [(s, d) for s, d in ref if d is not None]
    def score(o, i):
        d = render_desc(o, i)
        if d is None: return None
        df = sorted(fit.dist(d, e) for _, e in F); fam_s = float(np.mean(df[:3]))
        nov = min(fit.dist(d, e) for _, e in ref)
        return dict(fit=fam_s + 3 * max(0, tau - nov), fam=fam_s, nov=nov, desc=d, near=min(F, key=lambda se: fit.dist(d, se[1]))[0]['name'])
    cands = []
    for g in range(gens):
        kids = [breed(parents if g == 0 or rng.random() < 0.4 else [dict(name=c['name'], patch=c['patch'], roots=list(c['parents'])) for c in cands[:12]], rng) for _ in range(pop)]
        kids = [(lorn.enforce(o, template, **ek), pn) for o, pn in kids]
        with ThreadPoolExecutor(4) as ex: sc = list(ex.map(lambda a: score(a[1][0], f'{g}_{a[0]}'), enumerate(kids)))
        for (o, pn), s in zip(kids, sc):
            if s: cands.append(dict(patch=o, parents=list(pn), name=' x '.join(pn), **s))
        cands.sort(key=lambda c: c['fit']); log(f'  {slot} gen {g} best fam {cands[0]["fam"]:.2f} nov {cands[0]["nov"]:.2f} tau {tau:.2f}')
    pick = []
    for t in (tau, tau / 2, 0):
        for c in cands:
            if len(pick) == 3: break
            if c in pick or c['nov'] < t: continue
            if all(fit.dist(c['desc'], p['desc']) > t for p in pick): pick.append(c)
    stats = {k: float(np.median([float(s['f'].get(k) or 0) for s, _ in F if s['f']])) for k in ('attack_ms', 'tail_ms', 'beat_hz', 'move_mid', 'corr', 'C2_centroid')}
    return pick, dict(family=[s['name'] for s, _ in F], parents=[p['name'] for p in parents], tau=tau, stats=stats)
