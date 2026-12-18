// The dirt chain on the summed sound: RUIN → DRIVE → bitcrusher → tape, once on all the voices together.
// A line-by-line port of src/engine/core/bus.ts (see there).
#pragma once

#include <array>
#include <cmath>
#include "Dsp.h"
#include "Fx.h"
#include "Grind.h"
#include "Oversample.h"
#include "Params.h"

namespace lt {

class DirtBus {
 public:
  Grind grind;
  bool grindOn = false;
  /** The RUIN page's taps at the base rate (the two oversampled samples averaged), see Grind::tap; as bus.ts. */
  double tap[10] = {};
  double l = 0, r = 0;

  DirtBus(double fs, Rng& rng) : grind(rng), tape(fs) {}

  void reset() {
    grind.reset();
    crusher.reset();
    tape.reset();
    crushLc.reset();
    tapeLc.reset();
    for (auto& f : split) f.reset();
    upL.reset();
    upR.reset();
    dnL.reset();
    dnR.reset();
  }

  void noteOn(Rng& rng) { grind.noteOn(&rng); }

  void control(const double* cur, const double* dst, double beatPos, double bps, double keyOct, double fs, int n, Rng& rng) {
    const auto& P = PI_();
    const double fsOs = fs * OS;
    const bool on = cur[P.grindOn] > 0.5;
    if (on && !grindOn) grind.reset();
    grindOn = on;
    if (on) grind.control(cur, dst, beatPos, bps, keyOct, fs, fsOs, n * OS, rng);

    const double dDrive = clampd(cur[P.dDrive] + dst[D_DIST_DRIVE], 0, 1);
    distMix = clampd(cur[P.dMix] + dst[D_DIST_MIX], 0, 1) * loCutFade(cur[P.dSplit]);
    distOn = dDrive > 0.001 && distMix > 1e-4;
    const double dTone = clampd(cur[P.dTone] + dst[D_DIST_TONE], 0, 1);
    if (distOn) drv.control((int)cur[P.dType], dDrive, dTone, cur[P.dOut], cur[P.dBandHz], cur[P.dBandOct], fs, fsOs);
    if (cur[P.dSplit] != lastSplit) {
      const double sp = cur[P.dSplit];
      splitG = sp > 22 ? std::tan((PI * std::fmin(sp, 0.45 * fsOs)) / fsOs) : 0;
      if (splitG > 0)
        for (auto& f : split) f.setCoefs(splitG, SQRT2);
      lastSplit = sp;
    }

    crushMix = clampd(cur[P.crushMix] + dst[D_CRUSH], 0, 1) * loCutFade(cur[P.crushLowcut]);
    crushQ = std::pow(2.0, cur[P.crushBits] - 1);
    crushRate = cur[P.crushRate];
    // every Lo cut (as bus.ts): the effect only above it, gone at the top of the dial
    crushLc.set(cur[P.crushLowcut], fs);
    tapeLc.set(cur[P.tapeLowcut], fs);

    tapeWow = clampd(cur[P.tapeWow] + dst[D_TAPE_WOW], 0, 1) * loCutFade(cur[P.tapeLowcut]);
    tapeOn = tapeWow > 0;
  }

  void process(double L, double R) {
    for (double& t : tap) t = 0;
    upL.process(L);
    upR.process(R);
    nonlinear(upL.out0, upR.out0, 0);
    nonlinear(upL.out1, upR.out1, 2);
    L = dnL.process(os[0], os[2]);
    R = dnR.process(os[1], os[3]);

    if (crushMix > 0) {
      crushLc.split(L, R);
      crusher.process(crushLc.highL, crushLc.highR, crushMix, crushQ, crushRate, tmp);
      L = crushLc.lowL + tmp[0];
      R = crushLc.lowR + tmp[1];
    }

    if (tapeOn) {
      tapeLc.split(L, R);
      tape.process(tapeLc.highL, tapeLc.highR, tapeWow, tmp);
      L = tapeLc.lowL + tmp[0];
      R = tapeLc.lowR + tmp[1];
    }
    l = L;
    r = R;
  }

 private:
  void nonlinear(double L, double R, int slot) {
    if (grindOn) {
      grind.process(L, R);
      L = grind.l;
      R = grind.r;
      for (int k = 0; k < 10; k++) tap[k] += 0.5 * grind.tap[k];
    } else {
      const double m = 0.25 * (L + R);
      for (int k = 0; k < 10; k++) tap[k] += m;
    }
    if (distOn) {
      double lowL = 0, lowR = 0, hl = L, hr = R;
      if (splitG > 0) {
        auto& sp = split;
        sp[0].processFixed(L);
        sp[1].processFixed(sp[0].lp);
        sp[2].processFixed(sp[0].hp);
        lowL = sp[1].lp;
        hl = sp[2].hp;
        sp[3].processFixed(R);
        sp[4].processFixed(sp[3].lp);
        sp[5].processFixed(sp[3].hp);
        lowR = sp[4].lp;
        hr = sp[5].hp;
      }
      drv.process(hl, hr, distMix);
      L = lowL + drv.l;
      R = lowR + drv.r;
    }
    os[slot] = L;
    os[slot + 1] = R;
  }

  DriveUnit drv;
  bool distOn = false;
  double distMix = 0, splitG = 0, lastSplit = NAN;
  Svf split[6];
  Crusher crusher;
  double crushQ = 128, crushRate = 1, crushMix = 0;
  LoCutSplit crushLc, tapeLc;
  Tape tape;
  double tapeWow = 0;
  bool tapeOn = false;
  Upsampler2x upL, upR;
  Downsampler2x dnL, dnR;
  double os[4] = {};
  double tmp[2] = {};
};

}  // namespace lt
