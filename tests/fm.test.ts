// FM: oscillator B bends oscillator A's phase. Off changes nothing; on adds sidebands round A's pitch,
// whatever B's level, and it stays finite.
import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { heldNote } from './helpers/audio';

const FS = 48000;
const base = {
  meta: { name: 't' }, 'osc1.wave': 'sine', 'osc1.level': 0.8, 'osc2.wave': 'sine', 'osc2.level': 0, 'osc2.octave': 1, 'filter.cutoff': 20000,
  'sub.level': 0, 'amp_env.sustain': 1, 'voice.analog': 0, 'eq.highcut': 20000, 'drive.amount': 0, 'dist.drive': 0,
};
const render = (p: object) => renderPatch(p, heldNote(57, 4), { seconds: 1, sampleRate: FS }).left;

describe('FM', () => {
  it('off is exactly the plain oscillator, on changes it', () => {
    const a = render(base), b = render({ ...base, 'fm.amount': 0 }), c = render({ ...base, 'fm.amount': 0.5 });
    let same = true, diff = 0;
    for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) same = false; diff += Math.abs(a[i] - c[i]); }
    expect(same).toBe(true);
    expect(diff).toBeGreaterThan(1);
  });
  it('stays finite and bounded at full', () => {
    const c = render({ ...base, 'fm.amount': 1, 'osc2.wave': 'saw' });
    let m = 0;
    for (const x of c) { expect(Number.isFinite(x)).toBe(true); m = Math.max(m, Math.abs(x)); }
    expect(m).toBeLessThan(4);
  });
});
