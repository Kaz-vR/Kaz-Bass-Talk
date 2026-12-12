// Dev only (tools/bench): the quality critic and sound-design rules on a batch of patches.
//   npx tsx tools/bench/crit-batch.ts <in.json> <out.json>
// in.json: [{ "id": "...", "patch": { "<param id>": value, ... } }] on top of the bench's clean init.
import { readFileSync, writeFileSync } from 'node:fs';
import schema from '../../data/schema.json';
import { analyzePatch } from '../../src/analysis';
import { analysisSetup } from '../../src/quality/categories';
import { judge } from '../../src/quality/critic';
import { checkRules } from '../../src/quality/rules';
import { validatePatch } from '../../src/schema';
import { loadLoops } from '../lib/data';

type Def = { id: string; default: unknown };
function cleanInit(): Record<string, unknown> {
  const p: Record<string, unknown> = { meta: { id: 'b', name: 'b', category: 'bass', family: 'bass', description: '', tags: [] } };
  for (const q of (schema as { params: Def[] }).params) p[q.id] = q.default;
  for (const k of Object.keys(p)) {
    if (/^(lfo\d|wobble\d?|grind\d?|ruin|chain|hyper|chorus|phaser|flanger|shifter|reverb|ott)\./.test(k) && k.endsWith('.on')) p[k] = false;
    if (/^wobble\d?\.master$/.test(k)) p[k] = 0;
    if (/^mod\d+\.source$/.test(k)) p[k] = 'none';
    if (/^mod\d+\.amount$/.test(k)) p[k] = 0;
  }
  Object.assign(p, {
    'voice.analog': 0, 'voice.polyphony': 8, 'voice.velocity': 0, 'osc1.wave': 'saw', 'osc1.level': 0.8, 'osc1.unison_voices': 1, 'osc2.level': 0,
    'sub.level': 0, 'noise.level': 0, 'texture.level': 0, 'filter.on': false, 'drive.amount': 0, 'dist.drive': 0, 'dist.on': false, 'crush.mix': 0,
    'crush.on': false, 'tape.wow': 0, 'tape.on': false, 'vibrato.depth': 0, 'mod_env.on': false, 'clip.mid': 0, 'sub.clip': 0,
    'amp_env.attack': 0, 'amp_env.decay': 300, 'amp_env.sustain': 1, 'amp_env.release': 5,
  });
  return p;
}
const [inp, outp] = process.argv.slice(2);
const items = JSON.parse(readFileSync(inp, 'utf8')) as { id: string; patch: Record<string, unknown> }[];
const loops = loadLoops(); const res: unknown[] = [];
for (const it of items) {
  const raw = { ...cleanInit(), ...it.patch };
  const { patch } = validatePatch(raw as never);
  const setup = analysisSetup(raw.meta as never);
  const a = analyzePatch(patch, loops.get(setup.loop)!, setup.opts);
  const v = judge(a.raw, 'bass', 'bass'); const rules = checkRules(patch, 'bass');
  res.push({ id: it.id, pass: v.pass && !rules.some((r) => r.severity === 'error'), issues: v.issues.map((i) => i.message), rules: rules.map((r) => `[${r.severity}] ${r.rule}: ${r.message}`), raw: a.raw });
  console.log(`${v.pass ? '✓' : '✗'} ${it.id}  ${v.issues.map((i) => i.message).join('; ')}`);
}
writeFileSync(outp, JSON.stringify(res, null, 1));
