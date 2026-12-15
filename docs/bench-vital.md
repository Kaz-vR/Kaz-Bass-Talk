# Engine bench against Vital (11 Dec)

Black-box comparison of the C++ engine (`plugin/engine`, what ships) with Vital 1.x (Linux VST2, run headless
by `tools/bench/vst_bench.cpp`; the plugin itself is never stored in the repo, and its code isn't read). Both synths play the
same scripts (`tools/bench/script.h`); only their output is measured. Run: build `lt_bench.cpp` and `vst_bench.cpp`
(see their headers), then `python3 tools/bench/test_{osc,filter,drive,clicks,smooth,fx,global}.py`
(`BENCH_DIR` = the folder holding the two binaries and the unpacked Vital).

Our engine is set to a clean init (one saw, analog 0, everything else off) plus the setting under test.

## Found, and fixed the same day (both engines, parity on the whole bank)

1. **Oscillators folded up an octave below 20 Hz** (C0 played C1; a dive or glide through 20 Hz jumped). Now the true
   pitch at any height (C0 measures 16.350 Hz). Only the string (its delay line ends at 15 Hz) and the sub still fold.
2. **Low notes carried a noise floor of interpolation images** (C1-A2: -50 to -70 dB below 15 kHz, Vital -63 to -100).
   The lowest mip levels held 1023 / 724 / 512 harmonics in 2048 samples, read in a straight line. Now a 4-point
   (third-order Lagrange) read everywhere and those three levels 4096 long: C1-A2 -76 to -92 dB, C3-C6 -92 dB,
   C7-C8 -118 to -121 dB (Vital -116 to -121). Cost: ~17 MB more table memory (82 -> 99 MB), CPU +6 % on a full 8-voice patch,
   +17 % on 8 voices of 7-voice unison (0.9 % a voice at worst).
3. **Reverb:** Decay now reads as RT60 at 1 kHz (2.5 s set: 2.53 / 2.59 / 2.68 / 2.73 s on room / plate / hall /
   cathedral, where it was 3.4 / 2.9 / 2.7 / 1.1 s). Mode ringing (kurtosis of the late tail, 2.0 = pure noise,
   burst in, Vital 2.5): 3.92 / 3.42 / 3.70 / 2.67 -> 3.02 / 2.63 / 2.78 / 2.65. The decay is a straight line
   (bend 4.7 dB on cathedral, 2.7 on hall -> 0.4-0.6 dB on all four). Each type as loud as before at every Decay.
4. **Ensemble chorus** was almost mono (L/R correlation 0.98 at full mix): now 0.74, as wide as the classic mode,
   at the same level (within 0.3 dB).

## On par or better than Vital

| Test | Ours | Vital |
|---|---|---|
| Pitch, C1-C8 | within 0.12 cent | within 0.17 cent |
| Saw aliasing C1-C8, below 15 kHz (after the fix) | -76 to -121 dB | -63 to -121 dB |
| Hard sync aliasing | -65 to -80 dB | -24 to -41 dB |
| FM aliasing (saw by saw, +12) | -7 to -38 dB | -8 to -35 dB (FM aliases in both) |
| Drive aliasing, full saw in | -34 to -66 dB | -30 to -40 dB (soft / hard clip) |
| DC after any drive type | under -90 dB | |
| Filter stability, 20 ms full-range sweeps at res 0.95 | stable, no overshoot | stable |
| Self-oscillation tuning at 1 kHz | 1003 Hz | 1000 Hz |
| Keytrack 1, C1 -> C3 | 2.00 octaves | |
| Clicks: note on, retrigger, legato, voice steal | at the noise floor | the same |
| Switch mid-note (filter type, wave, filter off) | +7-10 dB duck | filter model switch: a hard click |
| Zipper, 1024-sample automation steps (level / cutoff / pitch) | -85 / -52 / -90 dB | -79 / -49 / -11 dB |
| Glide | smooth (largest step 0.006 semitone) | |
| Silence after FX tails | no denormal CPU rise, -182 dB | -165 dB |
| Sample rate 44.1 / 96 vs 48 kHz | within 0.6 / 2.2 dB (filter stopband) | 0 dB |

Notes, by design: res 0.9 peaks 45 cents under the cutoff (the ladder; Vital tunes it to ±5 c) and drops the bass
13 dB (Vital 9; matched to Serum on purpose, engine.md). Resonance peaks are softer (+11 dB at 0.9 against Vital's +19 to +35).

## CPU (one core, 48 kHz, this container)

| Patch | Ours | Vital |
|---|---|---|
| saw + filter, 1 / 8 voices | 1.22 / 5.31 % | 1.43 / 4.16 % |
| 7-voice unison saw + filter, 1 / 8 voices | 1.39 / 6.76 % | 1.62 / 5.04 % |
| full patch, 8 voices | 7.89 % | 7.54 % |
| idle, no notes | 0.67 % | 0.41 % |

About 0.6 % per added voice: well inside the budget (3 % a voice), 25-35 % above Vital at 8 voices.

Not compared: wavetables other than saw (Vital's need a table loaded), envelope curves (Vital's
display-to-value mapping isn't certain), unison detune curves.
