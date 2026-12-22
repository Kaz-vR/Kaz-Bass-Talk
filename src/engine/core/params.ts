// Engine constants shared by the voice and the synth: parameter indices,
// enum option indices, mod matrix sources/destinations, gain staging.
// Enum indices must match the option order in data/schema.json.

import { getParam, paramIndex } from '../../schema';
import { fastTanh } from './dsp';
import { FRAMES_PER_SEGMENT } from './wavetable';

/** Samples per control-rate update (modulation, smoothing, coefficients). */
export const CONTROL_BLOCK = 16;
export const MAX_UNISON = 7;
export const DUCK_MS = 3;
export const SMOOTH_MS = 15;
export const LIMITER_CEILING_DB = -1;
export const SUBSONIC_HZ = 15;
export const SUBSONIC_Q = [0.5412, 1.3066]; // 4th-order Butterworth
export const VOICE_DC_HZ = 8;
export const OS = 2; // oversampling factor of the nonlinear section
// Section Qs of an 8th-order Butterworth filter.
export const XO_Q = [0.5098, 0.6013, 0.9000, 2.5629];
export const SAW_FRAME = 2 * FRAMES_PER_SEGMENT; // keyframe 2 of the morph table is a pure saw
/** texture.type index of air hit (the breath): the matrix's Breath destination moves its level. */
export const TEX_BREATH = 4;
export const KEYTRACK_CENTER = 48; // C3: filter.cutoff is the actual cutoff at this note

// Gain staging.
export const PRE_FILTER_GAIN = 0.5;
export const POST_FILTER_GAIN = 1.6;
export const VOICE_GAIN = 0.55;
export const SUB_GAIN = 0.55;

// Enum option indices (must match data/schema.json order).
export const WAVE_SINE = 0, WAVE_TRI = 1, WAVE_SAW = 2, WAVE_PULSE = 3, WAVE_PWMSAW = 5, WAVE_STRING = 6; // 4 = wavetable
/** The menu's new waves (owner's call, 27 Nov): 7-23 are the wave bank's tables, nothing layered or added (owner's
 * call: no hidden effects, so no supersaw and no breath noise). */
export const WAVE_BANK0 = 7;
/** A wave's index in the wave bank (wavetable.ts BANK), -1 for the others. */
export const bankOf = (w: number): number => (w >= WAVE_BANK0 ? w - WAVE_BANK0 : -1);
export const FILTER_LP = 0, FILTER_BP = 1, FILTER_DIODE = 3, FILTER_NOTCH = 4, FILTER_COMB = 5, FILTER_LPG = 6, FILTER_HP = 7, FILTER_SEM = 8; // 2 = formant
/** The menu's new filters (owner's call, 27 Nov). TALK is the formant filter with Cutoff moving the vowel. */
export const FILTER_LP12 = 9, FILTER_MS20 = 10, FILTER_PHASER = 11, FILTER_RING = 12, FILTER_DECIM = 13, FILTER_TALK = 14;
export const DIST_SOFT = 0, DIST_HARD = 1, DIST_FOLD = 2, DIST_FUZZ = 4, DIST_AMP = 5; // 3 = tube
export const TUBE_BIAS = 0.4;
export const TUBE_OFFSET = Math.tanh(TUBE_BIAS);
export const HALF_PI = Math.PI / 2;

/** Antiderivative of fastTanh: x²/18 + (4/3)·ln(x² + 3) inside ±3, linear outside. */
export const TANH_INT_3 = 9 / 18 + (4 / 3) * Math.log(12);
export function tanhIntegral(x: number): number {
  if (x > 3) return TANH_INT_3 + (x - 3);
  if (x < -3) return TANH_INT_3 + (-x - 3);
  const x2 = x * x;
  return x2 / 18 + (4 / 3) * Math.log(x2 + 3);
}
/*
 * Fuzz: a guitar fuzz pedal's curve, piecewise linear so its antiderivative is exact (for ADAA).
 * A small dead zone around zero (the transistor not yet conducting) makes it sputter and break up
 * as a note dies away; the bias makes it lopsided (the top clips hard at 1, the bottom earlier at
 * -0.55), for the gnarly even and odd harmonics; the slope is steep so it saturates early.
 */
