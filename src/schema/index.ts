// Patch schema access, validation and conversion.
// Pure TypeScript: no browser or Node APIs, so it can run in the UI, the
// AudioWorklet, Node tests and (later) be ported to the plugin.

import schemaJson from '../../data/schema.json';

export type ParamType = 'float' | 'int' | 'enum' | 'bool';
export type Curve = 'linear' | 'log' | 'pow';

export interface ParamDef {
  id: string;
  label: string;
  type: ParamType;
  min?: number;
  max?: number;
  default: number | string | boolean;
  curve?: Curve;
  exponent?: number;
  unit?: string;
  options?: string[];
  group: string;
  describes: string;
}

export interface Schema {
  version: number;
  params: ParamDef[];
}

export type ParamValue = number | string | boolean;

export interface PatchMeta {
  name: string;
  description?: string;
  tags?: string[];
  features?: Record<string, number>;
  [key: string]: unknown;
}

/** A patch: flat `{ "<param id>": value }` plus `meta`. */
export interface Patch {
  meta: PatchMeta;
  [paramId: string]: ParamValue | PatchMeta;
}

export const schema: Schema = schemaJson as unknown as Schema;
export const params: readonly ParamDef[] = schema.params;
export const PARAM_COUNT = params.length;

const indexById = new Map<string, number>();
params.forEach((p, i) => indexById.set(p.id, i));

export function paramIndex(id: string): number {
  const i = indexById.get(id);
  if (i === undefined) throw new Error(`Unknown parameter: ${id}`);
  return i;
}

export function getParam(id: string): ParamDef | undefined {
  const i = indexById.get(id);
  return i === undefined ? undefined : params[i];
}

/** True for params whose change can't be smoothed (switches at a duck). */
export function isDiscrete(p: ParamDef): boolean {
  return p.type !== 'float';
}

export interface ValidationIssue {
  param: string;
  message: string;
}

export interface ValidationResult {
  patch: Patch;
  issues: ValidationIssue[];
}

function clampValue(p: ParamDef, raw: unknown, issues: ValidationIssue[]): ParamValue {
  switch (p.type) {
    case 'bool':
      if (typeof raw === 'boolean') return raw;
      if (raw === 0 || raw === 1) return raw === 1;
      issues.push({ param: p.id, message: `expected bool, got ${JSON.stringify(raw)}` });
      return p.default as boolean;
    case 'enum': {
      const opts = p.options!;
      if (typeof raw === 'string' && opts.includes(raw)) return raw;
      if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < opts.length) return opts[raw];
      issues.push({ param: p.id, message: `invalid option ${JSON.stringify(raw)}` });
      return p.default as string;
    }
    case 'int':
    case 'float': {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        issues.push({ param: p.id, message: `expected number, got ${JSON.stringify(raw)}` });
        return p.default as number;
      }
      let v = p.type === 'int' ? Math.round(raw) : raw;
      if (p.type === 'int' && v !== raw) issues.push({ param: p.id, message: `rounded ${raw} to ${v}` });
      if (v < p.min!) {
        issues.push({ param: p.id, message: `${raw} below min ${p.min}` });
        v = p.min!;
      } else if (v > p.max!) {
        issues.push({ param: p.id, message: `${raw} above max ${p.max}` });
        v = p.max!;
      }
      return v;
    }
  }
}

/**
 * Older patches had a pitch envelope of their own and a matrix Pitch that never reached the sub.
 * Now Pitch moves the whole note (sub included) and Osc A+B pitch only the oscillators, so their
 * Pitch rows become Osc A+B pitch. (The pitch envelope itself is not carried over: Env 3, which it
 * became, was replaced by the drop LFO shape; old presets are rebuilt with the bank.)
 */
function migratePitchEnv(src: Record<string, unknown>): Record<string, unknown> {
  if (!('pitch_env.amount' in src)) return src;
  const out: Record<string, unknown> = { ...src };
  for (let n = 1; n <= MOD_SLOT_COUNT; n++) if (out[`mod${n}.dest`] === 'pitch') out[`mod${n}.dest`] = 'osc_pitch';
  return out;
}

/**
 * RUIN keeps two OTTs: DRIVES and OUT (owner's call, 18 Dec; OTT FILTERS and OTT BOXES, and the short-lived second set, are gone
 * from the page). An older patch that used OTT FILTERS or OTT BOXES carries the larger of them over to DRIVES, and the rest are
 * set to 0, so no OTT plays that the page cannot show.
 */
