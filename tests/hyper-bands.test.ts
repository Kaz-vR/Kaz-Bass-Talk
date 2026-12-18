import { describe, it, expect } from 'vitest';
import { EqBands, BT_HNOTCH, BT_HBAND, BT_NOTCH48, BT_BAND48, notchGap } from '../src/engine/core/grind';

const fs = 96000;
/** Peak level (dB) of a sine at f through one band of the given type at 1 kHz. */
function level(t: number, gain: number, q: number, f: number): number {
  const e = new EqBands();
  e.on[0] = 1;
  e.set(0, t, 1000, gain, q, fs, 1);
  e.step();
  e.gStep.fill(0);
  e.g2Step.fill(0);
  let pk = 0;
  for (let i = 0; i < 60000; i++) {
    const y = e.process(Math.sin((2 * Math.PI * f * i) / fs), 0);
    if (i > 40000) pk = Math.max(pk, Math.abs(y));
  }
  return 20 * Math.log10(pk + 1e-9);
}

describe('notch 48 and hyper notch 48: a steep gap, Q sets its width', () => {
  it('the gap runs from 1 octave (Q 18) to 10 octaves (Q 0.1), around Freq', () => {
    const [lo1, hi1] = notchGap(1000, 18, fs), [lo2, hi2] = notchGap(1000, 0.1, fs);
    expect(Math.log2(hi1 / lo1)).toBeCloseTo(1, 1);
    expect(hi2 / lo2).toBeGreaterThan(900); // 10 octaves, only held back by the edges of the spectrum
  });
  it('a wide gap (Q 0.5, about 5 octaves) is deep across its whole width and flat outside it', () => {
    for (const f of [300, 600, 1000, 2000, 3000]) expect(level(BT_NOTCH48, 0, 0.5, f)).toBeLessThan(-12);
    expect(level(BT_NOTCH48, 0, 0.5, 20)).toBeGreaterThan(-1);
    expect(level(BT_NOTCH48, 0, 0.5, 20000)).toBeGreaterThan(-1);
  });
  it('a narrow gap (Q 10) leaves 100 Hz and 8 kHz alone and cuts the middle', () => {
    expect(level(BT_NOTCH48, 0, 10, 100)).toBeGreaterThan(-1);
    expect(level(BT_NOTCH48, 0, 10, 8000)).toBeGreaterThan(-1);
    expect(level(BT_NOTCH48, 0, 10, 1000)).toBeLessThan(-15);
  });
  it('the walls are steep: 48 dB/oct', () => {
    // Q 3: the gap is about 2 octaves (corners at 500 Hz and 2 kHz); an octave inside one is down by tens of dB
    expect(level(BT_NOTCH48, 0, 3, 1000)).toBeLessThan(-30);
    expect(level(BT_NOTCH48, 0, 3, 250)).toBeGreaterThan(-1);
  });
  it('hyper notch 48 lifts both outsides by Gain and keeps the gap', () => {
    expect(level(BT_HNOTCH, 12, 1, 1000)).toBeLessThan(-12);
    expect(level(BT_HNOTCH, 12, 1, 60)).toBeGreaterThan(10);
    expect(level(BT_HNOTCH, 12, 1, 16000)).toBeGreaterThan(10);
  });
});

describe('hyper band 48', () => {
  it('lifts the band by Gain', () => {
    const d = level(BT_HBAND, 12, 1.5, 1000) - level(BT_BAND48, 0, 1.5, 1000);
    expect(d).toBeGreaterThan(11.5);
    expect(d).toBeLessThan(12.5);
  });
});

describe('in the moving filter (rendered)', () => {
  it('notch 48, hyper notch 48 and hyper band 48 move at extreme widths and stay finite and bounded', async () => {
    const { renderPatch } = await import('../src/engine/core/render');
    const { heldNote } = await import('./helpers/audio');
    const base = { 'osc1.wave': 'saw', 'osc1.level': 1, 'grind.on': true, 'grind.mix': 1, 'grind1.on': true, 'grind1.filter_on': true, 'grind1.filter': 'bells', 'grind1.bell_count': 1 } as Record<string, unknown>;
    for (const type of ['notch 48', 'hyper notch', 'hyper band'])
      for (const q of [0.1, 1, 18]) {
        const p = { ...base, 'grind1.bell1_type': type, 'grind1.bell1_q': q, 'grind1.bell1_gain': 12, 'grind1.bell1_range': 10, 'grind1.rate': 0.9 };
        const out = renderPatch(p as never, heldNote(36, 4), { seconds: 1 }) as unknown as { left?: Float32Array } | Float32Array[];
        const ch: Float32Array = Array.isArray(out) ? out[0] : ((out as { left?: Float32Array }).left ?? (out as unknown as Float32Array));
        let pk = 0;
        for (let i = 0; i < ch.length; i++) { expect(Number.isFinite(ch[i])).toBe(true); pk = Math.max(pk, Math.abs(ch[i])); }
        expect(pk).toBeGreaterThan(0.001);
        expect(pk).toBeLessThan(50);
      }
  });
});
