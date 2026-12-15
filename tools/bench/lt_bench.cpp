// Dev only: plays a bench script (script.h) through our C++ engine.
// Build: g++ -O2 -std=c++17 -o lt_bench tools/bench/lt_bench.cpp
//   lt_bench <params.txt (PARAM_COUNT raw values)> <script.txt> <out.wav> <sampleRate>
// Prints the render time (CPU) for the whole script.
#include <chrono>
#include <cmath>
#include <memory>
#include "script.h"
#include "../../plugin/engine/Synth.h"

int main(int argc, char** argv) {
  if (argc < 5) { fprintf(stderr, "usage: lt_bench params.txt script.txt out.wav sr\n"); return 2; }
  const double sr = atof(argv[4]);
  std::ifstream pin(argv[1]); std::vector<double> values(lt::PARAM_COUNT); for (auto& v : values) pin >> v;
  double endT; auto ev = readScript(argv[2], endT);
  auto synth = std::make_unique<lt::Synth>(sr);
  synth->setParams(values.data(), true);
  const int block = 64; const size_t total = (size_t)std::llround(endT * sr);
  std::vector<float> L(total), R(total);
  struct Ramp { int p; double from, to; size_t s0, s1; }; std::vector<Ramp> ramps;
  size_t k = 0; double cpu = 0;
  for (size_t pos = 0; pos < total;) {
    // the next boundary: block end or next event (sample accurate)
    size_t stop = std::min(total, pos + block);
    while (k < ev.size() && (size_t)std::llround(ev[k].t * sr) <= pos) {
      auto& e = ev[k++];
      if (e.kind == "on") synth->noteOn(e.a, e.b / 127.0);
      else if (e.kind == "off") synth->noteOff(e.a);
      else if (e.kind == "set") synth->setParam(e.a, e.b);
      else if (e.kind == "ramp") ramps.push_back({e.a, e.b, e.c, pos, pos + (size_t)std::llround(e.d * sr)});
    }
    if (k < ev.size()) stop = std::min(stop, (size_t)std::llround(ev[k].t * sr));
    if (stop <= pos) stop = pos + 1;
    for (auto& r : ramps) if (pos >= r.s0 && pos <= r.s1 + block) {
      double u = std::min(1.0, (double)(pos - r.s0) / std::max<size_t>(1, r.s1 - r.s0)); synth->setParam(r.p, r.from + (r.to - r.from) * u);
    }
    auto t0 = std::chrono::steady_clock::now();
    synth->render(L.data() + pos, R.data() + pos, 0, (int)(stop - pos));
    cpu += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    pos = stop;
  }
  writeWavF32(argv[3], L, R, (int)sr);
  printf("cpu %.6f s for %.3f s audio (%.3f%%)\n", cpu, endT, 100 * cpu / endT);
  return 0;
}