function migrateOtts(src: Record<string, unknown>): Record<string, unknown> {
  const gone = ['grind.ott_filters', 'grind.ott_box', 'grind.ott2', 'grind.ott_drives2', 'grind.ott_filters2', 'grind.ott_box2'];
  if (!gone.some((k) => Number(src[k]) > 0)) return src;
  const out = { ...src };
  out['grind.ott_drives'] = Math.max(Number(src['grind.ott_drives']) || 0, Number(src['grind.ott_filters']) || 0, Number(src['grind.ott_box']) || 0);
  for (const k of gone) if (k in out || k === 'grind.ott_filters' || k === 'grind.ott_box') out[k] = 0;
  return out;
}

/**
 * The filter bands' CROSS direction (frequency and gain on one path) is gone (owner's call, 18 Dec: a band moves left right or
 * up down; two bands do the same job): an old patch's cross band loads as left right.
 */
function migrateCrossDir(src: Record<string, unknown>): Record<string, unknown> {
  let out: Record<string, unknown> | null = null;
  for (const k of Object.keys(src)) {
    if (src[k] === 'cross' && /^grind\d\.bell\d_dir$/.test(k)) (out ??= { ...src })[k] = 'left right';
  }
  return out ?? src;
}

/**
 * The hidden white noise (`noise.level`, a dial only under "All controls", into each note's filter) became the
 * Noise box's plain white noise (owner's call, 15 Dec: one noise, per note, on the OSC page, as in Serum): mono
 * (Density 0), full range (Tone 1), through the note's filter (N), at the same loudness. A patch that already
 * uses the Noise box keeps whichever of the two is louder (the box plays one type; every type is trimmed to the
 * same loudness, so the levels compare directly).
 */
const NOISE_TO_BOX = 0.5 / Math.sqrt(3) / (0.5 * Math.sqrt(1 / 6) * Math.pow(10, 1.6 / 20) * 0.5 / (0.55 * 0.5 * 1.6));
function migrateNoise(src: Record<string, unknown>): Record<string, unknown> {
  const v = Number(src['noise.level']);
  if (!(v > 0)) return src;
  const out: Record<string, unknown> = { ...src, 'noise.level': 0 };
  const level = Math.min(1, Math.sqrt(Math.min(1, v) * NOISE_TO_BOX));
  if (Number(src['texture.level'] ?? 0) >= level) return out;
  Object.assign(out, {
    'texture.type': 'white noise', 'texture.level': level, 'texture.tone': 1, 'texture.density': 0,
    'texture.octave': 0, 'texture.key': false, 'texture.pan': 0, 'texture.direct': false, 'texture.filter_type': 'off',
    'filter.route_n': true, 'grind.noise_thru': false,
  });
  return out;
}

/**
 * Older patches gave breath its own dials (chiff, decay, tone, level) and played it inside each
 * voice; now it is one of the Noise strip's beds with the strip's own dials (Level, Tone, Tail).
 */
function migrateBreath(src: Record<string, unknown>): Record<string, unknown> {
  if (!('breath.level' in src) && !('breath.chiff' in src)) return src;
  const out: Record<string, unknown> = { ...src };
  if (src['texture.type'] === 'breath') {
    // The old breath was a chiff (a puff at the attack) plus a sustained level. Now the puff is
    // air hit and a sustained breath is the air bed, so each sound gets the one it leaned on:
    // brass, bowed strings and plucked keys their attack puff; choirs, flutes and pads their air.
    const level = Number(src['breath.level']) || 0, chiff = Number(src['breath.chiff']) || 0;
    const decay = Number(src['breath.decay']) || 120;
    if (chiff >= level) {
      out['texture.type'] = 'air hit';
      out['texture.level'] = Math.max(0.15, Math.min(0.7, chiff * 1.2));
      out['texture.tail'] = Math.max(150, Math.min(900, decay * 3));
    } else {
      out['texture.type'] = 'air';
      out['texture.level'] = Math.max(0.08, Math.min(0.6, level * 1.3));
    }
    if ('breath.tone' in src) out['texture.tone'] = src['breath.tone'];
  }
  return out;
}

/**
 * Older patches had a Freeverb-style reverb with Size and Tone; the reverb is now a vintage
 * digital one with a type, Decay (seconds) and Pre-delay. Size picks the type and the decay.
 */
function migrateAttackCurve(src: Record<string, unknown>): Record<string, unknown> {
  if (!('amp_env.attack_curve' in src) || 'amp_env.attack_bend' in src) return src;
  // the old attack shape (0 analog .. 1 reverse swell) as the attack's bend
  return { ...src, 'amp_env.attack_bend': 0.15 - 0.75 * Math.max(0, Math.min(1, Number(src['amp_env.attack_curve']) || 0)) };
}

