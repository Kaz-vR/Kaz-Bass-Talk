// GRIND (port of src/engine/core/grind.ts): the neuro-bass chain, four moving filter → drive
// stages before the main filter (SAT and PRE OTT in front), and the OTT used on the whole synth.
#pragma once
#include <algorithm>
#include <array>
#include <vector>
#include <cmath>
#include "Dsp.h"
#include "Params.h"

namespace lt {

constexpr int GRIND_STAGES = 8;
constexpr int GRIND_SLOTS = 8;  // the RUIN page's eight boxes (grind.slot1..8)
/** Auto gain: its followers' time (s), the quietest power it matches (below it the gain holds), its most lift (+12 dB); as grind.ts. */
constexpr double GRIND_AUTO_TAU = 0.15, GRIND_AUTO_FLOOR = 1e-10, GRIND_AUTO_MAX = 4;
constexpr int GF_NOTCH = 0, GF_PEAK = 1, GF_BAND = 2, GF_COMB = 3, GF_PHASER = 4, GF_BELLS = 5;
/** BELLS: the filter as an EQ, four moving bells (see grind.ts). */
constexpr int GRIND_BELLS = 4;
/** The PHASER part (see grind.ts): up to 12 notches, second-order all-passes, its own LFO, feedback. */
constexpr int PH_MAX = 12;
constexpr double PH_K = 1 / 1.1;
inline double packPhaser(double l, double r) { return jsRound((l + 1) * 127.5) + 256 * jsRound((r + 1) * 127.5); }
/** A bell's type (EQ Eight's eight, see grind.ts). */
constexpr int BT_LC48 = 0, BT_LC12 = 1, BT_LS = 2, BT_BELL = 3, BT_NOTCH = 4, BT_HS = 5, BT_HC12 = 6, BT_HC48 = 7;
constexpr int BT_BAND = 8, BT_COMB = 9, BT_PHASER = 10;
// band 48 (as grind.ts): four band-passes in a row, 24 dB/oct each side, each section widened; BT_BAND is band 12
constexpr int BT_BAND48 = 11;
// HYPER NOTCH / HYPER BAND (owner's call, 18 Dec; grind.ts): Gain is the lift
constexpr int BT_HNOTCH = 12, BT_HBAND = 13, BT_NOTCH48 = 14;
// the steep notches' gap (grind.ts notchGap): Q 18 = 1 octave ... Q 0.1 = 10 octaves around Freq; the two corners in Hz
inline void notchGap(double fc, double q, double fsOs, double& lo, double& hi) {
  const double bw = 10 * std::pow(10 * std::fmax(0.1, std::fmin(18.0, q)), -0.4435), half = std::pow(2.0, bw / 2);
  lo = std::fmax(5.0, fc / half);
  hi = std::fmin(fsOs * 0.45, fc * half);
}
inline int bandSections(int t) { return (t == BT_BAND48 || t == BT_HBAND) ? 4 : 1; }
inline double bandSectionK(double k, int n) { return k / std::sqrt(std::pow(2.0, 1.0 / n) - 1); }
constexpr int BD_LR = 0, BD_UD = 1;  // a band's direction (as grind.ts; the cross is gone)
constexpr double BW8_Q[4] = {0.5098, 0.6013, 0.9, 2.5629};
inline double packBells(double m1, double m2, double m3) {
  return jsRound(255 * m1) + 256 * jsRound(255 * m2) + 65536 * jsRound(255 * m3);
}
constexpr int GC_HZ = 0, GC_SYNC = 1, GC_RANDOM = 2;
constexpr double GRIND_BEATS[6] = {4, 2, 1, 0.5, 0.25, 0.125};
inline double grindRandomSpeed(Rng& rng) { return std::pow(2.0, 1.5 * rng.next()); }
// Rate fully left = 0 Hz, the filter standing still (as grind.ts)
inline double grindHz(double rate) { return 0.1 * std::pow(2.0, rate * 8) - 0.1 * std::pow(1 - std::fmin(1.0, std::fmax(0.0, rate)), 8); }
inline int grindBeat(double rate) { return (int)jsRound(std::fmin(1, std::fmax(0, rate)) * 5); }
/** grind<n>.drive_type / dist.type option order (as grind.ts: five groups, 17 types). */
constexpr int GD_TRANS = 0, GD_SOFT = 1, GD_HARD = 2, GD_TRIODE = 3, GD_OD = 4, GD_TRANSISTOR = 5, GD_PENTODE = 6, GD_DIST = 7, GD_AMP = 8,
              GD_FOLD = 9, GD_RECT = 10, GD_EXCITER = 11, GD_CRUSH = 12, GD_DOWN = 13, GD_TAPE = 14, GD_CONSOLE = 15, GD_FUZZ = 16;
constexpr double TYPE_GAIN[17] = {1, 1, 1, 1, 2, 1.5, 1.2, 4, 3, 1, 1, 1, 1, 1, 1, 0.5, 8};
constexpr double TYPE_TIGHT[17] = {0, 0, 0, 0, 150, 200, 0, 100, 90, 0, 0, 0, 0, 0, 0, 0, 60};
constexpr double TYPE_LOSS[17] = {0, 0, 0, 9000, 5000, 0, 12000, 7000, 0, 0, 0, 0, 0, 0, 11000, 0, 8000};
constexpr double DC_HZ = 15, PEAK_GAIN = 6;
constexpr double TRANS_EMPH = 1.5, TRANS_EMPH_HZ = 200, TRANS_BIAS = 0.12, CONSOLE_BIAS = 0.03;
constexpr double OD_NEG = 0.6, FUZZ_NEG = 0.45, TR_KNEE = 0.7, TR_SOFT = 0.3, PEN_K = 1.8, PEN_B = 0.15;
inline const double PEN_OFF = fastTanh(PEN_K * PEN_B), PEN_IOFF = tanhIntegral(PEN_K * PEN_B), GTI0 = tanhIntegral(0);
inline const double TRANS_OFFSET = TRANS_BIAS / std::sqrt(1 + TRANS_BIAS * TRANS_BIAS), CONSOLE_OFFSET = CONSOLE_BIAS / std::sqrt(1 + CONSOLE_BIAS * CONSOLE_BIAS);
inline double algC(double u, double b, double off) { const double v = u + b; return v / std::sqrt(1 + v * v) - off; }
inline double algI(double u, double b, double off) { const double v = u + b; return std::sqrt(1 + v * v) - off * u; }
inline double asymC(double u, double n) { return u >= 0 ? fastTanh(u) : n * fastTanh(u / n); }
inline double asymI(double u, double n) { return u >= 0 ? tanhIntegral(u) - GTI0 : n * n * (tanhIntegral(u / n) - GTI0); }
/** 0 … +30 dB of drive (see grind.ts). */
inline double grindGain(double drive) { return std::pow(10.0, 1.5 * drive); }
constexpr double TAPE_EMPH = 2, TAPE_EMPH_HZ = 3000, TAPE_BIAS = 0.08;
inline const double TAPE_OFFSET = TAPE_BIAS / std::sqrt(1 + TAPE_BIAS * TAPE_BIAS);
constexpr double AMP_GAIN = 3, AMP_BIAS = 0.3, AMP_TIGHT_HZ = 90;
inline const double AMP_OFFSET = fastTanh(AMP_BIAS);
constexpr int ROOM_LEN = 8192;
constexpr double ROOM_MS[8] = {6.3, 11.9, 18.7, 27.1, 7.7, 13.4, 21.2, 29.5};
constexpr double ROOM_GAIN[4] = {0.3, 0.21, 0.15, 0.1};
constexpr double ROOM_TONE_HZ = 3500;
constexpr int GRIND_COMB_LEN = 4096;
constexpr double OTT_ABOVE[3] = {-38.0, -36.5, -41.0};  // fitted to Xfer's OTT (as grind.ts)
constexpr double OTT_BELOW[3] = {-46.0, -44.5, -45.2};
constexpr double OTT_BAND_DB[3] = {12.4, 11.2, 13.9};
constexpr double OTT_ATTACK[3] = {0.012, 0.0056, 0.0034};
constexpr double OTT_RELEASE[3] = {0.07, 0.07, 0.033};
constexpr double OTT_MAX_UP = 36;
constexpr double OTT_IN_DB = 18;
constexpr double OTT_MAKEUP_DB = 15;

/** OTT (Ableton's OTT preset): three bands, squashed from above and pulled up from below. */
class Ott {
 public:
  double l = 0, r = 0;
  explicit Ott(double inDb = OTT_IN_DB, double makeupDb = OTT_MAKEUP_DB, bool match = false) : inDb(inDb), makeupDb(makeupDb), match(match) {
    for (int b = 0; b < 3; b++) ceil[b] = std::pow(10.0, (OTT_ABOVE[b] - inDb + OTT_BAND_DB[b] + makeupDb + 12) / 20);  // (as grind.ts)
    gain.fill(1);
  }
  bool on() const { return amt > 0; }
  void set(double depth, double lowcut, double sr) {
    depth *= loCutFade(lowcut);
    if (depth > 0 && amt == 0) reset();
    amt = depth;
    if (depth <= 0) return;
    if (sr != fs) {
      fs = sr;
      lastLc = -1;
      for (int c = 0; c < 2; c++)
        for (int j = 0; j < 2; j++) {
          const int o = 8 * c;
          x[o + j].setLowpass(88, SQRT1_2, fs);
          x[o + 2 + j].setHighpass(88, SQRT1_2, fs);
          x[o + 4 + j].setLowpass(2500, SQRT1_2, fs);
          x[o + 6 + j].setHighpass(2500, SQRT1_2, fs);
        }
      lvlK = 1 - std::exp(-1 / (0.3 * fs));
      for (int b = 0; b < 3; b++) {
        atk[b] = 1 - std::exp(-1 / (OTT_ATTACK[b] * fs));
        rel[b] = 1 - std::exp(-1 / (OTT_RELEASE[b] * fs));
      }
    }
    if (lowcut != lastLc) {
      lastLc = lowcut;
      lcOn = lowcut > 21;
      if (lcOn)
        for (int c = 0; c < 2; c++)
          for (int j = 0; j < 2; j++) {
            split[4 * c + j].setLowpass(std::fmin(lowcut, fs * 0.45), SQRT1_2, fs);
            split[4 * c + 2 + j].setHighpass(std::fmin(lowcut, fs * 0.45), SQRT1_2, fs);
          }
    }
  }
  void reset() {
    for (auto& f : x) f.reset();
    for (auto& f : split) f.reset();
    env.fill(0);
    gain.fill(1);
    inLvl = outLvl = 0;
  }
  void process(double inL, double inR) {
    double lowL = 0, lowR = 0, L = inL, R = inR;
    if (lcOn) {
      lowL = split[1].process(split[0].process(inL));
      L = split[3].process(split[2].process(inL));
      lowR = split[5].process(split[4].process(inR));
      R = split[7].process(split[6].process(inR));
    }
    const double rest0 = x[3].process(x[2].process(L)), rest1 = x[11].process(x[10].process(R));
    bd[0] = x[1].process(x[0].process(L));
    bd[1] = x[5].process(x[4].process(rest0));
    bd[2] = x[7].process(x[6].process(rest0));
    bd[3] = x[9].process(x[8].process(R));
    bd[4] = x[13].process(x[12].process(rest1));
    bd[5] = x[15].process(x[14].process(rest1));
    tick = (tick + 1) & 3;
    const bool recompute = tick == 0;
    double ol = 0, orr = 0;
    for (int b = 0; b < 3; b++) {
      const double a = std::fmax(std::fabs(bd[b]), std::fabs(bd[b + 3]));
      env[b] += (a - env[b]) * (a > env[b] ? atk[b] : rel[b]);
      if (recompute) {
        const double lvl = 20 * std::log10(env[b] + 1e-9) + inDb;
        double g = 0;
        if (lvl > OTT_ABOVE[b]) g = (OTT_ABOVE[b] - lvl) * (1 - 1.0 / 66);
        else if (lvl < OTT_BELOW[b]) g = std::fmin(OTT_MAX_UP, (OTT_BELOW[b] - lvl) * (1 - 1 / 4.17)) * std::fmin(1, std::fmax(0, (lvl - inDb + 80) / 10));
        gain[b] = std::pow(10.0, (g + OTT_BAND_DB[b] + makeupDb) / 20);
      }
      const double c = ceil[b];
      ol += c * fastTanh((bd[b] * gain[b]) / c);
      orr += c * fastTanh((bd[b + 3] * gain[b]) / c);
    }
    const double dl = bd[0] + bd[1] + bd[2], dr = bd[3] + bd[4] + bd[5], d = amt;
    if (match) {
      const double k = lvlK;
      inLvl += (std::fabs(dl) + std::fabs(dr) - inLvl) * k;
      outLvl += (std::fabs(ol) + std::fabs(orr) - outLvl) * k;
      const double m = outLvl > 1e-9 ? std::fmin(4, inLvl / outLvl) : 1;
      ol *= m;
      orr *= m;
    }
    l = lowL + dl + (ol - dl) * d;
    r = lowR + dr + (orr - dr) * d;
  }

