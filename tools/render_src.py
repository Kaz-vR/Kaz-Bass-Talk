# Renders source presets (Vital / N6) through vst_bench with a script, 4 at a time. Skips existing WAVs.
import json, sys, os, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor
S = os.environ.get('BT_DIR', '/tmp/claude-0/s/121059821706/scratchpad').rstrip('/') + '/'
PLUG = {'vital': S + 'vital-pkg/VitalInstaller/lib/vst/Vital.so', 'n6': os.path.expanduser('~/.u-he/TyrellN6/TyrellN6.64.so')}
src, script, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(outdir, exist_ok=True)
items = json.load(open(src))
def key(it): return hashlib.md5(it['path'].encode()).hexdigest()[:12]
def run(it):
    out = os.path.join(outdir, key(it) + '.wav')
    if os.path.exists(out): return 'skip'
    plug = PLUG['n6' if it['src'] == 'n6' else 'vital']
    try:
        r = subprocess.run([S + 'vst_bench', plug, script, out, '48000', 'chunk=' + it['path']], capture_output=True, timeout=180, text=True, errors='replace')
        return 'ok' if os.path.exists(out) else 'fail ' + r.stdout[-200:]
    except subprocess.TimeoutExpired: return 'timeout'
with ThreadPoolExecutor(4) as ex:
    res = list(ex.map(run, items))
import collections; print(collections.Counter(r.split()[0] for r in res))
for it in items: it['wav'] = os.path.join(outdir, key(it) + '.wav')
json.dump(items, open(src, 'w'))