/**
 * The noise strip lost hum and machine (owner's call: no tonal beds; they load as rumble) and wind
 * (it loads as air); breath is now air's hit ("air hit"). Its Character dial became Density (same
 * place, 0.5 still each type's classic sound).
 */
/** The old three-knob EQ (low / mid at a frequency / high gains) as the four-band EQ: the same shelves and bell. */
/**
 * RUIN's band types: the EQ's bands before they got the moving filter's types (16 Dec: a high-pass and a low-pass
 * were 12 dB cuts), and the band names (17 Dec: the old "band" and "band 6" are band 12, "band 24" band 48; "band 12" stays band 12),
 * on the filter's and the EQ's bands.
 */
function migrateRuinEqTypes(src: Record<string, unknown>): Record<string, unknown> {
  let out = src;
  for (const [k, v] of Object.entries(src)) {
    const to = /^grind\d\.eq_b\d_type$/.test(k) && v === 'high pass' ? 'low cut 12' : /^grind\d\.eq_b\d_type$/.test(k) && v === 'low pass' ? 'high cut 12'
      : /^grind\d\.(eq_b|bell)\d_type$/.test(k) && (v === 'band' || v === 'band 6') ? 'band 12'
      : /^grind\d\.(eq_b|bell)\d_type$/.test(k) && v === 'band 24' ? 'band 48' : null;
    if (!to) continue;
    if (out === src) out = { ...src };
    out[k] = to;
  }
  return out;
}

function migrateEq(src: Record<string, unknown>): Record<string, unknown> {
  const old = ['eq.low_gain', 'eq.mid_gain', 'eq.mid_freq', 'eq.high_gain'];
  if (!old.some((k) => k in src)) return src;
  const out: Record<string, unknown> = { ...src };
  if (!('eq.b1_gain' in src)) {
    if (typeof src['eq.low_gain'] === 'number') out['eq.b1_gain'] = src['eq.low_gain'];
    if (typeof src['eq.mid_gain'] === 'number') out['eq.b2_gain'] = src['eq.mid_gain'];
    if (typeof src['eq.mid_freq'] === 'number') out['eq.b2_freq'] = src['eq.mid_freq'];
    if (typeof src['eq.high_gain'] === 'number') out['eq.b4_gain'] = src['eq.high_gain'];
    out['eq.b1_freq'] = 100;
    out['eq.b4_freq'] = 5000;
  }
  for (const k of old) delete out[k];
  return out;
}

/** GRIND before it lost its beat movement and formant filter (beat became note on the tempo, formant a peak) and before HZ / SYNC became a three-way clock. */
/**
 * The mod matrix: 9 rows, all the preset's own (owner's call). RUIN'S LFO, the built-in life rows 6-9
 * (HUMAN PITCH / SWELL / TONE / GRIT), was removed: barely audible to a user, where RUIN, Wow and Drift
 * are dials you turn up and hear; a preset's life comes from its own LFOs (HUMANIZE).
 */
export const PATCH_ROWS = 9;
/** A patch from the RUIN'S LFO days: rows 6-9 were those fixed rows, not the preset's own. */
const OLD_RUIN_DESTS = ['osc_pitch', 'amp', 'filter_cutoff', 'drive'];
const hadRuinRows = (src: Record<string, unknown>) =>
  OLD_RUIN_DESTS.every((d, i) => src[`mod${6 + i}.dest`] === d) && /^lfo\d$/.test(String(src['mod6.source']));
/** The first version of RUIN'S LFO (five rows, one LFO each, rows 6-10). */
const isOldRuinPatch = (src: Record<string, unknown>) => src['mod6.dest'] === 'osc_pitch' && src['mod10.dest'] === 'drive';

/**
 * The matrix's working rows move up into its 9 (rows aimed at sources or destinations the matrix no
 * longer offers are dropped first). The old RUIN'S LFO rows are left behind; the LFOs only they used
 * load switched off (switchOffUnused).
 */
function migrateMatrix(src: Record<string, unknown>): Record<string, unknown> {
  const srcOpts = params.find((p) => p.id === 'mod1.source')!.options!;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) if (!/^mod\d+\./.test(k)) out[k] = v;
  // the LFO page (owner's call): every slot stays where it is (slot n is LFO n's), only unusable rows are left out
  const last = hadRuinRows(src) || isOldRuinPatch(src) ? 5 : PATCH_ROWS;
  for (let i = 1; i <= last; i++) {
    const n = i;
    const s = src[`mod${i}.source`], a = Number(src[`mod${i}.amount`]);
    let d = src[`mod${i}.dest`];
    if (d === 'osc1_wt_pos') d = 'osc1_pw';
    else if (d === 'osc2_wt_pos') d = 'osc2_pw';
    else if (d === 'breath_level') d = 'texture_level';
    if (typeof s !== 'string' || s === 'none' || !srcOpts.includes(s) || typeof d !== 'string' || d === 'none' || !isMatrixDest(d)) continue;
    out[`mod${n}.source`] = s;
    out[`mod${n}.dest`] = d;
    out[`mod${n}.amount`] = Number.isFinite(a) ? a : 0;
    out[`mod${n}.on`] = src[`mod${i}.on`] ?? true;
  }
  return out;
}