 private:
  double inDb, makeupDb, ceil[3] = {};
  bool match;
  double amt = 0, fs = 0, lastLc = -1, lvlK = 0, inLvl = 0, outLvl = 0;
  bool lcOn = false;
  Biquad split[8], x[16];
  std::array<double, 3> env{}, gain{}, atk{}, rel{};
  double bd[6] = {};
  int tick = 0;
};

/** One GRIND stage: a moving filter into its own drive. */
/** The amp's speaker side on its own, for the FX distortion's amp type (see grind.ts AmpCab). */
struct AmpCab {
  Biquad tight[2], cab[10];
  std::vector<float> room[2];
  double roomLp[2] = {}, roomTap[8] = {};
  int roomPos = 0;
  double roomK = 0, fs = 0;
  AmpCab() {
    room[0].assign(ROOM_LEN, 0.0f);
    room[1].assign(ROOM_LEN, 0.0f);
  }
  void setFs(double f) {
    fs = f;
    roomK = 1 - std::exp((-2 * PI * ROOM_TONE_HZ) / f);
    for (int ch = 0; ch < 2; ch++) {
      tight[ch].setHighpass(AMP_TIGHT_HZ, 0.7, f);
      const int o = 5 * ch;
      cab[o].setHighpass(55, 0.8, f);
      cab[o + 1].setPeak(110, 3, 1.2, f);
      cab[o + 2].setPeak(450, -4, 0.9, f);
      cab[o + 3].setPeak(2400, 5, 1.3, f);
      cab[o + 4].setLowpass(std::fmin(5200, 0.45 * f), 0.9, f);
      for (int j = 0; j < 4; j++) roomTap[4 * ch + j] = std::fmin(ROOM_LEN - 2, (ROOM_MS[4 * ch + j] / 1000) * f);
    }
  }
  double pre(double x, int ch) { return tight[ch].process(x); }
  double post(double y, int ch) {
    const int o = 5 * ch;
    y = cab[o + 4].process(cab[o + 3].process(cab[o + 2].process(cab[o + 1].process(cab[o].process(y)))));
    roomLp[ch] += (y - roomLp[ch]) * roomK;
    auto& buf = room[ch];
    const int pos = roomPos;
    buf[(size_t)pos] = (float)roomLp[ch];
    double r = 0;
    for (int j = 0; j < 4; j++) {
      double rp = pos - roomTap[4 * ch + j];
      if (rp < 0) rp += ROOM_LEN;
      const int i = (int)std::floor(rp);
      const double fr = rp - i;
      r += ROOM_GAIN[j] * (buf[(size_t)i] + (buf[(size_t)((i + 1) & (ROOM_LEN - 1))] - buf[(size_t)i]) * fr);
    }
    if (ch == 1) roomPos = (pos + 1) & (ROOM_LEN - 1);
    return y + r;
  }
};
inline double ampCurve(double u) { return fastTanh(AMP_GAIN * u + AMP_BIAS) - AMP_OFFSET; }
inline double ampCurveIntegral(double u) { return tanhIntegral(AMP_GAIN * u + AMP_BIAS) / AMP_GAIN - AMP_OFFSET * u; }

// The EQ part's four bands (owner's call, 16 Dec): the moving filter's eleven band types, held still (as grind.ts EqBands).
struct EqBands {
  Svf svf[2 * 4 * 4];
  Svf svfH[2 * 4 * 4];  // the steep notches' high-pass half, with its own corner g2
  double g2[4] = {0.05, 0.05, 0.05, 0.05}, g2Step[4] = {};
  int t[4] = {-1, -1, -1, -1};
  double k4[16] = {1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1}, c[16] = {};
  bool on[4] = {};
  std::array<float, GRIND_COMB_LEN> comb[8] = {};
  double delay[4] = {100, 100, 100, 100}, delayStep[4] = {}, fb[4] = {}, ap[2 * 4 * 5] = {};
  double g[4] = {0.05, 0.05, 0.05, 0.05}, gStep[4] = {}, k[4] = {1, 1, 1, 1};
  // the output mix and 1/Q glide over the control block like the corner (a stepped mix zippers)
  double cStep[16] = {}, kStep[4] = {};
  int pos = 0;

  void reset() {
    for (auto& f : svf) f.reset();
    for (auto& f : svfH) f.reset();
    for (auto& b : comb) b.fill(0);
    std::fill(std::begin(ap), std::end(ap), 0.0);
    for (int& x : t) x = -1;
  }

