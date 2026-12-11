// Dev only: renders the reverb's impulse response with experiment overrides (globalThis.__VX), for tools/bench/verb_ir.py.
//   npx tsx tools/bench/verb-exp.ts <out dir> '<json overrides>' [decay]
import { writeFileSync } from 'fs';
const [dir, json = '{}', decayS = '2.5'] = process.argv.slice(2);
(globalThis as unknown as { __VX: Record<string, number> }).__VX = JSON.parse(json);
const { Reverb } = await import('../../src/engine/core/verb');
const fs = 48000, n = 6 * fs;
for (let type = 0; type < 4; type++) {
  const rv = new Reverb(fs), o = new Float64Array(2), buf = Buffer.alloc(44 + n * 8);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(fs, 24); buf.writeUInt32LE(fs * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34); buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
  let e = 0;
  for (let i = 0; i < n; i++) { rv.process(i === 0 ? 1 : 0, type, Number(decayS), 0, o); buf.writeFloatLE(o[0], 44 + 8 * i); buf.writeFloatLE(o[1], 48 + 8 * i); e += o[0] * o[0] + o[1] * o[1]; }
  writeFileSync(`${dir}/t${type}.wav`, buf);
  console.log(`type ${type} energy ${(10 * Math.log10(e)).toFixed(2)} dB`);
}
