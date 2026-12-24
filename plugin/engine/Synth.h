// Low Talk synth engine (port of src/engine/core/synth.ts). Real-time rules:
// after construction nothing here allocates or locks. Patch changes arrive as
// a flat array in schema order and are smoothed; discrete switches duck.
//
// Plugin additions: notes carry their MIDI channel so MPE per-note bend,
// pressure and slide reach the right voice; the host's tempo and bar
// position drive the tempo-synced LFOs' and RUIN's clock (setTempo / syncBeat); solo /
// mute come as bit masks; live values for the window (filter, LFOs, RUIN).
#pragma once
#include <array>
#include <cmath>
#include <memory>
#include <string>
#include <vector>
#include "Dsp.h"
#include "Fx.h"
#include "Bus.h"
#include "Grind.h"
#include "Oversample.h"
#include "Params.h"
#include "Voice.h"
#include "VoiceFx.h"
#include "Wavetable.h"
#include "WobUnit.h"
#include "Wobshape.h"

namespace lt {

constexpr int MAX_VOICES = 8;

class Synth {
 public:
  const double sampleRate;
  double peak = 0;
  bool wheelFrozen = false;
  // Live values for the window (the newest voice's).
  double liveCutoff = 0, liveRes = 0, liveWobFc = -1;
  std::array<double, 4> liveWobs{-1, -1, -1, -1};  // each custom LFO's phase (0..1), -1 when it does nothing
  double wobStart = 0, wobNote = 0;  // the custom LFO's ONE SHOT
  std::array<double, LFO_COUNT> lfoPhase{}, lfoValue{};
  // What the page shows of each LFO: its phase and value; the per-note shapes show the newest note's.
  std::array<double, LFO_COUNT> liveLfoPhase{}, liveLfoValue{};
  std::array<double, 8> liveGrind{}, liveGrindRes{}, livePhaser{};

  explicit Synth(double fs)
      : sampleRate(fs), rng(0x1234567), wobs{WobUnit(0x60bb1e), WobUnit(0x60bb1e + 0x9e37), WobUnit(0x60bb1e + 2 * 0x9e37), WobUnit(0x60bb1e + 3 * 0x9e37)}, texGrindRng(0x6a1d), bus(fs, texGrindRng), ott(), ott2(),
        chorus(fs), hyper(fs), shifter(fs), reverb(fs), verbOct(fs) {
    smoothCoef = 1 - std::exp(-CONTROL_BLOCK / ((SMOOTH_MS / 1000) * fs));
    duckStep = 1 / ((DUCK_MS / 1000) * fs);
    postDcR = 1 - (2 * PI * 5) / fs;
    for (int i = 0; i < PARAM_COUNT; i++) {
      isLog[i] = PARAMS[i].curve == 1;
      isDiscrete[i] = PARAMS[i].type != PType::Float;
      raw[i] = target[i] = cur[i] = PARAMS[i].def;
    }
    dstMask.fill(1);
    clearNoteMap();
    liveGrind.fill(-1);
    livePhaser.fill(-1);
    const float* table = getWavetable().data();
    for (int i = 0; i < MAX_VOICES; i++)
      voices.push_back(std::make_unique<Voice>(fs, cur.data(), table, 0x2468aceu + 0x9e3779bu * (uint32_t)i, dstMask.data(), layerGate.data()));
    for (int i = 0; i < 2; i++) {
      dcL[i].setHighpass(SUBSONIC_HZ, SUBSONIC_Q[i], fs);
      dcR[i].setHighpass(SUBSONIC_HZ, SUBSONIC_Q[i], fs);
      hsDcL[i].setHighpass(SUBSONIC_HZ, SUBSONIC_Q[i], fs);
      hsDcR[i].setHighpass(SUBSONIC_HZ, SUBSONIC_Q[i], fs);
    }
    for (int i = 0; i < RP_TAPS * RP_RES + 2; i++) {
      // Repitch: the Blackman-windowed sinc kernel as a table (the resampler normalises every output by its own weights).
      const double u = (double)i / RP_RES, x = u / RP_TAPS;
      rpTab[i] = i == RP_TAPS * RP_RES + 1 || x >= 1 ? 0 : (u == 0 ? 1 : std::sin(PI * u) / (PI * u)) * (0.42 + 0.5 * std::cos(PI * x) + 0.08 * std::cos(2 * PI * x));
    }
    lastFx.fill(NAN);
    eqLast.fill(NAN);
    for (int l = 0; l < LFO_COUNT; l++) {
      lfoPrev[l] = rng.next();
      lfoHold[l] = rng.next();
    }
    applyDiscrete();
    control();
  }

  // no limiter and no forced mono low end (owner's call): these only report, for the checks (see synth.ts)
  int latency() const { return 2 * OVERSAMPLE_LATENCY; }
  double limiterCeiling() const { return std::pow(10.0, LIMITER_CEILING_DB / 20); }
  double takeLimiterMinGain() {
    const double c = limiterCeiling();
    const double g = overPeak > c ? c / overPeak : 1;
    overPeak = 0;
    return g;
  }

  void setParams(const double* values, bool immediate = false) {
    for (int i = 0; i < PARAM_COUNT; i++) raw[i] = values[i];
    resolve();
    if (immediate || !anyActive()) {
      cur = target;
      layerGate = layerOn;
      pmodN = 0;
      applyDiscrete();
    }
  }
  void setParam(int index, double value) {
    raw[index] = value;
    resolve();
  }
  /** Solo / mute sound layers (bit masks of MON_*): with any solo, only soloed layers play. */
  void setMonitor(int solo, int mute) {
    monSolo = solo;
    monMute = mute;
    resolve();
    if (!anyActive()) {
      cur = target;
      layerGate = layerOn;
      pmodN = 0;
      applyDiscrete();
      texMon = texMonTarget;
    }
  }
  void setTempo(double bpm) { tempo = clampd(bpm, 20, 400); }
  /** Align the internal clocks to a song position in beats (the bar for RUIN and the synced LFOs). */
  /** `beat`: the song position in beats; `barBeat`: where in its bar (as synth.ts). */
  void syncBeat(double beat) { syncBeat(beat, beat); }
  void syncBeat(double beat, double barBeat) {
    // Repitched, the engine's clock runs at another speed than the host's: it free-runs (as a pitched render would).
    if (repitchOn()) return;
    beatPos = barBeat - 4 * std::floor(barBeat / 4);
    songBeat = beat;
  }
  void pitchBend(double v) { bend = clampd(v, -1, 1); }
  void setModWheel(double v) { modWheel = clampd(v, 0, 1); }

