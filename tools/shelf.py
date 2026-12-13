# One shelf's battles, end to end (dev only). Same method as the Long Basses:
#   A  3 straight rips: the source translated and fitted (fit.fit, 16 gens); a poor fit (score > MAXFIT) is replaced
#      by the slot's next source automatically, and if none fits well the 3 best are kept.
#   B  3 made up, learned from the slot's family of pro presets (learn.py's method): breed from fitted pro rips,
#      keep sounds inside the family's sound but not copies, pick 3 that differ.
#   C  3 hybrids: each A rip plus only what it is measured to lack (at most 3 moves, the biggest gaps first).
# Everything plays through RUIN-1's own engine (lt_bench), bank rules applied, levelled to -17 dB RMS (peak <= -1 dBFS).
#
#   python3 shelf.py search "<regex>" [style]        find source presets (N6 folders, Vital styles) by name
#   python3 shelf.py A <config.json>                  fit the rips          -> <out>/A.json
#   python3 shelf.py B <config.json>                  learn the made-up ones -> <out>/learned.json
#   python3 shelf.py build <config.json>              C + render + level + one MP3 per sub-category
#                                                     -> <out>/battles_part.json and <out>/audio/<folder>/<sub>.mp3
#   python3 shelf.py all <config.json>                A, B and build in turn (resumable: finished slots are skipped)
#
# config.json: {"shelf": "Leads", "out": "leads", "folder": "leads", "slots": [
#   {"key": "leads>sub-category>preset" (planner names, lower case), "sub": "Sub-category", "slot": "Preset",
#    "kind": "lead", "sources": ["name 1", ..., "name 6"] (best first, at least 3),
#    "pat": "<regex for the family's names>", "styles": ["Lead"] (Vital styles / N6 folders to draw the family from),
#    "lfo": "none" | "brass" | "all" | "wobble" | "drop808" (bank LFO exceptions), "template": "A".."G" (dark basses only)}]}
import sys, os, json, re, glob, subprocess, hashlib, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import lt, fit, fit_one, rip, lorn, learn, diag
from concurrent.futures import ThreadPoolExecutor
MAXFIT = 20.0
_LORN_ENFORCE = lorn.enforce  # the bass rules, kept before learn's hook swaps lorn.enforce
C = lt.S + 'clips/'
KINDS = {  # fit clip, segments, held window, audition clip, improve settings
    'shortbass': (lt.S + 'b3/fitacid.txt', [(0.0, 1.84), (1.85, 3.69), (3.7, 5.5), (5.6, 7.1)], (5.6, 7.1), lt.S + 'b3/audacid.txt'),
    'pluck': (C + 'pluck.txt', [(0, 2.0), (2.0, 4.0), (4.2, 5.9), (6.0, 8.9)], (4.3, 5.5), C + 'pluck.txt'),
    'lead': (C + 'lead.txt', [(0.05, 2.6), (3.0, 5.8), (6.2, 8.4)], (0.3, 2.4), C + 'lead.txt'),
    'pad': (C + 'pad.txt', [(0.05, 4.5), (4.6, 9.0), (9.2, 13.4)], (1.0, 3.9), C + 'pad.txt'),
    'choir': (C + 'pad.txt', [(0.05, 4.5), (4.6, 9.0), (9.2, 13.4)], (1.0, 3.9), C + 'pad.txt'),
    'keys': (C + 'keys.txt', [(0, 1.9), (2.0, 2.7), (2.8, 5.1), (5.2, 9.4)], (5.4, 7.6), C + 'keys.txt'),
    'bell': (C + 'bell.txt', [(0, 2.0), (2.0, 3.6), (3.6, 5.0), (5.0, 6.4), (6.4, 9.9)], (0.05, 1.9), C + 'bell.txt'),
    'brass': (C + 'brass.txt', [(0.05, 2.9), (3.0, 4.8), (5.0, 9.4)], (0.3, 2.3), C + 'brass.txt'),
    'fx': (C + 'fx.txt', [(0, 5.9), (6.0, 11.9)], (0.5, 4.8), C + 'fx.txt'),
}
# per kind: how bright a top is still natural (energy share above 4 kHz), the space it lives in, whether drive suits it
IMP = {'shortbass': (0.03, ('plate', 0.07, 1.6), True), 'pluck': (0.05, ('plate', 0.1, 1.8), True), 'lead': (0.06, ('plate', 0.1, 2.0), True),
       'pad': (0.035, ('hall', 0.18, 3.5), False), 'choir': (0.035, ('hall', 0.2, 3.5), False), 'keys': (0.05, ('plate', 0.09, 1.8), False),
       'bell': (0.09, ('plate', 0.14, 2.6), False), 'brass': (0.05, ('hall', 0.1, 2.2), True), 'fx': (0.07, ('hall', 0.2, 3.5), True)}
