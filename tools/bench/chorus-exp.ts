// Dev only: the chorus's stereo width per mode on a held saw (L/R correlation, mono-sum loss, level), for tuning.
//   npx tsx tools/bench/chorus-exp.ts [mix] [depth]
import { Chorus } from '../../src/engine/core/fx';
const fs = 48000, mix = Number(process.argv[2] ?? 1), depth = Number(process.argv[3] ?? 0.5);
for (let mode = 0; mode < 4; mode++) {
  const c = new Chorus(fs), o = new Float64Array(2);
  let ll = 0, rr = 0, lr = 0, ii = 0, ph = 0;
  for (let i = 0; i < 4 * fs; i++) {
    ph += 130.81 / fs; if (ph >= 1) ph -= 1;
    const x = 0.5 * (2 * ph - 1);
    c.process(x, x, mix, depth, o, mode);
    if (i > fs) { ll += o[0] * o[0]; rr += o[1] * o[1]; lr += o[0] * o[1]; ii += x * x; }
  }
  const corr = lr / Math.sqrt(ll * rr), mono = 10 * Math.log10((ll + rr + 2 * lr) / (2 * (ll + rr))), lvl = 10 * Math.log10((ll + rr) / (2 * ii));
  console.log(`mode ${mode}: L/R corr ${corr.toFixed(3)}, mono sum ${mono.toFixed(2)} dB, level ${lvl.toFixed(2)} dB`);
}