  // ---------------------------------------------------------------- MPE
  void setChannelBend(int ch, double semis) {
    for (auto& v : voices) if (v->channel == ch) v->mpeBend = semis;
    if (ch >= 0 && ch < 16) chBend[ch] = semis;
  }
  void setChannelPressure(int ch, double p) {
    for (auto& v : voices) if (v->channel == ch && v->gate) v->mpePressure = clampd(p, 0, 1);
    if (ch >= 0 && ch < 16) chPressure[ch] = clampd(p, 0, 1);
  }
  void setChannelSlide(int ch, double s) {
    for (auto& v : voices) if (v->channel == ch && v->gate) v->mpeSlide = clampd(s, 0, 1);
    if (ch >= 0 && ch < 16) chSlide[ch] = clampd(s, 0, 1);
  }
  /** Forget per-channel expression (MPE switched off or reset). */
  void clearChannelExpression() {
    for (int c = 0; c < 16; c++) {
      chBend[c] = 0;
      chPressure[c] = 0;
      chSlide[c] = 0.5;
    }
    for (auto& v : voices) {
      v->mpeBend = 0;
      v->mpePressure = 0;
      v->mpeSlide = 0.5;
    }
  }

  // ---------------------------------------------------------------- notes
  /** KEEP PITCH (as synth.ts): with PITCH on in REPITCH, every played note moves against the shift (Oct, Sem). */
  int midiOffset() const {
    const auto& P = PI_();
    if (!(cur[P.shifterOn] >= 0.5 && cur[P.shifterMode] >= 0.5 && cur[P.shifterKeepPitch] > 0.5)) return 0;
    return -(int)std::lround(12 * cur[P.shifterOct] + cur[P.shifterSemi]);
  }

  void noteOn(int note, double velocity = 0.8, int channel = -1) {
    if (velocity <= 0) {
      noteOff(note, channel);
      return;
    }
    if (note >= 0 && note < 128) {
      const int ch = std::max(0, std::min(16, channel + 1));
      const int moved = std::max(0, std::min(135, note + midiOffset()));   // past 127 inside the synth (as synth.ts)
      if (noteMap[ch][note] >= 0 && noteMap[ch][note] != moved) noteOffMoved(noteMap[ch][note], channel);
      noteMap[ch][note] = (int16_t)moved;
      note = moved;
    }
    noteOnMoved(note, velocity, channel);
  }

  void noteOff(int note, int channel = -1) {
    if (note >= 0 && note < 128) {
      const int ch = std::max(0, std::min(16, channel + 1));
      if (noteMap[ch][note] >= 0) {
        const int moved = noteMap[ch][note];
        noteMap[ch][note] = -1;
        note = moved;
      }
    }
    noteOffMoved(note, channel);
  }

 private:
  /** Where each played key went, per MIDI channel (-1 = index 0). */
  int16_t noteMap[17][128];
  void clearNoteMap() { for (auto& c : noteMap) for (auto& n : c) n = -1; }

  void noteOnMoved(int note, double velocity, int channel) {
    // (HYPER's RETRIG removed, as synth.ts: the copies always swing on freely; hyper.retrig is ignored)
    if (!(poly <= 1 && cur[PI_().legato] > 0.5 && voices[0]->gate)) {
      wobStart = songBeat;
      wobNote++;
    }
    if (poly <= 1) {
      removeFromStack(note);
      if (stackLen < (int)stack.size()) stack[stackLen++] = note;
      Voice& v = *voices[0];
      monoStart(note, velocity, v.gate, channel);
      return;
    }
    Voice* pick = nullptr;
    for (int i = 0; i < poly; i++) {
      Voice& v = *voices[i];
      if (v.gate && v.note == note && (channel < 0 || v.channel == channel)) {
        pick = &v;
        break;
      }
    }
    if (!pick)
      // a free voice, from the one after the last started (voices rotate, as in synth.ts)
      for (int n = 0; n < poly; n++) {
        const int i = (rotate + n) % poly;
        Voice& v = *voices[i];
        if (!v.active() && v.tail == 0) {
          pick = &v;
          rotate = (i + 1) % poly;
          break;
        }
      }
    if (!pick) {
      Voice* best = nullptr;
      for (int i = 0; i < poly; i++) {
        Voice& v = *voices[i];
        if (!v.gate && (!best || v.order < best->order)) best = &v;
      }
      if (!best)
        for (int i = 0; i < poly; i++) {
          Voice& v = *voices[i];
          if (!best || v.order < best->order) best = &v;
        }
      pick = best;
    }
    if (!pick) return;
    const bool fresh = !pick->active();
    assignChannel(*pick, channel);
    pick->start(note, velocity, false, true, ++order);
    onTrigger();
    if (fresh) {
      pick->beatPos = beatPos;
      pick->bps = tempo / 60;
      pick->control(gsrc.data(), bend, xdst.data());
    }
  }

  void noteOffMoved(int note, int channel) {
    if (poly <= 1) {
      const bool wasCurrent = stackLen > 0 && stack[stackLen - 1] == note;
      removeFromStack(note);
      if (!wasCurrent) return;
      if (stackLen > 0) monoStart(stack[stackLen - 1], voices[0]->velocity, true, voices[0]->channel);
      else voices[0]->release();
      return;
    }
    for (auto& v : voices)
      if (v->gate && v->note == note && (channel < 0 || v->channel == channel)) v->release();
  }


 public:
  void allNotesOff() {
    stackLen = 0;
    clearNoteMap();
    for (auto& v : voices) v->release();
  }

  void panic() {
    allNotesOff();
    for (auto& v : voices) v->reset();
    for (int i = 0; i < 4; i++) {
      eqL[i].reset();
      eqR[i].reset();
    }
    lcChorus.reset();
    lcHyper.reset();
    lcVerb.reset();
    chorus.reset();
    hyper.reset();
    postDcXL = postDcYL = postDcXR = postDcYR = 0;
    for (int i = 0; i < 2; i++) {
      dcL[i].reset();
      dcR[i].reset();
    }
    wobGate = wobGateTarget = 1;
    hcL.reset();
    hcR.reset();
    shifter.reset();
    reverb.reset();
    verbOct.reset();
    bus.reset();
    subWait.fill(0);
  }

  bool idle() const { return !anyActive(); }
  int heldNotes() const {
    if (poly <= 1) return stackLen;
    int n = 0;
    for (auto& v : voices) if (v->gate) n++;
    return n;
  }

  // ------------------------------------------------------------ audio rate

  /** Render `frames` samples into outL/outR starting at `offset`. Allocation-free. */
  void render(float* outL, float* outR, int offset, int frames) {
    const int end = offset + frames;
    int n = offset;
    while (n < end) n = hsOn ? renderRepitch(outL, outR, n, end) : renderCore(outL, outR, n, end - n);
  }