def setkind(kind):
    clip, segs, held, aud = KINDS[kind]; fit.CLIP, fit.SEGS, fit.HELD = clip, segs, held; return aud

# ---------------------------------------------------------------- the source index
def index():
    p = lt.S + 'src_index.json'
    if os.path.exists(p): return json.load(open(p))
    out = []
    for f in sorted(glob.glob(os.path.expanduser('~/.u-he/TyrellN6/Presets/TyrellN6/*/*.h2p'))):
        out.append(dict(src='n6', name=os.path.basename(f)[:-4], path=f, style=re.sub(r'^\d+ ', '', os.path.basename(os.path.dirname(f))), author=''))
    st = {}
    for l in open(lt.S + 'vital_styles.tsv', encoding='utf8'):
        a = l.rstrip('\n').split('\t'); st[a[0]] = a[1] if len(a) > 1 else ''
    for f in sorted(glob.glob(lt.S + 'vitaldl/**/*.vital', recursive=True)):
        rel = f.split('/vitaldl/')[1]
        out.append(dict(src='vital/' + rel.split('/')[0], name=os.path.basename(f)[:-6], path=f, style=st.get(rel, ''), author=''))
    json.dump(out, open(p, 'w')); return out
def find(name):
    for s in index():
        if s['name'] == name: return s
    raise KeyError(name)
def search(pat, style=None):
    return [s for s in index() if re.search(pat, s['name'], re.I) and (not style or s['style'].lower() == style.lower())]

# ---------------------------------------------------------------- bank rules for every shelf
OFF_FX = {'crush.on': False, 'crush.mix': 0, 'grind.on': False, 'hyper.on': False, 'phaser.on': False, 'flanger.on': False,
          'shifter.on': False, 'ott.on': False, 'eq.on': False, 'wobble.on': False}
def enforce(o, kind, lfo='none', template='A'):
    if kind in ('bass', 'shortbass') and template != 'free':
        return _LORN_ENFORCE(o, template, drop808=lfo == 'drop808', wobble=lfo == 'wobble')
    o = dict(o); o.update(OFF_FX)
    if lfo != 'all':
        ok = ('osc1_pw', 'osc2_pw', 'osc12_shape') + (('pitch',) if lfo == 'brass' else ())
        for j in range(1, 10):
            if str(o.get(f'mod{j}.source', 'none')).startswith('lfo'):
                i = o[f'mod{j}.source'][3:]
                brass_ok = lfo == 'brass' and o.get(f'mod{j}.dest') == 'pitch' and o.get(f'lfo{i}.shape') == 'drop'
                if o.get(f'mod{j}.dest') not in ok[:3] and not brass_ok: o[f'mod{j}.source'] = 'none'; o[f'mod{j}.amount'] = 0
        for i in range(1, 7):
            if not any(o.get(f'mod{j}.source') == f'lfo{i}' for j in range(1, 10)): o[f'lfo{i}.on'] = False
    o['sub.wave'] = 'sine'; o['sub.direct'] = True; o['sub.clip'] = 0
    o['chorus.lowcut'] = 250; o['reverb.lowcut'] = 250
    o['tape.on'] = o.get('voice.analog', 0) > 0 or o.get('tape.wow', 0) > 0
    return o

