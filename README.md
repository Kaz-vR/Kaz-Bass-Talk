# Battle tools (dev only, never shipped)

Scripts that build the Shelf Planner battles: 3 straight rips (A), 3 made-up sounds learned from the pro family (B),
3 hybrids (C, the rip plus only what it measurably lacks), rendered with RUIN-1's own engine (`bin/lt_bench`,
built from the engine at the time of the push) and levelled to -17 dB RMS.

No reference plugin, preset or audio is stored here: `setup.sh` downloads Tyrell N6 and the public Vital preset
archives; the Vital plugin comes from the owner's own upload (`VITAL_ZIP`).

    BT_DIR=/root/bt VITAL_ZIP=<upload>/VitalInstaller.zip bash setup.sh
    export BT_DIR=/root/bt

## Per-shelf workflow (`tools/shelf.py`)

1. **Current preset names.** Read the Shelf Planner's tree from its db (`db_get`, artifact
   `d1a94328-41f5-419f-af8e-03a4711362cd`, the tree record). Use the names exactly as they are there.
2. **Find sources.** For each preset slot: `python3 tools/shelf.py search '<regex>' [style]` lists matching
   N6 / Vital presets (N6 styles: Basses, Leads, Polysynths, Instruments, Chords, Pads, Soundscapes, Hits, Loops, FX;
   Vital styles: Bass, Keys, Lead, Pad, Experiment, Sequence, SFX, Percussion). Pick 3 to 6 sources whose
   character really is that preset's (listen if unsure: `vst_bench`), best first.
3. **Config** `shelves/<name>.json`:
   `{shelf, out, folder, slots:[{key, sub, slot, kind, sources, pat, styles, lfo, template?}]}`
   - `key` = planner path in lower case, `shelf>sub>preset`; `sub`/`slot` = display names.
   - `kind`: shortbass, pluck, lead, pad, choir, keys, bell, brass, fx (sets the clip, the fit window and the C step).
   - `pat` = name regex for the B family, `styles` = styles it may come from.
   - `lfo`: none | brass | all (Noise & FX) | wobble | drop808 (CLAUDE.md rules).
   - `template` only for dark basses (A-G), else omit.
4. **Run** `python3 tools/shelf.py all shelves/<name>.json` (resumable; `A`, `B`, `build` run single steps).
   About 7-8 min a slot. Output: `shelves/<out>/battles_part.json` and `audio/<folder>/<sub>.mp3`.
5. **Publish into the planner** (`publish_files`, artifact above): `list_files` first, then read the live
   `battles.json` with `read_file`, merge your `battles_part.json` keys into it (never drop other keys), publish
   it with your audio under `audio/<folder>/`. On a version conflict, re-read and merge again. Limits per call:
   64 MiB, 256 paths; whole artifact 256 MiB, 512 files.
6. Never push the main repository branch, never publish to the RUIN-1 prototype or website.
