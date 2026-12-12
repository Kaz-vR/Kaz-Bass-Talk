# The bank's rules for a dark (long) bass, and the LORN finish for a hybrid (C).
# Rules: LFOs off (PWM exception only), FX only drive / chorus / reverb (low cut 250),
# no RUIN / GRIND, template sub: a clean mono sine, -1 octave, steady.
def enforce(o, template='A', drop808=False, wobble=False):
    o = dict(o)
    if wobble:
        o.update({'vibrato.depth': 0, 'crush.on': False, 'crush.mix': 0, 'grind.on': False, 'sub.wave': 'sine', 'sub.direct': True,
                  'sub.octave': -1 if template != 'D' else -2, 'sub.clip': 0, 'voice.octave': 0, 'chorus.lowcut': 250, 'reverb.lowcut': 250})
        o['tape.on'] = o.get('voice.analog', 0) > 0 or o.get('tape.wow', 0) > 0
        if o.get('sub.level', 0) < 0.35: o['sub.level'] = 0.45
        return o
    OK = ('osc1_pw', 'osc2_pw', 'osc12_shape') + (('pitch',) if drop808 else ())
    for i in range(1, 7):
        keep = o.get(f'lfo{i}.on') and any(o.get(f'mod{j}.source') == f'lfo{i}' and o.get(f'mod{j}.dest') in OK for j in range(1, 10))
        if not keep: o[f'lfo{i}.on'] = False
    for j in range(1, 10):
        if o.get(f'mod{j}.source', 'none').startswith('lfo') and o.get(f'mod{j}.dest') not in OK:
            o[f'mod{j}.source'] = 'none'; o[f'mod{j}.amount'] = 0
    o.update({'vibrato.depth': 0, 'crush.on': False, 'crush.mix': 0, 'grind.on': False,
              'sub.wave': 'sine', 'sub.direct': True, 'sub.octave': -1 if template != 'D' else -2, 'sub.clip': 0, 'voice.octave': 0})
    o['chorus.lowcut'] = 250; o['reverb.lowcut'] = 250
    # TAPE is allowed (owner's call, 12 Dec): on whenever Drift (voice.analog) or Wow is set, so it shows
    o['tape.on'] = o.get('voice.analog', 0) > 0 or o.get('tape.wow', 0) > 0
    if o.get('sub.level', 0) < 0.35: o['sub.level'] = 0.45
    return o
def finish(o, amt=1.0, wide=False, dark=False, wow=0.0):
    """LORN pass on top of a rip: drift, dirt before the filter, a darker top with a slow bloom,
    a worn bed, glue drive, dark space. amt 0..1 scales how far it goes."""
    o = dict(o); a = amt
    o['voice.analog'] = max(o.get('voice.analog', 0.2), 0.3 + 0.15*a)
    o['tape.on'] = True; o['tape.wow'] = max(o.get('tape.wow', 0), wow)
    o['drive.on'] = True; o['drive.amount'] = min(0.7, max(o.get('drive.amount', 0), 0.18 + 0.15*a))
    c = o.get('filter.cutoff', 2000)
    o['filter.on'] = True
    o['filter.cutoff'] = max(180, min(c*(0.8 if dark else 0.9), 900 if dark else 1700))
    o['filter.keytrack'] = max(o.get('filter.keytrack', 0), 0.35)
    # slow bloom: the filter opens a little over the first second of a held note
    if abs(o.get('filter.env_amount', 0)) < 0.08:
        o.update({'mod_env.on': True, 'mod_env.attack': 900, 'mod_env.decay': 2500, 'mod_env.sustain': 0.6, 'mod_env.release': 400, 'filter.env_amount': 0.14 + 0.06*a})
    # worn bed: fine dust above the low end
    o.update({'texture.type': 'dust', 'texture.level': 0.06 + 0.05*a, 'texture.tone': 0.3, 'texture.density': 0.45, 'texture.tail': 500,
              'texture.filter_type': 'high 12', 'texture.filter_cutoff': 1200, 'texture.direct': False})
    # glue: tape saturation on the mids, the low end clean
    o.update({'dist.on': True, 'dist.type': 'tape saturation', 'dist.drive': 0.15 + 0.15*a, 'dist.mix': 1, 'dist.clean_below': 140, 'dist.post_tone': 0.55})
    if wide or o.get('chorus.on'):
        o.update({'chorus.on': True, 'chorus.mode': o.get('chorus.mode', 'ensemble'), 'chorus.mix': max(o.get('chorus.mix', 0), 0.3), 'chorus.lowcut': 250})
    o.update({'reverb.on': True, 'reverb.type': 'hall' if dark else 'plate', 'reverb.mix': 0.08 + 0.05*a, 'reverb.decay': 2.2 if dark else 1.6, 'reverb.predelay': 25, 'reverb.lowcut': 250})
    return o
