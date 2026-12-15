// Bundled data (patch library + audition loops). Everything ships inside the
// build; nothing is fetched at runtime.
import type { Loop } from '../engine/core/sequencer';
import { validatePatch, type Patch } from '../schema';

const libraryFiles = import.meta.glob('../../data/library/*.json', { eager: true, import: 'default' });
const shelfFiles = import.meta.glob('../../data/shelves/*.json', { eager: true, import: 'default' });
const loopFiles = import.meta.glob('../../data/loops/*.json', { eager: true, import: 'default' });

export const DEFAULT_LOOP_ID = 'groove';

export const library: Patch[] = Object.keys(libraryFiles)
  .sort()
  .map((k) => validatePatch(libraryFiles[k]).patch)
  .sort((a, b) => a.meta.name.localeCompare(b.meta.name));

// The synth opens on Init: the schema's defaults, on no shelf (the rebuild starts from scratch).
library.push(validatePatch({ meta: { name: 'Init', description: 'The schema defaults: a clean start.' } }).patch);

// The rebuilt bank: the Shelf Planner II winners, one file per shelf, in the planner's group / sub order.
// They carry no meta.category, so the Randomizer keeps drawing its donor parts from the old bank only.
export const shelfItems: Record<string, number[]> = {};
for (const k of Object.keys(shelfFiles).sort()) {
  const id = k.split('/').pop()!.replace(/\.json$/, '');
  shelfItems[id] = (shelfFiles[k] as unknown[]).map((p) => library.push(validatePatch(p).patch) - 1);
}

export const loops: Loop[] = Object.values(loopFiles as Record<string, Loop>).sort((a, b) =>
  a.id === DEFAULT_LOOP_ID ? -1 : b.id === DEFAULT_LOOP_ID ? 1 : a.name.localeCompare(b.name),
);
