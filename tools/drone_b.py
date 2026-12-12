# B: made-up drone basses from the rules, three per slot (soft, in between, hard), each on its octave template.
# Life without LFOs: TAPE wow + drift on the oscillators, a slow filter-envelope bloom, detune, a texture bed.
def core(**k):
    o = {'voice.polyphony': 1, 'voice.legato': True, 'voice.glide': 80, 'voice.velocity': 0.2, 'voice.analog': 0.35,
         'tape.on': True, 'tape.wow': 0.08, 'tape.lowcut': 120,
         'osc1.wave': 'saw', 'osc1.semi': 0, 'osc1.level': 0.75, 'osc1.unison_voices': 1, 'osc1.unison_detune': 0, 'osc1.unison_spread': 0,
         'osc2.wave': 'saw', 'osc2.semi': 0, 'osc2.fine': 7, 'osc2.level': 0.65, 'osc2.unison_voices': 1, 'osc2.unison_spread': 0,
         'sub.wave': 'sine', 'sub.octave': -1, 'sub.level': 0.65, 'sub.direct': True,
         'drive.on': True, 'drive.amount': 0.25, 'filter.on': True, 'filter.type': 'lowpass', 'filter.cutoff': 450, 'filter.resonance': 0.15, 'filter.keytrack': 0.4,
         'mod_env.on': True, 'mod_env.attack': 2500, 'mod_env.decay': 4000, 'mod_env.sustain': 0.7, 'mod_env.release': 2000, 'filter.env_amount': 0.25,
         'amp_env.attack': 900, 'amp_env.decay': 2000, 'amp_env.sustain': 1, 'amp_env.release': 1800,
         'texture.type': 'tape hiss', 'texture.level': 0.08, 'texture.tone': 0.25, 'texture.density': 0.5, 'texture.tail': 1500, 'texture.filter_type': 'high 12', 'texture.filter_cutoff': 1200,
         'reverb.on': True, 'reverb.type': 'hall', 'reverb.mix': 0.16, 'reverb.decay': 4.0, 'reverb.predelay': 40, 'reverb.lowcut': 250, 'chorus.lowcut': 250}
    o.update(k); return o
