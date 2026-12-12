# Straight rip: translate a source preset, render the source on the fit clip, fit our params to it.
import sys, os, json, hashlib, subprocess; sys.path.insert(0, os.path.dirname(__file__))
import lt, fit, fit_one, n6, vital
def prepare(item):
    key = hashlib.md5(item['path'].encode()).hexdigest()[:12]; clip = os.path.basename(fit.CLIP).split('.')[0]
    tgt = lt.S + f'fit/src/{key}.wav' if clip == 'clip' else lt.S + f'fit/src/{key}_{clip}.wav'
    if item['src'] == 'n6':
        base = n6.translate(item['path']); shift = 0
        if not os.path.exists(tgt): subprocess.run([lt.S + 'vst_bench', n6.__dict__.get('PLUG', os.path.expanduser('~/.u-he/TyrellN6/TyrellN6.64.so')), fit.CLIP, tgt, '48000', 'chunk=' + item['path']], capture_output=True)
    else:
        base = vital.translate(item['path'], tag=key); shift = base.get('meta_shift', 0)
        if not os.path.exists(tgt): vital.target_render(item['path'], shift, fit.CLIP, tgt)
    meta = {k: base.pop(k) for k in list(base) if k.startswith('meta_')}
    return base, tgt, meta
def rip(item, gens=16, log=None):
    base, tgt, meta = prepare(item)
    o, sc = fit.fit(base, fit_one.space_for(base), tgt, gens=gens, log=log)
    return dict(name=item['name'], src=item['src'], path=item['path'], target=tgt, base=base, patch=o, score=sc, meta=meta)
if __name__ == '__main__':
    S = json.load(open(lt.S + 'pilot/bass-sources.json')); it = [s for s in S if s['name'] == sys.argv[1]][0]
    r = rip(it, log=sys.stdout); json.dump(r, open(sys.argv[2], 'w'), indent=1, default=str); print('score', r['score'])
