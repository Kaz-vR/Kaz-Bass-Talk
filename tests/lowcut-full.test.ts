import { describe, expect, it } from 'vitest';
import { renderPatch } from '../src/engine/core/render';
import { defaultPatch } from '../src/schema';
import { heldNote, rms } from './helpers/audio';

// owner's call, 18 Dec: every Lo cut dial fully right (20 kHz) takes its effect away completely, so the sound is
// exactly what it is with that effect switched off; and a Lo cut in the middle really cuts (24 dB/oct).
const base = { 'osc1.wave': 'saw', 'voice.analog': 0 };
const fx: [string, Record<string, unknown>, string][] = [
  ['drive', { 'dist.on': true, 'dist.drive': 0.8, 'dist.mix': 1 }, 'dist.clean_below'],
  ['crush', { 'crush.on': true, 'crush.mix': 1, 'crush.bits': 4 }, 'crush.lowcut'],
  ['tape', { 'tape.on': true, 'tape.wow': 0.8 }, 'tape.lowcut'],
  ['chorus', { 'chorus.on': true, 'chorus.mix': 1, 'chorus.depth': 0.8 }, 'chorus.lowcut'],
  ['hyper', { 'hyper.on': true, 'hyper.mix': 1, 'hyper.detune': 0.8, 'hyper.unison': 5 }, 'hyper.lowcut'],
  ['reverb', { 'reverb.on': true, 'reverb.mix': 0.8 }, 'reverb.lowcut'],
  ['RUIN', { 'grind.on': true, 'grind.mix': 1, 'grind.ott': 0.5 }, 'grind.lowcut'],
];
const render = (o: Record<string, unknown>) => renderPatch({ ...defaultPatch('lc'), ...base, ...o } as never, heldNote(45, 2), { seconds: 1.5 }).left;
const diffDb = (a: Float32Array, b: Float32Array) => {
  const d = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) d[i] = a[i] - b[i];
  return 20 * Math.log10(rms(d) / Math.max(1e-12, rms(b)));
};

describe('Lo cut fully right', () => {
  const dry = render({});
  for (const [name, on, lc] of fx) {
    it(`${name}: 20 kHz = the effect gone`, () => {
      const wet = render({ ...on, [lc]: 20 });
      expect(diffDb(wet, dry)).toBeGreaterThan(-40); // the effect does something
      expect(diffDb(render({ ...on, [lc]: 20000 }), dry)).toBeLessThan(-90);
    }, 60000);
  }
});
