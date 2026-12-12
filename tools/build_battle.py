# Assembles a sub-category's battle: A (rips, rules applied), C (rip + LORN finish), B (made up),
# renders each on the audition clip at one loudness, MP3s them, writes <dir>/battle.json.
import sys, os, json, subprocess; sys.path.insert(0, os.path.dirname(__file__)); import lorn, level, lt
from concurrent.futures import ThreadPoolExecutor
DROPS = ('808', 'Booty Bass', '808 Electro Sub')
EK = lambda slot: dict(drop808=slot in DROPS, wobble='obble' in slot)
def build(adir, Bmod, audition, slug, finish_kw=lambda slot: {}, template=lambda slot: 'A', slots=None, out='battle.json', improve=None):
    import diag
    level.AUD = audition
    A = json.load(open(adir + '/A.json')); jobs = []
    for r in A:
        if slots and r['slot'] not in slots: continue
        e = lorn.enforce(r['patch'], template(r['slot']), **EK(r['slot']))
        jobs.append(dict(slot=r['slot'], key=r['key'], name=r['name'].replace('_', ' '), src=f"{r['src']} · {r['name']}" + (f" ({r['author']})" if r.get('author') else ''), note=f"straight rip, fit {r['score']:.1f}", patch=e))
        if improve:
            kind, held = improve(r['slot']); c, note = lorn.improve(e, diag.feats(e, audition, held), diag.parts(e), kind)
            jobs.append(dict(slot=r['slot'], key='C' + r['key'][1], name=r['name'].replace('_', ' ') + ' (+)', src=f"{r['src']} · {r['name']}", note='rip + only what it lacks. ' + note, patch=c))
        else:
            c = lorn.finish(e, **finish_kw(r['slot']))
            jobs.append(dict(slot=r['slot'], key='C' + r['key'][1], name=r['name'].replace('_', ' ') + ' (LORN)', src=f"{r['src']} · {r['name']}", note='rip + LORN finish: drift and wow (TAPE), pre-filter drive, slow bloom, dust, tape glue, dark space', patch=c))
    for slot, l in Bmod.B.items():
        if slots and slot not in slots: continue
        for i, (n, d, tpl, o) in enumerate(l): jobs.append(dict(slot=slot, key=f'B{i+1}', name=n, src='made up', note=d, patch=lorn.enforce(o, tpl, **EK(slot))))
    os.makedirs(adir + '/out', exist_ok=True)
    def run(j):
        base = f"{adir}/out/{''.join(ch for ch in j['slot'].lower() if ch.isalnum())[:18]}-{j['key'].lower()}"
        o, st = level.render_level(j['patch'], base + '.wav'); j['patch'] = o; j['stats'] = st
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-codec:a', 'libmp3lame', '-b:a', '192k', base + '.mp3'], check=True)
        j['audio'] = f'audio/{slug}/' + os.path.basename(base) + '.mp3'; j['file'] = base + '.mp3'; return j
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(run, jobs))
    json.dump(R, open(adir + '/' + out, 'w'), indent=1, default=str); return R