 private:
  /** Oct down, or the pitch shifter on in REPITCH mode: the engine renders at a speed ratio (see renderRepitch). */
  bool repitchOn() const {
    const auto& P = PI_();
    return cur[P.halfSpeed] >= 0.5 || (cur[P.shifterOn] >= 0.5 && cur[P.shifterMode] >= 0.5);
  }

  // Repitch, live (Oct down; the shifter's REPITCH mode): as a frozen render pitched in Ableton's Repitch mode. The engine
  // renders `ratio` samples for every one played, read back at the real rate through a variable-rate windowed-sinc
  // resampler; the output's safety stages run again at the real rate. Switches at the duck's bottom.
  int renderRepitch(float* outL, float* outR, int n, int end) {
    constexpr int M = RP_TAPS, mask = RP_RING - 1, lim = RP_TAPS * RP_RES;
    double pk = peak;
    while (n < end) {
      rpRatio += (rpTarget - rpRatio) * RP_GLIDE;
      const double ratio = rpRatio;
      const double cut = ratio > 1 ? 1 / ratio : 1;
      const int L = ratio > 1 ? (int)std::ceil(M * ratio) : M;
      const int64_t k0 = (int64_t)std::floor(rpTau);
      while (rpCount <= k0 + L) {
        renderCore(&hsOne, &hsOneR, 0, 1);
        rpL[rpCount & mask] = hsOne;
        rpR[rpCount & mask] = hsOneR;
        rpCount++;
        if (hsDrain > 0 && --hsDrain == 0) {
          hsDrain = -1;
          hsOn = false;
        }
      }
      double l = 0, r = 0, sw = 0;
      const double sc = cut * RP_RES;
      for (int64_t k = k0 - L + 1; k <= k0 + L; k++) {
        const double u = std::fabs((double)k - rpTau) * sc;
        const int i = (int)u;
        if (i >= lim) continue;
        const double w = rpTab[i] + (rpTab[i + 1] - rpTab[i]) * (u - i);
        l += w * rpL[k & mask];
        r += w * rpR[k & mask];
        sw += w;
      }
      if (sw > 1e-9) {
        l /= sw;
        r /= sw;
      }
      rpTau += ratio;
      l = hsDcL[1].process(hsDcL[0].process(l));
      r = hsDcR[1].process(hsDcR[0].process(r));
      outL[n] = (float)l;
      outR[n] = (float)r;
      const double a = std::fabs(l) > std::fabs(r) ? std::fabs(l) : std::fabs(r);
      if (a > pk) pk = a;
      if (a > overPeak) overPeak = a;
      n++;
      if (!hsOn) break;
    }
    if (peak > pk) pk = peak;
    peak = pk;
    return n;
  }

  /** Renders up to `frames` samples; stops early (returning where) when octave down switches. */
  int renderCore(float* outL, float* outR, int offset, int frames) {
    const auto& P = PI_();
    const int end = offset + frames;
    double pk = peak;
    double out[2], vout[5];
    for (int n = offset; n < end; n++) {
      if (ctrlCount == 0) {
        control();
        ctrlCount = CONTROL_BLOCK;
      }
      ctrlCount--;

      if (duckDir < 0) {
        duckGain -= duckStep;
        if (duckGain <= 0) {
          duckGain = 0;
          const bool hs = repitchOn();
          copyDiscrete();
          duckDir = 1;
          // Octave down switching: stay silent until what was in the limiter and the interpolator is out.
          duckHold = repitchOn() != hs ? latency() + 2 * RP_TAPS + 8 : 3 * OVERSAMPLE_LATENCY + 8;
        }
      } else if (duckHold > 0) {
        duckHold--;
      } else if (duckDir > 0) {
        duckGain += duckStep;
        if (duckGain >= 1) {
          duckGain = 1;
          duckDir = 0;
        }
      }

      double l = 0, r = 0, sub = 0;
      outGain += outGainStep;
      if (texMon != texMonTarget) {
        const double k = 1 / (0.005 * sampleRate);
        texMon += std::fmax(-k, std::fmin(k, texMonTarget - texMon));
      }
      // the Noise box's part on Direct out / NOISE THRU (each voice's, after its amp)
      double texL = 0, texR = 0;
      for (int i = 0; i < MAX_VOICES; i++) {
        Voice& v = *voices[i];
        if (v.ampEnv.stage != 0 || v.tail > 0) {
          v.texMon = texMon;
          v.render(duckGain, vout);
          l += vout[0];
          r += vout[1];
          sub += vout[2];
          texL += vout[3];
          texR += vout[4];
        }
      }

      const bool direct = texDirect;
      // RUIN → DRIVE → bitcrusher → tape on everything together (Bus.h); the sub waits as long
      const int tp = tapPos;
      taps[0][(size_t)tp] = (float)(0.5 * (l + r));
      bus.process(l, r);
      l = bus.l;
      r = bus.r;
      for (int k = 0; k < 10; k++) taps[(size_t)(1 + k)][(size_t)tp] = (float)bus.tap[k];
      {
        const int p = subWaitPos;
        subWait[p] = sub;
        int rp = p - OVERSAMPLE_LATENCY;
        if (rp < 0) rp += 32;
        sub = subWait[rp];
        subWaitPos = (p + 1) & 31;
      }
      if (ott.on()) {
        ott.process(l, r);
        l = ott.l;
        r = ott.r;
      }
      if (ott2.on()) {
        ott2.process(l, r);
        l = ott2.l;
        r = ott2.r;
      }
      taps[11][(size_t)tp] = (float)(0.5 * (l + r));
      if (!direct && texThru) {  // NOISE THRU: after RUIN's OTT, still into the effects
        l += texL;
        r += texR;
      }

      const double cMix = chorusMixF;
      if (cMix > 1e-4) {
        lcChorus.split(l, r);
        chorus.process(lcChorus.highL, lcChorus.highR, cMix, chorusDepth, out, (int)cur[P.chorusMode]);
        l = lcChorus.lowL + out[0];
        r = lcChorus.lowR + out[1];
      }
      if (hyperMixF > 1e-4 || hyperDimMixF > 1e-4) {
        lcHyper.split(l, r);
        hyper.process(lcHyper.highL, lcHyper.highR, cur[P.hyperRate], cur[P.hyperDetune], cur[P.hyperUnison], hyperMixF, cur[P.hyperSize], hyperDimMixF, out);
        l = lcHyper.lowL + out[0];
        r = lcHyper.lowR + out[1];
      }
      const double sMix = shifterMix;
      if (sMix > 1e-4) {
        shifter.process(l, r, out);
        l += (out[0] - l) * sMix;
        r += (out[1] - r) * sMix;
      }
      const double rMix = reverbMix;
      if (rMix > 1e-4) {
        double vin;
        if (cur[P.reverbOct] < -0.5) {
          const double sh = verbOct.process(0.5 * (l + r));
          lcVerb.split(sh, sh);
          vin = lcVerb.highL;
        } else {
          lcVerb.split(l, r);
          vin = 0.5 * (lcVerb.highL + lcVerb.highR);
        }
        reverb.process(vin, cur[P.reverbType], cur[P.reverbDecay], cur[P.reverbPre], out);
        l += out[0] * rMix;
        r += out[1] * rMix;
      }

      for (int b = 0; b < 4; b++) {
        if (eqOn[b]) {
          l = eqL[b].process(l);
          r = eqR[b].process(r);
        }
      }
      if (highcutOn) {
        l = hcL.process(l);
        r = hcR.process(r);
      }

      for (int k = 0; k < 4; k++) panG[k] += panStep[k];
      l += sub * panG[2];
      r += sub * panG[3];
      if (direct) {
        l += texL;
        r += texR;
      }
      l *= panG[0];
      r *= panG[1];

      if (wobFiltOn || wobGate != 1 || wobGateTarget != 1) {
        wobGate += (wobGateTarget - wobGate) * 0.02;
        wobG += wobGStep;
        if (std::fabs(wobGate - 1) < 1e-6 && wobGateTarget == 1) wobGate = 1;
        l = wobSide(l, 0, wobGate, wobFiltOn);
        r = wobSide(r, 1, wobGate, wobFiltOn);
      }

      l = dcL[1].process(dcL[0].process(l));
      r = dcR[1].process(dcR[0].process(r));

      const double m = 0.5 * (l + r);
      width += widthStep;
      const double s = width * 0.5 * (l - r);
      l = (m + s) * outGain;
      r = (m - s) * outGain;

      if (!(std::fabs(l) < 1e6) || !(std::fabs(r) < 1e6)) {
        panic();
        l = r = 0;
      }

      double yl = l - postDcXL + postDcR * postDcYL;
      postDcXL = l;
      postDcYL = yl;
      double yr = r - postDcXR + postDcR * postDcYR;
      postDcXR = r;
      postDcYR = yr;
      outL[n] = (float)yl;
      outR[n] = (float)yr;
      taps[12][(size_t)tp] = (float)(0.5 * (yl + yr));
      tapPos = (tp + 1) & (TAP_LEN - 1);
      const double a = std::fabs(yl) > std::fabs(yr) ? std::fabs(yl) : std::fabs(yr);
      if (a > pk) pk = a;
      if (a > overPeak) overPeak = a;
      const bool half = repitchOn();
      if (half != hsOn) {
        // Repitch switched (silent here: the bottom of the duck, or no note sounding).
        if (half) {
          hsOn = true;
          rpL.fill(0);
          rpR.fill(0);
          rpCount = 0;
          rpTau = 0;
          rpRatio = rpTarget;
          peak = pk;
          return n + 1;
        }
        // Off: play out what the limiter and the interpolator still hold first.
        if (hsDrain < 0) hsDrain = latency() + 2 * RP_TAPS + 2;
      }
    }
    peak = pk;
    return end;
  }