/** The FX distortion became DRIVE (RUIN's drive, owner's call): its old types as the new ones closest to them. */
const OLD_DIST_TYPE: Record<string, string> = { soft: 'tape saturation', hard: 'soft clipper', fold: 'amp simulation' };

/** RUIN's old drive types, as the new ones closest to them. */
const OLD_GRIND_DRIVE: Record<string, string> = { soft: 'soft clipper', hard: 'soft clipper', fold: 'amp simulation' };

/** RUIN's filters (owner's call): Res became Width (turned round: up = wider), V Range became Depth (how deep the
 * notch / how tall the peak; old patches keep the whole filter, Depth 1); the resonance no longer moves. */
function migrateGrindWidth(src: Record<string, unknown>): Record<string, unknown> {
  if (![1, 2, 3, 4].some((n) => `grind${n}.res` in src || `grind${n}.vrange` in src)) return src;
  const out = { ...src };
  for (let n = 1; n <= 4; n++) {
    const res = out[`grind${n}.res`];
    if (typeof res === 'number' && !(`grind${n}.width` in out)) out[`grind${n}.width`] = Math.round((1 - res) * 1000) / 1000;
    if (`grind${n}.vrange` in out && !(`grind${n}.depth` in out)) out[`grind${n}.depth`] = 1;
    delete out[`grind${n}.res`];
    delete out[`grind${n}.vrange`];
  }
  return out;
}

/** RUIN's boxes (owner's call: free order): a patch from before them gets the old fixed order, F1 D1 F2 D2 …, with
 * only the parts that were on, packed to the left; a patch with RUIN switched off starts empty. */
function migrateGrindSlots(src: Record<string, unknown>): Record<string, unknown> {
  if ('grind.slot1' in src) return src;
  const out = { ...src };
  const slots: string[] = [];
  if (out['grind.on'] === true) {
    for (let n = 1; n <= 4; n++) {
      if (out[`grind${n}.on`] === false) continue;
      if (out[`grind${n}.filter_on`] !== false) slots.push(`filter ${n}`);
      if (out[`grind${n}.drive_on`] !== false) slots.push(`drive ${n}`);
    }
  }
  for (let k = 1; k <= 8; k++) out[`grind.slot${k}`] = slots[k - 1] ?? 'empty';
  return out;
}

function migrateGrind(src: Record<string, unknown>): Record<string, unknown> {
  const N = [1, 2, 3, 4, 5, 6, 7, 8];
  if (!N.some((n) => `grind${n}.move` in src || src[`grind${n}.filter`] === 'formant' || `grind${n}.sync` in src || String(src[`grind${n}.drive_type`]) in OLD_GRIND_DRIVE)) return src;
  const out: Record<string, unknown> = { ...src };
  for (const n of N) {
    const dt = String(out[`grind${n}.drive_type`]);
    if (dt in OLD_GRIND_DRIVE) out[`grind${n}.drive_type`] = OLD_GRIND_DRIVE[dt];
    // the old beat movement: a swing on the bar
    if (out[`grind${n}.move`] === 'beat') out[`grind${n}.clock`] = 'sync';
    if (out[`grind${n}.sync`] === true) out[`grind${n}.clock`] = 'sync';
    delete out[`grind${n}.sync`];
    // the move switch is gone (owner's call): HZ and SYNC swing, RANDOM wanders; an old wander on HZ or SYNC
    // was random already, so it loads as RANDOM (the move then defaulted to wander when a patch left it out)
    if (`grind${n}.move` in out) {
      if (out[`grind${n}.move`] === 'wander') out[`grind${n}.clock`] = 'random';
      delete out[`grind${n}.move`];
    }
    if (out[`grind${n}.filter`] === 'formant') out[`grind${n}.filter`] = 'peak';
  }
  return out;
}