  void set(int b, int tp, double fc, double gain, double q, double fsOs, int n) {
    const double kk = 1 / q, A = std::pow(10.0, gain / 40);
    const int o = 4 * b;
    const bool snap = tp != t[b];
    if (snap) {
      t[b] = tp;
      for (int j = 0; j < 8; j++) { svf[((j / 4) * 4 + b) * 4 + (j % 4)].reset(); svfH[((j / 4) * 4 + b) * 4 + (j % 4)].reset(); }
      comb[b].fill(0);
      comb[4 + b].fill(0);
      for (int j = 0; j < 5; j++) ap[b * 5 + j] = ap[(4 + b) * 5 + j] = 0;
      delay[b] = std::fmin(fsOs / fc, GRIND_COMB_LEN - 2);
    }
    if (tp == BT_COMB) {
      delayStep[b] = (std::fmin(fsOs / fc, GRIND_COMB_LEN - 2) - delay[b]) / n;
      fb[b] = 0.92 * std::fmax(-1.0, std::fmin(1.0, gain / 18));
    } else if (tp == BT_PHASER)
      fb[b] = 0.85 * std::fmin(1.0, std::log2(1 + q) / std::log2(19.0));
    double gapLo = fc, gapHi = fc;
    const bool gap = tp == BT_NOTCH48 || tp == BT_HNOTCH;
    if (gap) notchGap(fc, q, fsOs, gapLo, gapHi);
    const double gw = std::tan((PI * gapLo) / fsOs) * (tp == BT_LS ? 1 / std::sqrt(A) : tp == BT_HS ? std::sqrt(A) : 1.0);
    gStep[b] = (gw - g[b]) / n;
    g2Step[b] = gap ? (std::tan((PI * gapHi) / fsOs) - g2[b]) / n : 0.0;
    const double prev[4] = {c[o], c[o + 1], c[o + 2], c[o + 3]};
    c[o] = c[o + 1] = c[o + 2] = c[o + 3] = 0;
    switch (tp) {
      case BT_LC12: c[o + 3] = 1; break;
      case BT_HC12: c[o + 2] = 1; break;
      case BT_NOTCH: c[o + 2] = 1; c[o + 3] = 1; break;
      case BT_LS: c[o] = 1; c[o + 1] = kk * (A - 1); c[o + 2] = A * A - 1; break;
      case BT_HS: c[o] = A * A; c[o + 1] = kk * (1 - A) * A; c[o + 2] = 1 - A * A; break;
      case BT_BELL: c[o] = 1; c[o + 1] = (A * A - 1) * kk; break;
      case BT_BAND: c[o + 1] = kk; break;
      case BT_BAND48: for (int j = 0; j < 4; j++) k4[o + j] = bandSectionK(kk, bandSections(tp)); break;
      case BT_HBAND: for (int j = 0; j < 4; j++) k4[o + j] = bandSectionK(kk, bandSections(tp)); c[o] = A * A; break;
      case BT_HNOTCH: case BT_NOTCH48: for (int j = 0; j < 4; j++) k4[o + j] = 1 / BW8_Q[j]; c[o] = tp == BT_HNOTCH ? A * A : 1.0; break;
      case BT_COMB: case BT_PHASER: break;
      default: for (int j = 0; j < 4; j++) k4[o + j] = 1 / (BW8_Q[j] * (j == 3 ? q / 0.7071 : 1.0));
    }
    for (int j = 0; j < 4; j++) {
      if (snap) cStep[o + j] = 0;
      else { cStep[o + j] = (c[o + j] - prev[j]) / n; c[o + j] = prev[j]; }
    }
    if (snap) { k[b] = kk; kStep[b] = 0; } else kStep[b] = (kk - k[b]) / n;
  }

  double process(double x, int ch) {
    double v = x;
    for (int b = 0; b < 4; b++) {
      if (!on[b]) continue;
      const int o = (ch * 4 + b) * 4, tp = t[b];
      const double gb = g[b];
      if (tp == BT_COMB) {
        auto& buf = comb[ch * 4 + b];
        const double f = fb[b];
        double rp = pos - delay[b];
        if (rp < 0) rp += GRIND_COMB_LEN;
        const int i = (int)std::floor(rp);
        const double fr = rp - i;
        const double dd = buf[(size_t)i] + (buf[(size_t)((i + 1) & (GRIND_COMB_LEN - 1))] - buf[(size_t)i]) * fr;
        const double y = v + f * dd;
        buf[(size_t)pos] = (float)y;
        v = y * (1 - std::fabs(f));
      } else if (tp == BT_PHASER) {
        double* s = ap;
        const int so = (ch * 4 + b) * 5;
        const double f = fb[b], G = gb / (1 + gb);
        double w = v + f * s[so + 4];
        for (int j = 0; j < 4; j++) {
          const double u = (w - s[so + j]) * G;
          const double lp = u + s[so + j];
          s[so + j] = lp + u;
          w = 2 * lp - w;
        }
        s[so + 4] = w;
        v = ((1 - f) / (2 - f)) * (v + w);
      } else if (tp == BT_BAND48 || tp == BT_HBAND) {
        for (int j = 0, ns = bandSections(tp); j < ns; j++) {
          Svf& f = svf[o + j];
          const double kk = k4[4 * b + j];
          f.process(v, gb, kk);
          v = kk * f.bp;
        }
        if (tp == BT_HBAND) v *= c[4 * b];
      } else if (tp == BT_HNOTCH || tp == BT_NOTCH48) {
        // the gap: a low-pass and a high-pass, 48 dB/oct each, side by side; hyper lifts both by Gain
        double yl = v, yh = v;
        for (int j = 0; j < 4; j++) {
          Svf& fl = svf[o + j];
          Svf& fh = svfH[o + j];
          const double kk = k4[4 * b + j];
          fl.process(yl, gb, kk);
          yl = fl.lp;
          fh.process(yh, g2[b], kk);
          yh = fh.hp;
        }
        v = (yl + yh) * c[4 * b];
      } else if (tp == BT_LC48 || tp == BT_HC48) {
        for (int j = 0; j < 4; j++) {
          Svf& f = svf[o + j];
          f.process(v, gb, k4[4 * b + j]);
          v = tp == BT_LC48 ? f.hp : f.lp;
        }
      } else {
        Svf& f = svf[o];
        const int q = 4 * b;
        f.process(v, gb, k[b]);
        v = c[q] * v + c[q + 1] * f.bp + c[q + 2] * f.lp + c[q + 3] * f.hp;
      }
    }
    return v;
  }