  bool anyActive() const {
    for (auto& v : voices)
      if (v->active()) return true;
    return false;
  }

  void assignChannel(Voice& v, int channel) {
    v.channel = channel;
    if (channel >= 0 && channel < 16) {
      v.mpeBend = chBend[channel];
      v.mpePressure = chPressure[channel];
      v.mpeSlide = chSlide[channel];
    } else {
      v.mpeBend = 0;
      v.mpePressure = 0;
      v.mpeSlide = 0.5;
    }
  }

  /** Target values = the patch, with switched-off blocks zeroed (and their mod destinations blocked) and silenced layers turned down. */
  void resolve() {
    const auto& P = PI_();
    auto& t = target;
    t = raw;
    dstMask.fill(1);
    auto off = [&](int flag) { return raw[flag] < 0.5; };
    auto zero = [&](std::initializer_list<int> ix) { for (int i : ix) t[i] = 0; };
    auto block = [&](std::initializer_list<int> ds) { for (int d : ds) dstMask[d] = 0; };
    if (off(P.driveOn)) { zero({P.drive}); block({D_DRIVE}); }
    if (off(P.filterOn)) {
      t[P.cutoff] = 20000;
      t[P.fType] = FILTER_LP;
      // off is off: the filter's dry / wet all dry (as synth.ts)
      zero({P.res, P.envAmt, P.keytrack, P.accent, P.vowel, P.fMix});
      block({D_CUTOFF, D_RES, D_VOWEL});
    }
    if (off(P.distOn)) { zero({P.dMix}); block({D_DIST_MIX, D_DIST_DRIVE, D_DIST_TONE}); }
    if (off(P.crushOn)) { zero({P.crushMix}); block({D_CRUSH}); }
    if (off(P.tapeOn)) { zero({P.tapeWow}); block({D_TAPE_WOW}); }
    for (const auto& w : P.wob) if (off(w.on)) zero({w.amts[0], w.amts[1], w.amts[2], w.amts[3], w.offs[0], w.offs[1], w.offs[2], w.offs[3]});
    if (off(P.vibOn)) { zero({P.vibDepth}); block({D_VIBRATO}); }
    // the matrix's master switch is PATCH LFO'S (rows 1-5); RUIN'S LFO (6-10) has only its rows' own lamps
    for (int i = 0; i < SLOT_COUNT; i++)
      if (off(P.modOn) || off(P.slots[i].on)) t[P.slots[i].amt] = 0;
    if (off(P.eqOn)) {
      t[P.eqScale] = 0;
      for (const auto& b : P.eq) t[b.type] = 0;
      t[P.eqHighcut] = 20000;
    }
    if (off(P.chorusOn)) { zero({P.chorusMix}); block({D_CHORUS_DEPTH}); }
    if (off(P.hyperOn)) zero({P.hyperMix, P.hyperDimMix});
    if (off(P.shifterOn)) zero({P.shifterMix});
    if (off(P.reverbOn)) { zero({P.reverbMix}); block({D_REVERB_MIX}); }
    if (off(P.ottOn)) zero({P.ottDepth});
    // Solo / mute (a listening aid from the window, not part of the patch).
    auto hear = [&](int layer) { return !(monMute >> layer & 1) && (monSolo == 0 || (monSolo >> layer & 1)); };
    if (!hear(MON_OSC1)) { zero({P.osc[0].level}); block({D_OSC1_LEVEL}); }
    if (!hear(MON_OSC2)) { zero({P.osc[1].level}); block({D_OSC2_LEVEL}); }
    if (!hear(MON_SUB)) { zero({P.subLevel}); block({D_SUB}); }
    if (!hear(MON_NOISE)) { zero({P.noise}); block({D_NOISE}); }
    if (!hear(MON_OSC1) && !hear(MON_OSC2) && !hear(MON_NOISE) && !hear(MON_BREATH)) {
      zero({P.tapeWow});
      block({D_TAPE_WOW});
    }
    texMonTarget = hear(MON_TEXTURE) ? 1 : 0;
    layerOn[0] = target[P.osc[0].level] > 0 ? 1 : 0;
    layerOn[1] = target[P.osc[1].level] > 0 ? 1 : 0;
    layerOn[2] = target[P.subLevel] > 0 ? 1 : 0;
    layerOn[3] = target[P.texLevel] > 0 ? 1 : 0;
  }