# ---------------------------------------------------------------- C: the rip plus only what it lacks
def improve(o, kind, aud):
    f = diag.feats(o, aud, KINDS[kind][2]); p = diag.parts(o); hi_ok, (vtype, vmix, vdec), drive_ok = IMP[kind]
    o = dict(o); cand = []; w1 = o.get('osc1.wave', 'saw')
    if p['layers'] <= 1 and kind != 'fx':
        def layer(o):
            if kind in ('bell', 'keys'):
                o.update({'osc2.wave': 'sine', 'osc2.semi': 12, 'osc2.fine': 3, 'osc2.level': 0.25, 'osc2.unison_voices': 1, 'osc2.sync': False}); return 'a quiet sine an octave up for shine'
            if kind in ('pad', 'choir'):
                o.update({'osc2.wave': w1 if w1 in ('saw', 'triangle', 'square', 'pulse') else 'saw', 'osc2.semi': 0, 'osc2.fine': 9, 'osc2.level': 0.55 * max(0.3, o.get('osc1.level', 0.7)), 'osc2.unison_voices': 1, 'osc2.sync': False})
                return 'a second oscillator 9 cents off, a slow chorus of its own'
            o.update({'osc2.wave': 'saw' if w1 in ('saw', 'square', 'pulse') else w1 if w1 in ('triangle', 'sine') else 'saw', 'osc2.semi': 0, 'osc2.fine': 7, 'osc2.level': 0.5 * max(0.3, o.get('osc1.level', 0.7)), 'osc2.unison_voices': 1, 'osc2.sync': False})
            return 'a second oscillator 7 cents off for body'
        cand.append((3.0, 'a lone oscillator', layer))
    if f['motion'] < 1.2:
        def life(o):
            o['voice.analog'] = max(o.get('voice.analog', 0), 0.42); o['tape.on'] = True
            if kind in ('pad', 'choir', 'lead', 'brass') and abs(o.get('filter.env_amount', 0)) < 0.08:
                o.update({'mod_env.on': True, 'mod_env.attack': 1200 if kind in ('pad', 'choir') else 600, 'mod_env.decay': 3000, 'mod_env.sustain': 0.6, 'mod_env.release': 600, 'filter.env_amount': 0.16})
                return 'TAPE drift and a slow filter bloom'
            return 'TAPE drift'
        cand.append((2.5 + (1.2 - f['motion']), 'static', life))
    if f['hi'] > hi_ok:
        def dark(o):
            k = max(0.55, (hi_ok / f['hi']) ** 0.35); o['filter.on'] = True; o['filter.cutoff'] = max(200, o.get('filter.cutoff', 4000) * k)
            return f'a darker top (cutoff x{k:.2f})'
        cand.append((2.0 + min(1, f['hi'] * 10), 'a bright top', dark))
    if not p['space']:
        def space(o):
            o.update({'reverb.on': True, 'reverb.type': vtype, 'reverb.mix': vmix, 'reverb.decay': vdec, 'reverb.predelay': 25, 'reverb.lowcut': 250})
            return f'a dark {vtype} above 250 Hz'
        cand.append((1.8 if kind in ('pad', 'choir', 'bell', 'fx') else 1.5, 'dry', space))
    if not p['texture']:
        def tex(o):
            o.update({'texture.type': 'dust', 'texture.level': 0.06, 'texture.tone': 0.3, 'texture.density': 0.45, 'texture.tail': 500,
                      'texture.filter_type': 'high 12', 'texture.filter_cutoff': 1200, 'texture.direct': False})
            return 'a dust bed'
        cand.append((1.2, 'no texture', tex))
    if not p['sat']:
        def glue(o):
            if drive_ok: o['drive.on'] = True; o['drive.amount'] = max(o.get('drive.amount', 0), 0.22)
            o.update({'dist.on': True, 'dist.type': 'tape saturation', 'dist.drive': 0.22 if drive_ok else 0.12, 'dist.mix': 1, 'dist.clean_below': 140, 'dist.post_tone': 0.55})
            return 'drive before the filter and tape glue' if drive_ok else 'light tape glue (soft sound: wear, not grit)'
        cand.append((1.0, 'clean', glue))
    cand.sort(key=lambda c: -c[0]); lack, did = [], []
    for sc, what, fn in cand[:3]: lack.append(what); did.append(fn(o))
    if not did:
        o['voice.analog'] = max(o.get('voice.analog', 0), 0.35); o['tape.on'] = True
        return o, 'measured: nothing missing, so only a touch more TAPE drift'
    return o, 'measured: ' + ', '.join(lack) + ' → added ' + '; '.join(did)

