// The RUIN filter box's MOVES (owner's design): thirteen BELLS settings, two bands each (four in FOUR BANDS), every band
// on RANDOM with LINK off so the bands wander on their own paths and cross at random. Full width = range 10 octaves
// around 632 Hz (the log middle of 20 Hz-20 kHz), full height = 36 dB up down. 80 Hz / 5 kHz and 200 Hz / 2 kHz are
// mirrors round 632 Hz. One Q (1.5) on every bell; the same kind of idea shares a rate (crossings 0.40, ends 0.30).
// Sync rates (rate = step / 5): 1 BAR 0, 1/2 0.2, 1/4 0.4, 1/8 0.6, 1/16 0.8, 1/32 1.

export interface MoveBand { type: string; freq: number; gain: number; q: number; range: number; dir?: 'left right' | 'up down'; vrange?: number }
export interface FilterMove { name: string; idea: string; bands: MoveBand[]; link: boolean; clock: 'hz' | 'sync' | 'random'; rate: number }


const MID = 632, FULL = 10, Q = 1.5, CROSS_RATE = 0.4, END_RATE = 0.3;
const bell = (gain: number): MoveBand => ({ type: 'bell', freq: MID, gain, q: Q, range: FULL });
// the two bands of NOTCHES / BANDS sit left and right of the middle, their balls touching (the graph: 52 px an octave, a ball about 11 px)
const TOUCH = Math.pow(2, 0.105);
const pair = (type: string): MoveBand[] => [-1, 1].map((d) => ({ type, freq: Math.round(d < 0 ? MID / TOUCH : MID * TOUCH), gain: 0, q: Q, range: FULL, dir: 'left right' as const }));
const cut = (type: string, freq: number, range: number): MoveBand => ({ type, freq, gain: 0, q: 0.71, range });
const shelf = (type: string, freq: number): MoveBand => ({ type, freq, gain: 0, q: 0.71, range: 0, dir: 'up down', vrange: 36 });

export const FILTER_MOVES: FilterMove[] = [
  { name: 'PEAK AND DIP', idea: 'a boost and a cut, equal and opposite, wandering the whole spectrum: flat when they meet',
    bands: [bell(12), bell(-12)], link: false, clock: 'random', rate: CROSS_RATE },
  { name: '2 PEAKS', idea: 'two boosts wandering the whole spectrum: one huge peak when they meet (their balls start one on top of the other, touching)',
    bands: [bell(7.5), bell(10.5)], link: false, clock: 'random', rate: CROSS_RATE },
  { name: '2 DIPS', idea: 'two cuts wandering the whole spectrum: one deep hole when they meet (their balls start one on top of the other, touching)',
    bands: [bell(-7.5), bell(-10.5)], link: false, clock: 'random', rate: CROSS_RATE },
  { name: '2 NOTCHES', idea: 'two notches, side by side, wandering the whole spectrum: they carve out whatever they pass, and one hollow when they meet',
    bands: pair('notch'), link: false, clock: 'random', rate: CROSS_RATE },
  { name: '2 BANDS', idea: 'two bands wandering the whole spectrum: they let through whatever they pass, and one fat band when they meet',
    bands: pair('band 48'), link: false, clock: 'random', rate: CROSS_RATE },
  { name: '1 BAND', idea: 'one wide band-pass wandering the spectrum (from the owner\'s Band and Notch II)',
    bands: [{ type: 'band 48', freq: MID, gain: -6, q: 0.4836, range: 6.1 }], link: false, clock: 'random', rate: 0.44 },
  { name: '1 NOTCH', idea: 'one very wide notch wandering the spectrum (from the owner\'s Band and Notch II)',
    bands: [{ type: 'notch', freq: MID, gain: -6, q: 0.1584, range: 6.7 }], link: false, clock: 'random', rate: 0.475 },
  { name: '1 HYPER BAND', idea: '1 BAND with the hyper band 48: the same wide mover, lifted by Gain (+6 dB)',
    bands: [{ type: 'hyper band', freq: MID, gain: 6, q: 0.4836, range: 6.1 }], link: false, clock: 'random', rate: 0.44 },
  { name: '1 HYPER NOTCH', idea: '1 NOTCH with the hyper notch 48: the same very wide gap mover, steep, with everything outside it lifted by Gain (+6 dB)',
    bands: [{ type: 'hyper notch', freq: MID, gain: 6, q: 0.1584, range: 6.7 }], link: false, clock: 'random', rate: 0.475 },
  { name: 'LOW END', idea: 'a low cut wandering the low end and a low shelf going fully up and down',
    bands: [cut('low cut 48', 80, 4), shelf('low shelf', 80)], link: false, clock: 'random', rate: END_RATE },
  { name: 'TOP END', idea: 'a high cut wandering the top and a high shelf going fully up and down',
    bands: [cut('high cut 48', 5000, 4), shelf('high shelf', 5000)], link: false, clock: 'random', rate: END_RATE },
  { name: '2 PEAKS 2 DIPS', idea: 'boost, cut, boost, cut across the whole spectrum: neighbours cancel when they meet (the two boosts start one on top of the other, touching, and so do the two cuts)',
    bands: [bell(7.5), bell(-7.5), bell(10.5), bell(-10.5)], link: false, clock: 'random', rate: CROSS_RATE },
  { name: 'SEESAW', idea: 'a low shelf and a high shelf, each fully up and down on its own: the ends tilt and lift',
    bands: [shelf('low shelf', 200), shelf('high shelf', 2000)], link: false, clock: 'random', rate: END_RATE },
];

/** The settings a move writes to filter box `n` (grind<n>.*). */
export function moveParams(m: FilterMove, n: number): Record<string, number | string | boolean> {
  const pre = `grind${n}`, out: Record<string, number | string | boolean> = {
    [`${pre}.filter`]: 'bells', [`${pre}.bell_count`]: m.bands.length, [`${pre}.bell_link`]: m.link, [`${pre}.clock`]: m.clock, [`${pre}.rate`]: m.rate,
  };
  m.bands.forEach((b, i) => {
    const bp = `${pre}.bell${i + 1}`;
    out[`${bp}_type`] = b.type; out[`${bp}_freq`] = b.freq; out[`${bp}_gain`] = b.gain; out[`${bp}_q`] = b.q; out[`${bp}_range`] = b.range;
    out[`${bp}_dir`] = b.dir ?? 'left right'; out[`${bp}_vrange`] = b.vrange ?? 12;
  });
  return out;
}