  void step() {
    for (int b = 0; b < 4; b++) {
      g[b] += gStep[b];
      g2[b] += g2Step[b];
      k[b] += kStep[b];
      for (int j = 4 * b; j < 4 * b + 4; j++) c[j] += cStep[j];
      if (t[b] == BT_COMB) delay[b] += delayStep[b];
    }
    pos = (pos + 1) & (GRIND_COMB_LEN - 1);
  }
};

struct GrindStage {
  Ott otts[4];
  Ott ottX[4];
  Ott otts2[4], ottX2[4];  // OTT 2 stacked on the same places, right after OTT 1's (grind.ts)  // each box's second OTT by kind: OTT DRIVES on the drive, OTT FILTERS on filter / EQ / phaser  // OTT TYPE 1: each box's own, all set by grind.ott_box (as grind.ts)
  bool on = false;
  int ftype = GF_NOTCH, dtype = -1;  // (-1: the first control sets the type up, as grind.ts)
  double phase = 0, wFrom = 0, wTo = 0, wPos = 0, spd = 1, depth = 1, fLvT = 1, fLv = 1, dLvT = 1, dLv = 1;
  double fcNow = -1, resNow = 0;
  double g = 0.05, gStep = 0, k = 1, peak = 0, delay = 100, delayStep = 0, fb = 0;
  bool driveOn = false, filterOn = true;
  double gain = 1, gainT = 1, mix = 1;
  /** Auto gain (grind<n>.drive_auto): the band's power in and out (after Tone) and the gain that matches them, as grind.ts. */
  bool autoOn = false;
  double inEnv = 0, outEnv = 0, autoGain = 1;
  Svf svf[2];
  // BELLS: per bell its filter (per channel), stepped coefficient, 1/Q, gain - 1; bells 2-4's own wander; positions
  Svf bSvf[2 * GRIND_BELLS * 4];
  Svf bSvfH[2 * GRIND_BELLS * 4];
  double bG2[GRIND_BELLS] = {0.05, 0.05, 0.05, 0.05}, bG2Step[GRIND_BELLS] = {};
  // PHASER
  bool phOn = false;
  int phN = 4;
  double phFb = 0, phLvT = 1, phLv = 1, phPh = 0, phLive = -1;
  Svf phSvf[2 * PH_MAX];
  double phG[2 * PH_MAX] = {0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05};
  double phGStep[2 * PH_MAX] = {}, phFbS[2] = {}, phM[2] = {};
  double phW[8] = {0.3, 0.7, 0, 1, 0.6, 0.2, 0.5, 1};
  double phaser(double x, int ch) {
    const int o = ch * PH_MAX;
    const double fb = phFb;
    double v = x + fb * phFbS[ch];
    for (int k = 0; k < phN; k++) {
      Svf& f = phSvf[o + k];
      f.process(v, phG[o + k], PH_K);
      v -= 2 * PH_K * f.bp;
    }
    phFbS[ch] = v;
    return ((1 - fb) / (2 - fb)) * (x + v);
  }
  int bT[GRIND_BELLS] = {BT_BELL, BT_BELL, BT_BELL, BT_BELL};
  double bK4[4 * GRIND_BELLS] = {1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1}, bC[4 * GRIND_BELLS] = {};
  int bN = GRIND_BELLS;
  std::array<float, GRIND_COMB_LEN> bComb[2 * GRIND_BELLS] = {};
  double bDelay[GRIND_BELLS] = {100, 100, 100, 100}, bDelayStep[GRIND_BELLS] = {}, bFb[GRIND_BELLS] = {}, bAp[2 * GRIND_BELLS * 5] = {};
  double bG[GRIND_BELLS] = {0.05, 0.05, 0.05, 0.05}, bGStep[GRIND_BELLS] = {}, bK[GRIND_BELLS] = {1, 1, 1, 1};
  // owner's bug, 18 Dec (as grind.ts): the band mix and 1/Q glide per sample like the corner;
  // stepped every block, a moving shelf put lines at 3 kHz ± the note into a silent top
  double bCStep[4 * GRIND_BELLS] = {}, bKStep[GRIND_BELLS] = {};
  double bFrom[GRIND_BELLS] = {0, 0.2, 0.8, 0.45}, bTo[GRIND_BELLS] = {0, 0.7, 0.3, 0.95}, bPos[GRIND_BELLS] = {0, 0.33, 0.66, 0.15}, bSpd[GRIND_BELLS] = {1, 0.8, 1.25, 0.95};
  double bM[GRIND_BELLS] = {};
  double ap[10] = {};
  std::array<float, GRIND_COMB_LEN> comb[2] = {};
  double adaaU[2] = {}, adaaF[2] = {};
  double dsHold[2] = {}, dsLeft[2] = {}, dcK = 0;
  double bias = 0, biasOff = 0, dcS[2] = {};
  // drive colour (per channel): tape emphasis / de-emphasis and loss, tube loss, amp tightening, cab and room
  double pre[2] = {}, post[2] = {}, loss[2] = {}, roomLp[2] = {};
  Biquad tight[2], cab[10];
  // the drive's band (Overdrive's X-Y), tone and the followers for Dynamics (see grind.ts)
  // the drive's band: a 24 dB/oct Linkwitz-Riley split (per channel: low LP x2, low HP x2, high LP x2, high HP x2);
  // only the band is driven, below and above pass untouched and are added back
  Biquad bandX[16];
  // the EQ part: the FX page's four-band EQ, static; bands at 0 dB are skipped
  bool eqOn = false;
  EqBands eq;
  double eqLvT = 1, eqLv = 1;
  bool bandOn = false, bandLoOn = false, bandHiOn = false;
  double rest[2] = {};
  void setBand(double bandHz, double bandOct, double fs, double fsOs) {
    const double bk = bandHz * 31 + bandOct + fsOs * 1e-9;
    if (bk == bandKey) return;
    bandKey = bk;
    bandOn = bandOct < 8.95;
    if (!bandOn) return;
    const double lo = bandHz * std::pow(2.0, -bandOct / 2), hi = bandHz * std::pow(2.0, bandOct / 2);
    bandLoOn = lo > 20;
    bandHiOn = hi < 0.45 * fs;
    for (int c = 0; c < 2; c++) {
      const int o = 8 * c;
      if (bandLoOn) {
        bandX[o].setLowpass(lo, SQRT1_2, fsOs);
        bandX[o + 1].setLowpass(lo, SQRT1_2, fsOs);
        bandX[o + 2].setHighpass(lo, SQRT1_2, fsOs);
        bandX[o + 3].setHighpass(lo, SQRT1_2, fsOs);
      }
      if (bandHiOn) {
        bandX[o + 4].setLowpass(hi, SQRT1_2, fsOs);
        bandX[o + 5].setLowpass(hi, SQRT1_2, fsOs);
        bandX[o + 6].setHighpass(hi, SQRT1_2, fsOs);
        bandX[o + 7].setHighpass(hi, SQRT1_2, fsOs);
      }
    }
  }
  double split(double x, int ch) {
    if (!bandOn) {
      rest[ch] = 0;
      return x;
    }
    const int o = 8 * ch;
    double low = 0, mid = x, high = 0;
    if (bandLoOn) {
      low = bandX[o + 1].process(bandX[o].process(x));
      mid = bandX[o + 3].process(bandX[o + 2].process(x));
    }
    if (bandHiOn) {
      high = bandX[o + 7].process(bandX[o + 6].process(mid));
      mid = bandX[o + 5].process(bandX[o + 4].process(mid));
    }
    rest[ch] = low + high;
    return mid;
  }
  double bandKey = NAN, toneLp[2] = {}, toneK = 1, dyn = 0.5, inSlow = 0, outSlow = 0, inFast = 0, outFast = 0;
  std::vector<float> room[2];
  double roomTap[8] = {};
  int roomPos = 0;
  double emphK = 0, lossK = 0, roomK = 0, colourFs = 0;

  GrindStage() {
    room[0].assign(ROOM_LEN, 0.0f);
    room[1].assign(ROOM_LEN, 0.0f);
  }

