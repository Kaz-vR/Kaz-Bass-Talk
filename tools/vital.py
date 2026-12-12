# Vital .vital -> our patch overrides, as straight as the bank rules allow. Each active oscillator is
# rendered alone through Vital (filters / FX off) and matched to our nearest wave by its harmonics.
import json, os, sys, subprocess, tempfile, copy, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); import lt, harm
VITAL = lt.S + 'vital-pkg/VitalInstaller/lib/vst/Vital.so'
LIB = json.load(open(lt.S + 'fit/wavelib.json'))
for e in LIB: e['p'] = np.array(e['prof'])
def load(path):
    t = open(path, 'rb').read().rstrip(b'\0'); return json.loads(t)
def solo_render(d, k, out):
    e = copy.deepcopy(d); s = e['settings']
    for j in (1, 2, 3): s[f'osc_{j}_on'] = 1.0 if j == k else 0.0
    s['sample_on'] = 0.0
    for fx in ('filter_1', 'filter_2', 'filter_fx', 'chorus', 'reverb', 'delay', 'distortion', 'phaser', 'flanger', 'compressor', 'eq'): s[fx + '_on'] = 0.0
    s[f'osc_{k}_unison_voices'] = 1.0; s[f'osc_{k}_transpose'] = 0.0; s[f'osc_{k}_tune'] = 0.0; s['voice_transpose'] = 0.0; s['voice_tune'] = 0.0
    s[f'osc_{k}_destination'] = 0.0; s['filter_1_on'] = 0.0
    s['env_1_attack'] = 0.0; s['env_1_sustain'] = 1.0; s['env_1_decay'] = 1.0
    fd, p = tempfile.mkstemp(suffix='.vital', dir=lt.S + 'fit/tmp'); os.close(fd); open(p, 'w').write(json.dumps(e))
    subprocess.run([lt.S + 'vst_bench', VITAL, lt.S + 'fit/hold.txt', out, '48000', 'chunk=' + p], capture_output=True, timeout=120)
    os.remove(p)
def match(prof):
    best = min(LIB, key=lambda e: harm.pdist(prof, e['p'])); return best['over'], harm.pdist(prof, best['p'])
