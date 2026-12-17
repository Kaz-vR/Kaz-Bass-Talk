// The RUIN filter box's MOVES (owner's ask): eight hand-made BELLS settings for the classic neuro-bass filter
// moves, each a set of four bands, a clock and a rate, built only from what the box has (band types, Freq, Gain,
// Q, range, direction, LINK, clock, rate). Picking one loads it into that box; nothing else changes.
// Sync rates (rate = step / 5): 1 BAR 0, 1/2 0.2, 1/4 0.4, 1/8 0.6, 1/16 0.8, 1/32 1.

export interface MoveBand { type: string; freq: number; gain: number; q: number; range: number; dir?: 'left right' | 'up down' | 'cross'; vrange?: number }
export interface FilterMove { name: string; idea: string; bands: [MoveBand, MoveBand, MoveBand, MoveBand]; link: boolean; clock: 'hz' | 'sync' | 'random'; rate: number }

const bell = (freq: number, gain: number, q: number, range: number, o: Partial<MoveBand> = {}): MoveBand => ({ type: 'bell', freq, gain, q, range, ...o });
const notch = (freq: number, q: number, range: number): MoveBand => ({ type: 'notch', freq, gain: 0, q, range });
const still = (freq: number, gain: number, q: number): MoveBand => bell(freq, gain, q, 0);
const top = (freq = 7000): MoveBand => ({ type: 'high cut 12', freq, gain: 0, q: 0.71, range: 0 });

export const FILTER_MOVES: FilterMove[] = [
  { name: 'YOI SLOW', idea: 'a tall narrow peak sweeping wide on the half note, a notch above it: the "yoi" vowel',
    bands: [bell(800, 14, 8, 3), notch(2400, 3, 2), still(300, -5, 1.2), top()], link: true, clock: 'sync', rate: 0.2 },
  { name: 'YOI FAST', idea: 'the same yoi on the eighth note: the fast "yoi-yoi"',
    bands: [bell(900, 14, 8, 2.5), notch(2600, 3, 1.5), still(300, -5, 1.2), top()], link: true, clock: 'sync', rate: 0.6 },
  { name: 'BLOOM', idea: 'the top opens and closes over a bar with a little resonance: the build and the breath',
    bands: [{ type: 'high cut 12', freq: 1400, gain: 0, q: 2.5, range: 3 }, bell(1000, 5, 2, 2), still(300, -4, 1), { type: 'high shelf', freq: 3500, gain: -4, q: 0.71, range: 0 }],
    link: true, clock: 'sync', rate: 0 },
  { name: 'PLUCK', idea: 'opens on every note and falls back: a snappy bow that follows the rhythm you play',
    bands: [bell(1000, 12, 6, 3), bell(2500, 8, 5, 2), still(300, -6, 1.5), top()], link: true, clock: 'hz', rate: 0.5 },
  { name: 'VOWEL', idea: 'two formants and a presence band moving together on the quarter: the bass talks',
    bands: [bell(600, 12, 5, 1.5), bell(1000, 11, 5, 1.5), bell(2500, 7, 5, 1), top(7500)], link: true, clock: 'sync', rate: 0.4 },
  { name: 'NOTCH SWEEP', idea: 'two narrow notches moving through the mids on the half note: hollow and phasey',
    bands: [notch(900, 3, 4), notch(2800, 3, 2), still(400, 4, 1), top(8000)], link: false, clock: 'sync', rate: 0.2 },
  { name: 'COMB DRIFT', idea: 'two combs wandering at their own slow pace: a metallic shimmer that never repeats',
    bands: [{ type: 'comb', freq: 450, gain: 12, q: 1.2, range: 1.5 }, { type: 'comb', freq: 1300, gain: -10, q: 1.2, range: 1 }, still(250, -4, 1), top()],
    link: false, clock: 'random', rate: 0.3 },
  { name: 'JUMPY', idea: 'four narrow bands each darting about on their own, fast: the glitchy, robotic one',
    bands: [bell(700, 12, 8, 2, { dir: 'cross' }), bell(1500, 12, 8, 2), bell(2800, 9, 8, 1.5, { dir: 'up down', vrange: 24 }), notch(4000, 4, 1.5)],
    link: false, clock: 'random', rate: 0.7 },
];

/** The settings a move writes to filter box `n` (grind<n>.*). */
export function moveParams(m: FilterMove, n: number): Record<string, number | string | boolean> {
  const pre = `grind${n}`, out: Record<string, number | string | boolean> = {
    [`${pre}.filter`]: 'bells', [`${pre}.bell_count`]: 4, [`${pre}.bell_link`]: m.link, [`${pre}.clock`]: m.clock, [`${pre}.rate`]: m.rate,
  };
  m.bands.forEach((b, i) => {
    const bp = `${pre}.bell${i + 1}`;
    out[`${bp}_type`] = b.type; out[`${bp}_freq`] = b.freq; out[`${bp}_gain`] = b.gain; out[`${bp}_q`] = b.q; out[`${bp}_range`] = b.range;
    out[`${bp}_dir`] = b.dir ?? 'left right'; out[`${bp}_vrange`] = b.vrange ?? 12;
  });
  return out;
}
