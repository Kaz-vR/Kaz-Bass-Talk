# Tyrell N6 .h2p -> our patch overrides, as straight as the bank rules allow
# (sub -> clean sine, no filter / pitch LFOs, no vibrato, FX: chorus only, low cut 250).
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__)); import h2p
def lvl(db): return 0.0 if db <= -99 else 10**(db/20)
def env_ms(v): return max(0.5, 12000*(v/100)**3)   # first guess, fitted afterwards
def cutoff_hz(v): return min(20000, 440*2**((v-69)/12))
def translate(path):
    p = h2p.parse(path); g = lambda k, d=0.0: p.get(k, d)
    o = {'filter.on': True, 'mod_env.on': True, 'voice.velocity': 0.3, 'voice.analog': 0.3 if g('VCC.Drft') else 0.05}
    mode = int(g('VCC.Mode')); voices = int(g('VCC.Voicing', 1))
    o['voice.polyphony'] = 8 if mode == 0 else 1; o['voice.legato'] = mode == 2
    o['voice.glide'] = 3000*(g('VCC.Porta')/100)**3
    tr = int(g('VCC.Trsp')); oct_ = round(tr/12)
    s1 = g('Tyrell.Shp1', 3); s2 = g('Tyrell.Shp2', 1)
    w1 = ['sine', 'triangle', 'saw', 'pulse'][min(3, max(0, round(s1) - 1))]
    w2 = 'saw' if s2 < 1.5 else 'pulse'
    pw = max(0.05, min(0.5, 0.5*(g('Tyrell.PWDpt')/50))) if g('Tyrell.PWSrc') == 0 and g('Tyrell.PWDpt') > 0 else 0.5
    a, b = lvl(g('Tyrell.OscVol1', 0)), lvl(g('Tyrell.OscVol2', -100)); sub = lvl(g('Tyrell.SubVol', -100)); nz = lvl(g('Tyrell.NseVol', -100))
    top = max(a, b, 1e-9); sc = 0.8/top
    o.update({'osc1.wave': w1, 'osc1.semi': 12*oct_ + (tr - 12*oct_), 'osc1.level': a*sc, 'osc1.pulse_width': pw,
              'osc2.wave': w2, 'osc2.semi': 12*oct_ + (tr - 12*oct_) + int(round(g('Tyrell.Tune2'))), 'osc2.fine': g('Tyrell.Fine2'),
              'osc2.level': b*sc, 'osc2.pulse_width': pw, 'osc2.sync': g('Tyrell.Sync') > 50,
              'sub.wave': 'sine', 'sub.octave': -1, 'sub.direct': True, 'sub.level': min(1, sub*sc*1.2), 'noise.level': min(0.5, nz*sc)})
    if voices > 1:
        det = abs(g('Tyrell.Detune'))*2
        for k in ('osc1', 'osc2'): o[k+'.unison_voices'] = min(7, voices); o[k+'.unison_detune'] = det; o[k+'.unison_spread'] = 0.0
        pan = any(p.get(f'PCore.MMS{i}') == 12 and 'Pan' in str(p.get(f'PCore.MMT{i}')) for i in (1, 2))
        if pan:
            for k in ('osc1', 'osc2'): o[k+'.unison_spread'] = 0.7
    over = max(g('Tyrell.OscVol1', -100), g('Tyrell.OscVol2', -100))
    o['drive.on'] = True; o['drive.amount'] = max(0.0, min(0.8, over/25*0.6)) + (0.1 if g('Tyrell.FBVol', -100) > -40 else 0)
    bp = g('Tyrell.VCFmod') == 1; pol = int(g('Tyrell.VCFPol', 1))
    o['filter.type'] = 'bandpass' if bp else ('lowpass 12' if pol == 0 else 'lowpass')
    if not bp and g('Tyrell.MxSp') > 60: o['filter.type'] = 'highpass'
    o['filter.cutoff'] = cutoff_hz(g('Tyrell.Cutoff', 100)); o['filter.resonance'] = min(0.95, g('Tyrell.Res')/100*0.85)
    o['filter.keytrack'] = g('Tyrell.KeyFol')/100
    envamt = 0.0
    for i in (1, 2):
        src, d = g(f'Tyrell.FMSrc{i}'), g(f'Tyrell.FMDpt{i}')
        if src == 14: envamt += d/120*1.661
        elif src == 13: envamt += d/120*1.661*0.7
        elif src == 6: o['filter.accent'] = min(1, abs(d)/100)
    o['filter.env_amount'] = max(-1.661, min(1.661, envamt))
    o['amp_env.attack'] = env_ms(g('ENV1.Atk')); o['amp_env.decay'] = env_ms(g('ENV1.Dec')); o['amp_env.sustain'] = g('ENV1.Sus', 100)/100; o['amp_env.release'] = env_ms(g('ENV1.Rel'))
    if g('VCA1.VCA', 1) == 0: o.update({'amp_env.attack': 1, 'amp_env.sustain': 1, 'amp_env.release': 5})
    o['mod_env.attack'] = env_ms(g('ENV2.Atk')); o['mod_env.decay'] = env_ms(g('ENV2.Dec')); o['mod_env.sustain'] = g('ENV2.Sus')/100; o['mod_env.release'] = env_ms(g('ENV2.Rel'))
    if g('ENV1.Vel') > 0: o['voice.velocity'] = min(1, g('ENV1.Vel')/100)
    # PWM from an LFO: the bank's one LFO exception (pulse waves only, free, slow)
    if g('Tyrell.PWSrc') in (15, 16) and g('Tyrell.PWDpt') > 0 and 'pulse' in (w1, w2):
        o.update({'lfo1.on': True, 'lfo1.shape': 'triangle', 'lfo1.sync': 'free', 'lfo1.rate': 0.6,
                  'mod1.on': True, 'mod1.source': 'lfo1', 'mod1.dest': 'osc1_pw' if w1 == 'pulse' else 'osc2_pw', 'mod1.amount': min(0.6, g('Tyrell.PWDpt')/50*0.5)})
        if w1 == 'pulse' and w2 == 'pulse':
            o.update({'mod2.on': True, 'mod2.source': 'lfo1', 'mod2.dest': 'osc2_pw', 'mod2.amount': o['mod1.amount']})
    if g('Chrs1.on', 0) and g('Chrs1.Wet') > 0:
        o.update({'chorus.on': True, 'chorus.mix': g('Chrs1.Wet')/100*0.8, 'chorus.depth': min(1, g('Chrs1.Depth', 50)/100 + 0.1),
                  'chorus.mode': 'ensemble' if g('Chrs1.Type') == 2 else 'classic', 'chorus.lowcut': 250})
    return o
if __name__ == '__main__':
    import json; print(json.dumps(translate(sys.argv[1]), indent=1))