  double curve(double u) const {
    switch (dtype) {
      case GD_TRANS: return algC(u, TRANS_BIAS, TRANS_OFFSET);
      case GD_SOFT: return u > 1 ? 1 : u < -1 ? -1 : 1.5 * u - 0.5 * u * u * u;
      case GD_HARD: return u > 1 ? 1 : u < -1 ? -1 : u;
      case GD_OD: return asymC(u, OD_NEG);
      case GD_TRANSISTOR: { const double a = std::fabs(u); return a <= TR_KNEE ? u : (u > 0 ? 1.0 : -1.0) * (TR_KNEE + TR_SOFT * fastTanh((a - TR_KNEE) / TR_SOFT)); }
      case GD_PENTODE: return fastTanh(PEN_K * (u + PEN_B)) - PEN_OFF;
      case GD_DIST: return fastTanh(u);
      case GD_AMP: return fastTanh(u + AMP_BIAS) - AMP_OFFSET;
      case GD_FOLD: return std::sin(u);
      case GD_RECT: return std::fabs(fastTanh(u));
      case GD_EXCITER: { const double t = fastTanh(u); return 0.6 * t + 0.4 * std::fabs(t); }
      case GD_TAPE: return algC(u, TAPE_BIAS, TAPE_OFFSET);
      case GD_CONSOLE: return algC(u, CONSOLE_BIAS, CONSOLE_OFFSET);
      case GD_FUZZ: return asymC(u, FUZZ_NEG);
      default: return fastTanh(u + TUBE_BIAS) - TUBE_OFFSET;
    }
  }
  double curveIntegral(double u) const {
    switch (dtype) {
      case GD_TRANS: return algI(u, TRANS_BIAS, TRANS_OFFSET);
      case GD_SOFT: {
        if (u > 1) return u - 0.375;
        if (u < -1) return -u - 0.375;
        const double u2 = u * u;
        return 0.75 * u2 - 0.125 * u2 * u2;
      }
      case GD_HARD: return u > 1 ? u - 0.5 : u < -1 ? -u - 0.5 : 0.5 * u * u;
      case GD_OD: return asymI(u, OD_NEG);
      case GD_TRANSISTOR: {
        const double a = std::fabs(u);
        if (a <= TR_KNEE) return 0.5 * u * u;
        return 0.5 * TR_KNEE * TR_KNEE + TR_KNEE * (a - TR_KNEE) + TR_SOFT * TR_SOFT * (tanhIntegral((a - TR_KNEE) / TR_SOFT) - GTI0);
      }
      case GD_PENTODE: return (tanhIntegral(PEN_K * (u + PEN_B)) - PEN_IOFF) / PEN_K - PEN_OFF * u;
      case GD_DIST: return tanhIntegral(u) - GTI0;
      case GD_AMP: return tanhIntegral(u + AMP_BIAS) - AMP_OFFSET * u;
      case GD_FOLD: return 1 - std::cos(u);
      case GD_RECT: return u >= 0 ? tanhIntegral(u) - GTI0 : GTI0 - tanhIntegral(u);
      case GD_EXCITER: { const double f = tanhIntegral(u) - GTI0; return 0.6 * f + 0.4 * (u >= 0 ? f : -f); }
      case GD_TAPE: return algI(u, TAPE_BIAS, TAPE_OFFSET);
      case GD_CONSOLE: return algI(u, CONSOLE_BIAS, CONSOLE_OFFSET);
      case GD_FUZZ: return asymI(u, FUZZ_NEG);
      default: return tanhIntegral(u + TUBE_BIAS) - TUBE_OFFSET * u;
    }
  }
  void setColour(double fs) {
    const int t = dtype;
    colourFs = fs;
    emphK = 1 - std::exp((-2 * PI * (t == GD_TRANS ? TRANS_EMPH_HZ : TAPE_EMPH_HZ)) / fs);
    lossK = TYPE_LOSS[t] > 0 ? 1 - std::exp((-2 * PI * std::fmin(TYPE_LOSS[t], 0.45 * fs)) / fs) : 1;
    roomK = 1 - std::exp((-2 * PI * ROOM_TONE_HZ) / fs);
    dcK = 1 - std::exp((-2 * PI * DC_HZ) / fs);
    for (int ch = 0; ch < 2; ch++) {
      if (TYPE_TIGHT[t] > 0) tight[ch].setHighpass(TYPE_TIGHT[t], 0.7, fs);
      const int o = 5 * ch;
      cab[o].setHighpass(55, 0.8, fs);
      cab[o + 1].setPeak(110, 3, 1.2, fs);
      cab[o + 2].setPeak(450, -4, 0.9, fs);
      cab[o + 3].setPeak(2400, 5, 1.3, fs);
      cab[o + 4].setLowpass(std::fmin(5200, 0.45 * fs), 0.9, fs);
      for (int j = 0; j < 4; j++) roomTap[4 * ch + j] = std::fmin(ROOM_LEN - 2, (ROOM_MS[4 * ch + j] / 1000) * fs);
    }
  }
  double shape(double x, int ch, double norm) {
    const int t = dtype;
    if (t == GD_DOWN) {
      if (--dsLeft[ch] <= 0) {
        dsHold[ch] = x;
        dsLeft[ch] = jsRound(std::pow(gain, 1.4));
      }
      return dsHold[ch];
    }
    if (t == GD_CRUSH) {
      const double steps = std::pow(2.0, std::fmax(1, 15 - 2.811 * std::log2(gain)));
      return jsRound(x * steps) / steps;
    }
    double v = x;
    if (t == GD_TAPE) {
      pre[ch] += (v - pre[ch]) * emphK;
      v += TAPE_EMPH * (v - pre[ch]);
    } else if (t == GD_TRANS) {
      pre[ch] += (v - pre[ch]) * emphK;
      v += TRANS_EMPH * pre[ch];
    } else if (TYPE_TIGHT[t] > 0) {
      v = tight[ch].process(v);
    }
    const double u = gain * norm * TYPE_GAIN[t] * v + bias;
    const double up = adaaU[ch];
    const double fu = curveIntegral(u);
    const double du = u - up;
    double y = (std::fabs(du) > 1e-5 ? (fu - adaaF[ch]) / du : curve(0.5 * (u + up))) - biasOff;
    adaaU[ch] = u;
    adaaF[ch] = fu;
    y = colour(y, ch);
    {
      dcS[ch] += (y - dcS[ch]) * dcK;
      y -= dcS[ch];
    }
    return y;
  }
  double colour(double y, int ch) {
    const int t = dtype;
    if (t == GD_TAPE) {
      post[ch] += (y - post[ch]) * emphK;
      y -= (TAPE_EMPH / (1 + TAPE_EMPH)) * (y - post[ch]);
    } else if (t == GD_TRANS) {
      post[ch] += (y - post[ch]) * emphK;
      y -= (TRANS_EMPH / (1 + TRANS_EMPH)) * post[ch];
    } else if (t == GD_AMP) {
      const int o = 5 * ch;
      y = cab[o + 4].process(cab[o + 3].process(cab[o + 2].process(cab[o + 1].process(cab[o].process(y)))));
      roomLp[ch] += (y - roomLp[ch]) * roomK;
      auto& buf = room[ch];
      const int pos = roomPos;
      buf[(size_t)pos] = (float)roomLp[ch];
      double r = 0;
      for (int j = 0; j < 4; j++) {
        double rp = pos - roomTap[4 * ch + j];
        if (rp < 0) rp += ROOM_LEN;
        const int i = (int)std::floor(rp);
        const double fr = rp - i;
        r += ROOM_GAIN[j] * (buf[(size_t)i] + (buf[(size_t)((i + 1) & (ROOM_LEN - 1))] - buf[(size_t)i]) * fr);
      }
      if (ch == 1) roomPos = (pos + 1) & (ROOM_LEN - 1);
      return y + r;
    }
    if (TYPE_LOSS[t] > 0) {
      loss[ch] += (y - loss[ch]) * lossK;
      return loss[ch];
    }
    return y;
  }
  double filter(double x, int ch, double gg, int pos) {
    switch (ftype) {
      case GF_NOTCH: {
        Svf& f = svf[ch];
        f.process(x, gg, k);
        return f.lp + f.hp;
      }
      case GF_PEAK: {
        Svf& f = svf[ch];
        f.process(x, gg, k);
        return x + peak * f.bp * k;
      }
      case GF_BAND: {
        Svf& f = svf[ch];
        f.process(x, gg, k);
        return f.bp * k;
      }
      case GF_BELLS: {
        double v = x;
        for (int b = 0; b < bN; b++) {
          const int o = (ch * GRIND_BELLS + b) * 4, t = bT[b];
          const double gb = bG[b];
          if (t == BT_COMB) {
            auto& buf = bComb[ch * GRIND_BELLS + b];
            const double fb = bFb[b];
            double rp = pos - bDelay[b];
            if (rp < 0) rp += GRIND_COMB_LEN;
            const int i = (int)std::floor(rp);
            const double fr = rp - i;
            const double dd = buf[(size_t)i] + (buf[(size_t)((i + 1) & (GRIND_COMB_LEN - 1))] - buf[(size_t)i]) * fr;
            const double y = v + fb * dd;
            buf[(size_t)pos] = (float)y;
            v = y * (1 - std::fabs(fb));
          } else if (t == BT_PHASER) {
            double* s = bAp;
            const int so = (ch * GRIND_BELLS + b) * 5;
            const double fb = bFb[b], G = gb / (1 + gb);
            double w = v + fb * s[so + 4];
            for (int j = 0; j < 4; j++) {
              const double u = (w - s[so + j]) * G;
              const double lp = u + s[so + j];
              s[so + j] = lp + u;
              w = 2 * lp - w;
            }
            s[so + 4] = w;
            v = ((1 - fb) / (2 - fb)) * (v + w);
          } else if (t == BT_BAND48 || t == BT_HBAND) {
            for (int j = 0, ns = bandSections(t); j < ns; j++) {
              Svf& f = bSvf[o + j];
              const double kk = bK4[4 * b + j];
              f.process(v, gb, kk);
              v = kk * f.bp;
            }
            if (t == BT_HBAND) v *= bC[4 * b];
          } else if (t == BT_HNOTCH || t == BT_NOTCH48) {
            // the gap: a low-pass and a high-pass, 48 dB/oct each, side by side; hyper lifts both by Gain
            double yl = v, yh = v;
            for (int j = 0; j < 4; j++) {
              Svf& fl = bSvf[o + j];
              Svf& fh = bSvfH[o + j];
              const double kk = bK4[4 * b + j];
              fl.process(yl, gb, kk);
              yl = fl.lp;
              fh.process(yh, bG2[b], kk);
              yh = fh.hp;
            }
            v = (yl + yh) * bC[4 * b];
          } else if (t == BT_LC48 || t == BT_HC48) {
            for (int j = 0; j < 4; j++) {
              Svf& f = bSvf[o + j];
              f.process(v, gb, bK4[4 * b + j]);
              v = t == BT_LC48 ? f.hp : f.lp;
            }
          } else {
            Svf& f = bSvf[o];
            const int q = 4 * b;
            f.process(v, gb, bK[b]);
            v = bC[q] * v + bC[q + 1] * f.bp + bC[q + 2] * f.lp + bC[q + 3] * f.hp;
          }
        }
        return v;
      }
      case GF_COMB: {
        auto& buf = comb[ch];
        double rp = pos - delay;
        if (rp < 0) rp += GRIND_COMB_LEN;
        const int i = (int)std::floor(rp);
        const double fr = rp - i;
        const double d = buf[i] + (buf[(i + 1) & (GRIND_COMB_LEN - 1)] - buf[i]) * fr;
        const double y = x + fb * d;
        buf[pos] = (float)y;
        return y * (1 - fb);
      }
      default: {
        double* s = ap;
        const int o = ch * 5;
        const double G = gg / (1 + gg);
        double v = x + fb * s[o + 4];
        for (int j = 0; j < 4; j++) {
          const double w = (v - s[o + j]) * G;
          const double lp = w + s[o + j];
          s[o + j] = lp + w;
          v = 2 * lp - v;
        }
        s[o + 4] = v;
        return ((1 - fb) / (2 - fb)) * (x + v);
      }
    }
  }
};

/** One voice's GRIND chain (stereo). */
/** One drive on its own, as RUIN's stages have it (see grind.ts DriveUnit): the FX page's DRIVE box. */
class DriveUnit {
 public:
  double l = 0, r = 0;
  void control(int dtype, double drive, double tone, double outDb, double bandHz, double bandOct, double fs, double fsOs) {
    out = std::pow(10.0, outDb / 20);
    s.gain = grindGain(drive);
    s.setBand(bandHz, bandOct, fs, fsOs);
    s.toneK = tone >= 0.999 ? 1 : 1 - std::exp((-2 * PI * 200 * std::pow(100.0, tone)) / fsOs);
    if (dtype != s.dtype) {
      s.dtype = dtype;
      s.adaaF[0] = s.curveIntegral(s.adaaU[0]);
      s.adaaF[1] = s.curveIntegral(s.adaaU[1]);
      s.setColour(fsOs);
    } else if (s.colourFs != fsOs) {
      s.setColour(fsOs);
    }
    s.bias = 0;
    s.biasOff = 0;
  }
  void process(double L, double R, double mix) {
    const double bl = s.split(L, 0), br = s.split(R, 1);
    double dl = s.shape(bl, 0, 1), dr = s.shape(br, 1, 1);
    if (s.toneK < 1) {
      s.toneLp[0] += (dl - s.toneLp[0]) * s.toneK;
      s.toneLp[1] += (dr - s.toneLp[1]) * s.toneK;
      dl = s.toneLp[0];
      dr = s.toneLp[1];
    }
    l = s.rest[0] + bl + (dl * out - bl) * mix;
    r = s.rest[1] + br + (dr * out - br) * mix;
  }

