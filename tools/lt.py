# Our engine from Python: overrides on the bench's clean init -> params file -> lt_bench render.
import json, os, subprocess, tempfile, numpy as np, struct
S = os.environ.get('BT_DIR', '/tmp/claude-0/s/121059821706/scratchpad').rstrip('/') + '/'
SCHEMA = json.load(open(S + 'schema.json' if os.path.exists(S + 'schema.json') else '/home/user/Kaz-Bass-Talk/data/schema.json'))['params']
IDX = {p['id']: i for i, p in enumerate(SCHEMA)}
DEF = {p['id']: p for p in SCHEMA}
BASE = [float(v) for v in open(S + 'fit/base.txt').read().split()]
def raw(pid, v):
    p = DEF[pid]
    if p['type'] == 'enum':
        if v not in p['options']: raise ValueError(f'{pid}: {v!r} not in {p["options"]}')
        return float(p['options'].index(v))
    if p['type'] == 'bool': return 1.0 if v else 0.0
    v = float(v)
    if p.get('min') is not None: v = max(p['min'], min(p['max'], v))
    if p['type'] == 'int': v = round(v)
    return v
def params_file(over, path):
    a = list(BASE)
    for k, v in over.items():
        if k == 'meta': continue
        if k not in IDX: raise KeyError(k)
        a[IDX[k]] = raw(k, v)
    open(path, 'w').write(' '.join(repr(x) for x in a) + '\n')
def render(over, script, out, sr=48000):
    fd, pf = tempfile.mkstemp(suffix='.txt', dir=S + 'fit/tmp'); os.close(fd)
    params_file(over, pf)
    subprocess.run([S + 'lt_bench', pf, script, out, str(sr)], capture_output=True, check=True)
    os.remove(pf); return out
def readwav(p):
    d = open(p, 'rb').read(); i = d.find(b'data'); n = struct.unpack('<I', d[i+4:i+8])[0]
    fmt = struct.unpack('<H', d[20:22])[0]
    x = np.frombuffer(d[i+8:i+8+n], '<f4') if fmt == 3 else np.frombuffer(d[i+8:i+8+n], '<i2').astype(np.float32)/32768
    x = x[:len(x)//2*2].reshape(-1, 2).astype(np.float64); x[~np.isfinite(x)] = 0; return x
os.makedirs(S + 'fit/tmp', exist_ok=True)