/** The drive types rebuilt (owner's call, 27 Nov): the old names onto the new ones (diode → distortion, starved → fuzz). */
const DRIVE_RENAMED: Record<string, string> = {"tape": "tape saturation", "tube": "triode tube saturation", "amp": "amp simulation", "soft clip": "soft clipper", "hard clip": "hard clipper", "wavefold": "wavefolder", "rectify": "rectifier", "downsample": "downsampler", "diode": "distortion", "starved": "fuzz"};
/** The cut wavetables (owner's call, 27 Nov) onto the closest kept wave. */
const WAVE_RENAMED: Record<string, string> = {"fold": "growl", "crush": "gritty", "formant scan": "vowel", "harmonic": "wavetable", "spectral": "scream"};
function migrateWaves(src: Record<string, unknown>): Record<string, unknown> {
  if (!['osc1.wave', 'osc2.wave'].some((id) => String(src[id]) in WAVE_RENAMED)) return src;
  const out: Record<string, unknown> = { ...src };
  for (const id of ['osc1.wave', 'osc2.wave']) if (String(src[id]) in WAVE_RENAMED) out[id] = WAVE_RENAMED[String(src[id])];
  return out;
}

function migrateDriveTypes(src: Record<string, unknown>): Record<string, unknown> {
  const ids = ['dist.type', ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `grind${n}.drive_type`)];
  if (!ids.some((id) => String(src[id]) in DRIVE_RENAMED)) return src;
  const out: Record<string, unknown> = { ...src };
  for (const id of ids) if (String(src[id]) in DRIVE_RENAMED) out[id] = DRIVE_RENAMED[String(src[id])];
  return out;
}

function migrateTexture(src: Record<string, unknown>): Record<string, unknown> {
  const t = src['texture.type'];
  const renamed: Record<string, string> = { hum: 'rumble', machine: 'rumble', wind: 'air', breath: 'air hit' };
  if (!(String(t) in renamed) && !('texture.character' in src)) return src;
  const out: Record<string, unknown> = { ...src };
  if (String(t) in renamed) out['texture.type'] = renamed[String(t)];
  if ('texture.character' in src && !('texture.density' in src)) out['texture.density'] = src['texture.character'];
  return out;
}

function migrateReverb(src: Record<string, unknown>): Record<string, unknown> {
  if (!('reverb.size' in src) || 'reverb.decay' in src) return src;
  const out: Record<string, unknown> = { ...src };
  const size = Math.max(0, Math.min(1, Number(src['reverb.size']) || 0));
  out['reverb.decay'] = 0.5 * Math.pow(16, size);
  out['reverb.type'] = size >= 0.85 ? 'cathedral' : size >= 0.55 ? 'hall' : size >= 0.3 ? 'plate' : 'room';
  return out;
}

/**
 * The custom LFO's one target, Depth and the cutoff / volume lamps became up to three targets with their own signed
 * depth (owner's call): its own filter (FILTER), its own gate (VOLUME) and the old target, each at the old Depth.
 */
function migrateWobTargets(src: Record<string, unknown>): Record<string, unknown> {
  if ('wobble.amt1' in src || !('wobble.depth' in src)) return src;
  // (switched off, as on every shipped preset: empty)
  const depth = src['wobble.on'] === true ? Number(src['wobble.depth']) || 0 : 0;
  const rows: string[] = [];
  if (depth > 0 && src['wobble.cutoff'] === true) rows.push('lfo_filter');
  if (depth > 0 && src['wobble.volume'] === true) rows.push('amp');
  if (depth > 0 && typeof src['wobble.dest'] === 'string' && src['wobble.dest'] !== 'none') rows.push(src['wobble.dest'] as string);
  const out = { ...src };
  ['wobble.dest', 'wobble.dest2', 'wobble.dest3'].forEach((id, t) => {
    out[id] = rows[t] ?? 'none';
    out[`wobble.amt${t + 1}`] = rows[t] ? depth : 0;
  });
  return out;
}

/**
 * Each custom LFO target follows its own line now (owner's call): y = 0.5 + depth x (v - 0.5) + offset / 2. Before it
 * a target swung from where its Offset (`wobble.off1-3`, +1 when missing) put it: a matrix target by (v - (1 - o) / 2) x
 * depth, its own filter and gate closing by depth x (1 - v) + (1 - o) / 2 x (1 - depth). The same sound in the new
 * terms: on a matrix target offset = depth x o, on the filter and gate offset = o x (1 - |depth|).
 */
function migrateWobOffsets(src: Record<string, unknown>): Record<string, unknown> {
  if (!('wobble.amt1' in src) || 'wobble.offset1' in src) return src;
  const out = { ...src };
  for (const n of [1, 2, 3]) {
    const a = Number(src[`wobble.amt${n}`]) || 0, o = `wobble.off${n}` in src ? Number(src[`wobble.off${n}`]) || 0 : 1;
    const own = src[n === 1 ? 'wobble.dest' : `wobble.dest${n}`] === 'lfo_filter' || src[n === 1 ? 'wobble.dest' : `wobble.dest${n}`] === 'amp';
    out[`wobble.offset${n}`] = a === 0 ? 0 : own ? o * (1 - Math.abs(a)) : a * o;
  }
  return out;
}

