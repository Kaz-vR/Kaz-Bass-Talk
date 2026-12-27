// DEV ONLY: the website's sound clips ("Hear it."), each one a bank preset played by the real engine, offline.
//   npx tsx tools/site-sounds.ts <out dir>     (WAVs; then encoded to website/assets/sounds/<id>.mp3 with ffmpeg)
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderPatch } from '../src/engine/core/render';
import type { LoopNote } from '../src/engine/core/sequencer';
import { ROOT } from './lib/data';
import { writeWav } from './lib/wav';

const out = process.argv[2]; if (!out) throw new Error('out dir?');
mkdirSync(out, { recursive: true });
const n = (start: number, dur: number, note: number, vel = .85): LoopNote => ({ start, dur, note, vel });
// 80 BPM, 16 beats (12 s) and a 2 s tail
const CLIPS: [string, string, LoopNote[]][] = [
  ['low-haze-drone', 'Low Haze Drone', [n(0, 7.9, 33), n(8, 3.9, 29), n(12, 4, 31)]],
  ['reese-bass', 'Reese Bass', [n(0, 2.5, 33, .95), n(3, .35, 33), n(3.5, .5, 36), n(4, 2.2, 29, .95), n(6, 1.5, 31), n(7.5, .4, 33), n(8, 2.5, 33, .95), n(11, .35, 33), n(11.5, .5, 40), n(12, 4, 29, .95)]],
  ['hefty-hoover', 'Hefty Hoover', [n(0, 1.5, 33, .95), n(1.5, .5, 36), n(2, 2, 40), n(4, 1.5, 29, .95), n(5.5, .5, 31), n(6, 2, 33), n(8, 1.5, 33, .95), n(9.5, .5, 36), n(10, 2, 43), n(12, 4, 41, .95)]],
  ['bladerunner-drone', 'Bladerunner Drone', [n(0, 7.9, 33), n(8, 8, 29)]],
  ['sine-sub', 'Sine Sub', [n(0, 1.5, 33, .95), n(2, .5, 33), n(3, .9, 36), n(4, 1.5, 29, .95), n(6, .5, 29), n(7, .9, 31), n(8, 1.5, 33, .95), n(10, .5, 33), n(11, .9, 40), n(12, 4, 29, .95)]],
  ['organ-pedal', 'Organ Pedal', [n(0, 3.9, 33), n(4, 3.9, 36), n(8, 3.9, 29), n(12, 4, 31)]],
];
type P = { meta: { name: string } };
const lib = new Map((JSON.parse(readFileSync(join(ROOT, 'data/shelves/bass-long.json'), 'utf8')) as P[]).map((p) => [p.meta.name, p]));
for (const [id, name, notes] of CLIPS) {
  const patch = lib.get(name); if (!patch) throw new Error(`no preset ${name}`);
  const r = renderPatch(patch, { id, name, bpm: 80, length_beats: 16, notes } as never, { seconds: 11.95, tail: 2.05 });
  let pk = 0, sq = 0; for (let i = 0; i < r.left.length; i++) { pk = Math.max(pk, Math.abs(r.left[i]), Math.abs(r.right[i])); sq += r.left[i] ** 2; }
  console.log(id, 'peak', pk.toFixed(2), 'rms', (10 * Math.log10(sq / r.left.length)).toFixed(1));
  writeWav(join(out, `${id}.wav`), r.left, r.right, r.sampleRate);
}