  void monoStart(int note, double velocity, bool overlapping, int channel) {
    const auto& P = PI_();
    const bool legato = cur[P.legato] > 0.5;
    const bool glide = cur[P.glide] > 0.5;
    Voice& v = *voices[0];
    const bool retrigger = !(legato && overlapping);
    const bool fresh = !v.active();
    assignChannel(v, channel);
    v.start(note, velocity, glide && !(legato && !overlapping), retrigger, ++order);
    if (retrigger) onTrigger();
    if (fresh) {
      v.beatPos = beatPos;
      v.bps = tempo / 60;
      v.control(gsrc.data(), bend, xdst.data());
    }
  }

  void onTrigger() {
    const auto& P = PI_();
    bus.noteOn(rng);
    for (int l = 0; l < LFO_COUNT; l++) {
      if (cur[P.lfo[l].retrig] > 0.5) {
        lfoPhase[l] = 0;
        lfoPrev[l] = lfoHold[l];
        lfoHold[l] = rng.next();
      }
    }
  }

  void removeFromStack(int note) {
    int w = 0;
    for (int r = 0; r < stackLen; r++)
      if (stack[r] != note) stack[w++] = stack[r];
    stackLen = w;
  }

  // ---------------------------------------------------------- control rate

  void applyDiscrete() {
    const auto& P = PI_();
    const int p = std::max(1, std::min(MAX_VOICES, (int)jsRound(cur[P.poly])));
    if (p != poly) {
      for (int i = p <= 1 ? 1 : p; i < MAX_VOICES; i++) voices[i]->release();
      if (p > 1) stackLen = 0;
      poly = p;
    }
    for (auto& v : voices) v->applyDiscrete();
  }

  void smoothParams() {
    const double c = smoothCoef;
    // the layers' on / off: a 5 ms fade, so switching never clicks
    const double gk = CONTROL_BLOCK / (0.005 * sampleRate);
    for (int i = 0; i < 4; i++) {
      const double g = layerGate[i], to = layerOn[i];
      if (g != to) layerGate[i] = to > g ? std::fmin(to, g + gk) : std::fmax(to, g - gk);
    }
    bool discreteChanged = false;
    for (int i = 0; i < PARAM_COUNT; i++) {
      const double t = target[i];
      const double v = cur[i];
      if (t == v) continue;
      if (isDiscrete[i]) {
        discreteChanged = true;
      } else if (isLog[i]) {
        const double nv = v * std::pow(t / v, c);
        cur[i] = std::fabs(nv - t) < 1e-6 * t ? t : nv;
      } else {
        const double nv = v + (t - v) * c;
        cur[i] = std::fabs(nv - t) < 1e-7 ? t : nv;
      }
    }
    if (discreteChanged) {
      if (!anyActive()) copyDiscrete();
      else if (duckDir == 0 || duckDir == 1) duckDir = -1;
    }
  }

  /** Any dial as a target (as moveDials in synth.ts). */
  void moveDials() {
    const Voice* lv = leadIdx >= 0 ? voices[(size_t)leadIdx].get() : nullptr;
    const double* dst = lv && lv->active() ? lv->dst.data() : xdst.data();
    liveDials[0] = 0;
    for (int k = 0; k < MOD_TARGET_COUNT; k++) {
      const double m = dst[D_PARAM0 + k];
      const bool fix = wobDial[(size_t)k] != 0;
      if (m == 0 && !fix) continue;
      const int i = MOD_TARGET_PARAMS[k];
      const ParamSpec& ps = PARAMS[i];
      const double v = cur[(size_t)i];
      pmodBase[(size_t)i] = v;
      pmodIdx[(size_t)pmodN++] = i;
      const double lo = ps.min, hi = ps.max;
      const int c = ps.curve;
      double n = c == 1 ? std::log(v / lo) / std::log(hi / lo) : c == 2 ? std::pow(std::fmax(0.0, (v - lo) / (hi - lo)), 1 / ps.exponent) : (v - lo) / (hi - lo);
      // a dial a custom LFO moves follows the LFO's line outright (as synth.ts)
      n = std::fmax(0.0, std::fmin(1.0, (fix ? 0.5 : n) + m));
      double out = c == 1 ? lo * std::pow(hi / lo, n) : c == 2 ? lo + (hi - lo) * std::pow(n, ps.exponent) : lo + (hi - lo) * n;
      if (isDiscrete[(size_t)i]) out = jsRound(out);
      cur[(size_t)i] = out;
      if (liveDials[0] < LIVE_DIALS) liveDials[(size_t)(1 + liveDials[0]++)] = i * 4096.0 + jsRound(n * 4095);
    }
  }

  void copyDiscrete() {
    for (int i = 0; i < PARAM_COUNT; i++)
      if (isDiscrete[i]) cur[i] = target[i];
    for (int k = 0; k < pmodN; k++) {
      const int i = pmodIdx[(size_t)k];
      if (isDiscrete[i]) pmodBase[(size_t)i] = target[(size_t)i];
    }
    applyDiscrete();
  }

  double wanderStep(double prev) {
    double v = prev + (rng.next() < 0 ? -1 : 1) * (0.6 + 0.3 * (rng.next() + 1));
    if (v > 1) v = 2 - v;
    else if (v < -1) v = -2 - v;
    return v;
  }

  // Wander's next point, as a player moves: mostly small nudges, now and then a big move.
  double wanderMove(double prev) {
    const double a = 0.5 * (rng.next() + 1);
    double v = prev + (rng.next() < 0 ? -1 : 1) * (0.08 + 1.2 * a * a);
    if (v > 1) v = 2 - v;
    else if (v < -1) v = -2 - v;
    return v;
  }

