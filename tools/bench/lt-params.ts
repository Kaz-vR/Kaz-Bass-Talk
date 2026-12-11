// Dev only (tools/bench): writes our engine's parameter files for the bench.
//   npx tsx tools/bench/lt-params.ts <patches.json> <out dir>
// patches.json: { "<name>": { "<param id>": value, ... } } on top of the bench's clean init
// (one saw on oscillator 1, everything else off or neutral). Writes <name>.txt (raw values in
// schema order) and index.json (param id -> index, for the script's set / ramp lines).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import schema from '../../data/schema.json';
import { patchToArray, validatePatch } from '../../src/schema';

type Def = { id: string; default: unknown };
const defs = (schema as { params: Def[] }).params;
export function cleanInit(): Record<string, unknown> {
  const p: Record<string, unknown> = { meta: { id: 'bench', name: 'bench', category: 'lead', description: '', tags: [] } };
  for (const q of defs) p[q.id] = q.default;
  for (const k of Object.keys(p)) {
    if (/^(lfo\d|wobble\d?|grind\d?|ruin|chain|hyper|chorus|phaser|flanger|shifter|reverb|ott)\./.test(k) && k.endsWith('.on')) p[k] = false;
    if (/^wobble\d?\.master$/.test(k)) p[k] = 0;
    if (/^mod\d+\.source$/.test(k)) p[k] = 'none';
    if (/^mod\d+\.amount$/.test(k)) p[k] = 0;
  }
  Object.assign(p, {
    'voice.analog': 0, 'voice.polyphony': 8, 'voice.velocity': 0,
    'osc1.wave': 'saw', 'osc1.level': 0.8, 'osc1.unison_voices': 1, 'osc2.level': 0, 'sub.level': 0, 'noise.level': 0, 'texture.level': 0,
    'filter.on': false, 'drive.amount': 0, 'dist.drive': 0, 'dist.on': false, 'crush.mix': 0, 'crush.on': false, 'tape.wow': 0, 'tape.on': false,
    'vibrato.depth': 0, 'mod_env.on': false, 'clip.mid': 0, 'sub.clip': 0,
    'amp_env.attack': 0, 'amp_env.decay': 300, 'amp_env.sustain': 1, 'amp_env.release': 5,
  });
  return p;
}
const [specPath, outDir] = process.argv.slice(2);
if (specPath) {
  mkdirSync(outDir, { recursive: true });
  const spec = JSON.parse(readFileSync(specPath, 'utf8')) as Record<string, Record<string, unknown>>;
  for (const [name, over] of Object.entries(spec)) {
    const p = { ...cleanInit(), ...over };
    const { patch } = validatePatch(p as never);
    for (const [k, v] of Object.entries(over)) if ((patch as Record<string, unknown>)[k] !== v && typeof v !== 'object') console.warn(`${name}: ${k} = ${JSON.stringify((patch as Record<string, unknown>)[k])}, asked ${JSON.stringify(v)}`);
    writeFileSync(join(outDir, `${name}.txt`), Array.from(patchToArray(patch)).join(' ') + '\n');
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(Object.fromEntries(defs.map((d, i) => [d.id, i]))));
}
