// RUIN's EQ bands have the moving filter's eleven types (owner's call, 16 Dec): each one is heard, stays finite,
// and an old high-pass / low-pass band loads as a 12 dB cut.
import { describe, expect, it } from 'vitest';
import { validatePatch } from '../src/schema';
import { renderPatch } from '../src/engine/core/render';
import { heldNote } from './helpers/audio';
import { EqBands, BT_BAND, BT_BAND48 } from '../src/engine/core/grind';

const saw = {
  meta: { name: 't' }, 'voice.analog': 0, 'amp_env.attack': 1, 'amp_env.sustain': 1, 'amp_env.release': 30, 'filter.cutoff': 20000, 'filter.resonance': 0,
  'filter.keytrack': 0, 'osc1.wave': 'saw', 'osc1.level': 0.8, 'osc1.unison_voices': 1, 'osc2.level': 0, 'sub.level': 0, 'texture.level': 0,
  'chorus.on': false, 'delay.on': false, 'reverb.on': false, 'tape.on': false, 'eq.on': false, 'dist.on': false,
  'grind.on': true, 'grind.ott': 0, 'grind.slot1': 'eq 1', 'grind1.eq_on': true, 'grind1.eq_count': 1, 'grind1.eq_scale': 1,
};
const mono = (r: { left: Float32Array; right: Float32Array }) => Float64Array.from(r.left, (v, i) => 0.5 * (v + r.right[i]));
const render = (p: Record<string, unknown>) => mono(renderPatch(p as never, heldNote(36, 4), { seconds: 0.6 }));
const flat = render({ ...saw, 'grind1.eq_b1_type': 'bell', 'grind1.eq_b1_gain': 0 });

describe('RUIN EQ band types', () => {
  const TYPES = ['low cut 48', 'low cut 12', 'low shelf', 'bell', 'notch', 'high shelf', 'high cut 12', 'high cut 48', 'band 12', 'band 48', 'comb', 'phaser'];
  for (const t of TYPES) {
    it(`${t}: changes the sound and stays finite`, () => {
      const a = render({ ...saw, 'grind1.eq_b1_type': t, 'grind1.eq_b1_freq': 600, 'grind1.eq_b1_gain': 9, 'grind1.eq_b1_q': 2 });
      let d = 0, e = 0;
      for (let i = 4800; i < a.length; i++) {
        expect(Number.isFinite(a[i])).toBe(true);
        d += (a[i] - flat[i]) ** 2;
        e += flat[i] ** 2;
      }
      expect(d / e).toBeGreaterThan(1e-3);
    });
  }
  // band 12 / band 48 (owner's call, 17 Dec, named by the whole filter): 0 dB at the centre, 6 / 24 dB per octave each side
  const gainAt = (t: number, f: number) => {
    const fs = 96000, eq = new EqBands();
    eq.on[0] = 1;
    let peak = 0;
    for (let blk = 0; blk < 3000; blk++) {
      eq.set(0, t, 1000, 0, 1, fs, 32);
      for (let i = 0; i < 32; i++) {
        const n = blk * 32 + i, y = eq.process(Math.sin((2 * Math.PI * f * n) / fs), 0);
        eq.step();
        if (n > 48000) peak = Math.max(peak, Math.abs(y));
      }
    }
    return 20 * Math.log10(peak);
  };
  for (const [t, slope, name] of [[BT_BAND, 6, 'band 12'], [BT_BAND48, 24, 'band 48']] as const) {
    it(`${name}: 0 dB at the centre, about ${slope} dB per octave far from it`, () => {
      expect(Math.abs(gainAt(t, 1000))).toBeLessThan(0.3);
      // (measured three to four octaves below, where the slope has settled and the top's digital bend is far away)
      const lo = gainAt(t, 125) - gainAt(t, 62.5), hi = gainAt(t, 4000) - gainAt(t, 8000);
      expect(Math.abs(lo - slope)).toBeLessThan(0.15 * slope + 0.5);
      expect(hi).toBeGreaterThan(0.85 * slope);
    });
  }
  it('old band names load as band 12 / band 48', () => {
    const p = validatePatch({ ...saw, 'grind1.eq_b2_type': 'band', 'grind1.bell3_type': 'band 6', 'grind1.bell4_type': 'band 24' }).patch as unknown as Record<string, unknown>;
    expect(p['grind1.eq_b2_type']).toBe('band 12');
    expect(p['grind1.bell3_type']).toBe('band 12');
    expect(p['grind1.bell4_type']).toBe('band 48');
  });
  it('an old high-pass / low-pass band loads as a 12 dB cut', () => {
    const r = validatePatch({ ...saw, 'grind1.eq_b1_type': 'high pass', 'grind1.eq_b4_type': 'low pass' });
    const p = r.patch as unknown as Record<string, unknown>;
    expect(p['grind1.eq_b1_type']).toBe('low cut 12');
    expect(p['grind1.eq_b4_type']).toBe('high cut 12');
  });
});
