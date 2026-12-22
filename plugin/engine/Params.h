// Engine constants (port of src/engine/core/params.ts): parameter indices,
// enum option indices, mod matrix sources/destinations, gain staging, the
// mod wheel's moves. Indices come from the generated schema, so the engine
// and data/schema.json can never disagree.
#pragma once
#include <array>
#include <cmath>
#include <cstring>
#include <stdexcept>
#include <string>
#include "Dsp.h"
#include "Wavetable.h"
#include "generated/Schema.h"
#include "generated/ModTargets.h"
#include "generated/Wobble.h"

namespace lt {

constexpr int CONTROL_BLOCK = 16;
constexpr int MAX_UNISON = 7;
constexpr double DUCK_MS = 3;
constexpr double SMOOTH_MS = 15;
constexpr double LIMITER_CEILING_DB = -1;
constexpr double SUBSONIC_HZ = 15;
constexpr double SUBSONIC_Q[2] = {0.5412, 1.3066};
constexpr double VOICE_DC_HZ = 8;
constexpr int OS = 2;
constexpr double XO_Q[4] = {0.5098, 0.6013, 0.9000, 2.5629};
constexpr int SAW_FRAME = 2 * FRAMES_PER_SEGMENT;
/** texture.type index of air hit (the breath): the matrix's Breath destination moves its level. */
constexpr int TEX_BREATH = 4;
constexpr double KEYTRACK_CENTER = 48;

constexpr double PRE_FILTER_GAIN = 0.5;
constexpr double POST_FILTER_GAIN = 1.6;
constexpr double VOICE_GAIN = 0.55;
constexpr double SUB_GAIN = 0.55;

constexpr int WAVE_SINE = 0, WAVE_TRI = 1, WAVE_SAW = 2, WAVE_PULSE = 3, WAVE_PWMSAW = 5, WAVE_STRING = 6;
// the menu's new waves (as params.ts): 7-23 the wave bank's tables, nothing layered or added
constexpr int WAVE_BANK0 = 7;
inline int bankOf(int w) { return w >= WAVE_BANK0 ? w - WAVE_BANK0 : -1; }
constexpr int FILTER_LP = 0, FILTER_BP = 1, FILTER_DIODE = 3, FILTER_NOTCH = 4, FILTER_COMB = 5, FILTER_LPG = 6, FILTER_HP = 7, FILTER_SEM = 8;
constexpr int FILTER_LP12 = 9, FILTER_MS20 = 10, FILTER_PHASER = 11, FILTER_RING = 12, FILTER_DECIM = 13, FILTER_TALK = 14;
constexpr int DIST_SOFT = 0, DIST_HARD = 1, DIST_FOLD = 2, DIST_FUZZ = 4, DIST_AMP = 5;
constexpr double TUBE_BIAS = 0.4;
inline const double TUBE_OFFSET = std::tanh(TUBE_BIAS);
constexpr double HALF_PI = PI / 2;

inline const double TANH_INT_3 = 9.0 / 18 + (4.0 / 3) * std::log(12.0);
/** Antiderivative of fastTanh: x²/18 + (4/3)·ln(x² + 3) inside ±3, linear outside. */
inline double tanhIntegral(double x) {
  if (x > 3) return TANH_INT_3 + (x - 3);
  if (x < -3) return TANH_INT_3 + (-x - 3);
  const double x2 = x * x;
  return x2 / 18 + (4.0 / 3) * std::log(x2 + 3);
}

/** Fuzz: a guitar fuzz pedal's curve, piecewise linear so its antiderivative is exact (see params.ts). */
constexpr double FUZZ_DEAD = 0.1, FUZZ_SLOPE = 2.4, FUZZ_TOP = 1, FUZZ_BOTTOM = -0.55;
constexpr double FUZZ_VP = FUZZ_DEAD + FUZZ_TOP / FUZZ_SLOPE, FUZZ_VN = -FUZZ_DEAD + FUZZ_BOTTOM / FUZZ_SLOPE;
inline double fuzz(double v) {
  if (v > FUZZ_DEAD) return v >= FUZZ_VP ? FUZZ_TOP : FUZZ_SLOPE * (v - FUZZ_DEAD);
  if (v < -FUZZ_DEAD) return v <= FUZZ_VN ? FUZZ_BOTTOM : FUZZ_SLOPE * (v + FUZZ_DEAD);
  return 0;
}
inline double fuzzIntegral(double v) {
  const double h = 0.5 * FUZZ_SLOPE;
  if (v > FUZZ_DEAD) return v >= FUZZ_VP ? h * (FUZZ_VP - FUZZ_DEAD) * (FUZZ_VP - FUZZ_DEAD) + FUZZ_TOP * (v - FUZZ_VP) : h * (v - FUZZ_DEAD) * (v - FUZZ_DEAD);
  if (v < -FUZZ_DEAD) return v <= FUZZ_VN ? h * (FUZZ_VN + FUZZ_DEAD) * (FUZZ_VN + FUZZ_DEAD) + FUZZ_BOTTOM * (v - FUZZ_VN) : h * (v + FUZZ_DEAD) * (v + FUZZ_DEAD);
  return 0;
}
/** The fuzz's bias grows with the drive (a fraction of the input before the gain). */
constexpr double FUZZ_BIAS_REL = 0.12;

constexpr int LFO_SINE = 0, LFO_TRI = 1, LFO_SAW_UP = 2, LFO_SAW_DOWN = 3, LFO_SQUARE = 4, LFO_SH = 5, LFO_WANDER = 6;
// Per-note shapes: each voice runs its own from the note's start (bloom 0 -> 1, drop 1 -> 0, a held random value).
constexpr int LFO_BLOOM = 7, LFO_DROP = 8, LFO_NOTE = 9;
// The old drift sources as shapes (shared, free running): drift glides to random points, slow drift curves between them.
constexpr int LFO_DRIFT = 10, LFO_SLOW_DRIFT = 11;
constexpr int LFO_DRIFT_DOWN = 12, LFO_VIBRATO = 13;
constexpr int LFO_VIB_TRI = 14, LFO_VIB_SAW_UP = 15, LFO_VIB_SAW_DOWN = 16, LFO_VIB_SQUARE = 17;
inline bool isVibrato(int shape) { return shape >= LFO_VIBRATO && shape <= LFO_VIB_SQUARE; }
inline double vibWave(int shape, double x) {
  switch (shape) {
    case LFO_VIB_TRI: { const double p = std::fmod(x + 0.25, 1.0); return p < 0.5 ? 4 * p - 1 : 3 - 4 * p; }
    case LFO_VIB_SAW_UP: return 2 * x - 1;
    case LFO_VIB_SAW_DOWN: return 1 - 2 * x;
    case LFO_VIB_SQUARE: return x < 0.5 ? 1 : -1;
    default: return std::sin(2 * PI * x);
  }
}
inline bool lfoPerNote(int shape) { return (shape >= LFO_BLOOM && shape <= LFO_NOTE) || shape == LFO_DRIFT_DOWN || (shape >= 13 && shape <= 17); }
inline double lfoBendPow(double bend) { return std::pow(4.0, 2 * bend - 1); }
constexpr int LFO_COUNT = 6;
/** wobble.shape option indices with their own handling (the rest are WOB_TEMPLATE_ARRAYS). */
constexpr int WOB_RANDOM = 6, WOB_CUSTOM = 7;
constexpr int SLOT_COUNT = 9;  // the mod matrix's rows
// the LFO note values (lfo<n>.sync's options, as params.ts): down to 1/128, straight, dotted and triplet (owner's call, 22 Dec)
constexpr double SYNC_BEATS[26] = {0, 16, 8, 4, 8.0 / 3, 2, 3, 4.0 / 3, 1, 1.5, 2.0 / 3, 0.5, 0.75, 1.0 / 3, 0.25, 0.375, 1.0 / 6,
                                   0.125, 0.1875, 1.0 / 12, 0.0625, 0.09375, 1.0 / 24, 1.0 / 32, 3.0 / 64, 1.0 / 48};

constexpr int SRC_LFO1 = 1, SRC_LFO2 = 2, SRC_MOD_ENV = 3, SRC_AMP_ENV = 4, SRC_VEL = 5, SRC_KEY = 6, SRC_MODWHEEL = 7,
              SRC_LFO3 = 8, SRC_LFO4 = 9, SRC_LFO5 = 10, SRC_LFO6 = 11;
constexpr int SRC_COUNT = 12;
constexpr int SRC_LFO[6] = {SRC_LFO1, SRC_LFO2, SRC_LFO3, SRC_LFO4, SRC_LFO5, SRC_LFO6};
constexpr int D_PITCH = 1, D_OSC1_PITCH = 2, D_OSC2_PITCH = 3, D_OSC1_WT = 4, D_OSC2_WT = 5, D_OSC1_PW = 6, D_OSC2_PW = 7,
              D_OSC1_LEVEL = 8, D_OSC2_LEVEL = 9, D_DETUNE = 10, D_FM = 11 /* FM was removed (owner's call): its two slots stay so the others keep their numbers */, D_SUB = 12, D_NOISE = 13, D_DRIVE = 14,
              D_CUTOFF = 15, D_RES = 16, D_VOWEL = 17, D_DIST_DRIVE = 18, D_DIST_MIX = 19, D_AMP = 20, D_LFO1_RATE = 21,
              D_LFO2_RATE = 22, D_FM2 = 23, D_CRUSH = 24, D_LFO3_RATE = 25, D_LFO4_RATE = 26, D_CHORUS_DEPTH = 27,
              D_PHASER_MIX = 28, D_DELAY_TIME = 29, D_DELAY_MIX = 30, D_REVERB_MIX = 31, D_WIDTH = 32, D_TAPE_WOW = 33,
              D_DIST_TONE = 34, D_TEXTURE = 35, D_VIBRATO = 36, D_BREATH = 37, D_OSC_PITCH = 38, D_NOISE_PITCH = 39,
              D_SUB_PITCH = 40, D_LFO5_RATE = 41, D_LFO6_RATE = 42,
              D_SHAPE = 43, D_OSC1_DETUNE = 44, D_OSC2_DETUNE = 45, D_OSC12_LEVEL = 46,
              // the LFO page's own filters (whole, A+B, A, B, Sub, Noise), apart from the OSC page's filter
              D_LF_ALL = 47, D_LF_AB = 48, D_LF_A = 49, D_LF_B = 50, D_LF_SUB = 51, D_LF_NOISE = 52,
              // RUIN's drives: all at once, or the drive in box 1-8 (54-61), relative to its own Drive
              D_RUIN_DRIVES = 53, D_RUIN_DRIVE1 = 54,
              D_PAN = 62, D_PAN_AB = 63, D_PAN_A = 64, D_PAN_B = 65, D_PAN_SUB = 66;  // (as params.ts)
constexpr double LF_OPEN_HZ = 20000, LF_OCTAVES = 8;
inline bool isPitchDest(int d) { return d == D_PITCH || d == D_OSC1_PITCH || d == D_OSC2_PITCH || d == D_OSC_PITCH || d == D_SUB_PITCH; }
// every dial an LFO can be connected to: destinations 62+ (as params.ts)
constexpr int D_PARAM0 = 67;
constexpr int LIVE_DIALS = 23;  // moved dials reported to the page (as params.ts)
constexpr int DEST_COUNT = D_PARAM0 + MOD_TARGET_COUNT;
constexpr double TEXTURE_GAIN = 0.5;
/** Sound layers for solo / mute (Synth::setMonitor bit positions). */
constexpr int MON_OSC1 = 0, MON_OSC2 = 1, MON_SUB = 2, MON_NOISE = 3, MON_BREATH = 4, MON_TEXTURE = 5;


inline bool wheelMovingDest(int d) {
  switch (d) {
    case D_NOISE: case D_BREATH: case D_VIBRATO: case D_TAPE_WOW: case D_DETUNE: case D_TEXTURE: case D_CRUSH:
    case D_PITCH: case D_OSC_PITCH: case D_LFO2_RATE: case D_CHORUS_DEPTH: case D_REVERB_MIX: case D_DELAY_MIX: case D_WIDTH:
      return true;
    default:
      return false;
  }
}

struct WheelStep { int dest; double amount; };
struct WheelMove { int count; WheelStep steps[6]; };
/** Mod wheel moves (wheel.preset option order): what a fully raised wheel adds to each destination. */
inline const WheelMove WHEEL_MOVES[8] = {
  {6, {{D_AMP, 0.2}, {D_CUTOFF, 0.22}, {D_DRIVE, 0.25}, {D_NOISE, 0.04}, {D_BREATH, 0.12}, {D_OSC_PITCH, 0.0008}}},    // pressure
  {6, {{D_DIST_DRIVE, 0.4}, {D_DRIVE, 0.3}, {D_RES, 0.22}, {D_DIST_TONE, 0.15}, {D_CUTOFF, 0.08}, {D_AMP, -0.15}}},   // snarl
  {4, {{D_CUTOFF, 0.42}, {D_DIST_TONE, 0.15}, {D_RES, 0.05}, {D_WIDTH, 0.15}}},                                      // open
  {6, {{D_CUTOFF, -0.26}, {D_WIDTH, -0.5}, {D_REVERB_MIX, -0.2}, {D_DELAY_MIX, -0.15}, {D_RES, 0.1}, {D_AMP, -0.1}}}, // choke
  {3, {{D_VIBRATO, 0.4}, {D_BREATH, 0.05}, {D_CUTOFF, 0.03}}},                                                       // vibrato
  {5, {{D_TAPE_WOW, 0.6}, {D_DETUNE, 0.15}, {D_CHORUS_DEPTH, 0.3}, {D_OSC_PITCH, -0.002}, {D_LFO2_RATE, 0.3}}},      // unstable
  {4, {{D_TAPE_WOW, 0.3}, {D_CRUSH, 0.35}, {D_DIST_TONE, -0.15}, {D_CUTOFF, -0.12}}},                               // decay
  {5, {{D_REVERB_MIX, 0.45}, {D_DELAY_MIX, 0.3}, {D_WIDTH, 0.45}, {D_CHORUS_DEPTH, 0.3}, {D_AMP, -0.2}}},        // bloom
};
constexpr int LFO_RATE_DEST[6] = {D_LFO1_RATE, D_LFO2_RATE, D_LFO3_RATE, D_LFO4_RATE, D_LFO5_RATE, D_LFO6_RATE};

constexpr double VOWELS[5][3] = {{730, 1090, 2440}, {530, 1840, 2480}, {270, 2290, 3010}, {570, 840, 2410}, {300, 870, 2240}};
constexpr double FORMANT_GAIN[3] = {1, 0.5, 0.25};

inline int paramIndex(const char* id) {
  for (int i = 0; i < PARAM_COUNT; i++)
    if (std::strcmp(PARAMS[i].id, id) == 0) return i;
  throw std::runtime_error(std::string("Unknown parameter: ") + id);
}

/** Parameter indices, resolved once from the generated schema (params.ts P). */
struct ParamIndex {
  struct Osc { int wave, semi, fine, pw, wt, voices, detune, spread, level, hp, fType, fKey; };
  struct Lfo { int shape, rate, sync, retrig, fade, phase, bend, vibRate, vibDepth; };
  struct Slot { int src, dst, amt, on; };
  struct Eq { int type, freq, gain, q; };
  struct Bell { int type, freq, gain, q, range, dir, vrange; };
  struct GrindStage { int on, filter, freq, range, rate, clock, width, depth, dtype, drive, mix, filterOn, driveOn, dFreq, dWidth, dTone, dDyn, fLevel, dLevel, eqOn, eqLevel, eqScale, eqCount; Eq eq[4]; Bell bells[4]; int bellLink, bellCount, dAuto, phOn, phLevel, phNotches, phCenter, phSpread, phAmount, phRate, phClock, phFeedback, phStereo; };
  int legato, glide, octave, velocity, analog;
  Osc osc[2];
  int strTone, strDecay, accent, ampBend[3], modBend[3], chorusMode;
  int subWave, subOct, subLevel, subClip, midClip, subFType, subFCut, subFKey, subDirect;
  int texPan, texDirect, texFType, texFCut, texFKey;
  int routeA, routeB, routeN, routeS, postCut, fMix, noise, drive, halfSpeed;
  int texType, texLevel, texTone, texDensity, texOct, texKey, texTail;
  int fType, cutoff, res, keytrack, envAmt, modEnvOn, vowel;
  int dType, dDrive, dMix, dTone, dSplit, dBandHz, dBandOct, dDyn, crushMix, crushBits, crushRate, crushLowcut, tapeLowcut, tapeWow, dOut;
  int osc2Sync, fmAmt;
  int driveOn, filterOn, distOn, crushOn, tapeOn, vibOn, lfoOn[6], modOn, eqOn, chorusOn, flangerOn,
      phaserOn, shifterOn, shifterMode, reverbOn;
  int wheelMove, wheelPreset;
  // the four custom LFOs: 'wobble.*' and 'wobble2.*' .. 'wobble4.*'
  struct Wob { int on, rate, free, hz, shape, pts, phase, smooth, oneShot, master, dests[4], amts[4], offs[4], x[32], y[32], s[32]; };
  Wob wob[4];
  int flangerMix, flangerRate, flangerFb, shifterMidiOct, shifterMidiSemi, shifterMidiLink, shifterOct, shifterSemi, shifterFine, shifterMix, shifterFb, shifterGrain, shifterFormant;
  int hyperOn, hyperRate, hyperDetune, hyperRetrig, hyperUnison, hyperMix, hyperSize, hyperDimMix;
  int reverbType, reverbDecay, reverbPre, reverbOct, eqHighcut;
  int amp[4], mod[4], vibDepth, vibRate, vibDelay, vibFade;
  Lfo lfo[6];
  Slot slots[SLOT_COUNT];
  int chorusMix, chorusDepth, phaserMix, phaserRate, reverbMix, chorusLowcut, reverbLowcut, hyperLowcut, ottOn, ottDepth, ottLowcut;
  Eq eq[4];
  int eqScale, outGain, poly;
  int grindOn, grindMix, grindLowcut, grindKey, grindOneShot, grindOneShotUp, grindNoiseThru, grindOtt, grindOtt2, grindOttBox2, grindOttDrives2, grindOttFilters2, grindOttBox, grindOttDrives, grindOttFilters, grindOut;
  int grindSlot[8];
  GrindStage grind[8];

