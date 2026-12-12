# Nudges a contestant's finishing controls until the synth's own critic passes (style zone + quality),
# keeping its core (waves, detune, filter type) as it is. Runs the critic in batches through tsx.
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__)); import lt
REPO = '/home/user/Kaz-Bass-Talk'
def critic(items):
    pin, pout = lt.S + 'battle/crit_in.json', lt.S + 'battle/crit_out.json'
    json.dump([{'id': str(i), 'patch': p} for i, p in enumerate(items)], open(pin, 'w'))
    subprocess.run(['npx', 'tsx', 'tools/bench/crit-batch.ts', pin, pout], cwd=REPO, capture_output=True, check=True)
    return json.load(open(pout))
def nudge(o, res, soft):
    o = dict(o); raw = res['raw']; z = {'tail': raw['tailDb'], 'width': raw['widthDb'], 'dirt': 2*raw['flatness']**0.5, 'mud': raw['mudDb'], 'harsh': raw['harshDb'], 'air': raw['airDb'], 'bright': raw['brightOct']}
    if z['tail'] < -33:
        o['reverb.on'] = True; o['reverb.mix'] = min(0.32, o.get('reverb.mix', 0) + 0.05); o['reverb.decay'] = min(4.5, o.get('reverb.decay', 1.5) + 0.5)
        o['amp_env.release'] = max(o.get('amp_env.release', 60), 220); o['reverb.lowcut'] = 250
    if z['tail'] > -8: o['reverb.mix'] = max(0, o.get('reverb.mix', 0) - 0.05)
    if z['width'] < -18.5:
        o.update({'chorus.on': True, 'chorus.lowcut': 250}); o['chorus.mix'] = min(0.55, o.get('chorus.mix', 0) + 0.1)
        o.setdefault('chorus.mode', 'ensemble'); o['chorus.depth'] = max(o.get('chorus.depth', 0.5), 0.45)
    if z['width'] > -2:
        o['chorus.mix'] = max(0, o.get('chorus.mix', 0) - 0.1)
        for k in ('osc1', 'osc2'): o[k + '.unison_spread'] = o.get(k + '.unison_spread', 0)*0.7
    if z['dirt'] < 0.47:
        o['texture.type'] = o.get('texture.type') if o.get('texture.level', 0) > 0 and o.get('texture.type') in ('dust', 'tape hiss', 'air', 'static') else ('tape hiss' if soft else 'dust')
        o['texture.level'] = min(0.35, o.get('texture.level', 0) + 0.06); o['texture.filter_type'] = 'high 12'; o['texture.filter_cutoff'] = max(600, o.get('texture.filter_cutoff', 1200)*0.85)
        o.setdefault('texture.tail', 400)
        if not soft: o['dist.drive'] = min(0.6, o.get('dist.drive', 0) + 0.06)
        if o.get('osc1.unison_voices', 1) > 1: o['osc1.unison_detune'] = min(60, o.get('osc1.unison_detune', 10)*1.15)
    if z['dirt'] > 1.3: o['texture.level'] = max(0, o.get('texture.level', 0) - 0.05)
    if z['mud'] > 3.2:
        o['filter.resonance'] = o.get('filter.resonance', 0.1)*0.7; o['filter.cutoff'] = min(6000, o.get('filter.cutoff', 1000)*1.15); o['drive.amount'] = max(0, o.get('drive.amount', 0) - 0.05)
    if z['air'] > -30: o['texture.filter_cutoff'] = 600; o['texture.tone'] = max(0, o.get('texture.tone', 0.4) - 0.1)
    if z['bright'] > 2.2: o['filter.cutoff'] = o.get('filter.cutoff', 1000)*0.85
    if z['harsh'] > -9: o['filter.cutoff'] = o.get('filter.cutoff', 1000)*0.85; o['dist.post_tone'] = max(0.2, o.get('dist.post_tone', 1) - 0.1)
    return o
def tune(patches, soft_flags, rounds=6, log=None):
    cur = [dict(p) for p in patches]; done = [None]*len(cur)
    for r in range(rounds):
        todo = [i for i in range(len(cur)) if done[i] is None]
        if not todo: break
        res = critic([cur[i] for i in todo])
        for i, rr in zip(todo, res):
            if rr['pass']: done[i] = rr
            elif r == rounds - 1: done[i] = rr
            else: cur[i] = nudge(cur[i], rr, soft_flags[i])
        if log: print(f'round {r}: {sum(1 for d in done if d and d["pass"])}/{len(cur)} pass', file=log, flush=True)
    return cur, done
