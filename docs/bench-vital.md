# Engine bench against Vital (11 Dec)

Black-box comparison of the C++ engine (`plugin/engine`, what ships) with Vital 1.x (Linux VST2, run headless
by `tools/bench/vst_bench.cpp`; the plugin itself is never stored in the repo, and its code isn't read). Both synths play the
same scripts (`tools/bench/script.h`); only their output is measured. Run: build `lt_bench.cpp` and `vst_bench.cpp`
(see their headers), then `python3 tools/bench/test_{osc,filter,drive,clicks,smooth,fx,global}.py`
(`BENCH_DIR` = the folder holding the two binaries and the unpacked Vital).

Our engine is set to a clean init (one saw, analog 0, everything else off) plus the setting under test.

## To fix (ranked by how audible)

1. **Oscillators fold up an octave below 20 Hz** (`Voice.h`: `while (center < 20 / fs) center *= 2`). C0 plays C1,
   and a pitch drop or glide that passes ~20 Hz jumps up an octave mid-sweep. Template D (osc 1 at -12) on a low
   note lands there. Vital plays the true pitch.
2. **Low notes carry a noise floor of aliased interpolation images.** C1-A2 (33-110 Hz): non-harmonic energy below 15 kHz
   -50 to -70 dB re the harmonics (Vital -63 to -100), 10-25 dB worse. From C3 up the two are close. Cause: the lowest mip levels
   hold 1023 / 723 / 512 harmonics in 2048-sample tables, read with linear interpolation (2-4 samples a
   harmonic at the top), so the images are not under -90 dB there as engine.md says. Fix: longer tables for
   those levels or a cubic read.
3. **Reverb tail rings more than Vital's:** late-tail spectral peaks 11.5-15.8 dB over the local floor (room worst) against
   9.8-10.6. The decay knob doesn't read as RT60: 2.5 s set gives 2.7-4.0 s (Vital 3.1-3.8). Cathedral's decay
   curve bends 4 dB (a double slope); the others are straight (0.3-0.6 dB).
4. **Ensemble chorus barely widens:** L/R correlation 0.96 at full mix (classic 0.79, hyper 0.34, BBD 0.25;
   Vital 0.81 at half mix). Maybe intended: owner's ear.

## On par or better than Vital

| Test | Ours | Vital |
|---|---|---|
| Pitch, C1-C8 | within 0.12 cent | within 0.17 cent |
| Saw aliasing C3-C8, below 15 kHz | -80 to -98 dB | -91 to -121 dB (both inaudible) |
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