 private:
  GrindStage s;
  double out = 1;
};

class Grind {
 public:
  GrindStage stages[GRIND_STAGES];
  double l = 0, r = 0;

  explicit Grind(Rng& rng) {
    for (auto& s : stages) {
      s.wFrom = rng.next();
      s.wTo = rng.next();
      s.wPos = 0.5 * (rng.next() + 1);
    }
  }

  void noteOn(Rng* rng) {
    for (auto& s : stages) {
      s.phase = 0;
      if (rng) s.spd = grindRandomSpeed(*rng);
    }
  }

  void reset() {
    for (auto& s : stages) {
      for (auto& f : s.svf) f.reset();
      for (auto& f : s.bSvf) f.reset();
      for (auto& f : s.bSvfH) f.reset();
      for (auto& c : s.bComb) c.fill(0);
      for (double& a : s.bAp) a = 0;
      for (auto& f : s.phSvf) f.reset();
      s.phFbS[0] = s.phFbS[1] = 0;
      for (double& a : s.ap) a = 0;
      s.comb[0].fill(0);
      s.comb[1].fill(0);
      s.adaaU[0] = s.adaaU[1] = 0;
      s.adaaF[0] = s.adaaF[1] = s.curveIntegral(0);  // (the curve's at rest, not 0: as grind.ts)
      for (int c = 0; c < 2; c++) {
        s.pre[c] = s.post[c] = s.loss[c] = s.roomLp[c] = 0;
        s.inEnv = s.outEnv = 0;
        s.autoGain = 1;
        s.tight[c].reset();
        s.toneLp[c] = 0;
        std::fill(s.room[c].begin(), s.room[c].end(), 0.0f);
      }
      for (auto& f : s.cab) f.reset();
      for (auto& f : s.bandX) f.reset();
      s.eq.reset();
    }
    dcX[0] = dcX[1] = dcY[0] = dcY[1] = 0;
    for (auto& f : split) f.reset();
  }

