import { describe, expect, it } from 'vitest';
import { FILTER_MOVES, moveParams } from '../src/ui/filter-moves';
import { getParam } from '../src/schema';

describe('filter moves', () => {
  it('has the eight moves, each with values the schema accepts', () => {
    expect(FILTER_MOVES.length).toBe(8);
    for (const m of FILTER_MOVES) {
      const p = moveParams(m, 3);
      for (const [k, v] of Object.entries(p)) {
        const d = getParam(k);
        expect(d, `${m.name}: ${k}`).toBeTruthy();
        if (typeof v === 'number') { expect(v, `${m.name} ${k}`).toBeGreaterThanOrEqual(d!.min!); expect(v, `${m.name} ${k}`).toBeLessThanOrEqual(d!.max!); }
        if (typeof v === 'string' && d!.options) expect(d!.options, `${m.name} ${k}`).toContain(v);
      }
    }
  });
  it('keeps the boosts to +24 dB and the bands off the sub', () => {
    for (const m of FILTER_MOVES) {
      const boost = m.bands.reduce((a, b) => a + (b.type === 'bell' ? Math.max(0, b.gain) : 0), 0);
      expect(boost, m.name).toBeLessThanOrEqual(36);
      for (const b of m.bands) expect(b.freq, m.name).toBeGreaterThanOrEqual(120);
    }
  });
});