def improve(o, f, p, kind='bass', most=3):
    """C, per sound: add only what this rip is measured to lack (layers, life, a dark top, space, texture, glue),
    the biggest gaps first, at most `most` moves. Returns (patch, note)."""
    o = dict(o); cand = []
    w1 = o.get('osc1.wave', 'saw')
    if p['layers'] <= 1 and kind not in ('sub', '808'):
        def layer(o):
            if kind == 'acid': o.update({'osc2.wave': 'square', 'osc2.semi': 0, 'osc2.fine': 4, 'osc2.level': 0.3, 'osc2.unison_voices': 1}); return 'a quiet square beside the saw (the other 303 wave)'
            wave = 'saw' if w1 in ('saw', 'square', 'pulse') else 'saw'
            fine = 7 if w1 == 'saw' else 6
            o.update({'osc2.wave': wave, 'osc2.semi': 0, 'osc2.fine': fine, 'osc2.level': 0.6 * max(0.3, o.get('osc1.level', 0.7)), 'osc2.unison_voices': 1, 'osc2.sync': False})
            return f'a second {wave} {fine} cents off for body and slow beating'
        cand.append((3.0, 'a lone oscillator', layer))
    if f['motion'] < 1.2:
        def life(o):
            o['voice.analog'] = max(o.get('voice.analog', 0), 0.42); o['tape.on'] = True
            if abs(o.get('filter.env_amount', 0)) < 0.08 and kind != 'acid':
                o.update({'mod_env.on': True, 'mod_env.attack': 900, 'mod_env.decay': 2500, 'mod_env.sustain': 0.6, 'mod_env.release': 400, 'filter.env_amount': 0.16})
                return 'TAPE drift and a slow filter bloom'
            return 'TAPE drift'
        cand.append((2.5 + (1.2 - f['motion']), 'static', life))
    if f['hi'] > 0.02:
        def dark(o):
            k = max(0.55, (0.02 / f['hi']) ** 0.35); o['filter.on'] = True; o['filter.cutoff'] = max(150, o.get('filter.cutoff', 2000) * k)
            return f'a darker top (cutoff x{k:.2f})'
        cand.append((2.0 + min(1, f['hi'] * 20), 'a bright top', dark))
    if not p['space']:
        def space(o):
            o.update({'reverb.on': True, 'reverb.type': 'hall' if kind == 'dark' else 'plate', 'reverb.mix': 0.07, 'reverb.decay': 1.8, 'reverb.predelay': 25, 'reverb.lowcut': 250})
            return 'a dark plate above 250 Hz'
        cand.append((1.5, 'dry', space))
    if not p['texture']:
        def tex(o):
            o.update({'texture.type': 'dust', 'texture.level': 0.07, 'texture.tone': 0.3, 'texture.density': 0.45, 'texture.tail': 500,
                      'texture.filter_type': 'high 12', 'texture.filter_cutoff': 1200, 'texture.direct': False})
            return 'a dust bed'
        cand.append((1.2, 'no texture', tex))
    if not p['sat']:
        def glue(o):
            o['drive.on'] = True; o['drive.amount'] = max(o.get('drive.amount', 0), 0.25)
            o.update({'dist.on': True, 'dist.type': 'tape saturation', 'dist.drive': 0.25, 'dist.mix': 1, 'dist.clean_below': 140, 'dist.post_tone': 0.55})
            return 'drive before the filter and tape glue'
        cand.append((1.0, 'clean', glue))
    cand.sort(key=lambda c: -c[0]); lack, did = [], []
    for sc, what, fn in cand[:most]: lack.append(what); did.append(fn(o))
    if not did:
        o['voice.analog'] = max(o.get('voice.analog', 0), 0.35); o['tape.on'] = True
        return o, 'measured: nothing missing, so only a touch more TAPE drift'
    return o, 'measured: ' + ', '.join(lack) + ' → added ' + '; '.join(did)