  void control(const double* cur, const double* dst, double beatPos, double bps, double keyOct, double fs, double fsOs, int n, Rng& rng) {
    const auto& P = PI_();
    const double dt = n / fsOs;
    dcR = 1 - (TWO_PI * 10) / fsOs;
    autoK = 1 - std::exp(-1 / (GRIND_AUTO_TAU * fsOs));
    mix = cur[P.grindMix] * loCutFade(cur[P.grindLowcut]);  // Lo cut fully right = the chain gone (as grind.ts)
    outGain = std::pow(10.0, cur[P.grindOut] / 20);
    const double lc = cur[P.grindLowcut];
    if (lc != lastLc) {
      lastLc = lc;
      lcOn = lc > 21;
      if (lcOn)
        for (int c = 0; c < 2; c++)
          for (int j = 0; j < 2; j++) {
            split[4 * c + j].setLowpass(std::fmin(lc, fs * 0.45), SQRT1_2, fsOs);
            split[4 * c + 2 + j].setHighpass(std::fmin(lc, fs * 0.45), SQRT1_2, fsOs);
          }
    }
    const double key = cur[P.grindKey] > 0.5 ? std::pow(2.0, keyOct) : 1;
    const bool oneShot = false;  // ONE SHOT is gone (owner's call): grind.oneshot is ignored
    const double shotDir = 1.0;
    for (int k = 0; k < GRIND_SLOTS; k++) slots[k] = (int)cur[P.grindSlot[k]];
    for (int i = 0; i < GRIND_STAGES; i++) {
      GrindStage& s = stages[i];
      const auto& gp = P.grind[i];
      s.on = cur[gp.on] > 0.5;
      for (int q = 0; q < 4; q++) s.otts[q].set(s.on ? cur[P.grindOttBox] : 0, 0, fsOs);
      for (int q = 0; q < 4; q++) s.ottX[q].set(s.on ? cur[q == 1 ? P.grindOttDrives : P.grindOttFilters] : 0, 0, fsOs);
      for (int q = 0; q < 4; q++) s.otts2[q].set(s.on ? cur[P.grindOttBox2] : 0, 0, fsOs);
      for (int q = 0; q < 4; q++) s.ottX2[q].set(s.on ? cur[q == 1 ? P.grindOttDrives2 : P.grindOttFilters2] : 0, 0, fsOs);
      if (!s.on) {
        s.fcNow = -1;
        continue;
      }
      const double rate = cur[gp.rate];
      const int clock = (int)cur[gp.clock];
      // HZ: a swing from the top at every note; SYNC: the same swing on the bar; RANDOM: it wanders, every step its own speed
      const double hz = clock == GC_SYNC ? bps / GRIND_BEATS[grindBeat(rate)] : grindHz(rate);
      double m;
      if (oneShot) {
        // a single sweep that holds; on RANDOM each note's sweep has its own speed around Rate
        s.phase += dt;
        m = shotDir * (-1 + 2 * std::exp((-s.phase * 2 * hz * (clock == GC_RANDOM ? s.spd : 1.0)) * 3));
      } else if (clock == GC_RANDOM) {
        s.wPos += hz * s.spd * dt;
        if (s.wPos >= 1) {
          s.wPos -= std::floor(s.wPos);
          s.wFrom = s.wTo;
          s.wTo = rng.next();
          s.spd = grindRandomSpeed(rng);
        }
        m = s.wFrom + (s.wTo - s.wFrom) * (0.5 - 0.5 * std::cos(PI * s.wPos));
      } else if (clock == GC_SYNC) {
        const double p = beatPos / GRIND_BEATS[grindBeat(rate)];
        m = std::cos(TWO_PI * (p - std::floor(p)));
      } else {
        s.phase += hz * dt; // an even swing at exactly Rate
        if (s.phase >= 1) s.phase -= std::floor(s.phase);
        m = std::cos(TWO_PI * s.phase);
      }
      // Rate fully left (0 Hz, HZ or RAND): still in the middle of the range, every band on its own Freq (as grind.ts)
      const bool still = !oneShot && clock != GC_SYNC && hz <= 0;
      if (still) m = 0;
      // where it moves: Freq (times KEY) ± half the H Range, slid inside 20 Hz-20 kHz; the top of the range = the whole spectrum
      const double gzLo = std::log2(20.0), gzHi = std::log2(20000.0);
      const double c = std::log2(std::fmax(cur[gp.freq] * key, 1.0)), h = 0.5 * cur[gp.range];
      double lo = c - h, hi = c + h;
      if (hi - lo >= gzHi - gzLo) { lo = gzLo; hi = gzHi; }
      else if (lo < gzLo) { hi += gzLo - lo; lo = gzLo; }
      else if (hi > gzHi) { lo -= hi - gzHi; hi = gzHi; }
      if (still) m = hi > lo ? std::fmax(-1.0, std::fmin(1.0, 2 * (std::fmax(gzLo, std::fmin(gzHi, c)) - lo) / (hi - lo) - 1)) : 0.0;   // exactly on Freq (as grind.ts)
      const double fc = std::fmin(std::pow(2.0, lo + (hi - lo) * 0.5 * (m + 1)), fs * 0.45);
      s.fcNow = fc;
      const int ftype = (int)cur[gp.filter];
      if (ftype != s.ftype) {
        s.ftype = ftype;
        for (auto& f : s.svf) f.reset();
        for (auto& f : s.bSvf) f.reset();
        for (auto& f : s.bSvfH) f.reset();
        for (double& a : s.ap) a = 0;
      }
      if (ftype == GF_BELLS) {
        const bool link = cur[gp.bellLink] > 0.5;
        // each bell in its own range, on the box's Rate and clock, its own path
        for (int b = 0; b < GRIND_BELLS; b++) {
          const auto& bp = gp.bells[b];
          double mb = m;
          if (b > 0 && !oneShot && !link) {
            if (clock == GC_RANDOM) {
              s.bPos[b] += hz * s.bSpd[b] * dt;
              if (s.bPos[b] >= 1) {
                s.bPos[b] -= std::floor(s.bPos[b]);
                s.bFrom[b] = s.bTo[b];
                s.bTo[b] = rng.next();
                s.bSpd[b] = grindRandomSpeed(rng);
              }
              mb = s.bFrom[b] + (s.bTo[b] - s.bFrom[b]) * (0.5 - 0.5 * std::cos(PI * s.bPos[b]));
            } else if (clock == GC_SYNC) {
              const double p = beatPos / GRIND_BEATS[grindBeat(rate)] + 0.25 * b;
              mb = std::cos(TWO_PI * (p - std::floor(p)));
            } else {
              mb = std::cos(TWO_PI * (s.phase + 0.25 * b));
            }
          }
          if (still) mb = 0;
          const double bc = std::log2(std::fmax(cur[bp.freq] * key, 1.0)), bh = 0.5 * cur[bp.range];
          double blo = bc - bh, bhi = bc + bh;
          if (bhi - blo >= gzHi - gzLo) { blo = gzLo; bhi = gzHi; }
          else if (blo < gzLo) { bhi += gzLo - blo; blo = gzLo; }
          else if (bhi > gzHi) { blo -= bhi - gzHi; bhi = gzHi; }
          // standing still (Rate 0): exactly on its Freq (left right), its Gain (up down), as grind.ts
          const double pos = still && (int)cur[bp.dir] != BD_UD && bhi > blo ? std::fmax(0.0, std::fmin(1.0, (std::fmax(gzLo, std::fmin(gzHi, bc)) - blo) / (bhi - blo))) : 0.5 * (mb + 1);
          // its direction (as grind.ts): left right = frequency, up down = gain
          const int dir = (int)cur[bp.dir];
          const double bfc = std::fmin(dir == BD_UD ? std::pow(2.0, std::fmax(gzLo, std::fmin(gzHi, bc))) : std::pow(2.0, blo + (bhi - blo) * pos), fs * 0.45);
          const double gain = dir == BD_LR ? cur[bp.gain] : std::fmax(-18.0, std::fmin(18.0, cur[bp.gain] + cur[bp.vrange] * (pos - 0.5)));
          s.bM[b] = pos;
          const int t = (int)cur[bp.type];
          const double q = cur[bp.q], k = 1 / q, A = std::pow(10.0, gain / 40);
          double* c = s.bC;
          const int o = 4 * b;
          const bool snap = t != s.bT[b];
          if (snap) {
            s.bT[b] = t;
            for (int j = 0; j < 8; j++) { s.bSvf[((j / 4) * GRIND_BELLS + b) * 4 + (j % 4)].reset(); s.bSvfH[((j / 4) * GRIND_BELLS + b) * 4 + (j % 4)].reset(); }
            s.bComb[b].fill(0);
            s.bComb[GRIND_BELLS + b].fill(0);
            for (int j = 0; j < 5; j++) s.bAp[b * 5 + j] = s.bAp[(GRIND_BELLS + b) * 5 + j] = 0;
          }
          if (t == BT_COMB) {
            s.bDelayStep[b] = (std::fmin(fsOs / bfc, GRIND_COMB_LEN - 2) - s.bDelay[b]) / n;
            s.bFb[b] = 0.92 * std::fmax(-1.0, std::fmin(1.0, gain / 18));
          } else if (t == BT_PHASER)
            s.bFb[b] = 0.85 * std::fmin(1.0, std::log2(1 + q) / std::log2(19.0));
          double gapLo = bfc, gapHi = bfc;
          const bool gap = t == BT_NOTCH48 || t == BT_HNOTCH;
          if (gap) notchGap(bfc, q, fsOs, gapLo, gapHi);
          const double gw = std::tan((PI * gapLo) / fsOs) * (t == BT_LS ? 1 / std::sqrt(A) : t == BT_HS ? std::sqrt(A) : 1.0);
          s.bGStep[b] = (gw - s.bG[b]) / n;
          s.bG2Step[b] = gap ? (std::tan((PI * gapHi) / fsOs) - s.bG2[b]) / n : 0.0;
          const double prev[4] = {c[o], c[o + 1], c[o + 2], c[o + 3]};
          c[o] = c[o + 1] = c[o + 2] = c[o + 3] = 0;
          switch (t) {
            case BT_LC12: c[o + 3] = 1; break;
            case BT_HC12: c[o + 2] = 1; break;
            case BT_NOTCH: c[o + 2] = 1; c[o + 3] = 1; break;
            case BT_LS: c[o] = 1; c[o + 1] = k * (A - 1); c[o + 2] = A * A - 1; break;
            case BT_HS: c[o] = A * A; c[o + 1] = k * (1 - A) * A; c[o + 2] = 1 - A * A; break;
            case BT_BELL: c[o] = 1; c[o + 1] = (A * A - 1) * k; break;
            case BT_BAND: c[o + 1] = k; break;
            case BT_BAND48: for (int j = 0; j < 4; j++) s.bK4[o + j] = bandSectionK(k, bandSections(t)); break;
            case BT_HBAND: for (int j = 0; j < 4; j++) s.bK4[o + j] = bandSectionK(k, bandSections(t)); c[o] = A * A; break;
            case BT_HNOTCH: case BT_NOTCH48: for (int j = 0; j < 4; j++) s.bK4[o + j] = 1 / BW8_Q[j]; c[o] = t == BT_HNOTCH ? A * A : 1.0; break;
            case BT_COMB: case BT_PHASER: break;
            default: for (int j = 0; j < 4; j++) s.bK4[o + j] = 1 / (BW8_Q[j] * (j == 3 ? q / 0.7071 : 1.0));
          }
          for (int j = 0; j < 4; j++) {
            if (snap) s.bCStep[o + j] = 0;
            else { s.bCStep[o + j] = (c[o + j] - prev[j]) / n; c[o + j] = prev[j]; }
          }
          if (snap) { s.bK[b] = k; s.bKStep[b] = 0; } else s.bKStep[b] = (k - s.bK[b]) / n;
          if (b == 0) s.fcNow = dir != BD_LR ? std::pow(2.0, bc + pos - 0.5) : bfc;
        }
        s.resNow = packBells(s.bM[1], s.bM[2], s.bM[3]);
        s.bN = std::max(1, std::min(GRIND_BELLS, (int)jsRound(cur[gp.bellCount])));
      }
      const double res = 1 - cur[gp.width];
      s.depth = ftype == GF_BELLS ? 1 : cur[gp.depth];
      s.fLvT = std::pow(10.0, cur[gp.fLevel] / 20);
      s.dLvT = std::pow(10.0, cur[gp.dLevel] / 20);
      s.eqLvT = std::pow(10.0, cur[gp.eqLevel] / 20);
      s.eqOn = cur[gp.eqOn] > 0.5;
      s.phOn = cur[gp.phOn] > 0.5;
      if (s.phOn) {
        const double pRate = cur[gp.phRate], st = cur[gp.phStereo] / 360;
        const int pClock = (int)cur[gp.phClock];
        const double phz = pClock == GC_SYNC ? bps / GRIND_BEATS[grindBeat(pRate)] : grindHz(pRate);
        if (pClock == GC_RANDOM) {
          double* w = s.phW;
          for (int c = 0; c < 2; c++) {
            const int o = 4 * c;
            w[o + 2] += phz * w[o + 3] * dt;
            if (w[o + 2] >= 1) {
              w[o + 2] -= std::floor(w[o + 2]);
              w[o] = w[o + 1];
              w[o + 1] = rng.next();
              w[o + 3] = grindRandomSpeed(rng);
            }
            s.phM[c] = w[o] + (w[o + 1] - w[o]) * (0.5 - 0.5 * std::cos(PI * w[o + 2]));
          }
          s.phM[1] = s.phM[0] + (s.phM[1] - s.phM[0]) * std::fmin(1.0, 2 * st);
        } else {
          double p;
          if (pClock == GC_SYNC) p = beatPos / GRIND_BEATS[grindBeat(pRate)];
          else {
            s.phPh += phz * dt;
            if (s.phPh >= 1) s.phPh -= std::floor(s.phPh);
            p = s.phPh;
          }
          s.phM[0] = std::sin(TWO_PI * p);
          s.phM[1] = std::sin(TWO_PI * (p + st));
        }
        if (pClock != GC_SYNC && phz <= 0) s.phM[0] = s.phM[1] = 0;   // Rate 0: still, on CENTER (both sides)
        s.phLive = packPhaser(s.phM[0], s.phM[1]);
        const int N = std::max(1, std::min(PH_MAX, (int)jsRound(cur[gp.phNotches])));
        s.phN = N;
        s.phFb = cur[gp.phFeedback];
        s.phLvT = std::pow(10.0, cur[gp.phLevel] / 20);
        const double cen = std::log2(std::fmax(cur[gp.phCenter], 1.0)), spread = cur[gp.phSpread], amt = cur[gp.phAmount];
        for (int c = 0; c < 2; c++)
          for (int k = 0; k < N; k++) {
            const double hz = std::fmin(std::fmax(std::pow(2.0, cen + (k - (N - 1) / 2.0) * spread + 0.5 * amt * s.phM[c]), 20.0), fs * 0.45);
            const int j = c * PH_MAX + k;
            s.phGStep[j] = (std::tan((PI * hz) / fsOs) - s.phG[j]) / n;
          }
      } else
        s.phLive = -1;
      if (s.eqOn) {
        // four still bands, the moving filter's types (as grind.ts); gains x Scale; a flat bell or shelf is skipped
        for (int b = 0; b < 4; b++) {
          const auto& e = gp.eq[b];
          const int type = (int)cur[e.type];
          const double hz = std::fmin(cur[e.freq], fs * 0.45), db = cur[e.gain] * cur[gp.eqScale], q = cur[e.q];
          const bool flat = (type == BT_BELL || type == BT_LS || type == BT_HS) && std::fabs(db) <= 0.01;
          s.eq.on[b] = b < (int)jsRound(cur[gp.eqCount]) && !flat;
          if (s.eq.on[b]) s.eq.set(b, type, hz, db, q, fsOs, n);
        }
      }
      if (ftype != GF_BELLS) s.resNow = res;
      const double gT = std::tan((PI * fc) / fsOs);
      s.gStep = (gT - s.g) / n;
      switch (ftype) {
        case GF_NOTCH: s.k = 1.6 * (1 - res) + 0.08; break;
        case GF_PEAK: s.k = 1.2 * (1 - res) + 0.15; s.peak = PEAK_GAIN; break;
        case GF_BAND: s.k = 1.4 * (1 - res) + 0.1; break;
        case GF_COMB: {
          const double d = std::fmin(fsOs / fc, GRIND_COMB_LEN - 2);
          s.delayStep = (d - s.delay) / n;
          s.fb = 0.92 * res;
          break;
        }
        default: s.fb = 0.75 * res;
      }
      const double drive = cur[gp.drive];
      s.driveOn = drive > 0.001 && cur[gp.driveOn] > 0.5;
      s.filterOn = cur[gp.filterOn] > 0.5;
      s.mix = cur[gp.mix];
      const bool autoG = cur[gp.dAuto] > 0.5;
      if (autoG && !s.autoOn) {
        s.inEnv = s.outEnv = 0;
        s.autoGain = 1;
      }
      s.autoOn = autoG;
      {  // the LFO page's RUIN drive targets, relative to the Drive
        double m = dst[D_RUIN_DRIVES];
        for (int k = 0; k < GRIND_SLOTS; k++) if (slots[k] == 1 + GRIND_STAGES + i) m += dst[D_RUIN_DRIVE1 + k];
        s.gainT = grindGain(std::fmax(0.0, std::fmin(1.0, drive * (1 + m))));
      }
      {
        s.setBand(cur[gp.dFreq], cur[gp.dWidth], fs, fsOs);
        const double tone = cur[gp.dTone];
        s.toneK = tone >= 0.999 ? 1 : 1 - std::exp((-2 * PI * 200 * std::pow(100.0, tone)) / fsOs);
      }
      const int dtype = (int)cur[gp.dtype];
      if (dtype != s.dtype) {
        s.dtype = dtype;
        s.adaaF[0] = s.curveIntegral(s.adaaU[0]);
        s.adaaF[1] = s.curveIntegral(s.adaaU[1]);
        s.setColour(fsOs);
      } else if (s.colourFs != fsOs) {
        s.setColour(fsOs);
      }
      s.bias = 0;
      s.biasOff = 0;
    }
  }

