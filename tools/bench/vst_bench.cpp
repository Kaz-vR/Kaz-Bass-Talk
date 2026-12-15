#include <dlfcn.h>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <cstdlib>
#include <vector>
#include <string>
#include <chrono>
#include <cmath>
#include <algorithm>
#include "script.h"
struct AEffect;
typedef intptr_t (*Dispatcher)(AEffect*, int32_t, int32_t, intptr_t, void*, float);
typedef void (*Process)(AEffect*, float**, float**, int32_t);
typedef void (*SetParam)(AEffect*, int32_t, float);
typedef float (*GetParam)(AEffect*, int32_t);
struct AEffect {
  int32_t magic; Dispatcher dispatcher; Process process; SetParam setParameter; GetParam getParameter;
  int32_t numPrograms, numParams, numInputs, numOutputs, flags; intptr_t r1, r2; int32_t initialDelay, rq, oq; float ioRatio;
  void* object; void* user; int32_t uniqueID, version; Process processReplacing; void* processDouble; char future[56];
};
struct MidiEv { int32_t type, byteSize, deltaFrames, flags, noteLength, noteOffset; char data[4]; char detune, offVel, r1, r2; };
struct Events { int32_t num; intptr_t reserved; void* ev[2]; };
static double g_sr = 48000; static int g_block = 256;
struct TimeInfo { double samplePos, sampleRate, nanoSeconds, ppqPos, tempo, barStartPos, cycleStart, cycleEnd; int32_t tsNum, tsDen, smpteOffset, smpteRate, samplesToNextClock, flags; };
static TimeInfo g_ti;
extern "C" intptr_t host(AEffect*, int32_t op, int32_t, intptr_t, void* ptr, float) {
  switch (op) {
    case 1: return 2400;               // version
    case 6: return 1;                  // wantMidi
    case 7: g_ti.sampleRate = g_sr; g_ti.tempo = 120; g_ti.tsNum = 4; g_ti.tsDen = 4; g_ti.flags = (1 << 1) | (1 << 9) | (1 << 10) | (1 << 13); return (intptr_t)&g_ti;
    case 16: return (intptr_t)g_sr;
    case 17: return g_block;
    case 23: return 2;                 // currentProcessLevel: realtime
    case 32: if (ptr) strcpy((char*)ptr, "lt"); return 1;
    case 33: if (ptr) strcpy((char*)ptr, "lthost"); return 1;
    case 37: { const char* s = (const char*)ptr; if (!s) return 0; return (!strcmp(s, "sendVstEvents") || !strcmp(s, "sendVstMidiEvent") || !strcmp(s, "sendVstTimeInfo") || !strcmp(s, "receiveVstEvents") || !strcmp(s, "supplyIdle")) ? 1 : 0; }
    default: return 0;
  }
}

