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

describe('the cross direction is gone', () => {
  it('an old patch with a cross band loads as left right, and the schema has no cross', async () => {
    const { validatePatch, getParam } = await import('../src/schema');
    const { patch } = validatePatch({ meta: { name: 'old' }, 'grind1.bell1_dir': 'cross', 'grind3.bell2_dir': 'up down' });
    expect(patch['grind1.bell1_dir']).toBe('left right');
    expect(patch['grind3.bell2_dir']).toBe('up down');
    expect(getParam('grind1.bell1_dir')!.options).toEqual(['left right', 'up down']);
  });
});
