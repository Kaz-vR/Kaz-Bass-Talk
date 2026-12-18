import { describe, it, expect } from 'vitest';
import { EqBands, BT_HNOTCH, BT_HBAND, BT_NOTCH, BT_BAND48 } from '../src/engine/core/grind';

const fs = 96000;
/** Peak level (dB) of a sine at f through one band of the given type at 1 kHz. */
function level(t: number, gain: number, q: number, f: number): number {
  const e = new EqBands();
  e.on[0] = 1;
  e.set(0, t, 1000, gain, q, fs, 1);
  e.step();
  e.gStep.fill(0);
  let pk = 0;
  for (let i = 0; i < 40000; i++) {
    const y = e.process(Math.sin((2 * Math.PI * f * i) / fs), 0);
    if (i > 20000) pk = Math.max(pk, Math.abs(y));
  }
  return 20 * Math.log10(pk + 1e-9);
}

describe('hyper notch and hyper band (Gain is the lift)', () => {
  it('hyper notch keeps the gap and lifts both sides above 0 dB', () => {
    expect(level(BT_HNOTCH, 12, 1.5, 1000)).toBeLessThan(-40);
    expect(level(BT_HNOTCH, 12, 1.5, 500)).toBeGreaterThan(5);
    expect(level(BT_HNOTCH, 12, 1.5, 2000)).toBeGreaterThan(5);
    expect(level(BT_NOTCH, 0, 1.5, 500)).toBeLessThan(0);
  });
  it('hyper notch at 0 dB Gain is the plain notch', () => {
    expect(Math.abs(level(BT_HNOTCH, 0, 1.5, 500) - level(BT_NOTCH, 0, 1.5, 500))).toBeLessThan(0.3);
  });
  it('hyper band lifts the band by Gain', () => {
    expect(level(BT_HBAND, 12, 1.5, 1000) - level(BT_BAND48, 0, 1.5, 1000)).toBeGreaterThan(11.5);
    expect(level(BT_HBAND, 12, 1.5, 1000) - level(BT_BAND48, 0, 1.5, 1000)).toBeLessThan(12.5);
  });
});
