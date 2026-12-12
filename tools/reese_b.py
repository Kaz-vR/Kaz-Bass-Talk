# B: made-up Reeses, built from the rules (template A: sub -1, osc 1 root, osc 2 root detuned),
# three per slot across the producer range: soft, in between, hard.
def core(**k):
    o = {'voice.polyphony': 1, 'voice.legato': True, 'voice.glide': 35, 'voice.velocity': 0.35, 'voice.analog': 0.4,
         'osc1.wave': 'saw', 'osc1.semi': 0, 'osc1.level': 0.75, 'osc1.unison_voices': 1, 'osc1.unison_detune': 0, 'osc1.unison_spread': 0,
         'osc2.wave': 'saw', 'osc2.semi': 0, 'osc2.fine': 9, 'osc2.level': 0.7, 'osc2.unison_voices': 1, 'osc2.unison_spread': 0,
         'sub.wave': 'sine', 'sub.octave': -1, 'sub.level': 0.6, 'sub.direct': True,
         'drive.on': True, 'drive.amount': 0.25, 'filter.on': True, 'filter.type': 'lowpass', 'filter.cutoff': 900, 'filter.resonance': 0.15, 'filter.keytrack': 0.4,
         'mod_env.on': True, 'mod_env.attack': 2, 'mod_env.decay': 600, 'mod_env.sustain': 0.5, 'mod_env.release': 300, 'filter.env_amount': 0.15,
         'amp_env.attack': 4, 'amp_env.decay': 400, 'amp_env.sustain': 1, 'amp_env.release': 140,
         'texture.type': 'dust', 'texture.level': 0.07, 'texture.tone': 0.3, 'texture.density': 0.45, 'texture.tail': 400, 'texture.filter_type': 'high 12', 'texture.filter_cutoff': 1500,
         'reverb.on': True, 'reverb.type': 'plate', 'reverb.mix': 0.08, 'reverb.decay': 1.4, 'reverb.predelay': 20, 'reverb.lowcut': 250, 'chorus.lowcut': 250}
    o.update(k); return o
