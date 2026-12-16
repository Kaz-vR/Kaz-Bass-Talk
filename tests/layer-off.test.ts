// A layer switched off (its level at 0) stays silent whatever modulates it:
// an LFO or the matrix on A+B, A, B, Sub or Noise volume can't bring it back.
import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { heldNote } from './helpers/audio';

const FS = 24000;
const base = {
  meta: { name: 't' }, 'osc1.wave': 'saw', 'osc1.level': 0.6, 'osc2.wave': 'pulse', 'osc2.level': 0.5, 'sub.level': 0.4,
  'texture.level': 0.3, 'amp_env.sustain': 1, 'filter.on': false,
};
const render = (p: object) => renderPatch(p, heldNote(45, 4), { seconds: 1.2, sampleRate: FS }).left;
const diffDb = (a: Float32Array, b: Float32Array) => {
  let d = 0, e = 0;
  for (let i = 0.3 * FS; i < a.length; i++) {
    d += (a[i] - b[i]) ** 2;
    e += a[i] ** 2;
  }
  return 10 * Math.log10(d / e + 1e-30);
};
// the patch LFO's first row on a target, at full depth
const lfo = (dest: string) => ({ 'wobble.on': true, 'wobble.dest': dest, 'wobble.amt1': 1, 'wobble.rate': 3 });

describe('a switched-off layer ignores its volume modulation', () => {
  it.each([
    ['osc2.level', 'osc12_level'], ['osc2.level', 'osc2_level'], ['osc1.level', 'osc12_level'], ['osc1.level', 'osc1_level'],
    ['sub.level', 'sub_level'], ['texture.level', 'texture_level'],
  ] as const)('%s off, LFO on %s', (layer, dest) => {
    const off = { ...base, [layer]: 0 };
    // the reference: the layer off with the LFO's own row on a target the off layer doesn't have
    const modded = render({ ...off, ...lfo(dest) });
    const others = dest === 'osc12_level' ? render({ ...off, ...lfo(layer === 'osc1.level' ? 'osc2_level' : 'osc1_level') }) : render(off);
    expect(diffDb(others, modded)).toBeLessThan(-60);
  });
});