export const FUZZ_DEAD = 0.1, FUZZ_SLOPE = 2.4, FUZZ_TOP = 1, FUZZ_BOTTOM = -0.55;
const FUZZ_VP = FUZZ_DEAD + FUZZ_TOP / FUZZ_SLOPE, FUZZ_VN = -FUZZ_DEAD + FUZZ_BOTTOM / FUZZ_SLOPE;
export function fuzz(v: number): number {
  if (v > FUZZ_DEAD) return v >= FUZZ_VP ? FUZZ_TOP : FUZZ_SLOPE * (v - FUZZ_DEAD);
  if (v < -FUZZ_DEAD) return v <= FUZZ_VN ? FUZZ_BOTTOM : FUZZ_SLOPE * (v + FUZZ_DEAD);
  return 0;
}
export function fuzzIntegral(v: number): number {
  const h = 0.5 * FUZZ_SLOPE;
  if (v > FUZZ_DEAD) return v >= FUZZ_VP ? h * (FUZZ_VP - FUZZ_DEAD) ** 2 + FUZZ_TOP * (v - FUZZ_VP) : h * (v - FUZZ_DEAD) ** 2;
  if (v < -FUZZ_DEAD) return v <= FUZZ_VN ? h * (FUZZ_VN + FUZZ_DEAD) ** 2 + FUZZ_BOTTOM * (v - FUZZ_VN) : h * (v + FUZZ_DEAD) ** 2;
  return 0;
}
/*
 * The bias grows with the drive (FUZZ_BIAS_REL of the input before the gain): heavy clipping turns
 * any curve into a near square, which has no even harmonics however lopsided its levels are, but a
 * bias that keeps pace with the gain keeps the square lopsided in time (an uneven duty cycle), the
 * gnarly octave of a real fuzz at any drive; and a dying note slides off the bias and sputters out.
 */
export const FUZZ_BIAS_REL = 0.12;

