#include "PluginEditor.h"
#include "UiHost.h"

LowTalkEditor::LowTalkEditor(LowTalkProcessor& p) : AudioProcessorEditor(&p), proc(p) {
  setOpaque(true);
  // The window is exactly the synth (owner's call, 28 Nov): 1358 x 750 at 100% (the 1200 px page and its two wooden
  // cheeks, 79 px each), no borders; only the corner resizes it, keeping the proportions, from 50% to 200%; it opens at 100%.
  constexpr int kW = UiHost::W, kH = UiHost::H;
  setResizable(true, true);
  setResizeLimits(kW / 2, kH / 2, kW * 2, kH * 2);
  if (auto* c = getConstrainer()) c->setFixedAspectRatio((double)kW / kH);
  setSize(kW, kH);
  proc.ui();  // (built already in the background, unless the window opened very soon after loading)
#if !JUCE_WINDOWS
  proc.ui().attach(*this);
#endif
}

LowTalkEditor::~LowTalkEditor() {
  auto& ui = proc.ui();
  if (ui.isAttachedTo(this)) ui.detach();
}

void LowTalkEditor::paint(juce::Graphics& g) { g.fillAll(juce::Colour(0xff070101)); }

void LowTalkEditor::resized() {
  auto& ui = proc.ui();
  if (ui.isAttachedTo(this)) ui.follow(*this);
}

/** The editor got (or lost) its native window: show the page in it. */
void LowTalkEditor::parentHierarchyChanged() {
#if JUCE_WINDOWS
  auto& ui = proc.ui();
  if (getPeer() != nullptr) ui.attach(*this);
  else if (ui.isAttachedTo(this)) ui.detach();
#endif
}
