// Synced LFOs and the custom LFOs land on the DAW's grid (owner's bug, 24 Dec): the cycle follows the song position
// the host gives, not wherever the LFO happened to start, and the song clock never goes back to 0 at a bar line.
import { describe, expect, it } from 'vitest';
import { Synth } from '../src/engine/core/synth';
import { LoopPlayer, compileLoop } from '../src/engine/core/sequencer';
import { patchToArray, validatePatch } from '../src/schema';

const FS = 48000, B = 128;
const make = (patch: Record<string, unknown>) => {
  const s = new Synth(FS);
  s.setParams(patchToArray(validatePatch({ meta: { name: 't' }, ...patch }).patch), true);
  s.setTempo(120);
  return s;
};
const run = (s: Synth, blocks: number) => { const L = new Float32Array(B), R = new Float32Array(B); for (let i = 0; i < blocks; i++) s.render(L, R, 0, B); };
const near = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

describe('synced LFO follows the song position', () => {
  for (const [sync, beats] of [['1/2', 2], ['1/1', 4], ['2/1', 8], ['1/4', 1]] as const) {
    it(`${sync}: its cycle starts on the grid`, () => {
      const s = make({ 'lfo1.shape': 'saw_up', 'lfo1.sync': sync, 'lfo1.retrigger': false });
      run(s, 200);                      // it ran free for a while first, from somewhere else
      for (const beat of [0, 1.5, 3, 6.25, 37]) {
        s.syncBeat(beat);
        run(s, 1);
        expect(near(s.liveLfoPhase[0], (beat / beats) % 1)).toBeLessThan(0.01);
      }
    });
  }
  it('RETRIGGER still starts it at the note', () => {
    const s = make({ 'lfo1.shape': 'saw_up', 'lfo1.sync': '1/1', 'lfo1.retrigger': true });
    s.syncBeat(1);
    s.noteOn(48, 1);
    run(s, 1);
    expect(s.liveLfoPhase[0]).toBeLessThan(0.01);
  });
});

describe('custom LFO over a loop shorter than its cycle', () => {
  it('a 2 bar cycle over a 1 bar loop runs its whole 2 bars', () => {
    const s = make({ 'wobble.on': true, 'wobble.rate': '2 Bars', 'wobble.free': false, 'wobble.oneshot': false, 'wobble.master': 1, 'wobble.dest': 'pitch', 'wobble.amt1': 1 });
    const p = new LoopPlayer(s);
    p.setLoop(compileLoop({ id: 't', name: 't', description: '', bpm: 120, length_beats: 4, notes: [{ start: 0, dur: 4, note: 48, vel: 1 }] }));
    p.start();
    const L = new Float32Array(B), R = new Float32Array(B);
    const at = (beat: number) => { while (p.position + (p as unknown as { song: number }).song < beat) p.render(L, R, 0, B); return s.liveWobs[0]; };
    expect(near(at(2), 0.25)).toBeLessThan(0.01);
    expect(near(at(6), 0.75)).toBeLessThan(0.01);   // was 0.25: it reset at the loop's end
    expect(near(at(10), 0.25)).toBeLessThan(0.01);
  });
});