export const LFO_SINE = 0, LFO_TRI = 1, LFO_SAW_UP = 2, LFO_SAW_DOWN = 3, LFO_SQUARE = 4, LFO_SH = 5, LFO_WANDER = 6;
/** Per-note shapes: each voice runs its own from the note's start (bloom 0 → 1, drop 1 → 0, a held random value). */
export const LFO_BLOOM = 7, LFO_DROP = 8, LFO_NOTE = 9;
/** The old drift sources as shapes (shared, free running): drift glides to random points, slow drift curves between them. */
export const LFO_DRIFT = 10, LFO_SLOW_DRIFT = 11;
/** DRIFT DOWN (owner's call): a machine losing power, per note: barely moving at first, then sinking faster and faster to -1, a little unsteady on the way. */
export const LFO_DRIFT_DOWN = 12;
/** VIBRATO (owner's call): per note, a sine from the note's start that fades in over the LFO's Fade time. */
export const LFO_VIBRATO = 13;
/** The other vibrato waves (owner's call, to try): triangle, saw up, saw down, square; played by the wheel like VIBRATO. */
export const LFO_VIB_TRI = 14, LFO_VIB_SAW_UP = 15, LFO_VIB_SAW_DOWN = 16, LFO_VIB_SQUARE = 17;
/** The pitch destinations (24 semitones at amount 1). */
export const isPitchDest = (d: number): boolean => d === D_PITCH || d === D_OSC1_PITCH || d === D_OSC2_PITCH || d === D_OSC_PITCH || d === D_SUB_PITCH;
export const isVibrato = (shape: number): boolean => shape >= LFO_VIBRATO && shape <= LFO_VIB_SQUARE;
/** A vibrato wave at x (0..1 through the cycle), -1..1, starting at the note (triangle from 0 like the sine). */
export const vibWave = (shape: number, x: number): number => {
  switch (shape) {
    case LFO_VIB_TRI: { const p = (x + 0.25) % 1; return p < 0.5 ? 4 * p - 1 : 3 - 4 * p; }
    case LFO_VIB_SAW_UP: return 2 * x - 1;
    case LFO_VIB_SAW_DOWN: return 1 - 2 * x;
    case LFO_VIB_SQUARE: return x < 0.5 ? 1 : -1;
    default: return Math.sin(2 * Math.PI * x);
  }
};
export const lfoPerNote = (shape: number): boolean => (shape >= LFO_BLOOM && shape <= LFO_NOTE) || shape === LFO_DRIFT_DOWN || (shape >= 13 && shape <= 17);
/** DROP and DRIFT DOWN's curve exponent for their Bend (0.5 = the standard curve). */
export const lfoBendPow = (bend: number): number => Math.pow(4, 2 * bend - 1);
export const LFO_COUNT = 6;
export const SLOT_COUNT = 9; // the mod matrix's rows
// the LFO note values, in lfo<n>.sync's order: down to 1/128, straight, dotted and triplet (owner's call, 22 Dec)
export const SYNC_BEATS = [0, 16, 8, 4, 8 / 3, 2, 3, 4 / 3, 1, 1.5, 2 / 3, 0.5, 0.75, 1 / 3, 0.25, 0.375, 1 / 6,
  0.125, 0.1875, 1 / 12, 0.0625, 0.09375, 1 / 24, 1 / 32, 3 / 64, 1 / 48];

// Mod matrix sources / destinations (schema option order).
export const SRC_LFO1 = 1, SRC_LFO2 = 2, SRC_MOD_ENV = 3, SRC_AMP_ENV = 4, SRC_VEL = 5, SRC_KEY = 6, SRC_MODWHEEL = 7,
  SRC_LFO3 = 8, SRC_LFO4 = 9, SRC_LFO5 = 10, SRC_LFO6 = 11;
export const SRC_COUNT = 12;
/** Each LFO's matrix source. */
export const SRC_LFO = [SRC_LFO1, SRC_LFO2, SRC_LFO3, SRC_LFO4, SRC_LFO5, SRC_LFO6];
export const D_PITCH = 1, D_OSC1_PITCH = 2, D_OSC2_PITCH = 3, D_OSC1_WT = 4, D_OSC2_WT = 5, D_OSC1_PW = 6, D_OSC2_PW = 7,
  D_OSC1_LEVEL = 8, D_OSC2_LEVEL = 9, D_DETUNE = 10, D_FM = 11 /* FM was removed (owner's call): its two slots stay so the others keep their numbers */, D_SUB = 12, D_NOISE = 13, D_DRIVE = 14,
  D_CUTOFF = 15, D_RES = 16, D_VOWEL = 17, D_DIST_DRIVE = 18, D_DIST_MIX = 19, D_AMP = 20, D_LFO1_RATE = 21, D_LFO2_RATE = 22,
  D_FM2 = 23, D_CRUSH = 24, D_LFO3_RATE = 25, D_LFO4_RATE = 26, D_CHORUS_DEPTH = 27, D_PHASER_MIX = 28,
  D_DELAY_TIME = 29, D_DELAY_MIX = 30, D_REVERB_MIX = 31, D_WIDTH = 32, D_TAPE_WOW = 33, D_DIST_TONE = 34, D_TEXTURE = 35,
  D_VIBRATO = 36, D_BREATH = 37, D_OSC_PITCH = 38, D_NOISE_PITCH = 39, D_SUB_PITCH = 40,
  D_LFO5_RATE = 41, D_LFO6_RATE = 42, D_SHAPE = 43, D_OSC1_DETUNE = 44, D_OSC2_DETUNE = 45,
  /** A and B's level together (the LFO page's A+B Volume): a swell or tremolo on the oscillators, the sub steady. */
  D_OSC12_LEVEL = 46,
  /**
   * The LFO page's own filters (owner's call): low-passes of their own, apart from the OSC page's filter and its
   * A / B / S / N lamps: the whole sound (sub and noise included, after everything), A + B, A, B, Sub, Noise.
   */
  D_LF_ALL = 47, D_LF_AB = 48, D_LF_A = 49, D_LF_B = 50, D_LF_SUB = 51, D_LF_NOISE = 52,
  /**
   * RUIN's drives (owner's call): all of them at once, or the drive in RUIN box 1-8; each moves relative to its own
   * Drive (drive x (1 + value)), so a chain's balance holds.
   */
  D_RUIN_DRIVES = 53, D_RUIN_DRIVE1 = 54,
  /**
   * Pan (owner's call, 27 Nov): the whole sound (sub and noise too), A + B, A, B, the sub; an equal-power balance,
   * -1 left .. 1 right; no dial of its own (an LFO target only).
   */
  D_PAN = 62, D_PAN_AB = 63, D_PAN_A = 64, D_PAN_B = 65, D_PAN_SUB = 66;
