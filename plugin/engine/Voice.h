// One synth voice (port of src/engine/core/voice.ts): oscillators (+FM) and noise →
// [2× oversampled: drive → filter] → DC filter → amp (RUIN, DRIVE, crush and tape: Bus.h, on the summed voices),
// + clean mono sub.
// Plugin addition: per-note MPE (bend, pressure, slide), zero unless an MPE
// controller sends it, so the sound is the prototype's otherwise.
#pragma once
#include <array>
#include <cmath>
#include <vector>
#include "Dsp.h"
#include "Fx.h"
#include "Grind.h"
#include "Oversample.h"
#include "Params.h"
#include "VoiceFx.h"
#include "Wavetable.h"

namespace lt {

constexpr double MID_CLIP_REF = 0.8;
/** A 12 dB low-pass (Simper's SVF, Q 0.707) for the LFO page's filters (port of Svf12 in voice.ts). */
template <int CH>
struct Svf12 {
  bool on = false;
  double a1 = 1, a2 = 0, a3 = 0;
  double ic1[CH] = {}, ic2[CH] = {};
  void set(double fc) {
    const double g = std::tan(3.141592653589793 * fc), k = std::sqrt(2.0);
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
  }
  double process(double x, int c) {
    const double i1 = ic1[c], i2 = ic2[c];
    const double v3 = x - i2;
    const double v1 = a1 * i1 + a2 * v3;
    const double v2 = i2 + a2 * i1 + a3 * v3;
    ic1[c] = 2 * v1 - i1;
    ic2[c] = 2 * v2 - i2;
    return v2;
  }
  void reset() {
    for (int c = 0; c < CH; c++) ic1[c] = ic2[c] = 0;
  }
};
/** polyBLEP residual for a unit step at phase 0 (t in 0..1, dt = phase increment). */
/** Third-order Lagrange interpolation between x0 and x1 (f in 0..1), from the points around them (as voice.ts). */
inline double lagrange4(double xm1, double x0, double x1, double x2, double f) {
  const double fp1 = f + 1, fm1 = f - 1, fm2 = f - 2, d = f * fm1;
  return (-d * fm2 / 6) * xm1 + (fp1 * fm1 * fm2 * 0.5) * x0 - (fp1 * f * fm2 * 0.5) * x1 + (fp1 * d / 6) * x2;
}
inline double polyBlep(double t, double dt) {
  if (t < dt) {
    const double x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const double x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}
constexpr double DRIVE_TOP = 0.85, DRIVE_TOP_COMP = 0.25;  // the filter box drive's hard top (voice.ts)
constexpr double SUB_CLIP_HARD_DB = 36;  // the sub clip's near-square top (voice.ts)
/** The sub routed into the main filter arrives at about the level the clean path would have had. */
constexpr double SUB_ROUTE_GAIN = 1 / (VOICE_GAIN * PRE_FILTER_GAIN * POST_FILTER_GAIN);
/** Unison voice j's side of n (uniSide in voice.ts). */
inline double uniSide(int j, int n) {
  if (n % 2 == 1 && j == (n - 1) / 2) return 0;
  return j < n / 2.0 ? (j % 2 == 0 ? 1.0 : -1.0) : -uniSide(n - 1 - j, n);
}

struct OscState {
  std::array<double, MAX_UNISON> phase{}, inc{}, panL{}, panR{}, drift{}, driftTarget{}, held{};
  int voices = 1;
  double gain = 0;
  int wave = WAVE_SAW;
  int baseA = 0, baseB = 0, baseSaw = 0, tsize = TABLE_SIZE;
  double frac = 0, pw = 0.5, lastSpread = -1;
  int lastVoices = -1;
  double pL = 1, pR = 1, pLStep = 0, pRStep = 0;  // Pan A / B (as voice.ts)
};

class Voice {
 public:
  int note = 48;
  double pitch = 48;
  double velocity = 1;
  bool gate = false;
  long long order = 0;
  /** The main filter's current cutoff (Hz) and resonance, for the texture bed's copy of it. */
  double fcNow = 1000, resNow = 0;
  int tail = 0;
  double subOn = 1;
  /** The bar position in beats (0..4) and the tempo in beats per second, set by the synth: GRIND's clock. */
  double beatPos = 0, bps = 2;
  Envelope ampEnv;
  std::array<double, DEST_COUNT> dst{};
  // MPE: the MIDI channel this note came from (-1 = none) and its expression.
  int channel = -1;
  double mpeBend = 0;      // semitones
  double mpePressure = 0;  // 0..1
  double mpeSlide = 0.5;   // 0..1, 0.5 = neutral

  Voice(double fs_, const double* cur_, const float* table_, uint32_t seed, const double* dstMask_, const double* layerGate_ = nullptr)
      : fs(fs_), cur(cur_), table(table_), rng(seed), dstMask(dstMask_), layerGate(layerGate_),
        combL((int)std::ceil((fs_ * OS) / 20)), combR((int)std::ceil((fs_ * OS) / 20)),
        strings{KarplusString((int)std::ceil(fs_ / 15)), KarplusString((int)std::ceil(fs_ / 15))}, subClip(fs_, SUB_CLIP_HARD_DB), midClip(fs_) {
    tex = Texture(seed);
    subRamp = 1 / (0.01 * fs);
    voiceDcL.setHighpass(VOICE_DC_HZ, SQRT1_2, fs);
    voiceDcR.setHighpass(VOICE_DC_HZ, SQRT1_2, fs);
    lfoFade.fill(1); vibAmt.fill(-1); srcMax.fill(1);
    driveF.fill(tanhIntegral(0));
    Rng card(seed ^ 0x6c8e9cf5u);
    cardTune = card.next();
    cardCut = card.next();
    cardEnv = card.next();
    cardLevel = card.next();
  }

  bool active() const { return ampEnv.stage != 0; }

  // How far a per-note LFO shape is through its cycle (0..1).
  double lfoProgress(int l) const { return lfoProg[l]; }

  // A per-note LFO shape's value: bloom rises 0 -> 1 (eased), drop falls 1 -> 0 (fast first), per note holds its random value.
  double lfoNow(int l) const {
    const auto& P = PI_();
    const double x = lfoProg[l];
    switch ((int)cur[P.lfo[l].shape]) {
      case LFO_BLOOM: return 0.5 - 0.5 * std::cos(PI * x);
      case LFO_DROP: return std::pow(1 - x, 2 * lfoBendPow(cur[P.lfo[l].bend]));
      case LFO_DRIFT_DOWN: return -std::fmin(1.0, std::pow(x, 2.5 * lfoBendPow(cur[P.lfo[l].bend])) + 0.03 * x * std::sin(2 * PI * 5.3 * x));
      case LFO_VIBRATO: case LFO_VIB_TRI: case LFO_VIB_SAW_UP: case LFO_VIB_SAW_DOWN: case LFO_VIB_SQUARE: {
        const double w = src[SRC_MODWHEEL];  // the wheel sets the width (squared)
        return vibWave((int)cur[P.lfo[l].shape], x) * w * w;
      }
      default: return lfoRand[l];
    }
  }

  /** Where GRIND stage i's filter is right now (Hz), or -1 when the stage (or the chain) is off. */

  // ---------------------------------------------------------------- notes

  void start(int n, double vel, bool glide, bool retrigger, long long ord) {
    const auto& P = PI_();
    const bool sounding = ampEnv.stage != 0;
    note = n;
    if (!glide || !hasPlayed) pitch = n;
    hasPlayed = true;
    gate = true;
    order = ord;
    tail = 40;
    if (!retrigger) return;
    velocity = clampd(vel, 0, 1);
    // the hits burst on each new note (harder notes bigger)
    tex.trigger(vel);
    if (!sounding) {
      tex.reset();
      texF.reset();
      texPos = 1;
      texPrev[0] = texPrev[1] = texCur[0] = texCur[1] = 0;
      for (auto& o : osc)
        for (int j = 0; j < MAX_UNISON; j++)
          o.phase[j] = j == 0 ? 0 : 0.5 * (rng.next() + 1);
      subPhase = 0;
      syncPhase = 0;
      fmPhase = 0;
      osc[1].held.fill(0);
      ladL.reset();
      ladR.reset();
      upL.reset();
      upR.reset();
      dnL.reset();
      dnR.reset();
    }
    noteCutoffJitter = rng.next();
    noteEnvJitter = cur[P.poly] > 1.5 ? 1 + 0.12 * cur[P.analog] * rng.next() : 1;
    const double noteHz = 440 * std::pow(2.0, (n + 12 * cur[P.octave] - 69) / 12);
    for (int k = 0; k < 2; k++) {
      if ((int)cur[P.osc[k].wave] == WAVE_STRING) {
        const double hz = noteHz * std::pow(2.0, cur[P.osc[k].semi] / 12);
        strings[k].pluck(fs / hz);
      }
    }
    ampEnv.trigger();
    modEnv.trigger();
    for (int l = 0; l < LFO_COUNT; l++) {
      lfoFade[l] = 1;  // no LFO fades in now: VIBRATO is played with the mod wheel
      lfoProg[l] = 0;
      vibSm[l] = 0;
      lfoRand[l] = rng.next();
    }
    noteTime = 0;
    vibPhase = 0.5 * (rng.next() + 1);
    vibRate = cur[P.vibRate] * (1 + 0.05 * rng.next());
  }

  void release() {
    gate = false;
    ampEnv.release();
    modEnv.release();
  }

  void reset() {
    gate = false;
    ampEnv.reset();
    modEnv.reset();
    lfAll.reset(); lfAllSub.reset(); lfA.reset(); lfB.reset(); lfS.reset(); lfN.reset();
    ladL.reset();
    ladR.reset();
    for (int i = 0; i < 2; i++) {
      bpL[i].reset();
      bpR[i].reset();
    }
    for (int i = 0; i < 3; i++) {
      fmtL[i].reset();
      fmtR[i].reset();
    }
    upL.reset();
    upR.reset();
    dnL.reset();
    dnR.reset();
    voiceDcL.reset();
    voiceDcR.reset();
    for (auto& f : notchL) f.reset();
    for (auto& f : notchR) f.reset();
    lpgL.reset();
    lpgR.reset();
    semL.reset();
    semR.reset();
    lp12L.reset();
    lp12R.reset();
    ms20L.reset();
    ms20R.reset();
    for (int i = 0; i < 4; i++) phL[i] = phR[i] = 0;
    phFbL = phFbR = 0;
    decL = decR = 0;
    combL.reset();
    combR.reset();
    for (auto& st : strings) st.reset();
    subClip.reset();
    midClip.reset();
    subDelay.fill(0);
    for (auto& f : oscF) f.reset();
    subF.reset();
    postCut.reset();
    upBL.reset();
    upBR.reset();
    tail = 0;
  }

  void applyDiscrete() {
    const auto& P = PI_();
    for (int n = 0; n < 2; n++) {
      osc[n].wave = (int)cur[P.osc[n].wave];
      osc[n].voices = (int)cur[P.osc[n].voices];
    }
    filterType = (int)cur[P.fType];
    subWave = (int)cur[P.subWave];
  }

  // ---------------------------------------------------------- control rate

  void control(const double* gsrc, double bend, const double* xdst) {
    const auto& P = PI_();
    // the voice card (poly only, scaled by Analog) and this note's jitter stretch the envelope times
    const double card = cur[P.poly] > 1.5 ? cur[P.analog] : 0;
    const double et = (1 + 0.2 * card * cardEnv) * noteEnvJitter;
    ampEnv.set(cur[P.amp[0]] * et, cur[P.amp[1]] * et, cur[P.amp[2]], cur[P.amp[3]] * et, fs, cur[P.ampBend[0]], cur[P.ampBend[1]], cur[P.ampBend[2]]);
    modEnv.set(cur[P.mod[0]] * et, cur[P.mod[1]] * et, cur[P.mod[2]], cur[P.mod[3]] * et, fs, cur[P.modBend[0]], cur[P.modBend[1]], cur[P.modBend[2]]);

    const double glideMs = cur[P.glide];
    if (glideMs > 0.5) {
      const double c = 1 - std::exp((-CONTROL_BLOCK * 4.6) / ((glideMs / 1000) * fs));
      pitch += (note - pitch) * c;
    } else {
      pitch = note;
    }

    for (int i = 0; i < SRC_COUNT; i++) src[i] = gsrc[i];
    for (int l = 0; l < LFO_COUNT; l++) {
      const auto& lp = P.lfo[l];
      const int s = SRC_LFO[l];
      if (lfoPerNote((int)cur[lp.shape])) {
        // A per-note shape: one cycle from this note's start (Rate or the synced note value), then held.
        const int sync = (int)cur[lp.sync];
        const bool vib = isVibrato((int)cur[lp.shape]);
        // VIBRATO: its own Rate (3-12 Hz) and Depth (0-±50 cents on a pitch target)
        double rate = sync > 0 ? bps / SYNC_BEATS[sync] : vib ? cur[lp.vibRate] : cur[lp.rate];
        const double rm = dst[LFO_RATE_DEST[l]];
        if (rm != 0) rate *= std::pow(2.0, 3 * rm);
        vibAmt[s] = vib ? cur[lp.vibDepth] : -1;
        if (vib) rate *= (0.9 + 0.2 * src[SRC_MODWHEEL]);  // the mod wheel plays VIBRATO
        const double pr = lfoProg[l] + (rate * CONTROL_BLOCK) / fs;
        lfoProg[l] = vib ? pr - std::floor(pr) : std::fmin(1.0, pr);
        double v = lfoNow(l);
        if (vib) v = vibSm[l] += (v - vibSm[l]) * (1 - std::exp(-CONTROL_BLOCK / (0.003 * fs)));  // no clicks
        src[s] = v * cur[P.lfoOn[l]] * lfoFade[l];
        const double w = src[SRC_MODWHEEL];
        srcMax[s] = vib ? w * w : 1;
      } else {
        src[s] *= lfoFade[l];
        vibAmt[s] = -1;
        srcMax[s] = 1;
      }
    }
    src[SRC_MOD_ENV] = modEnv.level * cur[P.modEnvOn];
    src[SRC_AMP_ENV] = ampEnv.level;
    src[SRC_VEL] = velocity;
    src[SRC_KEY] = clampd((pitch - KEYTRACK_CENTER) / 24, -1, 1);
    for (int d = 0; d < DEST_COUNT; d++) dst[d] = xdst[d];
    double span[6] = {0, 0, 0, 0, 0, 0};
    for (int s = 0; s < SLOT_COUNT; s++) {
      const auto& slot = P.slots[s];
      const int d = (int)cur[slot.dst];
      if (d > 0) {
        const int si = (int)cur[slot.src];
        const double va = vibAmt[si];
        const double a = va >= 0 ? (isPitchDest(d) ? va * 0.5 / 24 : va) : cur[slot.amt];
        dst[d] += a * src[si];
        if (d >= D_LF_ALL && d <= D_LF_NOISE) span[d - D_LF_ALL] += std::fabs(a) * srcMax[si];
      }
    }
    {  // the LFO filters: open at the top of their swing, LF_OCTAVES lower at the bottom
      auto closeOct = [&](int i) { return span[i] > 0 ? 0.5 * LF_OCTAVES * std::fmax(0.0, span[i] - dst[D_LF_ALL + i]) : -1.0; };
      auto both = [](double a, double b) { return a < 0 && b < 0 ? -1.0 : std::fmax(0.0, a) + std::fmax(0.0, b); };
      auto setLf = [&](auto& f, double oct) {
        if (f.on && oct < 0) f.reset();
        f.on = oct >= 0;
        if (f.on) f.set(std::fmin(0.45 * fs, LF_OPEN_HZ * std::pow(2.0, -oct)) / fs);
      };
      const double oAll = closeOct(0), oAB = closeOct(1);
      setLf(lfAll, oAll);
      setLf(lfAllSub, oAll);
      setLf(lfA, both(oAB, closeOct(2)));
      setLf(lfB, both(oAB, closeOct(3)));
      setLf(lfS, closeOct(4));
      setLf(lfN, closeOct(5));
    }
    if (dstMask)
      for (int d = 1; d < DEST_COUNT; d++) dst[d] *= dstMask[d];
    // MPE: pressure plays the note harder (brighter, dirtier, louder); slide moves the brightness.
    if (mpePressure != 0 || mpeSlide != 0.5) {
      dst[D_CUTOFF] += 0.22 * mpePressure + 0.6 * (mpeSlide - 0.5);
      dst[D_DRIVE] += 0.25 * mpePressure;
      dst[D_AMP] += 0.15 * mpePressure;
    }

    analog = cur[P.analog];
    sawBow = analog;
    syncOn = cur[P.osc2Sync] > 0.5;
    { const double fm = clampd(cur[P.fmAmt], 0, 1); fmDepth = 3 * fm * fm; }

    noteTime += (double)CONTROL_BLOCK / fs;
    double vib = 0;
    const double vibDepth = clampd(100 * dst[D_VIBRATO], 0, 100);  // the hidden vibrato is gone (owner's call)
    if (vibDepth > 0) {
      const double t = noteTime - cur[P.vibDelay] / 1000;
      if (t > 0) {
        vibPhase += (vibRate * CONTROL_BLOCK) / fs;
        if (vibPhase >= 1) vibPhase -= 1;
        vib = (vibDepth / 100) * std::fmin(1, t / (cur[P.vibFade] / 1000)) * std::sin(TWO_PI * vibPhase);
      }
    }

    // Pitch moves the whole note (the sub too); Osc A+B pitch and vibrato only the two oscillators.
    const double notePitch = pitch + 12 * cur[P.octave] + 2 * bend + mpeBend + 24 * dst[D_PITCH];
    const double basePitch = notePitch + 24 * dst[D_OSC_PITCH] + vib + 0.1 * card * cardTune;

    for (int n = 0; n < 2; n++) {
      OscState& o = osc[n];
      const auto& op = P.osc[n];
      const double p = basePitch + cur[op.semi] + cur[op.fine] / 100 + 24 * dst[n == 0 ? D_OSC1_PITCH : D_OSC2_PITCH];
      // The true pitch at any height (no folding up below 20 Hz: a dive or glide through it jumped an octave).
      const double center = toInc(p);
      if (n == 0) syncInc = center;
      const int voices = o.voices;
      const double detune = clampd(cur[op.detune] + 100 * (dst[D_DETUNE] + dst[n == 0 ? D_OSC1_DETUNE : D_OSC2_DETUNE]), 0, 400);
      const double spread = cur[op.spread];
      if (voices == 1) {
        o.inc[0] = center;
      } else {
        const int last = voices - 1;
        for (int j = 0; j < voices; j++) {
          const double pos = (double)j / last - 0.5;
          const double inc = center * std::pow(2.0, (detune * pos) / 1200);
          o.inc[j] = inc < 0.45 ? inc : 0.45;
        }
      }
      if (analog > 0) {
        for (int j = 0; j < voices; j++) {
          if (rng.next() > 0.996) o.driftTarget[j] = rng.next();
          o.drift[j] += (o.driftTarget[j] - o.drift[j]) * 0.003;
          const double a4 = analog * analog * analog * analog;
          const double cents = (j == 0 ? 2.5 * analog + 37.5 * a4 : 7 * analog + 53 * a4) * o.drift[j];
          o.inc[j] *= 1 + cents * 0.000577623;
        }
      }
      if (spread != o.lastSpread || voices != o.lastVoices) {
        for (int j = 0; j < voices; j++) {
          const double pos = voices == 1 ? 0 : uniSide(j, voices);
          const double a = ((pos * spread + 1) * PI) / 4;
          o.panL[j] = SQRT2 * std::cos(a);
          o.panR[j] = SQRT2 * std::sin(a);
        }
        o.lastSpread = spread;
        o.lastVoices = voices;
      }
      {
        const double pv = clampd(dst[n == 0 ? D_PAN_A : D_PAN_B] + dst[D_PAN_AB], -1, 1);
        const double pa = ((pv + 1) * PI) / 4;
        o.pLStep = (SQRT2 * std::cos(pa) - o.pL) / CONTROL_BLOCK;
        o.pRStep = (SQRT2 * std::sin(pa) - o.pR) / CONTROL_BLOCK;
      }
      // (a switched-off oscillator stays off, whatever its volume's modulation: Synth's layer gate)
      const double level = clampd(cur[op.level] + dst[n == 0 ? D_OSC1_LEVEL : D_OSC2_LEVEL] + dst[D_OSC12_LEVEL], 0, 1) * (layerGate ? layerGate[n] : 1);
      if (o.wave == WAVE_STRING) {
        o.gain = level;
        // (the string's delay line holds 15 Hz at most: it alone still folds up below 20 Hz)
        double sInc = center;
        while (sInc < 20 / fs) sInc *= 2;
        strPeriod[n] = 1 / sInc;
        const double t60 = 0.08 * std::pow(100.0, cur[P.strDecay]);
        strGain[n] = std::pow(10.0, (-3 * strPeriod[n]) / (t60 * fs));
      } else {
        o.gain = level / std::sqrt((double)voices);
      }
      // A / B shape (and A+B shape) move the Shape knob: pulse width, or the wavetable position below.
      const double shape = dst[n == 0 ? D_OSC1_PW : D_OSC2_PW] + dst[D_SHAPE];
      o.pw = clampd(cur[op.pw] + 0.45 * shape + 0.04 * analog * o.drift[0], 0.05, 0.95);
      double wt;
      if (o.wave == WAVE_SINE) wt = 0;
      else if (o.wave == WAVE_TRI) wt = (double)FRAMES_PER_SEGMENT / (FRAME_COUNT - 1);
      else wt = clampd(cur[op.wt] + dst[n == 0 ? D_OSC1_WT : D_OSC2_WT] + shape, 0, 1);
      const int bw = bankOf(o.wave);
      const int f0 = bw >= 0 ? BANK_LAYOUT.frame0[bw] : 0, nf = bw >= 0 ? BANK_LAYOUT.frames[bw] : FRAME_COUNT;
      const double fpos = f0 + wt * (nf - 1);
      const int fa = std::min(f0 + nf - 2, (int)std::floor(fpos));
      const int mip = mipForIncrement(o.inc[voices - 1], fs);
      o.baseA = (int)mipBase(fa, mip);
      o.baseB = (int)mipBase(fa + 1, mip);
      o.tsize = MIP_LAYOUT.size[mip];
      o.frac = fpos - fa;
      o.baseSaw = (int)mipBase(SAW_FRAME, mip);
    }
    for (int n = 0; n < 2; n++) {
      const SlotKind sk = oscSlot(cur[P.osc[n].fType]);
      double hz = cur[P.osc[n].hp];
      if (cur[P.osc[n].fKey] > 0.5) hz *= std::pow(2.0, (pitch + 12 * cur[P.octave] - KEYTRACK_CENTER) / 12);
      oscF[n].set(sk.kind, sk.p24, hz, fs);
    }
    routeA = cur[P.routeA] > 0.5;
    routeB = cur[P.routeB] > 0.5;
    routeS = cur[P.routeS] > 0.5 && cur[P.subDirect] < 0.5;
    {
      double hz = INFINITY;
      for (int n = 0; n < 2; n++) {
        const double t = cur[P.osc[n].fType];
        if (t <= 1 && cur[P.osc[n].hp] > 21) hz = std::fmin(hz, cur[P.osc[n].hp]);
      }
      const bool on = cur[P.postCut] > 0.5 && !routeS && hz < INFINITY;
      postCut.set(on ? 1 : 0, true, on ? hz : 20, fs);
    }
    subDirect = cur[P.subDirect] > 0.5;
    const bool bypass = !routeA || !routeB;
    if (bypass && !bypassOn) {
      upBL.reset();
      upBR.reset();
    }
    bypassOn = bypass;
    {
      const SlotKind sk = auxSlot(cur[P.subFType]);
      double hz = cur[P.subFCut];
      if (cur[P.subFKey] > 0.5) hz *= std::pow(2.0, (pitch + 12 * cur[P.octave] - KEYTRACK_CENTER) / 12);
      subF.set(sk.kind, sk.p24, hz, fs);
    }
    strTone = cur[P.strTone];

    double sInc = toInc(notePitch + 12 * cur[P.subOct] + 24 * dst[D_SUB_PITCH]);
    while (sInc < 20 / fs) sInc *= 2;
    while (sInc > 0.45) sInc *= 0.5;
    subInc = sInc;
    subLevel = clampd(cur[P.subLevel] + dst[D_SUB], 0, 1) * (layerGate ? layerGate[2] : 1) * SUB_GAIN;

    // The Noise box (Noise Level in the matrix; the mod wheel's noise moves; Breath on the air hit).
    const double tx = clampd(cur[P.texLevel] + dst[D_TEXTURE] + dst[D_NOISE] + ((int)cur[P.texType] == TEX_BREATH ? dst[D_BREATH] : 0), 0, 1) * (layerGate ? layerGate[3] : 1);
    texGain = tx * tx * TEXTURE_GAIN;
    if (texGain > 0) {
      texType = (int)cur[P.texType];
      texTone = clampd(cur[P.texTone], 0, 1);
      texDensity = clampd(cur[P.texDensity], 0, 1);
      const double played = pitch + 12 * cur[P.octave] + 2 * bend;
      const double texOct = jsRound(cur[P.texOct]) + (cur[P.texKey] > 0.5 ? (played - 60) / 12 : 0) + 6 * dst[D_NOISE_PITCH];
      texRate = std::pow(2.0, clampd(texOct, -6, 2));
      tex.puffLen = cur[P.texTail] / 1000;
      {
        const SlotKind sk = auxSlot(cur[P.texFType]);
        double hz = cur[P.texFCut];
        if (cur[P.texFKey] > 0.5) hz *= std::pow(2.0, (pitch + 12 * cur[P.octave] - KEYTRACK_CENTER) / 12);
        texF.set(sk.kind, sk.p24, hz, fs);
        if (sk.kind == SLOT_HP) texGain *= loCutFade(cur[P.texFCut]);  // Lo cut fully right = the bed gone (as voice.ts)
      }
      texSep = cur[P.texDirect] > 0.5 || cur[P.grindNoiseThru] > 0.5;
      texRouteN = cur[P.routeN] > 0.5 && !texSep;
      const double pan = cur[P.texPan];
      texPanOn = pan != 0;
      if (texPanOn) {
        const double a = ((pan + 1) * PI) / 4;
        texPanL = std::cos(a) * SQRT2;
        texPanR = std::sin(a) * SQRT2;
      }
    }

    const double drive = clampd(cur[P.drive] + dst[D_DRIVE], 0, 1);
    driveMix = std::fmin(1, drive * 4);
    const double top = drive > DRIVE_TOP ? std::pow((drive - DRIVE_TOP) / (1 - DRIVE_TOP), 2) : 0;  // see voice.ts
    driveGain = 1 + 15 * drive * drive + 85 * top;
    driveComp = 1 / (1 + 0.6 * drive + DRIVE_TOP_COMP * top);

    accentAmt = cur[P.accent] * clampd((velocity - 0.6) / 0.4, 0, 1);
    const double res = clampd(cur[P.res] + dst[D_RES] + 0.15 * accentAmt, 0, 1);
    const double fsOs = fs * OS;
    double octs = (cur[P.keytrack] * (pitch + 12 * cur[P.octave] - KEYTRACK_CENTER)) / 12 +
                  6 * cur[P.envAmt] * cur[P.modEnvOn] * (1 + 1.5 * accentAmt) * modEnv.level + 6 * dst[D_CUTOFF] + 0.12 * analog * noteCutoffJitter + 0.3 * card * cardCut;
    if (filterType == FILTER_LPG) octs += 1.5 * std::log2(std::fmax(ampEnv.level, 0.002));
    const double fc = clampd(cur[P.cutoff] * std::pow(2.0, octs), 20, std::fmin(20000, fs * 0.45));
    const double gTarget = std::tan((PI * fc) / fsOs);
    fcNow = fc;
    resNow = res;
    fMix = cur[P.fMix];
    if (gPrevTarget < 0) g = gTarget;
    gStep = (gTarget - g) / (CONTROL_BLOCK * OS);
    gPrevTarget = gTarget;
    fIn = 1 / (1 + 4 * res);
    if (filterType == FILTER_LP) {
      k = 4 * res;
    } else if (filterType == FILTER_BP) {
      k = std::exp(resCurve(bpLogK(), res));
    } else if (filterType == FILTER_DIODE) {
      k = 4 * res;
    } else if (filterType == FILTER_NOTCH) {
      k = resCurve(notchK(), res);
    } else if (filterType == FILTER_COMB) {
      combDelay = fsOs / fc;
      combFb = 0.96 * res;
    } else if (filterType == FILTER_LPG) {
      k = 1.4 - 1.1 * res;
    } else if (filterType == FILTER_HP) {
      k = std::exp(resCurve(bpLogK(), res));
    } else if (filterType == FILTER_SEM) {
      k = 1.9 * (1 - res) + 0.12;
    } else if (filterType == FILTER_LP12) {
      k = std::exp(resCurve(lp12LogK(), res));
    } else if (filterType == FILTER_MS20) {
      k = 2 * (1 - res) + 0.02;
    } else if (filterType == FILTER_PHASER) {
      phFb = 0.85 * res;
    } else if (filterType == FILTER_RING) {
      ringInc = fc / fsOs;
      ringMix = 0.5 + 0.5 * res;
    } else if (filterType == FILTER_DECIM) {
      decInc = fc / fsOs;
      decQ = std::pow(2.0, 16 - 13 * res);
    } else {
      const bool talk = filterType == FILTER_TALK;
      const double v = talk ? clampd(std::log2(fc / 80) / std::log2(100.0), 0, 1) * 4 : clampd(cur[P.vowel] + dst[D_VOWEL], 0, 1) * 4;
      const int vi = std::min(3, (int)std::floor(v));
      const double vf = v - vi;
      const double shift = talk ? 1.0 : std::sqrt(fc / 2000);
      for (int f = 0; f < 3; f++) {
        const double hz = VOWELS[vi][f] * std::pow(VOWELS[vi + 1][f] / VOWELS[vi][f], vf) * shift;
        fmtG[f] = std::tan((PI * clampd(hz, 40, fs * 0.45)) / fsOs);
      }
      fmtK = 1 / (3 + 15 * res);
    }


    subClip.setDrive(cur[P.subClip]);
    midClip.setDrive(cur[P.midClip]);

    const double ampTarget = clampd(1 + dst[D_AMP], 0, 2);
    ampModStep = (ampTarget - ampMod) / CONTROL_BLOCK;
    velGain = (1 - cur[P.velocity] * (1 - velocity)) * (1 + 0.4 * accentAmt) * (1 + 0.12 * card * cardLevel);
  }

  // ------------------------------------------------------------ audio rate

  /** Solo / mute of the noise (the synth's listening aid), set per sample by the synth. */
  double texMon = 1;
  /** One stereo sample of this voice (out[0], out[1]), its clean sub (out[2]) and its noise on Direct out / NOISE THRU (out[3], out[4]). */
  void render(double duck, double* out) {
    double l = 0, r = 0, texL = 0, texR = 0;
    ampMod += ampModStep;
    double* os = osOut;
    OscState& o1 = osc[0];
    OscState& o2 = osc[1];

    if (ampEnv.stage != 0) {
      const double env = ampEnv.tick();
      modEnv.tick();

      o1.pL += o1.pLStep;
      o1.pR += o1.pRStep;
      o2.pL += o2.pLStep;
      o2.pR += o2.pRStep;
      if (o1.gain > 0 && o1.wave == WAVE_STRING) {
        const double s = specialOsc(0) * o1.gain;
        l += s * o1.pL;
        r += s * o1.pR;
      } else if (o1.gain > 0) {
        double tl = 0, tr = 0;
        double fm = 0;
        if (fmDepth > 0) {
          double fp = fmPhase + o2.inc[0];
          fp -= std::floor(fp);
          fmPhase = fp;
          fm = fmDepth * (o2.wave == WAVE_STRING ? std::sin(TWO_PI * fp) : oscSample(o2, fp));
        }
        for (int j = 0; j < o1.voices; j++) {
          double ph = o1.phase[j] + o1.inc[j];
          ph -= std::floor(ph);
          o1.phase[j] = ph;
          double q = ph + fm;
          q -= std::floor(q);
          const double s = oscSample(o1, fm != 0 ? q : ph) * o1.gain;
          tl += s * o1.panL[j];
          tr += s * o1.panR[j];
        }
        l += tl * o1.pL;
        r += tr * o1.pR;
      }
      if (oscF[0].active) {
        l = oscF[0].process(l, 0);
        r = oscF[0].process(r, 1);
      }
      if (lfA.on) {
        l = lfA.process(l, 0);
        r = lfA.process(r, 1);
      }
      const bool sepB = oscF[1].active || routeA != routeB || lfB.on;
      const double preL = l, preR = r;
      if (sepB) l = r = 0;
      if (o2.gain > 0 && o2.wave == WAVE_STRING) {
        const double s = specialOsc(1) * o2.gain;
        l += s * o2.pL;
        r += s * o2.pR;
      } else if (o2.gain > 0 && syncOn) {
        double mp = syncPhase + syncInc;
        const bool wrapped = mp >= 1;
        double x = 0;
        if (wrapped) {
          mp -= 1;
          x = mp / syncInc;
        }
        syncPhase = mp;
        double tl = 0, tr = 0;
        for (int j = 0; j < o2.voices; j++) {
          const double inc = o2.inc[j];
          double ph = o2.phase[j] + inc;
          double corr = 0;
          if (wrapped) {
            double at = ph - x * inc;
            at -= std::floor(at);
            const double jump = oscSample(o2, 0) - oscSample(o2, at);
            o2.held[j] += 0.5 * jump * x * x;
            corr = -0.5 * jump * (1 - x) * (1 - x);
            ph = x * inc;
          }
          ph -= std::floor(ph);
          o2.phase[j] = ph;
          const double now = oscSample(o2, ph) + corr;
          const double s = o2.held[j] * o2.gain;
          o2.held[j] = now;
          tl += s * o2.panL[j];
          tr += s * o2.panR[j];
        }
        l += tl * o2.pL;
        r += tr * o2.pR;
      } else if (o2.gain > 0) {
        double tl = 0, tr = 0;
        for (int j = 0; j < o2.voices; j++) {
          double ph = o2.phase[j] + o2.inc[j];
          if (ph >= 1) ph -= 1;
          o2.phase[j] = ph;
          const double s = oscSample(o2, ph) * o2.gain;
          tl += s * o2.panL[j];
          tr += s * o2.panR[j];
        }
        l += tl * o2.pL;
        r += tr * o2.pR;
      }
      double byL = 0, byR = 0;
      if (sepB) {
        double bl = l, br = r;
        if (oscF[1].active) {
          bl = oscF[1].process(bl, 0);
          br = oscF[1].process(br, 1);
        }
        if (lfB.on) {
          bl = lfB.process(bl, 0);
          br = lfB.process(br, 1);
        }
        if (routeA && routeB) {
          l = preL + bl;
          r = preR + br;
        } else {
          l = (routeA ? preL : 0) + (routeB ? bl : 0);
          r = (routeA ? preR : 0) + (routeB ? br : 0);
          byL = (routeA ? 0 : preL) + (routeB ? 0 : bl);
          byR = (routeA ? 0 : preR) + (routeB ? 0 : br);
        }
      } else if (!routeA) {
        byL = l;
        byR = r;
        l = r = 0;
      }
      // The Noise box (OCT: its generator at 2^oct of the sample rate, read back interpolated).
      double tl = 0, tr = 0;
      if (texGain > 0) {
        texPos += texRate;
        while (texPos >= 1) {
          texPos -= 1;
          tex.process(texType, texTone, texDensity, fs, texOut);
          texPrev[0] = texCur[0];
          texPrev[1] = texCur[1];
          texCur[0] = texOut[0];
          texCur[1] = texOut[1];
        }
        const double tf = texPos;
        tl = texPrev[0] + (texCur[0] - texPrev[0]) * tf;
        tr = texPrev[1] + (texCur[1] - texPrev[1]) * tf;
        if (texF.active) {
          tl = texF.process(tl, 0);
          tr = texF.process(tr, 1);
        }
        if (lfN.on) {
          tl = lfN.process(tl, 0);
          tr = lfN.process(tr, 1);
        }
        if (texPanOn) {
          tl *= texPanL;
          tr *= texPanR;
        }
        const double g = texGain * texMon;
        tl *= g;
        tr *= g;
        // N: into this note's drive and filter, at the level it has on its own
        if (texRouteN) {
          l += tl * SUB_ROUTE_GAIN;
          r += tr * SUB_ROUTE_GAIN;
          tl = tr = 0;
        }
      }
      const double amp = env * velGain * duck;
      double sub = 0;
      subMix += subMix < subOn ? subRamp : subMix > subOn ? -subRamp : 0;
      if (subMix < 0) subMix = 0;
      else if (subMix > 1) subMix = 1;
      if (subLevel > 0 && subMix > 0) {
        double sp = subPhase + subInc;
        if (sp >= 1) sp -= 1;
        subPhase = sp;
        const int sw = subWave;
        if (sw == 0) sub = std::sin(TWO_PI * sp);
        else if (sw == 1) sub = 0.86 * (std::sin(TWO_PI * sp) + 0.3 * std::sin(2 * TWO_PI * sp));
        else if (sw == 2) sub = sp < 0.25 ? 4 * sp : sp < 0.75 ? 2 - 4 * sp : 4 * sp - 4;
        else if (sw == 5) sub = 0.8 * (1 - 2 * sp + polyBlep(sp, subInc));
        else {
          const double dt = subInc, w = sw == 4 ? 0.25 : 0.5;
          double sp2 = sp + 1 - w;
          if (sp2 >= 1) sp2 -= 1;
          sub = (sp < w ? 1 : -1) + polyBlep(sp, dt) - polyBlep(sp2, dt);
          if (sw == 4) sub = 0.8 * (sub + 0.5);
        }
        if (subF.active) sub = subF.process(sub);
        if (lfS.on) sub = lfS.process(sub, 0);
        if (routeS) {  // the sub clip works on this path too (voice.ts)
          double s = sub * subLevel * subMix;
          if (subClip.knee > 0) {
            subClip.process(s, 0, subLevel, clipOut);
            s = clipOut[0];
          }
          s *= SUB_ROUTE_GAIN;
          l += s;
          r += s;
          sub = 0;
        } else {
          sub *= subLevel * amp * subMix;
          if (subClip.knee > 0) {
            subClip.process(sub, 0, subLevel * velGain, clipOut);
            sub = clipOut[0];
          }
        }
      } else {
        subPhase += subInc;
        if (subPhase >= 1) subPhase -= 1;
      }

      l *= PRE_FILTER_GAIN;
      r *= PRE_FILTER_GAIN;

      upL.process(l);
      upR.process(r);
      if (bypassOn) {
        upBL.process(byL * PRE_FILTER_GAIN);
        upBR.process(byR * PRE_FILTER_GAIN);
        nonlinear(upL.out0, upR.out0, 0, upBL.out0, upBR.out0);
        nonlinear(upL.out1, upR.out1, 2, upBL.out1, upBR.out1);
      } else {
        nonlinear(upL.out0, upR.out0, 0, 0, 0);
        nonlinear(upL.out1, upR.out1, 2, 0, 0);
      }
      l = dnL.process(os[0], os[2]);
      r = dnR.process(os[1], os[3]);

      if (postCut.active) {
        l = postCut.process(l, 0);
        r = postCut.process(r, 1);
      }

      l = voiceDcL.process(l);
      r = voiceDcR.process(r);

      const double va = amp * ampMod * VOICE_GAIN;
      l *= va;
      r *= va;
      // The noise off N skips the drive and filter, not the amp envelope.
      const double ta = amp * ampMod;
      tl *= ta;
      tr *= ta;

      if (midClip.knee > 0) {
        midClip.process(l, r, MID_CLIP_REF * ampMod * VOICE_GAIN * velGain, clipOut);
        l = clipOut[0];
        r = clipOut[1];
      }
      if (texSep) {
        texL = tl;
        texR = tr;
      } else {
        l += tl;
        r += tr;
      }
      if (lfAll.on) {
        l = lfAll.process(l, 0);
        r = lfAll.process(r, 1);
      }

      subDelay[subDelayPos] = sub;
    } else {
      subDelay[subDelayPos] = 0;
      if (tail > 0) tail--;
    }
    int rp = subDelayPos - OVERSAMPLE_LATENCY;
    if (rp < 0) rp += 32;
    double sub = subDelay[rp];
    subDelayPos = (subDelayPos + 1) & 31;
    if (lfAllSub.on) sub = lfAllSub.process(sub, 0);
    if (subDirect) {
      out[0] = l;
      out[1] = r;
      out[2] = sub;
    } else {
      out[0] = l + sub;
      out[1] = r + sub;
      out[2] = 0;
    }
    out[3] = texL;
    out[4] = texR;
  }

 private:
  double toInc(double semis) const { return std::fmin(0.45, (440 * std::pow(2.0, (semis - 69) / 12)) / fs); }

  // a 4-point (third-order Lagrange) read, as voice.ts: low notes' images near -80 to -90 dB, not -50 to -70
  double readTable(int base, int n, double ph) const {
    const double pos = ph * n;
    const int i = (int)pos;
    const int m = n - 1;
    return lagrange4(table[base + ((i - 1) & m)], table[base + i], table[base + ((i + 1) & m)], table[base + ((i + 2) & m)], pos - i);
  }

  double specialOsc(int n) {
    return strings[n].process(strPeriod[n], strTone, strGain[n]) * 1.4;
  }

  // the analog-bowed saw (see voice.ts)
  double saw(int base, int n, double ph) const {
    const double s = readTable(base, n, ph);
    if (sawBow == 0) return s;
    double r = ph + 0.5;
    if (r >= 1) r -= 1;
    return s + sawBow * r * (1 - r);
  }

  double oscSample(const OscState& o, double ph) const {
    switch (o.wave) {
      case WAVE_PWMSAW: {
        double p2 = ph - o.pw;
        if (p2 < 0) p2 += 1;
        const double sw = saw(o.baseSaw, o.tsize, ph);
        return 0.6 * sw + 0.35 * (sw - saw(o.baseSaw, o.tsize, p2));
      }
      case WAVE_SAW:
        return saw(o.baseSaw, o.tsize, ph);
      case WAVE_PULSE: {
        double p2 = ph - o.pw;
        if (p2 < 0) p2 += 1;
        return 0.5 * (saw(o.baseSaw, o.tsize, ph) - saw(o.baseSaw, o.tsize, p2));
      }
      default: {
        const double a = readTable(o.baseA, o.tsize, ph);
        if (o.frac == 0) return a;
        const double b = readTable(o.baseB, o.tsize, ph);
        return a + (b - a) * o.frac;
      }
    }
  }


  double driveShape(double x, int ch) {
    const double u = driveGain * x;
    const double up = driveU[ch];
    const double fu = tanhIntegral(u);
    const double du = u - up;
    const double y = std::fabs(du) > 1e-5 ? (fu - driveF[ch]) / du : fastTanh(0.5 * (u + up));
    driveU[ch] = u;
    driveF[ch] = fu;
    return y;
  }

  void nonlinear(double l, double r, int slot, double bl, double br) {
    if (driveMix > 0) {
      const double dc = driveComp, dm = driveMix;
      l += (driveShape(l, 0) * dc - l) * dm;
      r += (driveShape(r, 1) * dc - r) * dm;
    }
    const double dryL = l, dryR = r;
    g += gStep;
    const double gg = g;
    const double V = FILTER_SAT_V;
    if (filterType == FILTER_LP || filterType == FILTER_DIODE) {
      const double G = gg / (1 + gg);
      const int mode = filterType == FILTER_LP ? LAD_LP : LAD_LP18;
      l = ladL.processG(l, G, k, mode);
      r = ladR.processG(r, G, k, mode);
    } else if (filterType == FILTER_BP) {
      bpL[0].process(V * fastTanh((l * fIn) / V), gg, k);
      bpL[1].process(bpL[0].bp, gg, k);
      l = bpL[1].bp;
      bpR[0].process(V * fastTanh((r * fIn) / V), gg, k);
      bpR[1].process(bpR[0].bp, gg, k);
      r = bpR[1].bp;
    } else if (filterType == FILTER_HP) {
      bpL[0].process(V * fastTanh((l * fIn) / V), gg, k);
      bpL[1].process(bpL[0].hp, gg, k);
      l = bpL[1].hp;
      bpR[0].process(V * fastTanh((r * fIn) / V), gg, k);
      bpR[1].process(bpR[0].hp, gg, k);
      r = bpR[1].hp;
    } else if (filterType == FILTER_NOTCH) {
      notchL[0].process(V * fastTanh(l / V), gg, k);
      notchL[1].process(notchL[0].lp + notchL[0].hp, gg, k);
      l = notchL[1].lp + notchL[1].hp;
      notchR[0].process(V * fastTanh(r / V), gg, k);
      notchR[1].process(notchR[0].lp + notchR[0].hp, gg, k);
      r = notchR[1].lp + notchR[1].hp;
    } else if (filterType == FILTER_COMB) {
      l = combL.process(l, combDelay, combFb);
      r = combR.process(r, combDelay, combFb);
    } else if (filterType == FILTER_SEM) {
      semL.processSat(l, gg, k);
      semR.processSat(r, gg, k);
      l = semL.lp;
      r = semR.lp;
    } else if (filterType == FILTER_LP12) {
      lp12L.process(V * fastTanh((l * fIn) / V), gg, k);
      lp12R.process(V * fastTanh((r * fIn) / V), gg, k);
      l = lp12L.lp;
      r = lp12R.lp;
    } else if (filterType == FILTER_MS20) {
      ms20L.processSat(fastTanh(1.5 * l) / 1.5, gg, k);
      ms20R.processSat(fastTanh(1.5 * r) / 1.5, gg, k);
      l = (fastTanh(1.4 * ms20L.lp) / 1.4) * 1.3;
      r = (fastTanh(1.4 * ms20R.lp) / 1.4) * 1.3;
    } else if (filterType == FILTER_PHASER) {
      const double a = (gg - 1) / (gg + 1);
      double xl = l + phFb * phFbL, xr = r + phFb * phFbR;
      for (int i = 0; i < 4; i++) {
        const double yl = a * xl + phL[i];
        phL[i] = xl - a * yl;
        xl = yl;
        const double yr = a * xr + phR[i];
        phR[i] = xr - a * yr;
        xr = yr;
      }
      phFbL = xl;
      phFbR = xr;
      l = 0.7 * (l + xl);
      r = 0.7 * (r + xr);
    } else if (filterType == FILTER_RING) {
      ringPh += ringInc;
      if (ringPh >= 1) ringPh -= 1;
      const double c = std::sin(TWO_PI * ringPh), m = ringMix;
      l = l * (1 - m) + l * c * m * 1.4;
      r = r * (1 - m) + r * c * m * 1.4;
    } else if (filterType == FILTER_DECIM) {
      decPh += decInc;
      if (decPh >= 1) {
        decPh -= std::floor(decPh);
        decL = std::floor(l * decQ + 0.5) / decQ;
        decR = std::floor(r * decQ + 0.5) / decQ;
      }
      l = decL;
      r = decR;
    } else if (filterType == FILTER_LPG) {
      lpgL.processSat(l, gg, k);
      lpgR.processSat(r, gg, k);
      l = lpgL.lp;
      r = lpgR.lp;
    } else {
      double fl = 0, fr = 0;
      const double kk = fmtK;
      for (int f = 0; f < 3; f++) {
        fmtL[f].process(l, fmtG[f], kk);
        fmtR[f].process(r, fmtG[f], kk);
        fl += fmtL[f].bp * kk * FORMANT_GAIN[f];
        fr += fmtR[f].bp * kk * FORMANT_GAIN[f];
      }
      l = fl * 2.2;
      r = fr * 2.2;
    }
    if (fMix < 1) {
      l = dryL + (l - dryL) * fMix;
      r = dryR + (r - dryR) * fMix;
    }
    l *= POST_FILTER_GAIN;
    r *= POST_FILTER_GAIN;
    if (bypassOn) {
      l += bl * POST_FILTER_GAIN;
      r += br * POST_FILTER_GAIN;
    }
    osOut[slot] = l;
    osOut[slot + 1] = r;
  }

  const double fs;
  const double* cur;
  const float* table;
  Rng rng;
  const double* dstMask;
  const double* layerGate;

  bool hasPlayed = false;
  double subMix = 1, subRamp = 0;

  Envelope modEnv;
  std::array<double, SRC_COUNT> src{};
  std::array<double, LFO_COUNT> lfoFade{}, lfoProg{}, lfoRand{};
  std::array<double, SRC_COUNT> vibAmt{};
  std::array<double, LFO_COUNT> vibSm{};
  std::array<double, SRC_COUNT> srcMax{};
  Svf12<2> lfAll, lfA, lfB;
  Svf12<1> lfAllSub, lfS;
  Svf12<2> lfN;

  OscState osc[2];
  Comb combL, combR;
  KarplusString strings[2];
  double strPeriod[2] = {}, strGain[2] = {}, strTone = 0.5;
  double noteTime = 0, vibPhase = 0, vibRate = 5, accentAmt = 0, subPhase = 0;
  double syncPhase = 0, syncInc = 0;
  bool syncOn = false;
  double fmPhase = 0, fmDepth = 0;
  std::array<double, 32> subDelay{};
  int subDelayPos = 0;
  double subInc = 0, subLevel = 0;
  int subWave = 0;
  Clipper subClip, midClip;
  double clipOut[2] = {};
  SlotFilter<2> oscF[2];
  SlotFilter<1> subF;
  SlotFilter<2> postCut;
  bool routeA = true, routeB = true, routeS = false, subDirect = true, bypassOn = false;
  Upsampler2x upBL, upBR;
  double fMix = 1;
  // The Noise box, per note like the oscillators (voice.ts).
  Texture tex;
  SlotFilter<2> texF;
  double texOut[2] = {}, texPrev[2] = {}, texCur[2] = {};
  double texPos = 1, texRate = 1, texGain = 0, texTone = 0.4, texDensity = 0.5;
  int texType = 0;
  bool texRouteN = true, texSep = false, texPanOn = false;
  double texPanL = 1, texPanR = 1;
  /** Input level into the 12 dB low-pass, band-pass and high-pass: 1 / (1 + 4 res) (fIn in voice.ts). */
  double fIn = 1;

  double driveMix = 0, driveGain = 1, driveComp = 1;
  int filterType = FILTER_LP;
  double g = 0.1, gStep = 0, gPrevTarget = -1, k = 0;
  Ladder ladL, ladR;
  Svf notchL[2], notchR[2], lpgL, lpgR, semL, semR, lp12L, lp12R, ms20L, ms20R;
  double phL[4] = {}, phR[4] = {}, phFbL = 0, phFbR = 0, phFb = 0, ringPh = 0, ringInc = 0, ringMix = 0, decPh = 0, decInc = 0, decQ = 65536, decL = 0, decR = 0;
  double combDelay = 100, combFb = 0;
  Svf bpL[2], bpR[2], fmtL[3], fmtR[3];
  double fmtG[3] = {}, fmtK = 0.2;

  Upsampler2x upL, upR;
  Downsampler2x dnL, dnR;
  double osOut[4] = {};
  Biquad voiceDcL, voiceDcR;
  double analog = 0, noteCutoffJitter = 0, sawBow = 0;
  // the voice card (fixed per voice) and this note's envelope jitter (see voice.ts)
  double cardTune = 0, cardCut = 0, cardEnv = 0, cardLevel = 0, noteEnvJitter = 1;

  std::array<double, 2> driveU{}, driveF{};


  double ampMod = 1, ampModStep = 0, velGain = 1;
};

}  // namespace lt