  static double lfoShape(int shape, double p, double hold, double prev) {
    switch (shape) {
      case LFO_SINE: return std::sin(TWO_PI * p);
      case LFO_TRI: return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
      case LFO_SAW_UP: return 2 * p - 1;
      case LFO_SAW_DOWN: return 1 - 2 * p;
      case LFO_SQUARE: return p < 0.5 ? 1 : -1;
      case LFO_SH: return hold;
      case LFO_WANDER: return prev + (hold - prev) * p * p * (3 - 2 * p);
      default: return 0;
    }
  }

  /** The mod wheel's move, as offsets every voice adds to its mod matrix. */
  void extraModulation() {
    const auto& P = PI_();
    auto& x = xdst;
    x.fill(0);
    // the mod wheel plays only VIBRATO now (owner's call); the four custom LFOs (as synth.ts)
    double fY = 1, gY = 1, fd = 0;
    bool fOn = false, gOn = false;
    for (int i = 0; i < 4; i++) {
      WobUnit& u = wobs[(size_t)i];
      u.step(cur, P.wob[i], songBeat, tempo, wobStart, wobNote, x);
      liveWobs[(size_t)i] = u.live;
      if (u.filt >= 0) { fOn = true; fY *= u.filt; fd = std::fmax(fd, u.filtDepth); }
      if (u.gate >= 0) { gOn = true; gY *= u.gate; }
    }
    wobDial.fill(0);
    for (int i = 0; i < 4; i++) {
      if (wobs[(size_t)i].live < 0) continue;
      const auto& w = P.wob[i];
      for (int t = 0; t < WOB_TARGETS; t++) {
        const int d = (int)jsRound(cur[(size_t)w.dests[t]]) - D_PARAM0;
        if (d >= 0 && d < MOD_TARGET_COUNT && (cur[(size_t)w.amts[t]] != 0 || cur[(size_t)w.offs[t]] != 0)) wobDial[(size_t)d] = 1;
      }
    }
    wobFiltWas = wobFiltOn;
    wobFiltOn = false;
    liveWobFc = -1;
    if (fOn) {
      const double lo = 60, hi = std::fmin(18000, sampleRate * 0.45);
      const double fc = std::fmax(20, std::fmin(hi, hi * std::pow(lo / hi, 1 - fY)));
      const double gT = std::tan((PI * fc) / sampleRate);
      if (!wobFiltWas) {
        wobG = gT;
        for (auto& sv : wobSvf) for (auto& f : sv) f.reset();
      }
      wobFiltOn = true;
      wobGStep = (gT - wobG) / CONTROL_BLOCK;
      wobK = 1.3 - 0.75 * fd;
      liveWobFc = fc;
    }
    wobGateTarget = gOn ? gY : 1;
  }

  double wobSide(double x, int c, double g, bool filt) {
    double y = x;
    if (filt) {
      auto& sv = wobSvf[c];
      sv[0].process(y, wobG, wobK);
      sv[1].process(sv[0].lp, wobG, SQRT2);
      y = sv[1].lp;
    }
    return y * g;
  }

