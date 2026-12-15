#pragma once
#include <JuceHeader.h>
#include <array>
#include <vector>
#include "PluginProcessor.h"

/**
 * The plugin's window content: the web UI (the same page as the browser prototype, built into the
 * plugin and served from memory: no network), owned by the processor so it outlives the editor.
 *
 * Opening the window used to start a fresh WebView2 and load the whole page every time (owner's report:
 * a long wait before RUIN-1 shows). Now each instance builds its page once, in the background as soon as
 * the plugin loads, and keeps it: the editor only attaches it (on Windows by re-parenting its native
 * window into the editor's, and parking it in a hidden window when the editor closes), so opening the
 * window is instant, as in a native synth.
 *
 * It talks to the processor through JUCE events: the page sends edits, notes and the audition loop
 * ("lt"); it sends the page the patch ("lt-state"), host automation ("lt-params"), the live output,
 * held notes and mod wheel ("lt-live", 60 times a second, only the samples that are new) and, while
 * the RUIN page shows, each point of the chain's spectrum, level and peak ("lt-ruin").
 */
class UiHost : public juce::Component, private juce::Timer {
 public:
  static constexpr int W = 1358, H = 750;
  explicit UiHost(LowTalkProcessor&);
  ~UiHost() override;

  /** Show inside this editor (fills it); called whenever the editor gets a native window. */
  void attach(juce::Component& editor);
  /** Leave the editor (its window is closing): parked, hidden, the page kept. */
  void detach();
  /** Follow the editor's size. */
  void follow(juce::Component& editor);
  bool isAttachedTo(const juce::Component* editor) const { return attachedTo == editor; }

  void resized() override;
  void paint(juce::Graphics& g) override { g.fillAll(juce::Colour(0xff070101)); }

 private:
  void timerCallback() override;
  void onMessage(const juce::var& m);
  void passKeyToHost(const juce::String& key, bool down);
  void sendState();
  void sendRuin();
  std::optional<juce::WebBrowserComponent::Resource> getResource(const juce::String& url);

  LowTalkProcessor& proc;
  juce::WebBrowserComponent browser;
  const juce::Component* attachedTo = nullptr;
  bool ready = false;
  int lastSerial = -1;
  int tick = 0;
  std::array<float, lt::PARAM_COUNT> lastSent{};
  std::vector<lt::LoopEvent> queuedLoop;
  double queuedLength = 4, queuedBpm = 120;
  bool loopQueued = false;
  /** The scope: where the page last heard up to, and the new samples. */
  int scopeSent = -1;
  std::vector<float> scopeOut;
  /** RUIN's taps: whether the page shows them (it says so), the FFT's work buffers and the smoothed magnitudes. */
  double ruinAskedAt = -1e9;
  std::vector<float> fftRe, fftIm, window;
  std::array<std::vector<float>, LowTalkProcessor::TAP_COUNT> smooth;
  std::vector<uint8_t> ruinBytes;
#if JUCE_WINDOWS
  void* park = nullptr;     // the hidden window it waits in (HWND)
  void* parent = nullptr;   // the editor's window it shows in (HWND)
#endif

  JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(UiHost)
};