/**
 * Validate any patch-like object against the schema. Missing params get
 * defaults; out-of-range values are clamped; unknown keys are dropped.
 * Always returns a complete, safe patch plus a list of what was fixed.
 */
export function validatePatch(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  const src = migrateOtts(migrateCrossDir(migrateNoise(migrateWaves(migrateDriveTypes(migrateWobOffsets(migrateWobTargets(migrateMatrix(migrateEq(migrateRuinEqTypes(migrateGrindSlots(migrateGrindWidth(migrateGrind(migrateTexture(migrateAttackCurve(migrateReverb(migrateBreath(migratePitchEnv((input && typeof input === 'object' ? input : {}) as Record<string, unknown>))))))))))))))))));
  const rawMeta = src.meta && typeof src.meta === 'object' ? (src.meta as PatchMeta) : undefined;
  const meta: PatchMeta = { ...(rawMeta ?? {}), name: typeof rawMeta?.name === 'string' ? rawMeta.name : 'Untitled' };
  if (!rawMeta) issues.push({ param: 'meta', message: 'missing meta' });

  const patch: Patch = { meta };
  // MIDI COMPENSATE's LINK (owner's call, 22 Dec) is on in new patches, but a patch saved before it keeps its notes
  // where they were (its REPITCH would otherwise suddenly play in another octave)
  if (src['shifter.mode'] === 'repitch' && !('shifter.midi_link' in src)) patch['shifter.midi_link'] = false;
  for (const p of params) {
    if (p.id === 'shifter.midi_link' && p.id in patch) continue;
    // Older patches had one shared FX low cut: each effect takes it as its own.
    const old = p.id.endsWith('.lowcut') && !(p.id in src) && 'fx.lowcut' in src ? 'fx.lowcut' : p.id;
    // The wobble's one target became two lamps: volume alone, otherwise cutoff.
    if ((p.id === 'wobble.cutoff' || p.id === 'wobble.volume') && !(p.id in src) && 'wobble.target' in src) {
      const vol = src['wobble.target'] === 'volume';
      patch[p.id] = p.id === 'wobble.volume' ? vol : !vol;
      continue;
    }
    // The trance gate's slot became the triangle (owner's call).
    if (p.id === 'wobble.shape' && src[old] === 'trance gate') {
      patch[p.id] = 'triangle';
      continue;
    }
    if (p.id === 'dist.type' && typeof src[old] === 'string' && (src[old] as string) in OLD_DIST_TYPE) {
      patch[p.id] = OLD_DIST_TYPE[src[old] as string];
      continue;
    }
    // The shepard wave was removed (owner's call): it loads as a sine.
    if (/^osc[12]\.wave$/.test(p.id) && src[old] === 'shepard') {
      patch[p.id] = 'sine';
      continue;
    }
    // The matrix only reaches MATRIX_DESTS (owner's call); a row aimed elsewhere loads empty, except the
    // wavetable position (now part of Shape) and breath level (now Noise level).
    if (/^mod\d+\.dest$/.test(p.id) && typeof src[old] === 'string' && !isMatrixDest(src[old] as string)) {
      const v = src[old] as string;
      patch[p.id] = v === 'osc1_wt_pos' ? 'osc1_pw' : v === 'osc2_wt_pos' ? 'osc2_pw' : v === 'breath_level' ? 'texture_level' : 'none';
      continue;
    }
    patch[p.id] = old in src ? clampValue(p, src[old], issues) : (p.default as ParamValue);
  }
  for (const key of Object.keys(src)) {
    if (key !== 'meta' && key !== 'fx.lowcut' && key !== 'wobble.target' && key !== 'wobble.highcut' && key !== 'reverb.size' && key !== 'amp_env.attack_curve' && key !== 'texture.character' && key !== 'reverb.tone' && !key.startsWith('pitch_env.') && !key.startsWith('breath.') && !indexById.has(key)) issues.push({ param: key, message: 'unknown parameter (dropped)' });
  }
  // the LFO page (owner's call): slot n belongs to LFO n (its target and Depth), so the slots are never re-sorted;
  // a slot 1-4 fed by another LFO is moved to that LFO's own slot
  ownLfoSlots(patch);
  return { patch, issues };
}

