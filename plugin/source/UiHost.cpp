#include "UiHost.h"
#include <UiData.h>
#include <cmath>
#if JUCE_WINDOWS
 #ifndef NOMINMAX
  #define NOMINMAX
 #endif
 #include <windows.h>
#endif

namespace {
juce::String mimeFor(const juce::String& file) {
  const auto ext = file.fromLastOccurrenceOf(".", false, false).toLowerCase();
  if (ext == "html") return "text/html; charset=utf-8";
  if (ext == "js" || ext == "mjs") return "text/javascript; charset=utf-8";
  if (ext == "css") return "text/css; charset=utf-8";
  if (ext == "json") return "application/json; charset=utf-8";
  if (ext == "svg") return "image/svg+xml";
  if (ext == "png") return "image/png";
  if (ext == "woff2") return "font/woff2";
  return "application/octet-stream";
}

juce::WebBrowserComponent::Options browserOptions(std::function<void(const juce::var&)> onMessage,
                                                  juce::WebBrowserComponent::ResourceProvider provider) {
  // The UI keeps its starred sounds in the page's local storage: give it a lasting home.
  const auto dataDir = juce::File::getSpecialLocation(juce::File::userApplicationDataDirectory)
                           .getChildFile("Low Talk")
                           .getChildFile("WebView2");
  return juce::WebBrowserComponent::Options{}
      .withBackend(juce::WebBrowserComponent::Options::Backend::webview2)
      .withWinWebView2Options(juce::WebBrowserComponent::Options::WinWebView2{}
                                  .withUserDataFolder(dataDir)
                                  .withBackgroundColour(juce::Colour(0xff070101))
                                  .withStatusBarDisabled())
      .withNativeIntegrationEnabled()
      .withKeepPageLoadedWhenBrowserIsHidden()
      .withEventListener("lt", std::move(onMessage))
      .withResourceProvider(std::move(provider));
}

constexpr int FFT_N = 2048, FFT_BINS = FFT_N / 2;
/** The page's analysers smooth their spectra as an AnalyserNode with smoothingTimeConstant 0.8 does (EngineHost). */
constexpr float RUIN_SMOOTH = 0.8f;

/** In-place radix-2 FFT (N a power of two). */
void fft(std::vector<float>& re, std::vector<float>& im) {
  const int n = (int)re.size();
  for (int i = 1, j = 0; i < n; i++) {
    int bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      std::swap(re[(size_t)i], re[(size_t)j]);
      std::swap(im[(size_t)i], im[(size_t)j]);
    }
  }
  for (int len = 2; len <= n; len <<= 1) {
    const double a = -2 * juce::MathConstants<double>::pi / len, wr = std::cos(a), wi = std::sin(a);
    for (int i = 0; i < n; i += len) {
      double cr = 1, ci = 0;
      for (int k = 0; k < len / 2; k++) {
        const size_t p = (size_t)(i + k), q = p + (size_t)(len / 2);
        const double tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = (float)(re[p] - tr);
        im[q] = (float)(im[p] - ti);
        re[p] = (float)(re[p] + tr);
        im[p] = (float)(im[p] + ti);
        const double t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

#if JUCE_WINDOWS
const wchar_t* const PROP_PROC = L"RUIN1_OLDPROC";
const wchar_t* const PROP_HOST = L"RUIN1_HOST";

/**
 * Watches the editor's window: when it is destroyed (the host closes the plugin window; JUCE's VST3 wrapper
 * deletes that window before the editor), the page is moved out to its parking window first. WM_DESTROY
 * reaches a window before its children are destroyed, so the page's window is still there to move.
 */
LRESULT CALLBACK watchParent(HWND h, UINT msg, WPARAM w, LPARAM l) {
  const auto old = (WNDPROC)GetPropW(h, PROP_PROC);
  if (msg == WM_DESTROY)
    if (auto* host = (UiHost*)GetPropW(h, PROP_HOST)) host->detach();
  return old != nullptr ? CallWindowProcW(old, h, msg, w, l) : DefWindowProcW(h, msg, w, l);
}

void unwatch(HWND p) {
  if (p == nullptr || !IsWindow(p)) return;
  const auto old = (WNDPROC)GetPropW(p, PROP_PROC);
  if (old != nullptr && (WNDPROC)GetWindowLongPtrW(p, GWLP_WNDPROC) == watchParent) SetWindowLongPtrW(p, GWLP_WNDPROC, (LONG_PTR)old);
  RemovePropW(p, PROP_PROC);
  RemovePropW(p, PROP_HOST);
}
#endif
}  // namespace

UiHost::UiHost(LowTalkProcessor& p)
    : proc(p),
      browser(browserOptions([this](const juce::var& m) { onMessage(m); },
                             [this](const juce::String& url) { return getResource(url); })) {
  lastSent.fill(std::nanf(""));
  window.resize(FFT_N);
  for (int i = 0; i < FFT_N; i++)
    window[(size_t)i] = (float)(0.42 - 0.5 * std::cos(2 * juce::MathConstants<double>::pi * i / FFT_N) +
                                0.08 * std::cos(4 * juce::MathConstants<double>::pi * i / FFT_N));
  fftRe.resize(FFT_N);
  fftIm.resize(FFT_N);
  for (auto& s : smooth) s.assign(FFT_BINS, 0.f);
  ruinBytes.resize((size_t)(LowTalkProcessor::TAP_COUNT * FFT_BINS));
  setOpaque(true);
  addAndMakeVisible(browser);
  setSize(W, H);
#if JUCE_WINDOWS
  // Its own window, parked in a hidden one: the page loads now, before the plugin window is ever opened.
  park = CreateWindowExW(WS_EX_TOOLWINDOW, L"STATIC", L"RUIN-1", WS_POPUP, 0, 0, W, H, nullptr, nullptr, GetModuleHandleW(nullptr), nullptr);
  if (park != nullptr) {
    setVisible(true);
    addToDesktop(0, park);
  }
#endif
  browser.goToURL(juce::WebBrowserComponent::getResourceProviderRoot());
  startTimerHz(60);
}

UiHost::~UiHost() {
  stopTimer();
  proc.ruinWanted.store(false);
#if JUCE_WINDOWS
  unwatch((HWND)parent);
  parent = nullptr;
  removeFromDesktop();
  if (park != nullptr) DestroyWindow((HWND)park);
#endif
}

void UiHost::attach(juce::Component& editor) {
#if JUCE_WINDOWS
  auto* peer = editor.getPeer();
  auto* own = getPeer();
  if (peer == nullptr || own == nullptr) return;
  const HWND p = (HWND)peer->getNativeHandle();
  if (attachedTo == &editor && parent == p) {
    follow(editor);
    return;
  }
  detach();
  SetParent((HWND)own->getNativeHandle(), p);
  SetPropW(p, PROP_PROC, (HANDLE)GetWindowLongPtrW(p, GWLP_WNDPROC));
  SetPropW(p, PROP_HOST, (HANDLE)this);
  SetWindowLongPtrW(p, GWLP_WNDPROC, (LONG_PTR)watchParent);
  parent = p;
  attachedTo = &editor;
  follow(editor);
  setVisible(true);
#else
  if (attachedTo == &editor) return;
  detach();
  attachedTo = &editor;
  editor.addAndMakeVisible(this);
  follow(editor);
  setVisible(true);
#endif
  if (ready) sendState();
}

void UiHost::detach() {
  if (attachedTo == nullptr) return;
  attachedTo = nullptr;
  proc.ruinWanted.store(false);
  ruinAskedAt = -1e9;
#if JUCE_WINDOWS
  unwatch((HWND)parent);
  parent = nullptr;
  if (auto* own = getPeer()) SetParent((HWND)own->getNativeHandle(), (HWND)park);
  setVisible(false);
#else
  setVisible(false);
  if (auto* pc = getParentComponent()) pc->removeChildComponent(this);
#endif
}

void UiHost::follow(juce::Component& editor) {
  if (attachedTo != &editor) return;
#if JUCE_WINDOWS
  auto* peer = editor.getPeer();
  auto* own = getPeer();
  if (peer == nullptr || own == nullptr) return;
  // (in the editor window's own pixels: its peer's area of the editor, at its scale; JUCE follows the resize)
  const auto r = (peer->getAreaCoveredBy(editor).toDouble() * peer->getPlatformScaleFactor()).toNearestInt();
  SetWindowPos((HWND)own->getNativeHandle(), HWND_TOP, r.getX(), r.getY(), r.getWidth(), r.getHeight(), SWP_NOACTIVATE);
#else
  setBounds(editor.getLocalBounds());
#endif
}

void UiHost::resized() { browser.setBounds(getLocalBounds()); }

std::optional<juce::WebBrowserComponent::Resource> UiHost::getResource(const juce::String& url) {
  auto path = url.upToFirstOccurrenceOf("?", false, false);
  if (path.isEmpty() || path == "/") path = "/index.html";
  const auto file = path.fromLastOccurrenceOf("/", false, false);
  for (int i = 0; i < UiData::namedResourceListSize; i++) {
    if (file != UiData::getNamedResourceOriginalFilename(UiData::namedResourceList[i])) continue;
    int size = 0;
    const char* data = UiData::getNamedResource(UiData::namedResourceList[i], size);
    if (data == nullptr) break;
    // Text files start with a UTF-8 byte-order mark, so every WebView reads them as UTF-8.
    const auto mime = mimeFor(file);
    const bool text = mime.startsWith("text/") || mime.startsWith("application/json");
    const size_t bom = text ? 3 : 0;
    std::vector<std::byte> bytes((size_t)size + bom);
    if (text) bytes[0] = std::byte{0xEF}, bytes[1] = std::byte{0xBB}, bytes[2] = std::byte{0xBF};
    std::memcpy(bytes.data() + bom, data, (size_t)size);
    return juce::WebBrowserComponent::Resource{std::move(bytes), mime};
  }
  return std::nullopt;
}

void UiHost::sendState() {
  juce::Array<juce::var> values;
  for (int i = 0; i < lt::PARAM_COUNT; i++) {
    lastSent[(size_t)i] = proc.getEngineValue(i);
    values.add((double)lastSent[(size_t)i]);
  }
  auto* o = new juce::DynamicObject();
  o->setProperty("values", values);
  o->setProperty("name", proc.getPresetName());
  browser.emitEventIfBrowserIsVisible("lt-state", juce::var(o));
}

void UiHost::onMessage(const juce::var& m) {
  const auto type = m["type"].toString();
  using C = LowTalkProcessor::Command;
  if (type == "ready") {
    ready = true;
    lastSerial = proc.stateSerial.load();
    scopeSent = -1;
    sendState();
#if JUCE_WINDOWS
    // built in the background and nobody looking yet: hide it (the page stays loaded, it just stops drawing)
    if (attachedTo == nullptr) setVisible(false);
#endif
  } else if (type == "ruin") {
    // the page shows RUIN (it says so a few times a second while it does)
    ruinAskedAt = juce::Time::getMillisecondCounterHiRes();
    proc.ruinWanted.store(true);
  } else if (type == "param") {
    const int i = (int)m["index"];
    if (i < 0 || i >= lt::PARAM_COUNT) return;
    proc.setEngineValue(i, (double)m["value"]);
    lastSent[(size_t)i] = proc.getEngineValue(i);
  } else if (type == "patch") {
    if (auto* arr = m["values"].getArray()) {
      for (int i = 0; i < lt::PARAM_COUNT && i < arr->size(); i++) {
        if ((float)(double)(*arr)[i] != proc.getEngineValue(i)) proc.setEngineValue(i, (double)(*arr)[i]);
        lastSent[(size_t)i] = proc.getEngineValue(i);
      }
    }
    proc.setPresetName(m["name"].toString());
  } else if (type == "key") {
    passKeyToHost(m["key"].toString(), (bool)m["down"]);
  } else if (type == "noteOn") {
    proc.sendCommand({LowTalkProcessor::CMD_NOTE_ON, (int)m["note"], 0, (double)m["velocity"]});
  } else if (type == "noteOff") {
    proc.sendCommand({LowTalkProcessor::CMD_NOTE_OFF, (int)m["note"], 0, 0});
  } else if (type == "bend") {
    proc.sendCommand({LowTalkProcessor::CMD_BEND, 0, 0, (double)m["value"]});
  } else if (type == "wheel") {
    proc.setWheelFromUi((float)(double)m["value"]);
  } else if (type == "monitor") {
    proc.sendCommand({LowTalkProcessor::CMD_MONITOR, (int)m["solo"], (int)m["mute"], 0});
  } else if (type == "play") {
    proc.sendCommand(C{LowTalkProcessor::CMD_PLAY, 0, 0, 0});
  } else if (type == "stop") {
    proc.sendCommand(C{LowTalkProcessor::CMD_STOP, 0, 0, 0});
  } else if (type == "panic") {
    proc.sendCommand(C{LowTalkProcessor::CMD_PANIC, 0, 0, 0});
  } else if (type == "loop") {
    queuedLoop.clear();
    if (auto* ev = m["events"].getArray()) {
      for (int i = 0; i + 3 < ev->size(); i += 4)
        queuedLoop.push_back({(double)(*ev)[i], (int)(*ev)[i + 1], (int)(*ev)[i + 2], (double)(*ev)[i + 3]});
    }
    queuedLength = (double)m["length"];
    queuedBpm = (double)m["bpm"];
    loopQueued = true;
    if (proc.sendLoop(queuedLoop, queuedLength, queuedBpm)) loopQueued = false;
  }
}

/**
 * Hand a key the page doesn't use (space: the DAW's play / stop) to the host: the window the plugin
 * sits in gets it as if it had been pressed there.
 */
void UiHost::passKeyToHost(const juce::String& key, bool down) {
#if JUCE_WINDOWS
  if (key != "space") return;
  auto* peer = getPeer();
  if (peer == nullptr) return;
  HWND own = (HWND)peer->getNativeHandle();
  // the host's main window (the DAW's own transport keys live there; a floating plugin window is owned by it)
  HWND root = GetAncestor(own, GA_ROOTOWNER);
  if (root == nullptr) root = GetAncestor(own, GA_ROOT);
  if (root == nullptr) return;
  const UINT scan = MapVirtualKeyW(VK_SPACE, MAPVK_VK_TO_VSC);
  const LPARAM lp = 1 | ((LPARAM)scan << 16) | (down ? 0 : ((LPARAM)1 << 30) | ((LPARAM)1 << 31));
  PostMessageW(root, down ? WM_KEYDOWN : WM_KEYUP, VK_SPACE, lp);
#else
  juce::ignoreUnused(key, down);
#endif
}

void UiHost::timerCallback() {
  if (loopQueued && proc.sendLoop(queuedLoop, queuedLength, queuedBpm)) loopQueued = false;
  // Nothing goes to the page while it waits unseen: when the window opens again, what changed meanwhile
  // (a program change, automation) is sent then, since lastSerial / lastSent still hold what it last heard.
  if (!ready || attachedTo == nullptr || !isShowing()) return;
  tick++;

  // The whole patch changed outside the window (program change, project reloaded).
  const int serial = proc.stateSerial.load();
  if (serial != lastSerial) {
    lastSerial = serial;
    sendState();
  }

  // Host automation: parameters that moved since the page last heard.
  juce::Array<juce::var> changes;
  for (int i = 0; i < lt::PARAM_COUNT; i++) {
    const float v = proc.getEngineValue(i);
    if (v != lastSent[(size_t)i]) {
      lastSent[(size_t)i] = v;
      changes.add(juce::Array<juce::var>{i, (double)v});
    }
  }
  if (!changes.isEmpty()) browser.emitEventIfBrowserIsVisible("lt-params", changes);

  // Live, 60 times a second: the output samples that are new since the last time (the page keeps the newest
  // 4096 for the scope and spectrum), held notes, the wheel and the engine's live values.
  const int end = proc.scopePos.load(std::memory_order_acquire);
  int n = scopeSent < 0 ? 4096 : ((end - scopeSent) & (LowTalkProcessor::SCOPE_SIZE - 1));
  n = std::min(n, 4096);
  scopeSent = end;
  scopeOut.resize((size_t)n);
  for (int i = 0; i < n; i++) scopeOut[(size_t)i] = proc.scope[(size_t)((end - n + i) & (LowTalkProcessor::SCOPE_SIZE - 1))];
  juce::Array<juce::var> held;
  for (int w = 0; w < 4; w++) {
    const uint32_t bits = proc.heldNotes[(size_t)w].load();
    for (int b = 0; b < 32; b++)
      if (bits >> b & 1) held.add(w * 32 + b);
  }
  auto* o = new juce::DynamicObject();
  if (n > 0) o->setProperty("scope", juce::Base64::toBase64(scopeOut.data(), scopeOut.size() * sizeof(float)));
  o->setProperty("rate", proc.getRate());
  o->setProperty("held", held);
  o->setProperty("wheel", (double)proc.effectiveWheel.load());
  juce::Array<juce::var> live;
  for (auto& x : proc.live) live.add((double)x.load());
  o->setProperty("live", live);
  browser.emitEventIfBrowserIsVisible("lt-live", juce::var(o));

  // RUIN's meters and spectra, 30 times a second, while its page shows (the page reads them that often).
  const bool ruin = juce::Time::getMillisecondCounterHiRes() - ruinAskedAt < 1000;
  if (!ruin) proc.ruinWanted.store(false);
  else if (tick % 2 == 0) sendRuin();
}

/**
 * Each point of RUIN's chain as the page's EngineHost.ruinTaps gives it: the spectrum (a 2048-point FFT, Blackman
 * window, magnitudes smoothed as an AnalyserNode does, in dB), the level (RMS) and the peak of the newest 2048
 * samples. The spectra go as one byte per bin (half a dB per step, -127.5 … 0 dB).
 */
void UiHost::sendRuin() {
  const int end = proc.tapsPos.load(std::memory_order_acquire);
  juce::Array<juce::var> rms, peak;
  for (int k = 0; k < LowTalkProcessor::TAP_COUNT; k++) {
    const auto& ring = proc.taps[(size_t)k];
    double s = 0, pk = 0;
    for (int i = 0; i < FFT_N; i++) {
      const float x = ring[(size_t)((end - FFT_N + i) & (LowTalkProcessor::TAP_SIZE - 1))];
      s += (double)x * x;
      pk = std::max(pk, (double)std::abs(x));
      fftRe[(size_t)i] = x * window[(size_t)i];
      fftIm[(size_t)i] = 0;
    }
    rms.add(std::sqrt(s / FFT_N));
    peak.add(pk);
    fft(fftRe, fftIm);
    auto& sm = smooth[(size_t)k];
    uint8_t* out = ruinBytes.data() + (size_t)k * FFT_BINS;
    for (int i = 0; i < FFT_BINS; i++) {
      const float mag = std::hypot(fftRe[(size_t)i], fftIm[(size_t)i]) / FFT_N;
      sm[(size_t)i] = RUIN_SMOOTH * sm[(size_t)i] + (1 - RUIN_SMOOTH) * mag;
      const float db = 20 * std::log10(sm[(size_t)i] + 1e-12f);
      out[i] = (uint8_t)juce::jlimit(0, 255, (int)std::lround((db + 127.5f) * 2));
    }
  }
  auto* o = new juce::DynamicObject();
  o->setProperty("spec", juce::Base64::toBase64(ruinBytes.data(), ruinBytes.size()));
  o->setProperty("rms", rms);
  o->setProperty("peak", peak);
  o->setProperty("binHz", proc.getRate() / FFT_N);
  browser.emitEventIfBrowserIsVisible("lt-ruin", juce::var(o));
}