# ---------------------------------------------------------------- A
def load(cfg): return json.load(open(cfg))
def outdir(c): d = lt.S + 'shelves/' + c['out']; os.makedirs(d, exist_ok=True); return d
def run_A(c, only=None):
    d = outdir(c); p = d + '/A.json'; R = json.load(open(p)) if os.path.exists(p) else []
    for s in c['slots']:
        if only and s['slot'] not in only: continue
        if sum(1 for r in R if r['key'] == s['key']) >= 3: continue
        setkind(s['kind']); tried = []
        for name in s['sources']:
            if len([t for t in tried if t['score'] <= MAXFIT]) >= 3: break
            try:
                it = find(name); base, tgt, meta = rip.prepare(it); base.update(s.get('extra', {}))
                sp = fit_one.space_for(base) + [tuple(x) for x in s.get('space', [])]
                o, sc = fit.fit(base, sp, tgt, gens=16)
            except Exception as e: print('FAIL', s['slot'], name, repr(e)[:160], flush=True); continue
            tried.append(dict(name=name, src=it['src'], path=it['path'], author=it.get('author', ''), target=tgt, base=base, patch=o, score=sc, meta=meta))
            print(s['slot'], name, round(sc, 2), flush=True)
        good = sorted(tried, key=lambda t: t['score'])[:3]
        for i, t in enumerate(sorted(good, key=lambda t: s['sources'].index(t['name']))):
            R.append(dict(t, slot=s['slot'], key=s['key'], sub=s['sub'], kind=s['kind'], ab=f'A{i+1}'))
        json.dump(R, open(p, 'w'), indent=1, default=str)

# ---------------------------------------------------------------- B
def family(srcs, pat, styles, n=14, cap=24):
    have = {r['path'] for r in srcs}
    named = [s for s in index() if s['path'] not in have and re.search(pat, s['name'], re.I) and (not styles or s['style'] in styles or s['style'] == '')]
    named = sorted(named, key=lambda s: hashlib.md5(s['path'].encode()).hexdigest())[:cap]
    def tgt(s):
        try: return rip.prepare(s)[1]
        except Exception: return None
    with ThreadPoolExecutor(4) as ex: T = list(ex.map(tgt, named))
    D0 = [learn.desc_of(r['target']) for r in srcs]
    ranked = sorted([(min(fit.dist(learn.desc_of(t), d) for d in D0), s) for s, t in zip(named, T) if t and os.path.exists(t)], key=lambda x: x[0])
    return [dict(src=r['src'], name=r['name'], path=r['path'], f={}) for r in srcs] + [dict(s, f={}) for _, s in ranked[:max(0, n - len(srcs))]]