  void control() {
    const auto& P = PI_();
    const double fs = sampleRate;
    // the dials the LFOs moved last block go back to their own values before smoothing (as synth.ts)
    for (int k = 0; k < pmodN; k++) cur[(size_t)pmodIdx[(size_t)k]] = pmodBase[(size_t)pmodIdx[(size_t)k]];
    pmodN = 0;
    smoothParams();
    moveDials();

    auto& src = gsrc;
    src[0] = 0;
    // (the per-note shapes are filled in by each voice)
    for (int l = 0; l < LFO_COUNT; l++) src[SRC_LFO[l]] = lfoValue[l] * cur[P.lfoOn[l]];
    wheel += (modWheel - wheel) * (1 - std::exp(-CONTROL_BLOCK / (0.02 * fs)));
    src[SRC_MODWHEEL] = wheel;
    extraModulation();

    Voice* lead = voices[0].get();
    leadIdx = 0;
    Voice* lowest = nullptr;
    for (int i = 0; i < MAX_VOICES; i++) {
      Voice& v = *voices[i];
      if (v.order > lead->order) {
        lead = &v;
        leadIdx = i;
      }
      if (v.gate) {
        if (!lowest || v.note < lowest->note) lowest = &v;
      }
      if (v.active() || v.gate) {
        v.beatPos = beatPos;
        v.bps = tempo / 60;
        v.control(src.data(), bend, xdst.data());
      }
    }
    liveCutoff = lead->active() ? lead->fcNow : 0;
    for (int i = 0; i < 8; i++) {
      const auto& st = bus.grind.stages[i];
      liveGrind[i] = lead->active() && bus.grindOn ? st.fcNow : -1;
      liveGrindRes[i] = st.resNow;
      livePhaser[i] = bus.grindOn ? st.phLive : -1;
    }
    liveRes = lead->resNow;
    if (poly > 1) {
      for (int i = 0; i < MAX_VOICES; i++) {
        Voice& v = *voices[i];
        v.subOn = lowest ? (&v == lowest ? 1 : 0) : 1;
      }
    } else {
      voices[0]->subOn = 1;
    }
    const auto& dst = lead->dst;

    for (int l = 0; l < LFO_COUNT; l++) {
      const auto& lp = P.lfo[l];
      const int sync = (int)cur[lp.sync];
      double rate = sync > 0 ? tempo / 60 / SYNC_BEATS[sync] : cur[lp.rate];
      const double rm = dst[LFO_RATE_DEST[l]];
      if (rm != 0) rate *= std::pow(2.0, 3 * rm);
      const int shape = (int)cur[lp.shape];
      const bool drifting = shape == LFO_DRIFT || shape == LFO_SLOW_DRIFT || shape == LFO_WANDER;
      // SYNC: locked to the song (the host's bar lines), as synth.ts
      const bool locked = sync > 0 && rm == 0 && !drifting && cur[lp.retrig] <= 0.5;
      double ph;
      bool wrapped;
      if (locked) {
        const double t = songBeat / SYNC_BEATS[sync], c = std::floor(t);
        ph = t - c;
        wrapped = !lfoCycleOn[l] || c != lfoCycle[l];
        lfoCycle[l] = c;
        lfoCycleOn[l] = true;
      } else {
        ph = lfoPhase[l] + (rate * CONTROL_BLOCK) / fs / (drifting ? lfoSeg[l] : 1);
        wrapped = ph >= 1;
        if (wrapped) ph -= std::floor(ph);
        lfoCycleOn[l] = false;
      }
      if (wrapped) {
        lfoPrev[l] = lfoHold[l];
        lfoHold[l] = shape == LFO_WANDER ? wanderMove(lfoHold[l]) : shape == LFO_SLOW_DRIFT ? wanderStep(lfoHold[l]) : rng.next();
        // as the old sources: drift a new point every 0.4-1.6 cycles (s at 1 Hz), slow drift every 0.5-1.5 (2-6 s at 0.25 Hz)
        if (shape == LFO_DRIFT) lfoSeg[l] = 0.4 + 1.2 * (0.5 + 0.5 * rng.next());
        else if (shape == LFO_SLOW_DRIFT) lfoSeg[l] = 0.5 + 1.0 * (0.5 + 0.5 * rng.next());
        else if (shape == LFO_WANDER) lfoSeg[l] = std::pow(3.0, rng.next());
      }
      lfoPhase[l] = ph;
      if (shape == LFO_DRIFT) {
        // glides towards its point (the old source's 0.004 per block at 1 Hz)
        lfoDrift[l] += (lfoHold[l] - lfoDrift[l]) * (1 - std::pow(0.996, rate));
        lfoValue[l] = lfoDrift[l];
      } else if (shape == LFO_SLOW_DRIFT) {
        lfoValue[l] = lfoPrev[l] + (lfoHold[l] - lfoPrev[l]) * (0.5 - 0.5 * std::cos(PI * ph));
      } else {
        double q = ph;
        if (shape <= LFO_SQUARE && cur[lp.phase] > 0) { q += cur[lp.phase]; q -= std::floor(q); }
        lfoValue[l] = lfoShape(shape, q, lfoHold[l], lfoPrev[l]);
      }
      if (shape == LFO_WANDER) {
        // HUMANIZE: the slow, uneven moves plus a tremble six times as fast, a quarter of the depth
        double tp = trPh[l] + (6 * rate * CONTROL_BLOCK) / fs / trSeg[l];
        if (tp >= 1) {
          tp -= std::floor(tp);
          trPrev[l] = trHold[l];
          trHold[l] = rng.next();
          trSeg[l] = std::pow(3.0, rng.next());
        }
        trPh[l] = tp;
        const double s = tp * tp * (3 - 2 * tp);
        lfoValue[l] = 0.8 * lfoValue[l] + 0.2 * (trPrev[l] + (trHold[l] - trPrev[l]) * s);
      }
      if (lfoPerNote(shape)) {
        liveLfoPhase[l] = lead->active() ? lead->lfoProgress(l) : 0;
        liveLfoValue[l] = lead->active() ? lead->lfoNow(l) : 0;
      } else {
        liveLfoPhase[l] = ph;
        liveLfoValue[l] = lfoValue[l];
      }
    }

    // The Noise box plays per note (Voice.h); here only where its Direct out / NOISE THRU part joins.
    texDirect = cur[P.texDirect] > 0.5;
    texThru = cur[P.grindNoiseThru] > 0.5;
    bus.control(cur.data(), lead->dst.data(), beatPos, tempo / 60, (lead->pitch + 12 * cur[P.octave] - KEYTRACK_CENTER) / 12, fs, CONTROL_BLOCK, rng);
    ott.set(cur[P.grindOn] > 0.5 ? cur[P.grindOtt] * cur[P.grindMix] : 0, cur[P.grindLowcut], fs);
    ott2.set(cur[P.grindOn] > 0.5 ? cur[P.grindOtt2] * cur[P.grindMix] : 0, cur[P.grindLowcut], fs);

    beatPos += (tempo / 60) * ((double)CONTROL_BLOCK / fs);
    songBeat += (tempo / 60) * ((double)CONTROL_BLOCK / fs);
    if (beatPos >= 4) beatPos -= 4;

    reverbMix = clampd(cur[P.reverbMix] + dst[D_REVERB_MIX], 0, 1) * loCutFade(cur[P.reverbLowcut]);

    chorusDepth = clampd(cur[P.chorusDepth] + dst[D_CHORUS_DEPTH], 0, 1);
    const double shSt = 12 * cur[P.shifterOct] + cur[P.shifterSemi] + cur[P.shifterFine] / 100;
    const bool repitch = cur[P.shifterOn] >= 0.5 && cur[P.shifterMode] >= 0.5;
    shifterMix = repitch || cur[P.shifterMode] >= 0.5 ? 0 : clampd(cur[P.shifterMix], 0, 1);
    rpTarget = clampd((cur[P.halfSpeed] >= 0.5 ? 0.5 : 1) * (repitch ? std::pow(2, clampd(shSt, -96, 24) / 12) : 1), RP_MIN, RP_MAX);
    shifter.set(clampd(shSt, -48, 48), cur[P.shifterFb], cur[P.shifterGrain], cur[P.shifterFormant]);
    widthTarget = clampd(1 + dst[D_WIDTH], 0, 2);
    widthStep = (widthTarget - width) / CONTROL_BLOCK;
    for (int k = 0; k < 2; k++) {
      const double pa = ((clampd(dst[k == 0 ? D_PAN : D_PAN_SUB], -1, 1) + 1) * PI) / 4;
      panStep[2 * k] = (SQRT2 * std::cos(pa) - panG[2 * k]) / CONTROL_BLOCK;
      panStep[2 * k + 1] = (SQRT2 * std::sin(pa) - panG[2 * k + 1]) / CONTROL_BLOCK;
    }

    // each effect only above its Lo cut, its amount faded out over the dial's top octave (as synth.ts)
    lcChorus.set(cur[P.chorusLowcut], fs);
    lcHyper.set(cur[P.hyperLowcut], fs);
    lcVerb.set(cur[P.reverbLowcut], fs);
    chorusMixF = cur[P.chorusMix] * loCutFade(cur[P.chorusLowcut]);
    {
      const double hf = loCutFade(cur[P.hyperLowcut]);
      hyperMixF = cur[P.hyperMix] * hf;
      hyperDimMixF = cur[P.hyperDimMix] * hf;
    }
    for (int b = 0; b < 4; b++) {
      const auto& e = P.eq[b];
      const int o = 4 * b;
      const double type = cur[e.type], hz = std::fmin(cur[e.freq], fs * 0.45), db = cur[e.gain] * cur[P.eqScale], q = cur[e.q];
      eqOn[b] = type > 0.5 || std::fabs(db) > 0.01;
      if (!eqOn[b] || (eqLast[o] == type && eqLast[o + 1] == hz && eqLast[o + 2] == db && eqLast[o + 3] == q)) continue;
      eqLast[o] = type;
      eqLast[o + 1] = hz;
      eqLast[o + 2] = db;
      eqLast[o + 3] = q;
      for (Biquad* f : {&eqL[b], &eqR[b]}) {
        if (b == 0) type > 0.5 ? f->setHighpass(hz, q, fs) : f->setLowShelf(hz, db, fs, q);
        else if (b == 3) type > 0.5 ? f->setLowpass(hz, q, fs) : f->setHighShelf(hz, db, fs, q);
        else type > 0.5 ? f->setNotch(hz, q, fs) : f->setPeak(hz, db, q, fs);
      }
    }
    if (cur[P.eqHighcut] != lastFx[6]) {
      const double hc = cur[P.eqHighcut];
      highcutOn = hc < 19500;
      if (highcutOn) {
        hcL.setLowpass(std::fmin(hc, fs * 0.45), SQRT1_2, fs);
        hcR.setLowpass(std::fmin(hc, fs * 0.45), SQRT1_2, fs);
      }
      lastFx[6] = hc;
    }
    if (cur[P.outGain] != lastOutDb) {
      outTarget = std::pow(10.0, cur[P.outGain] / 20);
      lastOutDb = cur[P.outGain];
    }
    outGainStep = (outTarget - outGain) / CONTROL_BLOCK;
  }

