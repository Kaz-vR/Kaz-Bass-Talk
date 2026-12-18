import { describe, expect, it } from 'vitest';
import { FILTER_MOVES, moveParams } from '../src/ui/filter-moves';
import { getParam } from '../src/schema';

describe('filter moves', () => {
  it('has the thirteen moves, each with values the schema accepts', () => {
    expect(FILTER_MOVES.length).toBe(13);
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
});
