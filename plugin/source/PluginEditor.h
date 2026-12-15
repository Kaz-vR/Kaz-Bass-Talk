#pragma once
#include <JuceHeader.h>
#include "PluginProcessor.h"

/**
 * The plugin window: exactly the synth (1358 x 750 at 100%, corner-only resizing, proportions locked, 50-200%).
 * Its content is the processor's UiHost (the web UI), built once and kept, so the window opens instantly: the
 * editor only attaches it while open.
 */
class LowTalkEditor : public juce::AudioProcessorEditor {
 public:
  explicit LowTalkEditor(LowTalkProcessor&);
  ~LowTalkEditor() override;
  void paint(juce::Graphics&) override;
  void resized() override;
  void parentHierarchyChanged() override;

 private:
  LowTalkProcessor& proc;

  JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(LowTalkEditor)
};
