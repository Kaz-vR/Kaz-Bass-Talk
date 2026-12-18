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

describe('the RUIN OTTs are DRIVES and OUT', () => {
  it('an old patch with OTT FILTERS or OTT BOXES carries the larger onto DRIVES and zeroes the removed ones', async () => {
    const { validatePatch } = await import('../src/schema');
    const { patch } = validatePatch({ meta: { name: 'old' }, 'grind.ott_drives': 0.2, 'grind.ott_filters': 0.5, 'grind.ott_box': 0.7, 'grind.ott': 0.4, 'grind.ott2': 0.9 });
    expect(patch['grind.ott_drives']).toBe(0.7);
    expect(patch['grind.ott_filters']).toBe(0);
    expect(patch['grind.ott_box']).toBe(0);
    expect(patch['grind.ott2']).toBe(0);
    expect(patch['grind.ott']).toBe(0.4);
  });
  it('a patch using only DRIVES and OUT is untouched', async () => {
    const { validatePatch } = await import('../src/schema');
    const { patch } = validatePatch({ meta: { name: 'ok' }, 'grind.ott_drives': 0.3, 'grind.ott': 0.6 });
    expect(patch['grind.ott_drives']).toBe(0.3);
    expect(patch['grind.ott']).toBe(0.6);
  });
});
