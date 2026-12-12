# B: made-up sounds for Growl, Vowel, Acid and Moog-style. Soft / in between / hard each.
import reese_b
SAT, CH = reese_b.SAT, reese_b.CH
def core(**k):
    o = dict(reese_b.core()); o.update({'voice.analog': 0.3, 'tape.on': True, 'tape.wow': 0.0, 'tape.lowcut': 120}); o.update(k); return o
def M(*rows):  # matrix rows: (source, dest, amount)
    o = {}
    for j, (s, d, a) in enumerate(rows, 1): o.update({f'mod{j}.on': True, f'mod{j}.source': s, f'mod{j}.dest': d, f'mod{j}.amount': a})
    return o
ENV = lambda a, d, s, r=300: {'mod_env.on': True, 'mod_env.attack': a, 'mod_env.decay': d, 'mod_env.sustain': s, 'mod_env.release': r}
OFF2 = {'osc2.level': 0}
def ACID(cut, res, env, dec, acc, wave='saw', glide=70, **k):
    return core(**{'voice.polyphony': 1, 'voice.legato': True, 'voice.glide': glide, 'voice.velocity': 0.5, 'osc1.wave': wave, **OFF2,
                   'filter.type': 'diode', 'filter.cutoff': cut, 'filter.resonance': res, 'filter.env_amount': env, 'filter.accent': acc, 'filter.keytrack': 0.3,
                   **ENV(1, dec, 0), 'amp_env.attack': 2, 'amp_env.decay': 600, 'amp_env.sustain': 0.8, 'amp_env.release': 40, 'reverb.mix': 0.05, **k})