/**
 * Every dial an LFO can be connected to (owner's call, as in Serum and Vital): the destinations after the 67 fixed
 * ones are 'p:<param id>', in the order of the dest menus' options; each adds to that dial's own value, in its
 * 0..1 knob range, before the engine reads it.
 */
export const D_PARAM0 = 67;
/** How many moved dials the engine reports to the page at once. */
export const LIVE_DIALS = 23;
export const MOD_TARGET_PARAMS = getParam('mod1.dest')!.options!.filter((o) => o.startsWith('p:')).map((o) => paramIndex(o.slice(2)));
export const DEST_COUNT = D_PARAM0 + MOD_TARGET_PARAMS.length;
/** The LFO filters' open frequency and how many octaves a full swing closes them. */
export const LF_OPEN_HZ = 20000, LF_OCTAVES = 8;
export const TEXTURE_GAIN = 0.5;


/** Beats in a wobble.rate option: 1/8, 1/8T (triplet), 1/8d (dotted), 3/4, 1 Bar, 1.5 Bars … (a bar = 4 beats). */
export function wobRateBeats(v: string): number {
  const bars = /^([\d.]+) Bars?$/.exec(v);
  if (bars) return 4 * Number(bars[1]);
  const m = /^(\d+)\/(\d+)([dT]?)$/.exec(v);
  if (!m) return 0.5;
  const b = (4 * Number(m[1])) / Number(m[2]);
  return m[3] === 'd' ? b * 1.5 : m[3] === 'T' ? (b * 2) / 3 : b;
}
/** Beats per wobble cycle, by wobble.rate option. */
export const WOBBLE_BEATS = getParam('wobble.rate')!.options!.map(wobRateBeats);
/** The wobbler's shapes, by wobble.shape option. */
export const WOB_SHAPES = ['saw down', 'sine', 'duck', 'square', 'sync gate', 'staircase', 'random', 'custom', 'saw up', 'triangle', 'swing gate', 'ratchet', 'brake', 'pulse decay', 'yoyo', 'triplet gate'];
export const WOB_RANDOM = 6, WOB_CUSTOM = 7;

/**
 * Mod wheel moves (wheel.preset option order): what a fully raised wheel adds
 * to each mod destination, in mod-matrix units (cutoff 1 = 6 octaves, pitch
 * 1 = 24 semitones, amp 1 = double level, the rest 0..1 of their range).
 * Several connected things move together, like an instrument played harder.
 */
/**
 * Wheel-move destinations that add motion, noise or space rather than a
 * static change of tone. The analysis's frozen probe (aliasing, whistle)
 * leaves them out, the same way it switches off vibrato, breath and texture.
 */