SAT = lambda typ, d, cb=140, tone=0.55: {'dist.on': True, 'dist.type': typ, 'dist.drive': d, 'dist.mix': 1, 'dist.clean_below': cb, 'dist.post_tone': tone}
CH = lambda mode, mix, depth: {'chorus.on': True, 'chorus.mode': mode, 'chorus.mix': mix, 'chorus.depth': depth, 'chorus.lowcut': 250}
B = {
 'Classic Reese': [
  ('Two Saws, Closed', 'soft: the textbook pair of saws a few cents apart, closed low-pass, slow phasing',
   core(**{'osc2.fine': 7, 'filter.cutoff': 650, 'drive.amount': 0.15, 'filter.env_amount': 0.1, 'amp_env.attack': 8})),
  ('Phasing Pair', 'in between: two saws beating, three-voice stack on A, glue from tape saturation',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 12, 'osc2.fine': -11, 'filter.cutoff': 1000, 'drive.amount': 0.3, **SAT('tape saturation', 0.25)})),
  ('Reese Snarl', 'hard: saws pushed into the filter, a little resonance, transistor grit above the sub',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 18, 'osc2.wave': 'pulse', 'osc2.pulse_width': 0.38, 'osc2.fine': 13, 'filter.cutoff': 1400, 'filter.resonance': 0.28,
           'drive.amount': 0.5, 'filter.env_amount': 0.25, 'mod_env.decay': 350, **SAT('transistor saturation', 0.35, 150, 0.45)})),
 ],
 'Wide Reese': [
  ('Wide Velvet', 'soft: a wide five-voice saw stack around a centred sub, ensemble above 250 Hz',
   core(**{'osc1.unison_voices': 5, 'osc1.unison_detune': 16, 'osc1.unison_spread': 0.85, 'osc2.fine': 8, 'osc2.unison_voices': 3, 'osc2.unison_detune': 10, 'osc2.unison_spread': 1,
           'filter.cutoff': 750, 'drive.amount': 0.18, **CH('ensemble', 0.3, 0.45)})),
  ('Stereo Reese', 'in between: both oscillators stacked and spread, the beating wandering between the speakers',
   core(**{'osc1.unison_voices': 7, 'osc1.unison_detune': 22, 'osc1.unison_spread': 1, 'osc2.unison_voices': 5, 'osc2.unison_detune': 14, 'osc2.unison_spread': 0.9, 'osc2.fine': -9,
           'filter.cutoff': 1100, 'drive.amount': 0.3, **SAT('tape saturation', 0.25), **CH('classic', 0.25, 0.5)})),
  ('Wall Reese', 'hard: a wall of seven saws each side, driven, with a chorus that keeps the low end centred',
   core(**{'osc1.unison_voices': 7, 'osc1.unison_detune': 30, 'osc1.unison_spread': 1, 'osc2.unison_voices': 7, 'osc2.unison_detune': 24, 'osc2.unison_spread': 1, 'osc2.fine': 12,
           'filter.cutoff': 1500, 'filter.resonance': 0.2, 'drive.amount': 0.48, **SAT('triode tube saturation', 0.35, 160, 0.5), **CH('ensemble', 0.35, 0.55)})),
 ],
 'Dark Reese': [
  ('Underwater Reese', 'soft: saw and triangle beating under a very low filter, a dark hall around it',
   core(**{'osc2.wave': 'triangle', 'osc2.fine': 10, 'osc2.level': 0.85, 'filter.cutoff': 320, 'filter.keytrack': 0.5, 'drive.amount': 0.2, 'filter.env_amount': 0.08,
           'texture.type': 'rumble', 'texture.level': 0.08, 'texture.filter_type': 'off', 'reverb.type': 'hall', 'reverb.mix': 0.12, 'reverb.decay': 2.5})),
  ('Smoke Reese', 'in between: closed saws, slow bloom over the first second, tape grit, dust',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 10, 'osc2.fine': -8, 'filter.cutoff': 420, 'drive.amount': 0.35, 'mod_env.attack': 900, 'mod_env.decay': 2500, 'mod_env.sustain': 0.6,
           'filter.env_amount': 0.2, **SAT('tape saturation', 0.3, 120, 0.4), 'reverb.type': 'hall', 'reverb.mix': 0.1, 'reverb.decay': 2.2})),
  ('Coal Reese', 'hard: a pulse and a saw driven hard into a low, resonant filter: dark but angry',
   core(**{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.3, 'osc2.fine': 12, 'filter.type': 'diode', 'filter.cutoff': 520, 'filter.resonance': 0.35, 'drive.amount': 0.6,
           'filter.env_amount': 0.18, 'mod_env.decay': 500, **SAT('pentode tube saturation', 0.35, 150, 0.35), 'reverb.type': 'hall', 'reverb.mix': 0.1, 'reverb.decay': 2.0})),
 ],
 'Detroit Reese': [
  ('Another Chance', 'soft: the original Detroit idea, two saws slowly drifting apart, mid-open, no stack',
   core(**{'osc2.fine': 14, 'filter.type': 'lowpass 12', 'filter.cutoff': 1100, 'filter.resonance': 0.1, 'drive.amount': 0.15, 'sub.level': 0.45, 'voice.glide': 60})),
  ('Belleville', 'in between: square and saw, a quick filter snap on each note, a touch of chorus',
   core(**{'osc1.wave': 'square', 'osc2.fine': -12, 'filter.cutoff': 900, 'filter.resonance': 0.22, 'filter.env_amount': 0.35, 'mod_env.decay': 280, 'mod_env.sustain': 0.3,
           'drive.amount': 0.3, 'sub.level': 0.5, **CH('classic', 0.2, 0.4), **SAT('console saturation', 0.3)})),
  ('Motor City', 'hard: three saws a side, warehouse drive, resonance that bites on the attack',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 20, 'osc2.unison_voices': 3, 'osc2.unison_detune': 14, 'osc2.fine': 10, 'filter.cutoff': 1300, 'filter.resonance': 0.32,
           'filter.env_amount': 0.4, 'mod_env.decay': 220, 'mod_env.sustain': 0.35, 'drive.amount': 0.5, **SAT('overdrive', 0.3, 150, 0.45)})),
 ],
 'Jungle Reese (Terrorist-style)': [
  ('Rude Reese', 'soft: the rolling jungle Reese, round and phasing, legato glide for the bassline',
   core(**{'osc1.unison_voices': 2, 'osc1.unison_detune': 20, 'osc2.fine': 16, 'filter.cutoff': 700, 'filter.resonance': 0.2, 'voice.glide': 70, 'drive.amount': 0.25, **CH('classic', 0.35, 0.65)})),
  ('Terror Phase', 'in between: wide detune, deep chorus phasing, the mid growl that made it famous',
   core(**{'osc1.unison_voices': 3, 'osc1.unison_detune': 28, 'osc2.unison_voices': 2, 'osc2.unison_detune': 18, 'osc2.fine': -14, 'filter.cutoff': 950, 'filter.resonance': 0.3,
           'drive.amount': 0.4, 'voice.glide': 60, **SAT('tape saturation', 0.3), **CH('classic', 0.45, 0.75)})),
  ('Renegade Growl', 'hard: driven saws through a resonant filter that opens on every note, chorus smear above',
   core(**{'osc1.unison_voices': 4, 'osc1.unison_detune': 32, 'osc2.wave': 'pulse', 'osc2.pulse_width': 0.4, 'osc2.fine': 15, 'filter.cutoff': 1100, 'filter.resonance': 0.38,
           'filter.env_amount': 0.35, 'mod_env.decay': 320, 'mod_env.sustain': 0.45, 'drive.amount': 0.55, 'voice.glide': 55, **SAT('distortion', 0.3, 160, 0.4), **CH('classic', 0.35, 0.7)})),
 ],
}