  ParamIndex() {
    auto ix = [](const std::string& s) { return paramIndex(s.c_str()); };
    legato = ix("voice.legato"); glide = ix("voice.glide"); octave = ix("voice.octave"); velocity = ix("voice.velocity"); analog = ix("voice.analog");
    for (int n = 0; n < 2; n++) {
      const std::string o = "osc" + std::to_string(n + 1) + ".";
      osc[n] = {ix(o + "wave"), ix(o + "semi"), ix(o + "fine"), ix(o + "pulse_width"), ix(o + "wt_pos"), ix(o + "unison_voices"),
                ix(o + "unison_detune"), ix(o + "unison_spread"), ix(o + "level"), ix(o + "highpass"),
                ix(o + "filter_type"), ix(o + "filter_key")};
    }
    strTone = ix("string.tone"); strDecay = ix("string.decay");
    accent = ix("filter.accent"); chorusMode = ix("chorus.mode");
    const char* bends[3] = {"attack_bend", "decay_bend", "release_bend"};
    for (int b = 0; b < 3; b++) {
      ampBend[b] = ix(std::string("amp_env.") + bends[b]);
      modBend[b] = ix(std::string("mod_env.") + bends[b]);
    }
    subWave = ix("sub.wave"); subOct = ix("sub.octave"); subLevel = ix("sub.level"); subClip = ix("sub.clip"); midClip = ix("clip.mid");
    subFType = ix("sub.filter_type"); subFCut = ix("sub.filter_cutoff"); subFKey = ix("sub.filter_key"); subDirect = ix("sub.direct");
    texPan = ix("texture.pan"); texDirect = ix("texture.direct"); texFType = ix("texture.filter_type"); texFCut = ix("texture.filter_cutoff"); texFKey = ix("texture.filter_key");
    routeA = ix("filter.route_a"); routeB = ix("filter.route_b"); routeN = ix("filter.route_n"); routeS = ix("filter.route_s");
    postCut = ix("clip.low_cut"); fMix = ix("filter.mix");
    noise = ix("noise.level"); drive = ix("drive.amount"); halfSpeed = ix("voice.halfspeed");
    texType = ix("texture.type"); texLevel = ix("texture.level"); texTone = ix("texture.tone"); texDensity = ix("texture.density");
    texOct = ix("texture.octave"); texKey = ix("texture.key"); texTail = ix("texture.tail");
    fType = ix("filter.type"); cutoff = ix("filter.cutoff"); res = ix("filter.resonance"); keytrack = ix("filter.keytrack");
    envAmt = ix("filter.env_amount"); modEnvOn = ix("mod_env.on"); vowel = ix("filter.vowel");
    dType = ix("dist.type"); dDrive = ix("dist.drive"); dMix = ix("dist.mix"); dTone = ix("dist.post_tone"); dSplit = ix("dist.clean_below"); dBandHz = ix("dist.band_freq"); dBandOct = ix("dist.band_width"); dDyn = ix("dist.dyn"); dOut = ix("dist.output");
    crushMix = ix("crush.mix"); crushBits = ix("crush.bits"); crushRate = ix("crush.rate"); crushLowcut = ix("crush.lowcut"); tapeLowcut = ix("tape.lowcut");
    tapeWow = ix("tape.wow");
    osc2Sync = ix("osc2.sync"); fmAmt = ix("fm.amount");
    driveOn = ix("drive.on"); filterOn = ix("filter.on"); distOn = ix("dist.on"); crushOn = ix("crush.on");
    tapeOn = ix("tape.on"); vibOn = ix("vibrato.on");
    for (int n = 0; n < 6; n++) lfoOn[n] = ix("lfo" + std::to_string(n + 1) + ".on");
    modOn = ix("mod.on"); eqOn = ix("eq.on"); chorusOn = ix("chorus.on"); flangerOn = ix("flanger.on");
    phaserOn = ix("phaser.on"); shifterOn = ix("shifter.on"); shifterMode = ix("shifter.mode"); reverbOn = ix("reverb.on");
    wheelMove = ix("wheel.move"); wheelPreset = ix("wheel.preset");
    for (int n = 0; n < 4; n++) {
      const std::string w = n == 0 ? "wobble." : "wobble" + std::to_string(n + 1) + ".";
      Wob& o = wob[n];
      o.on = ix(w + "on"); o.rate = ix(w + "rate"); o.free = ix(w + "free"); o.hz = ix(w + "hz"); o.shape = ix(w + "shape"); o.pts = ix(w + "points");
      o.phase = ix(w + "phase"); o.smooth = ix(w + "smooth"); o.oneShot = ix(w + "oneshot"); o.master = ix(w + "master");
      o.dests[0] = ix(w + "dest"); o.dests[1] = ix(w + "dest2"); o.dests[2] = ix(w + "dest3"); o.dests[3] = ix(w + "dest4");
      for (int k = 0; k < 4; k++) {
        o.amts[k] = ix(w + "amt" + std::to_string(k + 1));
        o.offs[k] = ix(w + "offset" + std::to_string(k + 1));
      }
      for (int i = 0; i < 32; i++) {
        const std::string k = std::to_string(i + 1);
        o.x[i] = ix(w + "x" + k);
        o.y[i] = ix(w + "y" + k);
        o.s[i] = ix(w + "s" + k);
      }
    }
    flangerMix = ix("flanger.mix"); flangerRate = ix("flanger.rate"); flangerFb = ix("flanger.feedback");
    hyperOn = ix("hyper.on"); hyperRate = ix("hyper.rate"); hyperDetune = ix("hyper.detune"); hyperRetrig = ix("hyper.retrig");
    hyperUnison = ix("hyper.unison"); hyperMix = ix("hyper.mix"); hyperSize = ix("hyper.size"); hyperDimMix = ix("hyper.dim_mix");
    shifterMidiOct = ix("shifter.midi_oct"); shifterMidiSemi = ix("shifter.midi_semi"); shifterMidiLink = ix("shifter.midi_link");
    shifterOct = ix("shifter.oct"); shifterSemi = ix("shifter.semi"); shifterFine = ix("shifter.fine"); shifterMix = ix("shifter.mix");
    shifterFb = ix("shifter.feedback"); shifterGrain = ix("shifter.grain"); shifterFormant = ix("shifter.formant");
    reverbType = ix("reverb.type"); reverbDecay = ix("reverb.decay"); reverbPre = ix("reverb.predelay"); reverbOct = ix("reverb.octave");
    eqHighcut = ix("eq.highcut");
    const char* stages[4] = {"attack", "decay", "sustain", "release"};
    for (int s = 0; s < 4; s++) {
      amp[s] = ix(std::string("amp_env.") + stages[s]);
      mod[s] = ix(std::string("mod_env.") + stages[s]);
    }
    vibDepth = ix("vibrato.depth"); vibRate = ix("vibrato.rate"); vibDelay = ix("vibrato.delay"); vibFade = ix("vibrato.fade");
    for (int n = 0; n < 6; n++) {
      const std::string l = "lfo" + std::to_string(n + 1) + ".";
      lfo[n] = {ix(l + "shape"), ix(l + "rate"), ix(l + "sync"), ix(l + "retrigger"), ix(l + "fade"), ix(l + "phase"), ix(l + "bend"), ix(l + "vib_rate"), ix(l + "vib_depth")};
    }
    for (int n = 0; n < SLOT_COUNT; n++) {
      const std::string m = "mod" + std::to_string(n + 1) + ".";
      slots[n] = {ix(m + "source"), ix(m + "dest"), ix(m + "amount"), ix(m + "on")};
    }
    chorusMix = ix("chorus.mix"); chorusDepth = ix("chorus.depth"); phaserMix = ix("phaser.mix"); phaserRate = ix("phaser.rate");
    reverbMix = ix("reverb.mix");
    ottOn = ix("ott.on"); ottDepth = ix("ott.depth"); ottLowcut = ix("ott.lowcut");
    chorusLowcut = ix("chorus.lowcut"); reverbLowcut = ix("reverb.lowcut"); hyperLowcut = ix("hyper.lowcut");
    for (int b = 0; b < 4; b++) {
      const std::string e = "eq.b" + std::to_string(b + 1) + "_";
      eq[b] = {ix(e + "type"), ix(e + "freq"), ix(e + "gain"), ix(e + "q")};
    }
    eqScale = ix("eq.scale");
    outGain = ix("output.gain"); poly = ix("voice.polyphony");
    grindOn = ix("grind.on"); grindMix = ix("grind.mix"); grindLowcut = ix("grind.lowcut"); grindKey = ix("grind.key");
    grindOneShot = ix("grind.oneshot"); grindOneShotUp = ix("grind.oneshot_dir"); grindNoiseThru = ix("grind.noise_thru"); grindOtt = ix("grind.ott"); grindOttBox = ix("grind.ott_box"); grindOttDrives = ix("grind.ott_drives"); grindOttFilters = ix("grind.ott_filters"); grindOtt2 = ix("grind.ott2"); grindOttBox2 = ix("grind.ott_box2"); grindOttDrives2 = ix("grind.ott_drives2"); grindOttFilters2 = ix("grind.ott_filters2"); grindOut = ix("grind.output");
    for (int k = 0; k < 8; k++) grindSlot[k] = ix("grind.slot" + std::to_string(k + 1));
    for (int n = 0; n < 8; n++) {
      const std::string g = "grind" + std::to_string(n + 1) + ".";
      grind[n] = {ix(g + "on"), ix(g + "filter"), ix(g + "freq"), ix(g + "range"), ix(g + "rate"), ix(g + "clock"),
                  ix(g + "width"), ix(g + "depth"), ix(g + "drive_type"), ix(g + "drive"), ix(g + "mix"), ix(g + "filter_on"), ix(g + "drive_on"), ix(g + "drive_freq"), ix(g + "drive_width"), ix(g + "drive_tone"), ix(g + "drive_dyn"), ix(g + "filter_level"), ix(g + "drive_level"), ix(g + "eq_on"), ix(g + "eq_level"), ix(g + "eq_scale"), ix(g + "eq_count")};
      for (int b = 0; b < 4; b++) {
        const std::string e = g + "eq_b" + std::to_string(b + 1) + "_";
        grind[n].eq[b] = {ix(e + "type"), ix(e + "freq"), ix(e + "gain"), ix(e + "q")};
        const std::string bl = g + "bell" + std::to_string(b + 1) + "_";
        grind[n].bellLink = ix(g + "bell_link");
        grind[n].bellCount = ix(g + "bell_count");
        grind[n].dAuto = ix(g + "drive_auto");
        grind[n].phOn = ix(g + "phaser_on");
        grind[n].phLevel = ix(g + "phaser_level");
        grind[n].phNotches = ix(g + "ph_notches");
        grind[n].phCenter = ix(g + "ph_center");
        grind[n].phSpread = ix(g + "ph_spread");
        grind[n].phAmount = ix(g + "ph_amount");
        grind[n].phRate = ix(g + "ph_rate");
        grind[n].phClock = ix(g + "ph_clock");
        grind[n].phFeedback = ix(g + "ph_feedback");
        grind[n].phStereo = ix(g + "ph_stereo");
        grind[n].bells[b] = {ix(bl + "type"), ix(bl + "freq"), ix(bl + "gain"), ix(bl + "q"), ix(bl + "range"), ix(bl + "dir"), ix(bl + "vrange")};
      }
    }
  }
};

inline const ParamIndex& PI_() {
  static const ParamIndex p;
  return p;
}

}  // namespace lt