LADDER = lambda cut, res, env, dec, sus, **k: core(**{'filter.type': 'lowpass', 'filter.cutoff': cut, 'filter.resonance': res, 'filter.env_amount': env, **ENV(2, dec, sus), 'reverb.mix': 0.05, **k})
B = {
 'FM Growl Bass': [
  ('Felt Growl', 'soft: a saw bent by a silent sine, the FM swelling in slowly with the envelope, closed filter', 'F',
   core(**{'osc2.wave': 'sine', 'osc2.fine': 0, 'osc2.level': 0, 'fm.amount': 0.15, **ENV(300, 1500, 0.4), **M(('mod_env', 'fm_amount', 0.25)), 'filter.cutoff': 700, 'filter.env_amount': 0.05, 'drive.amount': 0.15})),
  ('Iron Growl', 'in between: a sine an octave up both heard and bending the saw, the FM snapping in then settling, transistor grit', 'B',
   core(**{'osc2.wave': 'sine', 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.25, 'fm.amount': 0.3, **ENV(2, 700, 0.3), **M(('mod_env', 'fm_amount', 0.3)),
           'filter.cutoff': 1300, 'filter.resonance': 0.2, 'filter.env_amount': 0.15, 'drive.amount': 0.35, **SAT('transistor saturation', 0.3, 150)})),
  ('Snarl Engine', 'hard: a gritty wave under heavy FM from an octave-up saw, harder notes growl more, MS-20 bite, distortion above the sub', 'B',
   core(**{'osc1.wave': 'gritty', 'osc2.wave': 'saw', 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.3, 'fm.amount': 0.45, **ENV(1, 400, 0.35), **M(('mod_env', 'fm_amount', 0.35), ('velocity', 'fm_amount', 0.2)),
           'filter.type': 'ms-20', 'filter.cutoff': 1800, 'filter.resonance': 0.35, 'filter.env_amount': 0.2, 'drive.amount': 0.45, **SAT('distortion', 0.4, 150, 0.45)})),
 ],
 'Vowel Bass': [
  ('Low Ooh', 'soft: a vowel wave and a quiet saw through the formant filter, opening slowly from oo towards oh', 'A',
   core(**{'osc1.wave': 'vowel', 'osc1.wt_pos': 0.2, 'osc2.level': 0.4, 'osc2.fine': 8, 'filter.type': 'formant', 'filter.vowel': 0.15, 'filter.cutoff': 900,
           **ENV(600, 2000, 0.6), **M(('mod_env', 'filter_vowel', 0.3)), 'filter.env_amount': 0.0, 'drive.amount': 0.15})),
  ('Talking Low', 'in between: a talking wave and a detuned saw, the mouth opening on every note and half closing, tape saturation', 'A',
   core(**{'osc1.wave': 'talk', 'osc2.level': 0.55, 'osc2.fine': -9, 'filter.type': 'talk', 'filter.vowel': 0.4, 'filter.cutoff': 1100,
           **ENV(2, 500, 0.3), **M(('mod_env', 'filter_vowel', 0.45)), 'filter.env_amount': 0.0, 'drive.amount': 0.3, **SAT('tape saturation', 0.3)})),
  ('Yoi Snarl', 'hard: growl wave and saw, the vowel snapping shut on each note (the yoi), harder notes say it louder, overdrive', 'A',
   core(**{'osc1.wave': 'growl', 'osc2.level': 0.6, 'osc2.fine': 12, 'filter.type': 'formant', 'filter.vowel': 0.65, 'filter.cutoff': 1300,
           **ENV(1, 250, 0.1), **M(('mod_env', 'filter_vowel', -0.5), ('velocity', 'filter_vowel', 0.2)), 'filter.env_amount': 0.0, 'drive.amount': 0.45, **SAT('overdrive', 0.4, 150, 0.45)})),
 ],
 'Acid Bass': [
  ('Rubber Acid', 'soft: one saw through the diode filter, moderate resonance, a rounded squelch, accents lift the harder notes', 'F', ACID(350, 0.45, 0.6, 300, 0.4, **{'drive.amount': 0.2})),
  ('Acid Grime', 'in between: the square wave, more resonance and accent, tape saturation thickening it', 'F', ACID(450, 0.65, 0.8, 220, 0.7, 'square', **SAT('tape saturation', 0.35, 120), **{'drive.amount': 0.3})),
  ('Acid Burn', 'hard: saw into a wide-open diode sweep, accent full, driven and distorted above the sub', 'F', ACID(600, 0.75, 1.0, 180, 0.9, **SAT('distortion', 0.45, 120, 0.5), **{'drive.amount': 0.55})),
 ],
 'TB-303 Acid Line': [
  ('Line One', 'soft: the textbook line: saw, diode filter, short envelope, slides and accents doing the talking', 'F', ACID(400, 0.55, 0.7, 260, 0.6, glide=60, **{'drive.amount': 0.15})),
  ('Square Line', 'in between: the square-wave 303, hollower, more resonant, a touch of transistor grit', 'F', ACID(420, 0.62, 0.75, 240, 0.65, 'square', glide=60, **SAT('transistor saturation', 0.25, 120), **{'drive.amount': 0.25})),
  ('Night Line', 'hard: a darker, more resonant line with a longer sweep, tape-driven, in a dark hall', 'F', ACID(300, 0.72, 0.9, 350, 0.8, glide=80, **SAT('tape saturation', 0.45, 120), **{'drive.amount': 0.45, 'reverb.type': 'hall', 'reverb.mix': 0.1, 'reverb.decay': 2.2})),
 ],
 'TB-303 Squelch': [
  ('Wet Squelch', 'soft: high resonance and a fast envelope, the squelch rounded off by a soft overdrive', 'F', ACID(300, 0.8, 1.1, 150, 0.8, **SAT('overdrive', 0.25, 120), **{'drive.amount': 0.2})),
  ('Rubber Squelch', 'in between: resonance near self-oscillation, slides gliding through the peak', 'F', ACID(320, 0.88, 1.2, 170, 0.85, glide=90, **SAT('tape saturation', 0.35, 120), **{'drive.amount': 0.35})),
  ('Screaming Squelch', 'hard: resonance at the edge, full accent, fuzz above the sub', 'F', ACID(350, 0.93, 1.3, 140, 1.0, **SAT('fuzz', 0.4, 130, 0.45), **{'drive.amount': 0.5})),
 ],
 'Pursuit Screamer Bass': [
  ('Chase', 'soft: saw with an octave-up saw under an MS-20 filter, a long sweep that chases each note, triode warmth', 'B',
   ACID(700, 0.7, 0.9, 400, 0.6, **{'filter.type': 'ms-20', 'osc2.wave': 'saw', 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.35, **SAT('triode tube saturation', 0.35, 140)})),
  ('Hunter', 'in between: a scream wave and an octave-up saw, the MS-20 near screaming, distortion above the sub', 'B',
   ACID(900, 0.75, 0.9, 350, 0.7, **{'osc1.wave': 'scream', 'filter.type': 'ms-20', 'osc2.wave': 'saw', 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.35, 'drive.amount': 0.45, **SAT('distortion', 0.45, 140, 0.45)})),
  ('Pursuit', 'hard: three saws and an octave-up pulse through a screaming diode, full accent, fuzz', 'B',
   ACID(800, 0.85, 1.2, 300, 1.0, **{'osc1.unison_voices': 3, 'osc1.unison_detune': 15, 'osc2.wave': 'pulse', 'osc2.pulse_width': 0.35, 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.35, 'drive.amount': 0.6, **SAT('fuzz', 0.5, 150, 0.45)})),
 ],
 'Moog Saw': [
  ('Ladder Saw', 'soft: one saw and the sub through the ladder, a gentle envelope opening each note', 'F', LADDER(450, 0.15, 0.45, 500, 0.3, **OFF2, **{'drive.amount': 0.15})),
  ('Two Saw Ladder', 'in between: two saws a few cents apart, a snappier envelope, transformer saturation', 'A', LADDER(700, 0.25, 0.55, 350, 0.25, **{'osc2.fine': 6, 'drive.amount': 0.3, **SAT('transformer saturation', 0.3)})),
  ('Hot Ladder', 'hard: two saws driven hard into a resonant ladder, short punchy envelope, overdrive', 'A', LADDER(1100, 0.4, 0.7, 250, 0.2, **{'osc2.fine': 9, 'drive.amount': 0.6, **SAT('overdrive', 0.35, 140, 0.45)})),
 ],
 'Moog Square': [
  ('Hollow Square', 'soft: a square and the sub, closed ladder, round and woody', 'F', LADDER(500, 0.1, 0.35, 500, 0.4, **OFF2, **{'osc1.wave': 'square', 'drive.amount': 0.15})),
  ('Square & Saw', 'in between: a square with a quieter saw beside it, the ladder opening on each note', 'A', LADDER(700, 0.2, 0.5, 350, 0.3, **{'osc1.wave': 'square', 'osc2.level': 0.5, 'osc2.fine': 7, 'drive.amount': 0.3, **SAT('tape saturation', 0.3)})),
  ('Square Bite', 'hard: two squares an octave apart, a resonant ladder with a fast envelope, transistor grit', 'B', LADDER(1200, 0.35, 0.7, 200, 0.2, **{'osc1.wave': 'square', 'osc2.wave': 'square', 'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.4, 'drive.amount': 0.5, **SAT('transistor saturation', 0.4, 150)})),
 ],
 'Moog Thick': [
  ('Thick Felt', 'soft: two saws each doubled, detuned slow, under a closed ladder', 'A', LADDER(380, 0.1, 0.35, 600, 0.4, **{'osc1.unison_voices': 2, 'osc1.unison_detune': 8, 'osc2.fine': 10, 'drive.amount': 0.2})),
  ('Big Model', 'in between: three saws and a square, the classic three-oscillator stack, triode saturation', 'A', LADDER(650, 0.2, 0.5, 400, 0.3, **{'osc1.unison_voices': 3, 'osc1.unison_detune': 12, 'osc2.wave': 'square', 'osc2.fine': -8, 'drive.amount': 0.35, **SAT('triode tube saturation', 0.3)})),
  ('Thick Fist', 'hard: six saws stacked and pushed into the ladder, pentode grit above the sub', 'A', LADDER(1000, 0.3, 0.6, 300, 0.25, **{'osc1.unison_voices': 3, 'osc1.unison_detune': 18, 'osc2.unison_voices': 3, 'osc2.unison_detune': 12, 'osc2.fine': 9, 'drive.amount': 0.55, **SAT('pentode tube saturation', 0.35, 150, 0.45)})),
 ],
 'Minimoog Bass (Are Friends Electric?-style)': [
  ('Electric Friends', 'soft: two saws barely apart, a slow ladder envelope, cold and steady, no glide', 'A', LADDER(600, 0.2, 0.4, 700, 0.5, **{'osc2.fine': 5, 'voice.glide': 0, 'drive.amount': 0.2})),
  ('Cold Machine', 'in between: a saw with a square a fifth up, mechanical and cold, transformer saturation', 'C', LADDER(700, 0.22, 0.45, 450, 0.4, **{'osc2.wave': 'square', 'osc2.semi': 7, 'osc2.fine': 0, 'osc2.level': 0.35, 'voice.glide': 0, 'drive.amount': 0.3, **SAT('transformer saturation', 0.3)})),
  ('Replicas', 'hard: a saw with an octave-up saw, a resonant ladder snap, overdrive', 'B', LADDER(900, 0.3, 0.6, 300, 0.3, **{'osc2.semi': 12, 'osc2.fine': 4, 'osc2.level': 0.4, 'voice.glide': 0, 'drive.amount': 0.5, **SAT('overdrive', 0.3, 140, 0.45)})),
 ],
 'Taurus Pedal Bass': [
  ('Pedal Floor', 'soft: a saw an octave down, a triangle on the note, the sub two octaves down, a soft attack', 'D', LADDER(250, 0.15, 0.2, 900, 0.6, **{'sub.octave': -2, 'osc1.semi': -12, 'osc2.wave': 'triangle', 'osc2.fine': 0, 'osc2.level': 0.5, 'amp_env.attack': 30, 'amp_env.release': 600, 'drive.amount': 0.15})),
  ('Taurus Swell', 'in between: the same pedal stack swelling in, the filter blooming over half a second', 'D', LADDER(220, 0.2, 0.35, 1800, 0.7, **{'sub.octave': -2, 'osc1.semi': -12, 'osc2.wave': 'saw', 'osc2.fine': 5, 'osc2.level': 0.45, 'mod_env.attack': 600, 'amp_env.attack': 250, 'amp_env.release': 900, 'drive.amount': 0.25, **SAT('tape saturation', 0.25, 110)})),
  ('Pedal Growl', 'hard: two saws, one an octave down, a resonant ladder, driven tape', 'D', LADDER(450, 0.35, 0.45, 500, 0.4, **{'sub.octave': -2, 'osc1.semi': -12, 'osc2.fine': 8, 'osc2.level': 0.6, 'amp_env.attack': 8, 'drive.amount': 0.5, **SAT('tape saturation', 0.4, 120)})),
 ],
 'SH-101 Bass': [
  ('Plastic Pulse', 'soft: one pulse and the sub, a short envelope, bouncy and small', 'F', LADDER(500, 0.2, 0.5, 250, 0.2, **OFF2, **{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.35, 'filter.type': 'lowpass', 'voice.glide': 20, 'amp_env.release': 80, 'drive.amount': 0.15})),
  ('Bouncy 101', 'in between: a saw, more resonance, the envelope snapping shut, the amp decaying under it', 'F', LADDER(600, 0.4, 0.6, 180, 0.1, **OFF2, **{'amp_env.decay': 500, 'amp_env.sustain': 0.6, 'amp_env.release': 80, 'voice.glide': 20, 'drive.amount': 0.25, **SAT('transistor saturation', 0.2, 120)})),
  ('Hard 101', 'hard: saw and a narrow pulse together, high resonance, a quick envelope, transistor grit', 'A', LADDER(900, 0.55, 0.8, 150, 0.15, **{'osc2.wave': 'pulse', 'osc2.pulse_width': 0.25, 'osc2.fine': 3, 'osc2.level': 0.5, 'amp_env.release': 80, 'voice.glide': 20, 'drive.amount': 0.45, **SAT('transistor saturation', 0.4, 140)})),
 ],
 'Juno Sub Bass': [
  ('Chorus Floor', 'soft: a square and the sub, closed filter, the classic chorus above 250 Hz', 'F', LADDER(400, 0.1, 0.3, 500, 0.5, **OFF2, **{'osc1.wave': 'square', 'drive.amount': 0.1, **CH('classic', 0.35, 0.5)})),
  ('Juno Thump', 'in between: a saw and a pulse, a short envelope thump, chorus', 'A', LADDER(550, 0.2, 0.45, 300, 0.3, **{'osc2.wave': 'pulse', 'osc2.pulse_width': 0.4, 'osc2.fine': 3, 'osc2.level': 0.5, 'drive.amount': 0.2, **CH('classic', 0.3, 0.45)})),
  ('Juno Grit', 'hard: saw and a thin pulse, resonance up, transistor grit, chorus', 'A', LADDER(900, 0.35, 0.6, 250, 0.25, **{'osc2.wave': 'pulse', 'osc2.pulse_width': 0.3, 'osc2.fine': 5, 'osc2.level': 0.55, 'drive.amount': 0.4, **SAT('transistor saturation', 0.35, 140), **CH('classic', 0.3, 0.5)})),
 ],
 'Hyperion Analog Bass (Gesaffelstein-style)': [
  ('Velvet Threat', 'soft: two saws under a low resonant filter that blooms slowly, tape saturation, a dark hall', 'A', LADDER(380, 0.3, 0.25, 2500, 0.6, **{'osc2.fine': 7, 'mod_env.attack': 800, 'drive.amount': 0.25, **SAT('tape saturation', 0.35), 'reverb.type': 'hall', 'reverb.mix': 0.1, 'reverb.decay': 2.4})),
  ('Black Hyperion', 'in between: a saw with a square a fifth up through the MS-20, menacing, distortion above the sub', 'C', LADDER(650, 0.45, 0.45, 400, 0.4, **{'filter.type': 'ms-20', 'osc2.wave': 'square', 'osc2.semi': 7, 'osc2.fine': 0, 'osc2.level': 0.45, 'drive.amount': 0.4, **SAT('distortion', 0.35, 140, 0.45)})),
  ('Hyperion Engine', 'hard: three saws and a square, the MS-20 near screaming, driven hard, fuzz', 'A', LADDER(900, 0.6, 0.7, 300, 0.3, **{'filter.type': 'ms-20', 'osc1.unison_voices': 3, 'osc1.unison_detune': 14, 'osc2.wave': 'square', 'osc2.fine': -10, 'drive.amount': 0.7, **SAT('fuzz', 0.45, 150, 0.45)})),
 ],
 'Sovietwave Analog Bass': [
  ('Cold Tape', 'soft: two saws, a closed filter, ensemble, tape wow and a dark hall: a cold 80s memory', 'A', LADDER(550, 0.15, 0.3, 600, 0.5, **{'osc2.fine': 8, 'tape.wow': 0.1, 'drive.amount': 0.15, **SAT('tape saturation', 0.25), **CH('ensemble', 0.3, 0.45), 'reverb.type': 'hall', 'reverb.mix': 0.12, 'reverb.decay': 2.4})),
  ('Polar Night', 'in between: a pulse and a saw, an 80s filter envelope, the classic chorus', 'A', LADDER(800, 0.2, 0.45, 300, 0.3, **{'osc1.wave': 'pulse', 'osc1.pulse_width': 0.4, 'osc2.fine': -6, 'drive.amount': 0.25, **CH('classic', 0.3, 0.5)})),
  ('Soviet Steel', 'hard: a saw with an octave-up saw, a resonant snap, transformer grit, a little chorus', 'B', LADDER(1300, 0.35, 0.6, 250, 0.3, **{'osc2.semi': 12, 'osc2.fine': 0, 'osc2.level': 0.35, 'drive.amount': 0.45, **SAT('transformer saturation', 0.4, 140), **CH('classic', 0.2, 0.4)})),
 ],
}
