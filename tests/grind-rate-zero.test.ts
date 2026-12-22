// RUIN's moving filters at Rate 0 (owner's bug, 22 Dec): fully left = standing still on the band's own Freq, on HZ and
// RAND, not frozen wherever the movement happened to be (the top of the range on HZ, a random spot on RAND).
import { describe, expect, it } from 'vitest';
import { Synth } from '../src/engine/core/synth';
import { patchToArray, validatePatch } from '../src/schema';

const FS = 48000;
function liveAfter(patch: Record<string, unknown>, seconds = 0.5): number {
  const s = new Synth(FS);
  s.setParams(patchToArray(validatePatch(patch).patch), true);
  s.noteOn(48, 1);
  const L = new Float32Array(128), R = new Float32Array(128);
  for (let i = 0; i < (seconds * FS) / 128; i++) s.render(L, R, 0, 128);
  return s.liveGrind[0];
}
const base = {
  meta: { name: 't' }, 'grind.on': true, 'grind.key': false, 'amp_env.sustain': 1,
  'grind1.on': true, 'grind1.filter_on': true, 'grind1.range': 4, 'grind1.rate': 0,
};

describe('moving filter at Rate 0', () => {
  for (const clock of ['hz', 'random']) {
    it(`${clock}: BELLS sits on band 1's Freq`, () => {
      const f = liveAfter({ ...base, 'grind1.filter': 'bells', 'grind1.clock': clock, 'grind1.bell1_freq': 1000, 'grind1.bell1_range': 4, 'grind1.bell1_dir': 'left right' });
      expect(Math.abs(Math.log2(f / 1000))).toBeLessThan(0.01);
    });
    it(`${clock}: the other filters sit on Freq`, () => {
      const f = liveAfter({ ...base, 'grind1.filter': 'notch', 'grind1.clock': clock, 'grind1.freq': 700 });
      expect(Math.abs(Math.log2(f / 700))).toBeLessThan(0.01);
    });
  }
  it('near the edges too (the zone slid inside 20 Hz-20 kHz): exactly on Freq', () => {
    for (const [f, r] of [[15000, 4], [40, 6]]) {
      const b = liveAfter({ ...base, 'grind1.filter': 'bells', 'grind1.clock': 'hz', 'grind1.bell1_freq': f, 'grind1.bell1_range': r, 'grind1.bell1_dir': 'left right' });
      expect(Math.abs(Math.log2(b / f))).toBeLessThan(0.01);
      const o = liveAfter({ ...base, 'grind1.filter': 'notch', 'grind1.clock': 'random', 'grind1.freq': f, 'grind1.range': r });
      expect(Math.abs(Math.log2(o / Math.min(f, 12000)))).toBeLessThan(0.01);   // the other filters' Freq stops at 12 kHz
    }
  });
  it('a Rate above 0 still moves', () => {
    const a = liveAfter({ ...base, 'grind1.filter': 'notch', 'grind1.clock': 'hz', 'grind1.freq': 700, 'grind1.rate': 0.5 }, 0.3);
    const b = liveAfter({ ...base, 'grind1.filter': 'notch', 'grind1.clock': 'hz', 'grind1.freq': 700, 'grind1.rate': 0.5 }, 0.45);
    expect(Math.abs(Math.log2(a / b))).toBeGreaterThan(0.05);
  });
});