/** Slot n (1-4) is LFO n's: a route from LFO n in another slot moves into slot n (swapped with what was there). */
export function ownLfoSlots(patch: Patch): void {
  const get = (n: number) => ({ src: patch[`mod${n}.source`], dest: patch[`mod${n}.dest`], amt: patch[`mod${n}.amount`], on: patch[`mod${n}.on`] });
  const put = (n: number, v: ReturnType<typeof get>) => { patch[`mod${n}.source`] = v.src; patch[`mod${n}.dest`] = v.dest; patch[`mod${n}.amount`] = v.amt; patch[`mod${n}.on`] = v.on; };
  for (let n = 1; n <= 4; n++) {
    if (patch[`mod${n}.source`] === `lfo${n}`) continue;
    for (let k = 1; k <= PATCH_ROWS; k++) {
      if (k === n || patch[`mod${k}.source`] !== `lfo${n}`) continue;
      const a = get(n), b = get(k);
      put(n, b);
      put(k, a);
      break;
    }
  }
}

/** The matrix sources with an on / off switch of their own. */
const SWITCHED_SOURCES = ['lfo1', 'lfo2', 'lfo3', 'lfo4', 'lfo5', 'lfo6'];

/**
 * Switch off the LFOs (and the filter envelope) no matrix row uses (owner's call: a preset shows only what it
 * uses). The sound is unchanged: an unused source does nothing. Run when a preset or roll loads.
 */
/**
 * A custom LFO a preset does not use (no target with an amount) stays as the synth opens with it (owner's call, 16 Dec):
 * its shape, points, rate and settings back to their defaults, so picking a preset never leaves a stale or flat
 * drawing in the editor. A preset that does use one (the wobble basses) keeps its own.
 */
export function defaultUnusedLfos(patch: Patch): void {
  let d: Patch | null = null;
  for (const w of ['wobble', 'wobble2', 'wobble3', 'wobble4']) {
    const used = [1, 2, 3, 4].some((n) => {
      const dest = patch[n === 1 ? `${w}.dest` : `${w}.dest${n}`];
      return typeof dest === 'string' && dest !== 'none' && Number(patch[`${w}.amt${n}`] ?? 0) !== 0;
    });
    if (used) continue;
    d ??= defaultPatch();
    for (const k of Object.keys(d)) if (k.startsWith(`${w}.`)) patch[k] = d[k];
  }
}

export function switchOffUnused(patch: Patch): void {
  // the four custom LFOs and LFO 1-4 always start on (owner's call): with their targets on None they look on and
  // move nothing
  for (const w of ['wobble', 'wobble2', 'wobble3', 'wobble4']) patch[`${w}.on`] = true;
  for (const src of SWITCHED_SOURCES) {
    if (/^lfo[1-4]$/.test(src)) {
      patch[`${src}.on`] = true;
      continue;
    }
    let used = false;
    for (let n = 1; n <= MOD_SLOT_COUNT && !used; n++) {
      used = patch[`mod${n}.source`] === src && patch[`mod${n}.dest`] !== 'none' && Number(patch[`mod${n}.amount`]) !== 0 && patch[`mod${n}.on`] !== false;
    }
    if (!used) patch[`${src}.on`] = false;
  }
  // the filter envelope: used when it sweeps the cutoff or a matrix row uses it
  let fenv = Number(patch['filter.env_amount']) !== 0;
  for (let n = 1; n <= MOD_SLOT_COUNT && !fenv; n++) {
    fenv = patch[`mod${n}.source`] === 'mod_env' && patch[`mod${n}.dest`] !== 'none' && Number(patch[`mod${n}.amount`]) !== 0 && patch[`mod${n}.on`] !== false;
  }
  if (!fenv) patch['mod_env.on'] = false;
}

/** Matrix sources in reading order (rows and the source menu): the envelopes, the LFOs, what the player does. */
export const SRC_ORDER = ['mod_env', 'amp_env', 'lfo1', 'lfo2', 'lfo3', 'lfo4', 'lfo5', 'lfo6', 'velocity', 'modwheel', 'keytrack'];
/** Destinations in signal order: pitch, shape and detune, levels, filter, distortion. */
export const DEST_ORDER = ['pitch', 'osc_pitch', 'osc1_pitch', 'osc2_pitch', 'sub_pitch', 'noise_pitch', 'vibrato_depth',
  'pan', 'pan_ab', 'pan_a', 'pan_b', 'pan_sub', 'osc12_shape', 'osc1_pw', 'osc2_pw',
  'unison_detune', 'osc1_detune', 'osc2_detune', 'amp', 'osc1_level', 'osc2_level', 'sub_level', 'texture_level', 'drive', 'filter_cutoff', 'filter_resonance', 'filter_vowel',
  'dist_drive', 'dist_mix', 'dist_tone', 'osc12_level',
  'lfo_filter', 'lfo_filter_ab', 'lfo_filter_a', 'lfo_filter_b', 'lfo_filter_sub', 'lfo_filter_noise',
  'ruin_drives', 'ruin_drive1', 'ruin_drive2', 'ruin_drive3', 'ruin_drive4', 'ruin_drive5', 'ruin_drive6', 'ruin_drive7', 'ruin_drive8'];