def note_hz(v): return min(20000, 440*2**((v - 69)/12))
def translate(path, tag='v'):
    d = load(path); s = d['settings']; g = lambda k, dv=0.0: float(s.get(k, dv)) if not isinstance(s.get(k, dv), (list, dict)) else dv
    oscs = []
    for k in (1, 2, 3):
        if g(f'osc_{k}_on') < 0.5 or g(f'osc_{k}_level') < 0.02: continue
        out = lt.S + f'fit/tmp/solo_{tag}_{k}.wav'; solo_render(d, k, out)
        x = lt.readwav(out); os.remove(out); m = x.mean(1)[int(0.3*48000):int(1.5*48000)]
        if (m**2).mean() < 1e-8: continue
        over, err = match(harm.profile(m, 440*2**((36 - 69)/12)))
        semi = g('voice_transpose') + g(f'osc_{k}_transpose'); fine = g(f'osc_{k}_tune')*100
        oscs.append(dict(k=k, over=over, err=err, semi=semi, fine=fine, level=g(f'osc_{k}_level'), uni=int(g(f'osc_{k}_unison_voices', 1)),
                         det=g(f'osc_{k}_unison_detune')*g(f'osc_{k}_detune_range', 2)*2, spread=g(f'osc_{k}_stereo_spread'), rms=float(np.sqrt((m**2).mean()))))
    o = {'filter.on': True, 'mod_env.on': True, 'voice.velocity': 0.3, 'voice.analog': 0.2, 'sub.wave': 'sine', 'sub.octave': -1, 'sub.direct': True, 'sub.level': 0.0}
    # the lowest pure sine becomes the clean sub (the bank's dark-bass rule)
    top = max((c['semi'] for c in oscs), default=0)
    lows = [c for c in oscs if c['over'].get('osc1.wave') in ('sine', 'triangle') and c['uni'] == 1 and c['semi'] <= top - 12]
    if len(oscs) > 1 and lows:
        c = min(lows, key=lambda c: c['semi']); oscs.remove(c)
        sub = c
    else: sub = None
    oscs.sort(key=lambda c: -c['level']*c['rms']); oscs = oscs[:2]
    # play at the written pitch: the loudest oscillator sounds the played note (the source is shifted the same way)
    shift = -12*round(oscs[0]['semi']/12) if oscs else 0
    for c in oscs: c['semi'] += shift
    if sub:
        o['sub.level'] = min(1, sub['level']); o['sub.octave'] = int(max(-2, min(-1, round((sub['semi'] + shift)/12))))
    for i, c in enumerate(oscs):
        p = f'osc{i+1}.'
        for kk, vv in c['over'].items(): o[p + kk.split('.', 1)[1]] = vv
        o[p + 'semi'] = int(round(c['semi'])); o[p + 'fine'] = c['fine']; o[p + 'level'] = min(1, c['level'])
        o[p + 'unison_voices'] = min(7, max(1, c['uni'])); o[p + 'unison_detune'] = min(400, c['det']) if c['uni'] > 1 else 0; o[p + 'unison_spread'] = c['spread']
    if len(oscs) < 2: o['osc2.level'] = 0.0
    o['meta_shift'] = shift
    o['meta_src_oscs'] = [(c['k'], c['over'], round(c['err'], 2)) for c in oscs]
    o['voice.polyphony'] = 1 if g('polyphony', 8) <= 1 else 8; o['voice.legato'] = g('legato') > 0.5
    o['voice.glide'] = 0 if g('portamento_time', -10) < -9 else 1000*2**g('portamento_time')
    if g('filter_1_on') > 0.5 or g('filter_2_on') > 0.5:
        f = 'filter_1' if g('filter_1_on') > 0.5 else 'filter_2'; model = int(g(f + '_model')); blend = g(f + '_blend')
        typ = 'lowpass'
        if model == 5: typ = 'formant'
        elif model == 6: typ = 'comb'
        elif model == 4: typ = 'diode'
        elif blend > 1.5 or blend > 0.6 and model in (0, 1, 2, 3): typ = 'highpass' if blend > 0.6 else 'bandpass'
        elif blend > 0.3: typ = 'bandpass'
        if typ == 'lowpass' and int(g(f + '_style')) == 0: typ = 'lowpass 12'
        o['filter.type'] = typ; o['filter.cutoff'] = note_hz(g(f + '_cutoff', 60)); o['filter.resonance'] = min(0.9, g(f + '_resonance')*0.85); o['filter.keytrack'] = g(f + '_keytrack')
        o['drive.amount'] = min(0.6, g(f + '_drive')/20*0.5) if g(f + '_drive') > 0 else 0
    else:
        o['filter.on'] = False
    T = lambda v: max(0.5, 1000*v**4)
    o.update({'amp_env.attack': T(g('env_1_attack')), 'amp_env.decay': T(g('env_1_decay', 1)), 'amp_env.sustain': g('env_1_sustain', 1), 'amp_env.release': T(g('env_1_release', 0.5))})
    envamt = 0.0; menv = None
    for m in s.get('modulations', []):
        src, dst = m.get('source', ''), m.get('destination', '')
        if src.startswith('env_') and src != 'env_1' and dst.endswith('_cutoff') and dst.startswith('filter'):
            i = len([x for x in s['modulations'] if x is m]); amt = float(s.get(f'modulation_{s["modulations"].index(m)+1}_amount', 0))
            envamt += amt*128/12/6; menv = src
    if menv:
        o.update({'mod_env.attack': T(g(menv + '_attack')), 'mod_env.decay': T(g(menv + '_decay', 1)), 'mod_env.sustain': g(menv + '_sustain', 1), 'mod_env.release': T(g(menv + '_release', 0.5))})
        o['filter.env_amount'] = max(-1.661, min(1.661, envamt))
    if g('distortion_on') > 0.5: o['drive.amount'] = min(0.8, o.get('drive.amount', 0) + 0.2 + max(0, g('distortion_drive'))/30*0.5)
    if g('chorus_on') > 0.5: o.update({'chorus.on': True, 'chorus.mix': min(1, g('chorus_dry_wet', 0.5)*0.8), 'chorus.depth': min(1, g('chorus_mod_depth', 0.5)), 'chorus.mode': 'ensemble' if g('chorus_voices', 4) >= 3 else 'classic', 'chorus.lowcut': 250})
    if g('reverb_on') > 0.5: o.update({'reverb.on': True, 'reverb.mix': min(0.6, g('reverb_dry_wet', 0.25)), 'reverb.type': 'hall', 'reverb.decay': max(0.3, min(10, 2**g('reverb_decay_time', 0))), 'reverb.lowcut': 250})
    return o
def target_render(path, shift, script, out):
    d = load(path); d['settings']['voice_transpose'] = float(d['settings'].get('voice_transpose', 0)) + shift
    fd, p = tempfile.mkstemp(suffix='.vital', dir=lt.S + 'fit/tmp'); os.close(fd); open(p, 'w').write(json.dumps(d))
    subprocess.run([lt.S + 'vst_bench', VITAL, script, out, '48000', 'chunk=' + p], capture_output=True, timeout=300); os.remove(p)
if __name__ == '__main__':
    o = translate(sys.argv[1]); print(json.dumps(o, indent=1, default=str))
