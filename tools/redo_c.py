# New hybrids (C) for the battles built before the per-sound method: rip + only what it lacks. Picked C's stay.
import sys, os, json, subprocess; sys.path.insert(0, os.path.dirname(__file__)); import lorn, level, diag, lt
from concurrent.futures import ThreadPoolExecutor
PICKS = json.load(open(lt.S + 'picks_now.json')); B = json.load(open(lt.S + 'planner/battles.json'))
BAT = lt.S + 'battle/audition.txt'
GROUPS = [  # battle file, key prefix per slot, audition, held, kind per slot
 ('battle/reese.json', lambda s: 'long basses>reese>' + s.lower(), lambda s: (BAT, (0.3, 1.85), 'bass')),
 ('drone/battle.json', lambda s: 'long basses>drone bass>' + s.lower(), lambda s: (lt.S + 'drone/audition.txt', (0.5, 6.0), 'dark')),
 ('b2/bat_bass.json', None, lambda s: (BAT, (0.3, 1.85), 'sub' if s == 'Sine Sub' else 'bass')),
 ('b2/bat_808.json', None, lambda s: (lt.S + 'b2/aud808.txt', (0.05, 1.0), '808')),
 ('b2/bat_boom.json', None, lambda s: (lt.S + 'b2/audboom.txt', (0.3, 4.0), 'dark')),
]
K2 = {'Sine Sub': 'sub>sine sub', 'Supersaw Bass': 'supersaw bass>supersaw bass', '808': '808>808', 'Cinematic Boom': 'cinematic boom>cinematic boom', 'Sync': 'neuro>sync',
      'FM': 'neuro>fm', 'Ring-mod': 'neuro>ring-mod', 'Wavefold': 'neuro>wavefold', 'Neurobass': 'neuro>neurobass'}
os.makedirs(lt.S + 'planner/audio/hyb2', exist_ok=True); jobs = []
for f, kf, cf in GROUPS:
    for j in json.load(open(lt.S + f)):
        if not j['key'].startswith('A'): continue
        key = kf(j['slot']) if kf else 'long basses>' + K2[j['slot']]
        ck = 'C' + j['key'][1]
        if ck in PICKS.get(key, []): print('keep picked', key, ck); continue
        aud, held, kind = cf(j['slot']); jobs.append((key, ck, j, aud, held, kind))
def run(job):
    key, ck, j, aud, held, kind = job
    a = {k: v for k, v in j['patch'].items() if k != 'output.gain'}
    level.AUD = aud
    c, note = lorn.improve(a, diag.feats(a, aud, held), diag.parts(a), kind)
    slug = ''.join(ch for ch in key.split('>')[-1] if ch.isalnum())[:18]
    base = lt.S + f'planner/audio/hyb2/{slug}-{ck.lower()}'
    o, st = level.render_level(c, base + '.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-codec:a', 'libmp3lame', '-b:a', '192k', base + '.mp3'], check=True); os.remove(base + '.wav')
    return key, ck, dict(name=j['name'].replace(' (LORN)', '') + ' (+)', src=j['src'], audio=f'audio/hyb2/{os.path.basename(base)}.mp3', note='rip + only what it lacks. ' + note), st
# level.AUD is a module global: run each audition group in turn, 4 at a time inside it
out = []
for aud in sorted({j[3] for j in jobs}):
    with ThreadPoolExecutor(4) as ex: out += list(ex.map(run, [j for j in jobs if j[3] == aud]))
for key, ck, sl, st in out:
    B[key]['C'][int(ck[1]) - 1] = sl; print(key, ck, sl['name'], round(float(st['loud']), 1), round(float(st['peak']), 1), sl['note'][27:120])
json.dump(B, open(lt.S + 'planner/battles.json', 'w'), ensure_ascii=False)