export const WHEEL_MOVING_DESTS = new Set([
  D_NOISE, D_BREATH, D_VIBRATO, D_TAPE_WOW, D_DETUNE, D_TEXTURE, D_CRUSH, D_PITCH, D_OSC_PITCH, D_LFO2_RATE, D_CHORUS_DEPTH, D_REVERB_MIX,
  D_DELAY_MIX, D_WIDTH,
]);

export const WHEEL_MOVES: [dest: number, amount: number][][] = [
  // pressure: louder, brighter, grittier, a little breath and sharpness
  [[D_AMP, 0.2], [D_CUTOFF, 0.22], [D_DRIVE, 0.25], [D_NOISE, 0.04], [D_BREATH, 0.12], [D_OSC_PITCH, 0.0008]],
  // snarl: distortion, resonance and bite
  [[D_DIST_DRIVE, 0.4], [D_DRIVE, 0.3], [D_RES, 0.22], [D_DIST_TONE, 0.15], [D_CUTOFF, 0.08], [D_AMP, -0.15]],
  // open: light comes in
  [[D_CUTOFF, 0.42], [D_DIST_TONE, 0.15], [D_RES, 0.05], [D_WIDTH, 0.15]],
  // choke: darker, tighter, drier, narrower
  [[D_CUTOFF, -0.26], [D_WIDTH, -0.5], [D_REVERB_MIX, -0.2], [D_DELAY_MIX, -0.15], [D_RES, 0.1], [D_AMP, -0.1]],
  // vibrato: a human vibrato, with a breath of air
  [[D_VIBRATO, 0.4], [D_BREATH, 0.05], [D_CUTOFF, 0.03]],
  // unstable: a dying machine
  [[D_TAPE_WOW, 0.6], [D_DETUNE, 0.15], [D_CHORUS_DEPTH, 0.3], [D_OSC_PITCH, -0.002], [D_LFO2_RATE, 0.3]],
  // decay: the sound falls apart
  [[D_TAPE_WOW, 0.3], [D_CRUSH, 0.35], [D_DIST_TONE, -0.15], [D_CUTOFF, -0.12]],
  // bloom: it drifts away
  [[D_REVERB_MIX, 0.45], [D_DELAY_MIX, 0.3], [D_WIDTH, 0.45], [D_CHORUS_DEPTH, 0.3], [D_AMP, -0.2]],
];
export const LFO_RATE_DEST = [D_LFO1_RATE, D_LFO2_RATE, D_LFO3_RATE, D_LFO4_RATE, D_LFO5_RATE, D_LFO6_RATE];

// Formant table (Hz) for vowels A E I O U: F1, F2, F3.
export const VOWELS = [
  [730, 1090, 2440],
  [530, 1840, 2480],
  [270, 2290, 3010],
  [570, 840, 2410],
  [300, 870, 2240],
];
export const FORMANT_GAIN = [1, 0.5, 0.25];

// Module-local bindings: avoids live-binding getter overhead on hot paths in
// some module transforms (tsx / vite-node).
export const tanh = fastTanh;