def run_B(c, only=None):
    d = outdir(c); A = json.load(open(d + '/A.json')); out = d + '/learned.json'; R = json.load(open(out)) if os.path.exists(out) else {}
    learn.POOL[:] = [dict(r, name=r['name']) for r in A]
    for s in c['slots']:
        if only and s['slot'] not in only: continue
        if s['key'] in R: continue
        setkind(s['kind']); srcs = [r for r in A if r['key'] == s['key']]
        if not srcs: continue
        fam = family(srcs, s.get('pat', '^$'), s.get('styles'))
        learn.family = lambda _s, _p, n=20, fam=fam: fam
        tpl = s.get('template', 'A')
        enf = (lambda o, t, **k: enforce(o, s['kind'], s.get('lfo', 'none'), tpl))
        old = learn.lorn.enforce; learn.lorn.enforce = enf
        try: pick, info = learn.learn(s['slot'], srcs, s.get('pat', '^$'), tpl, log=lambda m: print(m[:160], flush=True))
        except Exception as e: print('B FAIL', s['slot'], repr(e)[:200], flush=True); learn.lorn.enforce = old; continue
        learn.lorn.enforce = old
        R[s['key']] = dict(info={k: v for k, v in info.items() if k != 'stats'}, pick=[{k: v for k, v in p.items() if k != 'desc'} for p in pick])
        json.dump(R, open(out, 'w'), indent=1, default=str); print(s['slot'], 'B family', len(info['family']), 'picked', len(pick), flush=True)

# ---------------------------------------------------------------- build
def loud(x):
    # loudness while the sound plays: 50 ms frames, the silence between notes gated out (40 dB under the loudest frame)
    m = x.mean(1); n = len(m) // 2400 * 2400; e = (m[:n].reshape(-1, 2400)**2).mean(1)
    return float(10*np.log10(e[e > e.max() * 1e-4].mean() + 1e-20))
def lvl(o, out, aud, target=-17.0):
    o = dict(o); o['output.gain'] = 0.0
    for _ in range(3):
        lt.render(o, aud, out); x = lt.readwav(out); L = loud(x)
        g = o['output.gain'] + (target - L); pk = 20*np.log10(np.abs(x).max() + 1e-12) + (g - o['output.gain'])
        if pk > -1: g -= pk + 1
        g = max(-24, min(12, g))
        if abs(g - o['output.gain']) < 0.3: break
        o['output.gain'] = round(g, 2)
    lt.render(o, aud, out); x = lt.readwav(out)
    return o, dict(loud=round(loud(x), 2), peak=round(float(20*np.log10(np.abs(x).max() + 1e-12)), 2))