SAT = lambda typ, d, cb=140, tone=0.5: {'dist.on': True, 'dist.type': typ, 'dist.drive': d, 'dist.mix': 1, 'dist.clean_below': cb, 'dist.post_tone': tone}
CH = lambda mode, mix, depth: {'chorus.on': True, 'chorus.mode': mode, 'chorus.mix': mix, 'chorus.depth': depth, 'chorus.lowcut': 250}
PWM = lambda dest, amt, rate=0.15: {'lfo1.on': True, 'lfo1.shape': 'triangle', 'lfo1.sync': 'free', 'lfo1.rate': rate, 'mod1.on': True, 'mod1.source': 'lfo1', 'mod1.dest': dest, 'mod1.amount': amt}
B = {
 'Drone bass': [
  ('Low Haze', 'soft: saw and triangle a few cents apart, swelling in under a closed filter, tape hiss and a long hall', 'A',
   core(**{'osc2.wave': 'triangle', 'osc2.level': 0.8, 'filter.cutoff': 340, 'drive.amount': 0.15, 'amp_env.attack': 1400})),
  ('Held Breath', 'in between: a three-voice saw stack beating against a second saw, the filter blooming open over three seconds', 'A',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 14, 'osc2.fine': -8, 'filter.cutoff': 520, 'filter.resonance': 0.2, 'drive.amount': 0.32, **SAT('tape saturation', 0.25), **CH('ensemble', 0.22, 0.4)})),
  ('Iron Hum', 'hard: pulse and saw driven into a resonant diode filter, triode grit above the sub, a cathedral far behind', 'A',
   core(**{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.32, 'osc2.fine': 11, 'filter.type': 'diode', 'filter.cutoff': 600, 'filter.resonance': 0.35, 'drive.amount': 0.55,
           'amp_env.attack': 400, **SAT('triode tube saturation', 0.35, 150, 0.4), 'reverb.type': 'cathedral', 'reverb.mix': 0.14, 'reverb.decay': 5.5})),
 ],
 'Rumble Bass': [
  ('Floor Tremor', 'soft: a triangle an octave down and a quiet saw on the note, a sub two octaves down, rumble bed underneath', 'D',
   core(**{'sub.octave': -2, 'osc1.wave': 'triangle', 'osc1.semi': -12, 'osc1.level': 0.85, 'osc2.level': 0.35, 'osc2.fine': 6, 'filter.cutoff': 240,
           'texture.type': 'rumble', 'texture.level': 0.12, 'texture.filter_type': 'off', 'amp_env.attack': 600})),
  ('Engine Room', 'in between: three saws an octave down grinding against one on the note, tape-saturated, low and close', 'D',
   core(**{'sub.octave': -2, 'osc1.semi': -12, 'osc1.unison_voices': 3, 'osc1.unison_detune': 10, 'osc2.fine': -8, 'osc2.level': 0.5, 'filter.cutoff': 320,
           'drive.amount': 0.38, **SAT('tape saturation', 0.3, 110), 'amp_env.attack': 300, 'reverb.mix': 0.1})),
  ('Seismic', 'hard: a square an octave down pushed into a resonant filter, pentode grit, rumble crackling under it', 'D',
   core(**{'sub.octave': -2, 'osc1.wave': 'square', 'osc1.semi': -12, 'osc2.level': 0.55, 'osc2.fine': 10, 'filter.cutoff': 430, 'filter.resonance': 0.3, 'drive.amount': 0.6,
           **SAT('pentode tube saturation', 0.4, 150, 0.4), 'texture.type': 'rumble hit', 'texture.level': 0.1, 'texture.filter_type': 'off', 'amp_env.attack': 150, 'reverb.mix': 0.1})),
 ],
 'Blade Runner Drone': [
  ('Rain on Glass', 'soft: two saws an octave apart swelling slowly, the filter opening like a CS-80 brass swell, wide ensemble and a long hall', 'B',
   core(**{'osc2.semi': 12, 'osc2.level': 0.4, 'osc2.fine': 5, 'filter.cutoff': 420, 'filter.env_amount': 0.4, 'mod_env.attack': 3000, 'amp_env.attack': 1800,
           **CH('ensemble', 0.45, 0.55), 'reverb.mix': 0.28, 'reverb.decay': 6.0})),
  ('Tyrell Tower', 'in between: a pulse stack and a saw an octave up, bloom and ensemble, a cathedral around it', 'B',
   core(**{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.4, 'osc1.unison_voices': 3, 'osc1.unison_detune': 12, 'osc1.unison_spread': 0.7, 'osc2.semi': 12, 'osc2.level': 0.38,
           'filter.cutoff': 520, 'filter.resonance': 0.2, 'filter.env_amount': 0.35, 'drive.amount': 0.3, **CH('ensemble', 0.4, 0.5), 'reverb.type': 'cathedral', 'reverb.mix': 0.24, 'reverb.decay': 7.0})),
  ('Off-World', 'hard: double saws and an octave above, driven into a diode filter that swells open, overdrive and a cathedral', 'B',
   core(**{'osc1.wave': 'double saw', 'osc2.semi': 12, 'osc2.level': 0.42, 'osc2.fine': 9, 'filter.type': 'diode', 'filter.cutoff': 620, 'filter.resonance': 0.3,
           'filter.env_amount': 0.45, 'mod_env.attack': 2000, 'drive.amount': 0.5, 'amp_env.attack': 900, **SAT('overdrive', 0.3, 160, 0.45), **CH('classic', 0.3, 0.5),
           'reverb.type': 'cathedral', 'reverb.mix': 0.22, 'reverb.decay': 6.5})),
 ],
 'Pedal Drone': [
  ('Organ Pedal', 'soft: a triangle and a quiet fifth above held like an organ pedal, dark filter, tape wow', 'C',
   core(**{'osc1.wave': 'triangle', 'osc2.semi': 7, 'osc2.level': 0.35, 'osc2.fine': 3, 'filter.cutoff': 300, 'drive.amount': 0.15, 'tape.wow': 0.1, 'amp_env.attack': 700})),
  ('Ground Fifth', 'in between: saws on the root and the fifth, the fifth slightly lower, tape-saturated, blooming', 'C',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 12, 'osc2.semi': 7, 'osc2.level': 0.45, 'filter.cutoff': 460, 'filter.resonance': 0.25, 'drive.amount': 0.35,
           **SAT('tape saturation', 0.3, 130)})),
  ('Shimmer Pedal', 'hard: two pulses a fifth apart with slow pulse-width motion, driven, transistor grit above the sub', 'C',
   core(**{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.35, 'osc2.wave': 'pulse', 'osc2.pulse_width': 0.3, 'osc2.semi': 7, 'osc2.level': 0.45, 'filter.cutoff': 600,
           'filter.resonance': 0.3, 'drive.amount': 0.55, 'amp_env.attack': 300, **SAT('transistor saturation', 0.35, 150, 0.4), **PWM('osc1_pw', 0.3, 0.12),
           'mod2.on': True, 'mod2.source': 'lfo1', 'mod2.dest': 'osc2_pw', 'mod2.amount': 0.25})),
 ],
 'Dark Pedal Sub': [
  ('Undertow', 'soft: mostly sub, with a dark triangle on the note to carry it on small speakers, dust and a long hall', 'F',
   core(**{'sub.level': 0.9, 'osc1.wave': 'triangle', 'osc1.level': 0.45, 'osc2.level': 0.0, 'filter.cutoff': 220, 'drive.amount': 0.12, 'filter.env_amount': 0.15,
           'texture.type': 'dust', 'texture.level': 0.07, 'amp_env.attack': 500})),
  ('Black Water', 'in between: a sub two octaves down, a saw an octave down kept very dark, a sine on the note, tape glue', 'D',
   core(**{'sub.octave': -2, 'sub.level': 0.8, 'osc1.semi': -12, 'osc1.level': 0.5, 'osc2.wave': 'sine', 'osc2.level': 0.4, 'osc2.fine': 0, 'filter.cutoff': 180,
           'drive.amount': 0.3, **SAT('tape saturation', 0.35, 100), 'amp_env.attack': 400})),
  ('Pressure', 'hard: a heavy sub under a square on the note, driven and darkly filtered, console grit, close and menacing', 'F',
   core(**{'sub.level': 0.85, 'osc1.wave': 'square', 'osc1.level': 0.5, 'osc2.level': 0.0, 'filter.cutoff': 280, 'filter.resonance': 0.2, 'drive.amount': 0.5,
           **SAT('console saturation', 0.4, 100, 0.4), 'amp_env.attack': 120, 'reverb.mix': 0.1})),
 ],
}