/**
 * The destinations the mod matrix offers (owner's call, the LORN essentials). The engine keeps the others
 * internally (the mod wheel's moves use them), but no matrix row reaches them.
 */
export const MATRIX_DESTS = ['none', ...DEST_ORDER];
/**
 * A target LFO 1-4 may keep: one of the matrix's own, or a dial ('p:<param id>', the crosshair's targets and FM in
 * the SHAPE column). Before 17 Dec loading or saving a sound wiped every dial target from LFO 1-4.
 */
const DIAL_DESTS = new Set((params.find((q) => q.id === 'mod1.dest')?.options ?? []).filter((o) => o.startsWith('p:')));
export const isMatrixDest = (d: string): boolean => MATRIX_DESTS.includes(d) || DIAL_DESTS.has(d);
const MOD_SLOT_COUNT = 9;

/**
 * Put the 9 mod-matrix slots in reading order: the envelopes first, then LFO 1-6,
 * velocity / wheel / keytrack; the same source's rows together, in
 * signal order of their destinations; empty slots last. The slots are summed, so the sound is
 * unchanged. Runs on every patch that is loaded (presets, rolls, saved sounds).
 */
export function sortModSlots(patch: Patch): void {
  const rank = (list: string[], v: string) => {
    const i = list.indexOf(v);
    return i < 0 ? list.length : i;
  };
  const slots = Array.from({ length: PATCH_ROWS }, (_, i) => {
    const n = i + 1;
    return { src: patch[`mod${n}.source`], dest: patch[`mod${n}.dest`], amt: patch[`mod${n}.amount`], on: patch[`mod${n}.on`] ?? true, i };
  });
  const used = (s: (typeof slots)[number]) => s.src !== 'none' && s.dest !== 'none' && s.amt !== 0;
  slots.sort((a, b) =>
    Number(used(b)) - Number(used(a)) ||
    (used(a) ? rank(SRC_ORDER, String(a.src)) - rank(SRC_ORDER, String(b.src)) || rank(DEST_ORDER, String(a.dest)) - rank(DEST_ORDER, String(b.dest)) : 0) ||
    a.i - b.i);
  slots.forEach((s, i) => {
    const n = i + 1;
    patch[`mod${n}.source`] = s.src;
    patch[`mod${n}.dest`] = s.dest;
    patch[`mod${n}.amount`] = s.amt;
    patch[`mod${n}.on`] = s.on;
  });
}

export function defaultPatch(name = 'Init'): Patch {
  return validatePatch({ meta: { name } }).patch;
}

/** Numeric engine value for one param: enums → option index, bools → 0/1. */
export function toEngineValue(p: ParamDef, v: ParamValue): number {
  if (p.type === 'enum') return Math.max(0, p.options!.indexOf(v as string));
  if (p.type === 'bool') return v ? 1 : 0;
  return v as number;
}

/** Flatten a (validated) patch into a Float64Array in schema order for the engine. */
export function patchToArray(patch: Patch, out = new Float64Array(PARAM_COUNT)): Float64Array {
  for (let i = 0; i < params.length; i++) {
    const p = params[i];
    out[i] = toEngineValue(p, (patch[p.id] ?? p.default) as ParamValue);
  }
  return out;
}

/** Map a param value to 0..1 knob position, honouring its curve. */
export function toNormalized(p: ParamDef, v: number): number {
  if (p.type === 'enum') return p.options!.length > 1 ? v / (p.options!.length - 1) : 0;
  if (p.type === 'bool') return v ? 1 : 0;
  const min = p.min!, max = p.max!;
  const t = Math.min(1, Math.max(0, (v - min) / (max - min)));
  if (p.curve === 'log') return Math.log(v / min) / Math.log(max / min);
  if (p.curve === 'pow') return Math.pow(t, 1 / (p.exponent ?? 3));
  return t;
}

/** Inverse of toNormalized. */
export function fromNormalized(p: ParamDef, n: number): number {
  const t = Math.min(1, Math.max(0, n));
  if (p.type === 'enum') return Math.round(t * (p.options!.length - 1));
  if (p.type === 'bool') return t >= 0.5 ? 1 : 0;
  const min = p.min!, max = p.max!;
  let v: number;
  if (p.curve === 'log') v = min * Math.pow(max / min, t);
  else if (p.curve === 'pow') v = min + (max - min) * Math.pow(t, p.exponent ?? 3);
  else v = min + (max - min) * t;
  return p.type === 'int' ? Math.round(v) : v;
}