  // Parameters.
  std::array<double, PARAM_COUNT> target{}, cur{}, raw{};
  std::array<double, DEST_COUNT> dstMask{};
  // A, B, Sub, Noise: 1 while the layer is on (level above 0 and heard), faded to 0 when off; no modulation brings
  // a switched-off layer back. Shared with the voices.
  std::array<double, 4> layerGate{1, 1, 1, 1}, layerOn{1, 1, 1, 1};
  std::array<bool, PARAM_COUNT> isLog{}, isDiscrete{};
  // the dials the LFOs moved this block and their unmoved values; the newest voice of the last block
  std::array<int, MOD_TARGET_COUNT> pmodIdx{};
  std::array<double, PARAM_COUNT> pmodBase{};
  std::array<uint8_t, MOD_TARGET_COUNT> wobDial{};
  int pmodN = 0, leadIdx = -1;
 public:
  // for the page: [0] how many dials are moved, then index x 4096 + position (as synth.ts)
  std::array<double, 1 + LIVE_DIALS> liveDials{};
  /**
   * The RUIN page's taps (display only, nothing on the audio thread reads them), as synth.ts: (L + R) / 2 at
   * 0 the chain's input, 1-2 the input again, 3-10 after boxes 1-8, 11 after RUIN's OTT, 12 the output;
   * a ring of the newest TAP_LEN samples each, `tapPos` the next write.
   */
  static constexpr int TAP_LEN = 1024;
  std::array<std::array<float, TAP_LEN>, 13> taps{};
  int tapPos = 0;
 private:
  int monSolo = 0, monMute = 0;
  double smoothCoef = 0, duckGain = 1, duckStep = 0;
  int duckDir = 0, duckHold = 0;

  // Repitch (Oct down, the shifter's REPITCH mode): the engine's recent output, the read position in engine samples, the
  // speed ratio (gliding to its target), the kernel table, the one-sample engine output, the real-rate safety stages.
  static constexpr int RP_TAPS = 12, RP_RES = 128, RP_RING = 256;
  static constexpr double RP_MIN = 1.0 / 512, RP_MAX = 4, RP_GLIDE = 1.0 / 256;
  std::array<double, RP_TAPS * RP_RES + 2> rpTab{};
  std::array<double, RP_RING> rpL{}, rpR{};
  int64_t rpCount = 0;
  double rpTau = 0, rpRatio = 1, rpTarget = 1;
  float hsOne = 0, hsOneR = 0;
  Biquad hsDcL[2], hsDcR[2];
  int hsDrain = -1;
  bool hsOn = false;

  // Voices and notes.
  std::vector<std::unique_ptr<Voice>> voices;
  int poly = 1;
  int rotate = 0;  // where the next free-voice search starts
  long long order = 0;
  std::array<int, 16> stack{};
  int stackLen = 0;
  double bend = 0, modWheel = 0, wheel = 0, texMon = 1, texMonTarget = 1;
  std::array<double, DEST_COUNT> xdst{};
  double chBend[16] = {}, chPressure[16] = {}, chSlide[16] = {0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5};

  // Shared modulation.
  Rng rng;
  std::array<WobUnit, 4> wobs;
  std::array<double, LFO_COUNT> lfoHold{}, lfoPrev{};
  // Drift and slow drift: each segment's length in cycles (random), and drift's own smoothed value.
  std::array<double, LFO_COUNT> lfoSeg{1, 1, 1, 1, 1, 1}, lfoDrift{};
  std::array<double, LFO_COUNT> lfoCycle{};   // a synced LFO's song cycle (as synth.ts)
  std::array<bool, LFO_COUNT> lfoCycleOn{};
  std::array<double, LFO_COUNT> trPh{}, trPrev{}, trHold{}, trSeg{1, 1, 1, 1, 1, 1};
  std::array<double, SRC_COUNT> gsrc{};
  double tempo = 120, beatPos = 0, songBeat = 0;

  // The custom LFOs' own filter and gate.
  Svf wobSvf[2][2];
  bool wobFiltOn = false, wobFiltWas = false;
  double wobG = 0, wobGStep = 0, wobK = 1.3, wobGate = 1, wobGateTarget = 1;


  // GRIND on the noise bed, and its OTT on the whole synth.
  Rng texGrindRng;
  DirtBus bus;
  std::array<double, 32> subWait{};
  int subWaitPos = 0;
  bool texThru = false;
  Ott ott, ott2;

  // Texture bed.
  bool texDirect = false;

  // FX + output.
  Chorus chorus;
  HyperDim hyper;  // (the flanger and phaser were taken out: archive/fx-flanger-phaser.md)
  PitchShifter shifter;  // in the delay's place (archive/fx-delay.md)
  double shifterMix = 0;
  Reverb reverb;
  OctaveDown verbOct;
  double reverbMix = 0;
  double chorusDepth = 0, width = 1, widthStep = 0, widthTarget = 1;
  double panG[4] = {1, 1, 1, 1}, panStep[4] = {0, 0, 0, 0};  // Pan, Pan Sub (as synth.ts)
  Biquad hcL, hcR;
  bool highcutOn = false;
  std::array<bool, 4> eqOn{};
  std::array<double, 16> eqLast{};
  LoCutSplit lcChorus, lcHyper, lcVerb;
  double chorusMixF = 0, hyperMixF = 0, hyperDimMixF = 0;
  Biquad eqL[4], eqR[4], dcL[2], dcR[2];
  double overPeak = 0;
  double outGain = 1, outGainStep = 0, outTarget = 1, lastOutDb = NAN;
  double postDcXL = 0, postDcYL = 0, postDcXR = 0, postDcYR = 0, postDcR = 0;
  std::array<double, 8> lastFx{};
  int ctrlCount = 0;
};

}  // namespace lt
