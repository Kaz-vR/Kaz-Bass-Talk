// Dev only (tools/bench): the shared test script both bench hosts read, so our engine and the
// reference synth get exactly the same input. One event per line, times in seconds:
//   <t> on <note> <vel 1..127>     <t> off <note>
//   <t> set <param> <value>        (our engine: the raw schema value; reference: normalized 0..1)
//   <t> ramp <param> <from> <to> <dur>   (a host automation ramp, a new value every block)
//   <t> end
#pragma once
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <algorithm>
#include <cstdint>

struct BenchEvent { double t; std::string kind; int a = 0; double b = 0, c = 0, d = 0; };

static std::vector<BenchEvent> readScript(const char* path, double& endT) {
  std::ifstream in(path); std::string line; std::vector<BenchEvent> ev; endT = 0;
  while (std::getline(in, line)) {
    if (line.empty() || line[0] == '#') continue;
    std::istringstream s(line); BenchEvent e; s >> e.t >> e.kind;
    if (e.kind == "on") { s >> e.a >> e.b; }
    else if (e.kind == "off") { s >> e.a; }
    else if (e.kind == "set") { s >> e.a >> e.b; }
    else if (e.kind == "ramp") { s >> e.a >> e.b >> e.c >> e.d; }
    else if (e.kind == "end") { endT = e.t; continue; }
    ev.push_back(e);
  }
  std::stable_sort(ev.begin(), ev.end(), [](const BenchEvent& x, const BenchEvent& y) { return x.t < y.t; });
  return ev;
}

static void writeWavF32(const char* p, const std::vector<float>& l, const std::vector<float>& r, int sr) {
  FILE* f = fopen(p, "wb"); const uint32_t n = l.size(); uint32_t ds = n * 8, rs = 36 + ds; uint16_t fmt = 3, c = 2, ba = 8, bits = 32;
  uint32_t s = sr, br = sr * 8, fs = 16;
  fwrite("RIFF", 1, 4, f); fwrite(&rs, 4, 1, f); fwrite("WAVEfmt ", 1, 8, f); fwrite(&fs, 4, 1, f); fwrite(&fmt, 2, 1, f); fwrite(&c, 2, 1, f);
  fwrite(&s, 4, 1, f); fwrite(&br, 4, 1, f); fwrite(&ba, 2, 1, f); fwrite(&bits, 2, 1, f); fwrite("data", 1, 4, f); fwrite(&ds, 4, 1, f);
  for (uint32_t i = 0; i < n; i++) { fwrite(&l[i], 4, 1, f); fwrite(&r[i], 4, 1, f); }
  fclose(f);
}
