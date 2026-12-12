# Battle tools (dev only, never shipped)

Scripts that build the Shelf Planner battles: 3 straight rips (A), 3 made-up sounds learned from the pro family (B),
3 hybrids (C, the rip plus only what it measurably lacks), rendered with RUIN-1's own engine (`bin/lt_bench`,
built from the engine at the time of the push) and levelled to -17 dB RMS.

No reference plugin, preset or audio is stored here: `setup.sh` downloads Tyrell N6 and the public Vital preset
archives; the Vital plugin comes from the owner's own upload (`VITAL_ZIP`).

    BT_DIR=/root/bt VITAL_ZIP=<upload>/VitalInstaller.zip bash setup.sh
    export BT_DIR=/root/bt

The per-shelf pipeline (`tools/shelf.py`) and its instructions follow in a later commit on this branch.
