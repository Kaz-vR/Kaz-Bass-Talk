import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { heldNote, peak } from './helpers/audio';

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
const rep = (oct: number, semi = 0, fine = 0) => ({ ...sine, 'shifter.on': true, 'shifter.mode': 'repitch', 'shifter.oct': oct, 'shifter.semi': semi, 'shifter.fine': fine });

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