  /** One box of the chain (box k) on one stereo sample. */
  void boxStep(int k, double& L, double& R, int pos) {
    const int v = slots[k];
    if (v <= 0) return;
      // 1-8 filter 1-8, 9-16 drive 1-8, 17-24 EQ 1-8
      const int kind = (v - 1) / GRIND_STAGES;
      const bool drive = kind == 1;
      GrindStage& s = stages[(v - 1) % GRIND_STAGES];
      if (!s.on || !(kind == 0 ? s.filterOn : kind == 1 ? s.driveOn : kind == 2 ? s.eqOn : s.phOn)) return;
      if (kind == 3) {
        L = s.phaser(L, 0);
        R = s.phaser(R, 1);
        s.phLv += (s.phLvT - s.phLv) * 0.002;
        L *= s.phLv;
        R *= s.phLv;
      } else if (kind == 2) {
        L = s.eq.process(L, 0);
        R = s.eq.process(R, 1);
        s.eq.step();
        s.eqLv += (s.eqLvT - s.eqLv) * 0.002;
        L *= s.eqLv;
        R *= s.eqLv;
      } else if (!drive) {
        const double iL = L, iR = R;
        L = iL + s.depth * (s.filter(iL, 0, s.g, pos) - iL);
        R = iR + s.depth * (s.filter(iR, 1, s.g, pos) - iR);
        s.fLv += (s.fLvT - s.fLv) * 0.002;
        L *= s.fLv;
        R *= s.fLv;
      } else {
        s.gain += (s.gainT - s.gain) * 0.002;
        const double bl = s.split(L, 0), br = s.split(R, 1);
        double dl = s.shape(bl, 0, 1), dr = s.shape(br, 1, 1);
        if (s.toneK < 1) {
          s.toneLp[0] += (dl - s.toneLp[0]) * s.toneK;
          s.toneLp[1] += (dr - s.toneLp[1]) * s.toneK;
          dl = s.toneLp[0];
          dr = s.toneLp[1];
        }
        if (s.autoOn) {
          s.inEnv += (bl * bl + br * br - s.inEnv) * autoK;
          s.outEnv += (dl * dl + dr * dr - s.outEnv) * autoK;
          if (s.inEnv > GRIND_AUTO_FLOOR) s.autoGain = std::min(GRIND_AUTO_MAX, std::sqrt(s.inEnv / (s.outEnv + GRIND_AUTO_FLOOR)));
          dl *= s.autoGain;
          dr *= s.autoGain;
        }
        L = s.rest[0] + bl + (dl - bl) * s.mix;
        R = s.rest[1] + br + (dr - br) * s.mix;
        // the box's level, smoothed so the handle never clicks
        s.dLv += (s.dLvT - s.dLv) * 0.002;
        L *= s.dLv;
        R *= s.dLv;
      }
      // the box's own OTT, after its level
      Ott& ot = s.otts[kind];
      if (ot.on()) {
        ot.process(L, R);
        L = ot.l;
        R = ot.r;
      }
      Ott& ox = s.ottX[kind];
      if (ox.on()) {
        ox.process(L, R);
        L = ox.l;
        R = ox.r;
      }
      Ott& ot2 = s.otts2[kind];
      if (ot2.on()) {
        ot2.process(L, R);
        L = ot2.l;
        R = ot2.r;
      }
      Ott& ox2 = s.ottX2[kind];
      if (ox2.on()) {
        ox2.process(L, R);
        L = ox2.l;
        R = ox2.r;
      }
      }

  void process(double inL, double inR) {
    double lowL = 0, lowR = 0, L = inL, R = inR;
    if (lcOn) {
      lowL = split[1].process(split[0].process(inL));
      L = split[3].process(split[2].process(inL));
      lowR = split[5].process(split[4].process(inR));
      R = split[7].process(split[6].process(inR));
    }
    // the RUIN page's taps (display only): the chain's input twice (where SAT and PRE OTT were), then after each box
    tap[0] = tap[1] = 0.5 * (L + R);
    const int pos = combPos;
    for (int i = 0; i < GRIND_STAGES; i++) {
      GrindStage& s = stages[i];
      if (!s.on) continue;
      s.g += s.gStep;
      if (s.ftype == GF_COMB) s.delay += s.delayStep;
      else if (s.ftype == GF_BELLS)
        for (int b = 0; b < GRIND_BELLS; b++) {
          s.bG[b] += s.bGStep[b];
          s.bG2[b] += s.bG2Step[b];
          s.bK[b] += s.bKStep[b];
          for (int j = 4 * b; j < 4 * b + 4; j++) s.bC[j] += s.bCStep[j];
          if (s.bT[b] == BT_COMB) s.bDelay[b] += s.bDelayStep[b];
        }
      if (s.phOn)
        for (int j = 0; j < s.phN; j++) {
          s.phG[j] += s.phGStep[j];
          s.phG[PH_MAX + j] += s.phGStep[PH_MAX + j];
        }
    }
    // the eight boxes in their order: each holds filter n, drive n or nothing
    for (int k = 0; k < GRIND_SLOTS; k++) {
      boxStep(k, L, R, pos);
      tap[2 + k] = 0.5 * (L + R);
    }
    combPos = (pos + 1) & (GRIND_COMB_LEN - 1);
    dcY[0] = L - dcX[0] + dcR * dcY[0];
    dcX[0] = L;
    dcY[1] = R - dcX[1] + dcR * dcY[1];
    dcX[1] = R;
    const double wl = dcY[0] * outGain, wr = dcY[1] * outGain;
    l = inL + (lowL + wl - inL) * mix;
    r = inR + (lowR + wr - inR) * mix;
  }

 private:
  int slots[GRIND_SLOTS] = {};
  int combPos = 0;
  bool lcOn = false;
  double lastLc = -1, mix = 1;
  Biquad split[8];
  double dcX[2] = {}, dcY[2] = {}, dcR = 0.999;
  double autoK = 1e-4;

public:
  /** The RUIN page's taps (display only, nothing on the audio thread reads them): (L + R) / 2 at the chain's input (0, 1) and after each box (2 + k), as grind.ts. */
  double tap[2 + GRIND_SLOTS] = {};

private:
  double outGain = 1;
};

}  // namespace lt