from collections import Counter
def bname(c): r = [n for n, _ in Counter(c['name'].split(' x ')).most_common(2)]; r += r[:1]; return r
def short(n): return n.replace('_', ' ')[:22].strip()
def build(c):
    d = outdir(c); A = json.load(open(d + '/A.json')); L = json.load(open(d + '/learned.json')) if os.path.exists(d + '/learned.json') else {}
    os.makedirs(d + '/wav', exist_ok=True); jobs = []
    for s in c['slots']:
        aud = KINDS[s['kind']][3]; lfo = s.get('lfo', 'none'); tpl = s.get('template', 'A')
        for r in [r for r in A if r['key'] == s['key']]:
            e = enforce(r['patch'], s['kind'], lfo, tpl); n = r['ab'][1]
            jobs.append(dict(s=s, ab='A' + n, name=r['name'].replace('_', ' '), src=f"{r['src']} · {r['name']}" + (f" ({r['author']})" if r.get('author') else ''), note=f"straight rip, fit {r['score']:.1f}", patch=e, aud=aud))
            setkind(s['kind'])
            if s['kind'] == 'shortbass': ci, note = lorn.improve(e, diag.feats(e, aud, KINDS['shortbass'][2]), diag.parts(e), 'bass')
            else: ci, note = improve(e, s['kind'], aud)
            jobs.append(dict(s=s, ab='C' + n, name=r['name'].replace('_', ' ') + ' (+)', src=f"{r['src']} · {r['name']}", note='rip + only what it lacks. ' + note, patch=enforce(ci, s['kind'], lfo, tpl), aud=aud))
        lb = L.get(s['key'])
        if lb:
            nf = len(lb['info']['family'])
            for i, p in enumerate(lb['pick']):
                a, b = bname(p)[:2]
                jobs.append(dict(s=s, ab=f'B{i+1}', name=f'{short(a)} × {short(b)}', src='made up',
                                 note=f"bred from {a} × {b}; closest pro: {p['near']}; learned from {nf} pro presets in this family", patch=enforce(p['patch'], s['kind'], lfo, tpl), aud=aud))
    def run(j):
        w = d + '/wav/' + hashlib.md5((j['s']['key'] + j['ab']).encode()).hexdigest()[:10] + '.wav'
        if os.path.exists(w + '.json'):
            j.update(json.load(open(w + '.json'))); j['wav'] = w; return j
        o, st = lvl(j['patch'], w, j['aud']); j['patch'] = o; j['stats'] = st; j['wav'] = w
        json.dump(dict(patch=o, stats=st), open(w + '.json', 'w'), default=str); return j
    with ThreadPoolExecutor(4) as ex: jobs = list(ex.map(run, jobs))
    # a fair battle: the 9 sounds of a slot play equally loud (a peak-limited one sets the level for all of them)
    for s in c['slots']:
        js = [j for j in jobs if j['s']['key'] == s['key']]
        if not js: continue
        tgt = max(-24.0, min(j['stats']['loud'] for j in js))
        for j in js:
            j['gain'] = round(tgt - j['stats']['loud'], 2); j['patch'] = dict(j['patch'], **{'output.gain': round(j['patch'].get('output.gain', 0) + j['gain'], 2)})
            j['stats'] = dict(j['stats'], loud=round(j['stats']['loud'] + j['gain'], 2), peak=round(j['stats']['peak'] + j['gain'], 2))
        seen = Counter()
        for j in sorted(js, key=lambda j: j['ab']):
            seen[j['name']] += 1
            if seen[j['name']] > 1: j['name'] += f" {seen[j['name']]}"
    # one Opus file per sub-category (96k, the planner's assets space holds 1 GiB; MP3 at 192k filled the 256 MiB file space): every sound of its battles in a row, 1 s apart; each entry knows its [start, end]
    dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
    adir = d + '/audio/' + c['folder']; os.makedirs(adir, exist_ok=True); part = {}
    subs = list(dict.fromkeys(s['sub'] for s in c['slots']))
    for sub in subs:
        js = [j for j in jobs if j['s']['sub'] == sub]
        js.sort(key=lambda j: ([s['key'] for s in c['slots']].index(j['s']['key']), j['ab']))
        fn = re.sub(r'[^a-z0-9]+', '-', sub.lower()).strip('-')[:40] + '.webm'; pos = 0.0; args = []; fl = []
        for i, j in enumerate(js):
            t = dur(j['wav']); j['t'] = [round(pos, 3), round(pos + t, 3)]; pos += t + 1.0
            args += ['-i', j['wav']]; fl.append(f"[{i}:a]volume={j.get('gain', 0)}dB,apad=pad_dur=1[p{i}]")
        fc = ';'.join(fl) + ';' + ''.join(f'[p{i}]' for i in range(len(js))) + f'concat=n={len(js)}:v=0:a=1[o]'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *args, '-filter_complex', fc, '-map', '[o]', '-codec:a', 'libopus', '-b:a', '96k', '-vbr', 'on', '-application', 'audio', adir + '/' + fn], check=True)
        for j in js:
            e = part.setdefault(j['s']['key'], {'A': [None] * 3, 'B': [None] * 3, 'C': [None] * 3})
            e[j['ab'][0]][int(j['ab'][1]) - 1] = dict(name=j['name'], src=j['src'], audio=f"audio/{c['folder']}/{fn}", t=j['t'], note=j['note'])
    json.dump(part, open(d + '/battles_part.json', 'w'), indent=1, ensure_ascii=False)
    json.dump([{k: v for k, v in j.items() if k not in ('s', 'aud')} | {'key': j['s']['key']} for j in jobs], open(d + '/built.json', 'w'), indent=1, default=str)
    q = sorted({(j['s']['slot'], j['stats']['loud']) for j in jobs if j['stats']['loud'] < -18.5})
    print('built', len(jobs), 'sounds in', len(subs), 'files; battles levelled below -18.5 dB (a peak-limited sound in them):', q, flush=True)

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'search':
        for s in search(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)[:200]: print(f"{s['src']:22} {s['style']:12} {s['name']}")
    else:
        c = load(sys.argv[2]); only = sys.argv[3:] or None
        if cmd == 'towebm':
            # an older build made MP3s: turn them into 96k Opus .webm (same timings) and point battles_part.json at them
            d = outdir(c); P = json.load(open(d + '/battles_part.json'))
            for f in glob.glob(d + '/audio/*/*.mp3'):
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on', '-application', 'audio', f[:-4] + '.webm'], check=True)
            for e in P.values():
                for g in e.values():
                    for x in g:
                        if x and x['audio'].endswith('.mp3'): x['audio'] = x['audio'][:-4] + '.webm'
            json.dump(P, open(d + '/battles_part.json', 'w'), indent=1, ensure_ascii=False); print('converted', flush=True); sys.exit(0)
        if cmd == 'relink':
            # after upload_asset: map.json is {"<file name>.webm": "/_blob/<id>", ...}; battles_part.json then points at the assets
            d = outdir(c); P = json.load(open(d + '/battles_part.json')); M = json.load(open(sys.argv[3])); n = 0
            for e in P.values():
                for g in e.values():
                    for x in g:
                        if x and os.path.basename(x['audio']) in M: x['audio'] = M[os.path.basename(x['audio'])]; n += 1
            json.dump(P, open(d + '/battles_part.json', 'w'), indent=1, ensure_ascii=False)
            left = sorted({x['audio'] for e in P.values() for g in e.values() for x in g if x and not x['audio'].startswith('/_blob/')})
            print('relinked', n, 'sounds; not yet uploaded:', left, flush=True); sys.exit(0)
        if cmd == 'batch':
            # one bounded batch: whole slots (A then B) until the time budget is spent, then stop cleanly; build when every slot is done.
            # Run it again for the next batch. No call ever comes near a 2-hour job limit, so nothing has to be restarted after a timeout.
            import time; t0 = time.time(); budget = float(sys.argv[3]) * 60 if len(sys.argv) > 3 else 5400; d = outdir(c)
            def done():
                A = json.load(open(d + '/A.json')) if os.path.exists(d + '/A.json') else []
                L = json.load(open(d + '/learned.json')) if os.path.exists(d + '/learned.json') else {}
                K = set(json.load(open(d + '/skipped.json'))) if os.path.exists(d + '/skipped.json') else set()
                return [s for s in c['slots'] if s['key'] in K or (sum(1 for r in A if r['key'] == s['key']) >= 1 and s['key'] in L)]
            for s in c['slots']:
                if s in done(): continue
                if time.time() - t0 > budget: break
                run_A(c, [s['slot']]); run_B(c, [s['slot']])
                if s not in done():   # every source failed: note it and move on rather than retrying it forever
                    K = json.load(open(d + '/skipped.json')) if os.path.exists(d + '/skipped.json') else []
                    json.dump(K + [s['key']], open(d + '/skipped.json', 'w')); print('SKIPPED', s['slot'], flush=True)
            left = len(c['slots']) - len(done())
            if left == 0 and not os.path.exists(d + '/battles_part.json'): build(c)
            print('BATCH', 'DONE' if left == 0 and os.path.exists(d + '/battles_part.json') else f'MORE ({left} slots left)', flush=True)
            sys.exit(0)
        if cmd in ('A', 'all'): run_A(c, only)
        if cmd in ('B', 'all'): run_B(c, only)
        if cmd in ('build', 'all'): build(c)
