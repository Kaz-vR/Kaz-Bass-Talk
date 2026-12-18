import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { defaultPatch } from '../src/schema';
import { heldNote, rms } from './helpers/audio';

// owner's bug, 18 Dec: a low shelf moving up and down on a held C2 sine put lines at
// 3 kHz, 6 kHz ... ± the note into a silent top (its mix stepped every 16 samples).
// A filter that only touches the lows must leave the highs as empty as no filter at all.
function top(filterOn: boolean): number {
  const p = {
    ...defaultPatch('zip'), 'osc1.wave': 'sine', 'sub.level': 0, 'voice.analog': 0,
    'grind.on': true, 'grind.mix': 1, 'grind.ott': 0, 'grind.slot1': 'filter 1',
    'grind1.on': true, 'grind1.filter_on': filterOn, 'grind1.drive_on': false, 'grind1.mix': 1,
    'grind1.filter': 'bells', 'grind1.bell_count': 1, 'grind1.clock': 'random', 'grind1.rate': 0.565, 'grind1.depth': 1,
    'grind1.bell1_type': 'low shelf', 'grind1.bell1_freq': 441, 'grind1.bell1_gain': 0.6, 'grind1.bell1_q': 0.71,
    'grind1.bell1_dir': 'up down', 'grind1.bell1_vrange': 36,
  } as never;
  const x = renderPatch(p, heldNote(36, 4), { seconds: 2 }).left;
  // two second differences: the 65 Hz note drops ~80 dB, 3 kHz only ~16 dB
  let y = Float32Array.from(x);
  for (let pass = 0; pass < 2; pass++) {
    const z = new Float32Array(y.length);
    for (let i = 2; i < y.length; i++) z[i] = y[i] - 2 * y[i - 1] + y[i - 2];
    y = z;
  }
  return rms(y, 4800) / Math.max(1e-12, rms(x, 4800));
}

describe('moving shelf', () => {
  it('adds nothing to the silent top', () => {
    const off = top(false), on = top(true);
    expect(20 * Math.log10(on / Math.max(off, 1e-12))).toBeLessThan(12);
  }, 60000);
});
