import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { heldNote, peak } from './helpers/audio';
import { Synth } from '../src/engine/core/synth';
import { patchToArray, validatePatch } from '../src/schema';
import { SYNC_BEATS } from '../src/engine/core/params';
import { getParam } from '../src/schema';

const FS = 48000;
function zc(x: Float32Array, from: number, to: number): number {
  let n = 0;
  for (let i = from + 1; i < to; i++) if (x[i - 1] < 0 && x[i] >= 0) n++;
  return n;
}
const sine = {
  meta: { name: 'sine' },
  'osc1.wave': 'sine', 'osc1.level': 1, 'sub.level': 0,
  'filter.cutoff': 20000, 'filter.keytrack': 0, 'filter.resonance': 0,
  'amp_env.attack': 1, 'amp_env.sustain': 1,
};
const rep = (oct: number, semi = 0, fine = 0) => ({ ...sine, 'shifter.on': true, 'shifter.mode': 'repitch', 'shifter.oct': oct, 'shifter.semi': semi, 'shifter.fine': fine, 'shifter.midi_link': false });

describe('pitch shifter, repitch mode', () => {
  it('plays an octave down, a fifth up and an octave up at the right pitches', () => {
    for (const [p, hz] of [[rep(-1), 220], [rep(0, 7), 440 * Math.pow(2, 7 / 12)], [rep(1), 880], [rep(0, -5), 440 * Math.pow(2, -5 / 12)]] as const) {
      const r = renderPatch(p, heldNote(69, 4), { seconds: 3 });
      const n = zc(r.left, FS, FS * 2);
      expect(Math.abs(n - hz)).toBeLessThan(hz * 0.01 + 2);
      expect(peak(r.left)).toBeGreaterThan(0.2);
    }
  });
  it('is silent-safe and level-true (no DC, no blow-up) down three octaves', () => {
    const r = renderPatch(rep(-3), heldNote(57, 4), { seconds: 3 });
    expect(peak(r.left)).toBeLessThan(2);
    expect(Number.isFinite(peak(r.left))).toBe(true);
  });
  it('grain mode is unchanged by the new switch (off = the plain sound)', () => {
    const a = renderPatch(sine, heldNote(69, 4), { seconds: 1 });
    const b = renderPatch({ ...sine, 'shifter.on': true, 'shifter.mix': 0, 'shifter.mode': 'grain' }, heldNote(69, 4), { seconds: 1 });
    expect(zc(a.left, 4000, 40000)).toBe(zc(b.left, 4000, 40000));
  });
});

describe('MIDI COMPENSATE (REPITCH)', () => {
  it('LINK plays the note you press: REPITCH -1 oct and -1 oct +3 sem still sound at the played pitch', () => {
    for (const [o, s] of [[-1, 0], [-1, 3], [1, -5]]) {
      const r = renderPatch({ ...rep(o, s), 'shifter.midi_link': true }, heldNote(69, 4), { seconds: 3 });
      expect(Math.abs(zc(r.left, FS, FS * 2) - 440)).toBeLessThan(440 * 0.01 + 2);
    }
  });
  it('new patches have LINK on; an old REPITCH patch loads with it off (its notes stay where they were)', () => {
    expect(validatePatch({ meta: { name: 'n' } }).patch['shifter.midi_link']).toBe(true);
    expect(validatePatch({ meta: { name: 'o' }, 'shifter.mode': 'repitch' }).patch['shifter.midi_link']).toBe(false);
  });
  it('by hand: OCT +1 SEM -2 moves every note, and only in REPITCH with PITCH on', () => {
    const hand = { ...rep(-1), 'shifter.midi_oct': 1, 'shifter.midi_semi': -2 };
    const r = renderPatch(hand, heldNote(69, 4), { seconds: 3 });
    expect(Math.abs(zc(r.left, FS, FS * 2) - 440 * Math.pow(2, -2 / 12))).toBeLessThan(10);
    const off = renderPatch({ ...hand, 'shifter.on': false }, heldNote(69, 4), { seconds: 3 });
    expect(Math.abs(zc(off.left, FS, FS * 2) - 440)).toBeLessThan(10);
  });
  it('a held key still lets go after the box changed (no stuck notes)', () => {
    const s = new Synth(FS);
    s.setParams(patchToArray(validatePatch({ ...rep(-1), 'shifter.midi_link': true, 'amp_env.release': 0.01 }).patch), true);
    s.noteOn(60, 1);
    s.setParams(patchToArray(validatePatch({ ...rep(-2), 'shifter.midi_link': true, 'amp_env.release': 0.01 }).patch), true);
    s.noteOff(60);
    expect(s.heldNotes).toBe(0);
  });
});

describe('LFO note values', () => {
  it('reach 1/128 with dotted and triplet, each with its right length', () => {
    const opts = getParam('lfo1.sync')!.options!;
    expect(opts.length).toBe(SYNC_BEATS.length);
    for (const v of ['1/1T', '1/2T', '1/32D', '1/32T', '1/64', '1/64D', '1/64T', '1/128', '1/128D', '1/128T']) expect(opts).toContain(v);
    opts.forEach((o, i) => {
      if (o === 'free') return;
      const [, a, b, t] = /^(\d+)\/(\d+)([DT]?)$/.exec(o)!;
      const beats = ((4 * Number(a)) / Number(b)) * (t === 'D' ? 1.5 : t === 'T' ? 2 / 3 : 1);
      expect(SYNC_BEATS[i]).toBeCloseTo(beats, 9);
    });
  });
  it('vibrato rate goes from 1 to 100 Hz', () => {
    const p = getParam('lfo1.vib_rate')!;
    expect([p.min, p.max]).toEqual([1, 100]);
  });
});