export const ix = paramIndex;
export const P = {
  legato: ix('voice.legato'), glide: ix('voice.glide'), octave: ix('voice.octave'), velocity: ix('voice.velocity'), analog: ix('voice.analog'),
  osc: [1, 2].map((n) => ({
    wave: ix(`osc${n}.wave`), semi: ix(`osc${n}.semi`), fine: ix(`osc${n}.fine`), pw: ix(`osc${n}.pulse_width`),
    wt: ix(`osc${n}.wt_pos`), voices: ix(`osc${n}.unison_voices`), detune: ix(`osc${n}.unison_detune`),
    spread: ix(`osc${n}.unison_spread`), level: ix(`osc${n}.level`), hp: ix(`osc${n}.highpass`),
    fType: ix(`osc${n}.filter_type`), fKey: ix(`osc${n}.filter_key`),
  })),
  strTone: ix('string.tone'), strDecay: ix('string.decay'),
  accent: ix('filter.accent'), ampBend: [ix('amp_env.attack_bend'), ix('amp_env.decay_bend'), ix('amp_env.release_bend')], modBend: [ix('mod_env.attack_bend'), ix('mod_env.decay_bend'), ix('mod_env.release_bend')], chorusMode: ix('chorus.mode'),
  subWave: ix('sub.wave'), subOct: ix('sub.octave'), subLevel: ix('sub.level'), subClip: ix('sub.clip'), midClip: ix('clip.mid'),
  subFType: ix('sub.filter_type'), subFCut: ix('sub.filter_cutoff'), subFKey: ix('sub.filter_key'), subDirect: ix('sub.direct'),
  texPan: ix('texture.pan'), texDirect: ix('texture.direct'), texFType: ix('texture.filter_type'), texFCut: ix('texture.filter_cutoff'), texFKey: ix('texture.filter_key'),
  routeA: ix('filter.route_a'), routeB: ix('filter.route_b'), routeN: ix('filter.route_n'), routeS: ix('filter.route_s'), postCut: ix('clip.low_cut'), fMix: ix('filter.mix'),
  noise: ix('noise.level'), drive: ix('drive.amount'), halfSpeed: ix('voice.halfspeed'),
  texType: ix('texture.type'), texLevel: ix('texture.level'), texTone: ix('texture.tone'), texDensity: ix('texture.density'), texOct: ix('texture.octave'), texKey: ix('texture.key'), texTail: ix('texture.tail'),
  fType: ix('filter.type'), cutoff: ix('filter.cutoff'), res: ix('filter.resonance'), keytrack: ix('filter.keytrack'),
  envAmt: ix('filter.env_amount'), modEnvOn: ix('mod_env.on'), vowel: ix('filter.vowel'),
  dType: ix('dist.type'), dDrive: ix('dist.drive'), dMix: ix('dist.mix'), dTone: ix('dist.post_tone'), dSplit: ix('dist.clean_below'), dBandHz: ix('dist.band_freq'), dBandOct: ix('dist.band_width'), dDyn: ix('dist.dyn'), dOut: ix('dist.output'),
  crushMix: ix('crush.mix'), crushBits: ix('crush.bits'), crushRate: ix('crush.rate'), crushLowcut: ix('crush.lowcut'), tapeLowcut: ix('tape.lowcut'),
  tapeWow: ix('tape.wow'),
  osc2Sync: ix('osc2.sync'),
  fmAmt: ix('fm.amount'),
  driveOn: ix('drive.on'), filterOn: ix('filter.on'), distOn: ix('dist.on'), crushOn: ix('crush.on'),
  tapeOn: ix('tape.on'), vibOn: ix('vibrato.on'), lfoOn: [1, 2, 3, 4, 5, 6].map((n) => ix(`lfo${n}.on`)),
  modOn: ix('mod.on'), eqOn: ix('eq.on'), chorusOn: ix('chorus.on'), flangerOn: ix('flanger.on'),
  phaserOn: ix('phaser.on'), shifterOn: ix('shifter.on'), shifterMode: ix('shifter.mode'), reverbOn: ix('reverb.on'),
  wheelMove: ix('wheel.move'), wheelPreset: ix('wheel.preset'),
  // the four custom LFOs (owner's call): 'wobble.*' is the first, 'wobble2.*' .. 'wobble4.*' the others
  wob: [1, 2, 3, 4].map((n) => {
    const w = n === 1 ? 'wobble' : `wobble${n}`;
    return {
      on: ix(`${w}.on`), rate: ix(`${w}.rate`), free: ix(`${w}.free`), hz: ix(`${w}.hz`), shape: ix(`${w}.shape`), pts: ix(`${w}.points`),
      phase: ix(`${w}.phase`), smooth: ix(`${w}.smooth`), oneShot: ix(`${w}.oneshot`), master: ix(`${w}.master`),
      dests: [ix(`${w}.dest`), ix(`${w}.dest2`), ix(`${w}.dest3`), ix(`${w}.dest4`)],
      amts: [1, 2, 3, 4].map((k) => ix(`${w}.amt${k}`)), offs: [1, 2, 3, 4].map((k) => ix(`${w}.offset${k}`)),
      x: Array.from({ length: 32 }, (_, i) => ix(`${w}.x${i + 1}`)), y: Array.from({ length: 32 }, (_, i) => ix(`${w}.y${i + 1}`)), s: Array.from({ length: 32 }, (_, i) => ix(`${w}.s${i + 1}`)),
    };
  }),
  flangerMix: ix('flanger.mix'), flangerRate: ix('flanger.rate'), flangerFb: ix('flanger.feedback'),
  hyperOn: ix('hyper.on'), hyperRate: ix('hyper.rate'), hyperDetune: ix('hyper.detune'), hyperRetrig: ix('hyper.retrig'), hyperUnison: ix('hyper.unison'), hyperMix: ix('hyper.mix'), hyperSize: ix('hyper.size'), hyperDimMix: ix('hyper.dim_mix'),
  shifterOct: ix('shifter.oct'), shifterSemi: ix('shifter.semi'), shifterMidiOct: ix('shifter.midi_oct'), shifterMidiSemi: ix('shifter.midi_semi'), shifterMidiLink: ix('shifter.midi_link'), shifterFine: ix('shifter.fine'), shifterMix: ix('shifter.mix'),
  shifterFb: ix('shifter.feedback'), shifterGrain: ix('shifter.grain'), shifterFormant: ix('shifter.formant'),
  reverbType: ix('reverb.type'), reverbDecay: ix('reverb.decay'), reverbPre: ix('reverb.predelay'), reverbOct: ix('reverb.octave'), eqHighcut: ix('eq.highcut'),
  amp: [ix('amp_env.attack'), ix('amp_env.decay'), ix('amp_env.sustain'), ix('amp_env.release')],
  mod: [ix('mod_env.attack'), ix('mod_env.decay'), ix('mod_env.sustain'), ix('mod_env.release')],
  vibDepth: ix('vibrato.depth'), vibRate: ix('vibrato.rate'), vibDelay: ix('vibrato.delay'), vibFade: ix('vibrato.fade'),

  lfo: [1, 2, 3, 4, 5, 6].map((n) => ({
    shape: ix(`lfo${n}.shape`), rate: ix(`lfo${n}.rate`), sync: ix(`lfo${n}.sync`), retrig: ix(`lfo${n}.retrigger`), fade: ix(`lfo${n}.fade`), phase: ix(`lfo${n}.phase`), bend: ix(`lfo${n}.bend`), vibRate: ix(`lfo${n}.vib_rate`), vibDepth: ix(`lfo${n}.vib_depth`),
  })),
  slots: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ src: ix(`mod${n}.source`), dst: ix(`mod${n}.dest`), amt: ix(`mod${n}.amount`), on: ix(`mod${n}.on`) })),
  chorusMix: ix('chorus.mix'), chorusDepth: ix('chorus.depth'), phaserMix: ix('phaser.mix'), phaserRate: ix('phaser.rate'),
  reverbMix: ix('reverb.mix'),
  /** The FX page's OTT (its own, after the phaser; GRIND has another). */
  ottOn: ix('ott.on'), ottDepth: ix('ott.depth'), ottLowcut: ix('ott.lowcut'),
  /** Each modulation / space effect's own low cut: it only works above it. */
  chorusLowcut: ix('chorus.lowcut'), reverbLowcut: ix('reverb.lowcut'), hyperLowcut: ix('hyper.lowcut'),
  /** The EQ's four bands (low shelf / high-pass, two bells / notches, high shelf / low-pass) and its gain scale. */
  eq: [1, 2, 3, 4].map((n) => ({ type: ix(`eq.b${n}_type`), freq: ix(`eq.b${n}_freq`), gain: ix(`eq.b${n}_gain`), q: ix(`eq.b${n}_q`) })), eqScale: ix('eq.scale'),
  outGain: ix('output.gain'), poly: ix('voice.polyphony'),
  grindOn: ix('grind.on'), grindMix: ix('grind.mix'), grindLowcut: ix('grind.lowcut'), grindKey: ix('grind.key'), grindOneShot: ix('grind.oneshot'), grindOneShotUp: ix('grind.oneshot_dir'), grindNoiseThru: ix('grind.noise_thru'), grindOtt: ix('grind.ott'), grindOttBox: ix('grind.ott_box'), grindOttDrives: ix('grind.ott_drives'), grindOttFilters: ix('grind.ott_filters'), grindOtt2: ix('grind.ott2'), grindOttBox2: ix('grind.ott_box2'), grindOttDrives2: ix('grind.ott_drives2'), grindOttFilters2: ix('grind.ott_filters2'), grindOut: ix('grind.output'),
  grindSlot: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ix(`grind.slot${k}`)),
  grind: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    on: ix(`grind${n}.on`), filter: ix(`grind${n}.filter`), freq: ix(`grind${n}.freq`), range: ix(`grind${n}.range`),
    rate: ix(`grind${n}.rate`), clock: ix(`grind${n}.clock`), width: ix(`grind${n}.width`), depth: ix(`grind${n}.depth`), dtype: ix(`grind${n}.drive_type`), drive: ix(`grind${n}.drive`), mix: ix(`grind${n}.mix`),
    filterOn: ix(`grind${n}.filter_on`), driveOn: ix(`grind${n}.drive_on`), fLevel: ix(`grind${n}.filter_level`), dLevel: ix(`grind${n}.drive_level`),
    eqOn: ix(`grind${n}.eq_on`), eqLevel: ix(`grind${n}.eq_level`), eqScale: ix(`grind${n}.eq_scale`), eqCount: ix(`grind${n}.eq_count`),
    eq: [1, 2, 3, 4].map((b) => ({ type: ix(`grind${n}.eq_b${b}_type`), freq: ix(`grind${n}.eq_b${b}_freq`), gain: ix(`grind${n}.eq_b${b}_gain`), q: ix(`grind${n}.eq_b${b}_q`) })),
    bellLink: ix(`grind${n}.bell_link`), bellCount: ix(`grind${n}.bell_count`),
    phOn: ix(`grind${n}.phaser_on`), phLevel: ix(`grind${n}.phaser_level`), phNotches: ix(`grind${n}.ph_notches`), phCenter: ix(`grind${n}.ph_center`),
    phSpread: ix(`grind${n}.ph_spread`), phAmount: ix(`grind${n}.ph_amount`), phRate: ix(`grind${n}.ph_rate`), phClock: ix(`grind${n}.ph_clock`),
    phFeedback: ix(`grind${n}.ph_feedback`), phStereo: ix(`grind${n}.ph_stereo`),
    bells: [1, 2, 3, 4].map((b) => ({ type: ix(`grind${n}.bell${b}_type`), freq: ix(`grind${n}.bell${b}_freq`), gain: ix(`grind${n}.bell${b}_gain`), q: ix(`grind${n}.bell${b}_q`), range: ix(`grind${n}.bell${b}_range`), dir: ix(`grind${n}.bell${b}_dir`), vrange: ix(`grind${n}.bell${b}_vrange`) })),
    dFreq: ix(`grind${n}.drive_freq`), dWidth: ix(`grind${n}.drive_width`), dTone: ix(`grind${n}.drive_tone`), dDyn: ix(`grind${n}.drive_dyn`), dAuto: ix(`grind${n}.drive_auto`),
  })),
};