// Build: g++ -O2 -std=c++17 -o vst_bench tools/bench/vst_bench.cpp -ldl
// Dev only: plays a bench script (script.h) through a reference VST2 plugin (Linux .so), as a black box.
//   vst_bench <plugin.so> <script.txt> <out.wav> <sampleRate> [p<i>=<v> ...] [chunk=<preset file>] [dump=<file>]
// p<i>=<v> set before the settle; the script's set/ramp take normalized values. Prints the render time.
int main(int argc, char** argv) {
  if (argc < 5) { printf("usage: vst_bench plugin.so script.txt out.wav sr [p<i>=<v>...]\n"); return 1; }
  void* m = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL); if (!m) { printf("load failed %s\n", dlerror()); return 2; }
  typedef AEffect* (*Main)(void*); Main mn = (Main)dlsym(m, "VSTPluginMain"); if (!mn) mn = (Main)dlsym(m, "main");
  AEffect* e = mn((void*)host); if (!e || e->magic != 0x56737450) { printf("bad effect\n"); return 4; }
  g_sr = atof(argv[4]); g_block = 64;
  e->dispatcher(e, 0, 0, 0, 0, 0); e->dispatcher(e, 10, 0, 0, 0, (float)g_sr); e->dispatcher(e, 11, 0, g_block, 0, 0);
  std::vector<std::pair<int, float>> sets;
  for (int a = 5; a < argc; a++) { std::string s = argv[a]; if (s[0] == 'p') { size_t q = s.find('='); sets.push_back({atoi(s.substr(1, q - 1).c_str()), (float)atof(s.c_str() + q + 1)}); } }
  double endT; auto ev = readScript(argv[2], endT);
  for (auto& p : sets) e->setParameter(e, p.first, p.second);
  for (int a = 5; a < argc; a++) { std::string s = argv[a];
    if (s.rfind("chunk=", 0) == 0) {  // load a preset file as the plugin's state (u-he: .h2p text)
      FILE* f = fopen(s.c_str() + 6, "rb"); if (!f) { printf("no chunk file\n"); return 5; }
      std::vector<char> b; char t[65536]; size_t r; while ((r = fread(t, 1, sizeof t, f)) > 0) b.insert(b.end(), t, t + r); fclose(f); b.push_back(0);
      intptr_t ok = e->dispatcher(e, 24, 1, (intptr_t)b.size() - 1, b.data(), 0); printf("setChunk %ld\n", (long)ok);
    } else if (s.rfind("dump=", 0) == 0) {
      void* d = 0; intptr_t n = e->dispatcher(e, 23, 1, 0, &d, 0); FILE* f = fopen(s.c_str() + 5, "wb"); if (f && d) { fwrite(d, 1, n, f); fclose(f); } printf("getChunk %ld\n", (long)n);
    }
  }
  std::vector<float> ob0(g_block), ob1(g_block), ib(g_block); float* op[2] = {ob0.data(), ob1.data()}; float* ip[2] = {ib.data(), ib.data()};
  e->dispatcher(e, 12, 0, 1, 0, 0); e->dispatcher(e, 71, 0, 0, 0, 0);
  for (int k = 0; k < (int)(0.5 * g_sr / g_block); k++) {
    if (k == (int)(0.25 * g_sr / g_block)) for (auto& p : sets) e->setParameter(e, p.first, p.second);
    e->dispatcher(e, 19, 0, 0, 0, 0); e->dispatcher(e, 22, 0, 0, 0, 0); e->processReplacing(e, ip, op, g_block);
  }
  const size_t total = (size_t)llround(endT * g_sr); std::vector<float> L, R; L.reserve(total); R.reserve(total);
  struct Ramp { int p; double from, to; size_t s0, s1; }; std::vector<Ramp> ramps;
  size_t k = 0; double cpu = 0;
  static MidiEv mev[64]; static struct { int32_t num; intptr_t reserved; void* ev[64]; } evs;
  for (size_t pos = 0; pos < total;) {
    size_t stop = std::min(total, pos + (size_t)g_block); evs.num = 0;
    while (k < ev.size() && (size_t)llround(ev[k].t * g_sr) <= pos) {
      auto& x = ev[k++];
      if (x.kind == "on" || x.kind == "off") {
        MidiEv& me = mev[evs.num]; memset(&me, 0, sizeof me); me.type = 1; me.byteSize = sizeof me; me.deltaFrames = 0;
        me.data[0] = (char)(x.kind == "on" ? 0x90 : 0x80); me.data[1] = (char)x.a; me.data[2] = (char)(x.kind == "on" ? (int)x.b : 0);
        evs.ev[evs.num++] = &me;
      } else if (x.kind == "set") e->setParameter(e, x.a, (float)x.b);
      else if (x.kind == "ramp") ramps.push_back({x.a, x.b, x.c, pos, pos + (size_t)llround(x.d * g_sr)});
    }
    if (k < ev.size()) stop = std::min(stop, (size_t)llround(ev[k].t * g_sr));
    if (stop <= pos) stop = pos + 1;
    for (auto& r : ramps) if (pos >= r.s0 && pos <= r.s1 + g_block) {
      double u = std::min(1.0, (double)(pos - r.s0) / std::max<size_t>(1, r.s1 - r.s0)); e->setParameter(e, r.p, (float)(r.from + (r.to - r.from) * u));
    }
    if (evs.num) e->dispatcher(e, 25, 0, 0, &evs, 0);
    const int n = (int)(stop - pos);
    g_ti.samplePos = pos;
    auto t0 = std::chrono::steady_clock::now();
    e->processReplacing(e, ip, op, n);
    cpu += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    for (int i = 0; i < n; i++) { L.push_back(op[0][i]); R.push_back(op[1][i]); }
    pos = stop;
  }
  writeWavF32(argv[3], L, R, (int)g_sr);
  printf("cpu %.6f s for %.3f s audio (%.3f%%)\n", cpu, endT, 100 * cpu / endT);
  return 0;
}
