import { cppUtf8 } from './cppUtils';

export function buildEditorH(): string {
  return `#pragma once
#include <juce_audio_utils/juce_audio_utils.h>
#include "PluginProcessor.h"
#include <array>
#include <functional>
#include <memory>

namespace LadderUI {

constexpr juce::uint32 kBg          = 0xFF0A0B0E;
constexpr juce::uint32 kPanel       = 0xFF0F1218;
constexpr juce::uint32 kPanelAlt    = 0xFF141821;
constexpr juce::uint32 kWell        = 0xFF07090C;
constexpr juce::uint32 kBorder      = 0xFF232834;
constexpr juce::uint32 kBorderHi    = 0xFF333A4A;
constexpr juce::uint32 kText        = 0xFFF1F5F9;
constexpr juce::uint32 kTextDim     = 0xFF94A3B8;
constexpr juce::uint32 kTextMuted   = 0xFF64748B;
constexpr juce::uint32 kAmber       = 0xFFF59E0B;
constexpr juce::uint32 kAmberDim    = 0xFF92400E;
constexpr juce::uint32 kAmberGlow   = 0x44F59E0B;
constexpr juce::uint32 kCyan        = 0xFF38BDF8;
constexpr juce::uint32 kCyanGlow    = 0x3338BDF8;
constexpr juce::uint32 kEmerald     = 0xFF10B981;
constexpr juce::uint32 kRose        = 0xFFF43F5E;
constexpr juce::uint32 kTrack       = 0xFF1E2430;

inline juce::Font makeFont(float size, bool bold = false) {
    return juce::Font(juce::FontOptions(size, bold ? juce::Font::bold : juce::Font::plain));
}

class LadderLookAndFeel : public juce::LookAndFeel_V4 {
public:
    LadderLookAndFeel();

    void drawButtonBackground(juce::Graphics& g,
                              juce::Button& button,
                              const juce::Colour& backgroundColour,
                              bool shouldDrawButtonAsHighlighted,
                              bool shouldDrawButtonAsDown) override;

    juce::Font getTextButtonFont(juce::TextButton&, int buttonHeight) override;

    void drawComboBox(juce::Graphics& g,
                      int width, int height,
                      bool isButtonDown,
                      int buttonX, int buttonY, int buttonW, int buttonH,
                      juce::ComboBox& box) override;

    juce::Font getComboBoxFont(juce::ComboBox& box) override;
    void positionComboBoxText(juce::ComboBox& box, juce::Label& label) override;

    void drawLinearSlider(juce::Graphics& g,
                          int x, int y, int width, int height,
                          float sliderPos, float minSliderPos, float maxSliderPos,
                          juce::Slider::SliderStyle style,
                          juce::Slider& slider) override;
};

class MidiKnob : public juce::Component {
public:
    enum class Unit {
        Percent,
        SignedPercent,
        Hz,
        RateHz,
        Semis,
        SignedSemis,
        Cents,
        TimeSec,
        Plain
    };

    MidiKnob(Ladder37AudioProcessor& proc,
             const juce::String& parameterId,
             const juce::String& labelText,
             Unit displayUnit = Unit::Percent);

    void paint(juce::Graphics& g) override;
    void resized() override;
    void mouseDown(const juce::MouseEvent& e) override;

    void refreshState(bool globalLearnMode, int learningIdx, int64_t nowMs);

    std::function<void(int)> onLearnSelected;

private:
    class InvisibleSlider : public juce::Slider {
    public:
        void paint(juce::Graphics&) override {}
    };

    juce::String formatValue(double v) const;

    Ladder37AudioProcessor& processor;
    juce::String paramId;
    juce::String title;
    Unit unit;
    int ccParamIndex = -1;

    bool learnArmed = false;
    bool learningThis = false;
    bool autoActive = false;
    float autoNorm = 0.0f;
    int assignedCc = -1;

    InvisibleSlider slider;
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> attachment;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(MidiKnob)
};

class OscilloscopeComponent : public juce::Component {
public:
    explicit OscilloscopeComponent(Ladder37AudioProcessor& proc);
    void paint(juce::Graphics& g) override;
    void refresh(int64_t nowMs);

private:
    Ladder37AudioProcessor& processor;
    std::array<float, Ladder37AudioProcessor::kScopeSize> samples {};
    int activeCcCount = 0;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(OscilloscopeComponent)
};

class FilterResponseComponent : public juce::Component {
public:
    explicit FilterResponseComponent(Ladder37AudioProcessor& proc);
    void paint(juce::Graphics& g) override;
    void refresh();

private:
    Ladder37AudioProcessor& processor;
    float cutoffHz = 1650.0f;
    float resonance = 0.32f;
    bool slope12 = false;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(FilterResponseComponent)
};

class DrumStripComponent : public juce::Component {
public:
    explicit DrumStripComponent(Ladder37AudioProcessor& proc);
    void paint(juce::Graphics& g) override;
    void resized() override;
    void refresh();

private:
    using BtnAtt = juce::AudioProcessorValueTreeState::ButtonAttachment;
    using CmbAtt = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using SldAtt = juce::AudioProcessorValueTreeState::SliderAttachment;

    Ladder37AudioProcessor& processor;
    int currentStep = -1;
    int selectedPattern = 0;
    bool isPlaying = false;
    juce::Rectangle<int> stepStripBounds;
    juce::Rectangle<int> volLabelBounds, toneLabelBounds, spaceLabelBounds;

    juce::TextButton playBtn;
    juce::ComboBox patternBox;
    juce::TextButton muteKickBtn, muteSnareBtn, muteHatBtn, mutePercBtn;
    juce::Slider volSlider, toneSlider, spaceSlider;

    std::unique_ptr<BtnAtt> playAtt, muteKickAtt, muteSnareAtt, muteHatAtt, mutePercAtt;
    std::unique_ptr<CmbAtt> patternAtt;
    std::unique_ptr<SldAtt> volAtt, toneAtt, spaceAtt;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(DrumStripComponent)
};

class SynthViewComponent : public juce::Component {
public:
    explicit SynthViewComponent(Ladder37AudioProcessor& proc);
    void paint(juce::Graphics& g) override;
    void resized() override;
    void refresh(bool globalLearnMode, int learningIdx, int64_t nowMs);
    void setLearnCallback(std::function<void(int)> cb);

private:
    using CmbAtt = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using BtnAtt = juce::AudioProcessorValueTreeState::ButtonAttachment;

    struct CardBox {
        juce::Rectangle<int> bounds;
        juce::String title;
    };

    Ladder37AudioProcessor& processor;
    std::array<CardBox, 9> cards;

    // 32 CC-mapped knobs + 4 MPE knobs
    std::unique_ptr<MidiKnob>
        osc1Tune, osc1Fine, osc1Pw, osc1Level,
        osc2Tune, osc2Fine, osc2Pw, osc2Level,
        osc3Level, subLevel, noiseLevel,
        fltCutoff, fltRes, fltDrive, fltContour, fltKeyTrack, velFilter,
        fltA, fltD, fltS, fltR,
        ampA, ampD, ampS, ampR,
        lfoRate, lfoPitch, lfoCutoff, lfoPw,
        glideTime, unisonDetune, masterVol,
        mpeSlideCut, mpePressCut, mpePressAmp, mpePressLfo;

    std::array<MidiKnob*, 36> allKnobs {};

    juce::ComboBox osc1Wave, osc1Oct, osc2Wave, osc2Oct, osc3Wave, osc3Oct, noiseType;
    juce::ComboBox fltSlope, lfoWave, voiceMode, mpeBend;
    juce::TextButton mpeEnabledBtn;

    std::unique_ptr<CmbAtt> osc1WaveAtt, osc1OctAtt, osc2WaveAtt, osc2OctAtt, osc3WaveAtt, osc3OctAtt, noiseTypeAtt;
    std::unique_ptr<CmbAtt> fltSlopeAtt, lfoWaveAtt, voiceModeAtt, mpeBendAtt;
    std::unique_ptr<BtnAtt> mpeEnabledAtt;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(SynthViewComponent)
};

class SequencerViewComponent : public juce::Component {
public:
    explicit SequencerViewComponent(Ladder37AudioProcessor& proc);
    void paint(juce::Graphics& g) override;
    void resized() override;
    void refresh();

private:
    using BtnAtt = juce::AudioProcessorValueTreeState::ButtonAttachment;
    using CmbAtt = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using SldAtt = juce::AudioProcessorValueTreeState::SliderAttachment;

    struct StepColumn : public juce::Component {
        StepColumn(Ladder37AudioProcessor& proc, int stepIndex);
        void paint(juce::Graphics& g) override;
        void resized() override;
        void syncFromProcessor(bool isCurrent);

        Ladder37AudioProcessor& processor;
        int index;
        SequencerStep cached;
        bool current = false;
        bool updating = false;

        juce::TextButton gateBtn;
        juce::TextButton upBtn { "+" };
        juce::TextButton downBtn { "-" };
        juce::Slider velSlider;
        juce::Slider gateSlider;
        juce::Slider cutSlider;
        juce::TextButton glideBtn { "Gld" };
        juce::TextButton accentBtn { "Acc" };
    };

    Ladder37AudioProcessor& processor;
    float lastEffectiveBpm = 118.0f;
    int lastCurrentStep = -1;
    bool lastPlaying = false;
    juce::Rectangle<int> toolbarBounds;
    juce::Rectangle<int> bpmLabelBounds, swingLabelBounds, liveBpmBounds;

    juce::TextButton playBtn;
    juce::Slider bpmSlider, swingSlider;
    juce::TextButton syncBtn;
    juce::ComboBox divBox, dirBox;
    juce::TextButton randomBtn, clearBtn;

    std::array<std::unique_ptr<StepColumn>, Ladder37AudioProcessor::kSeqSteps> columns;

    std::unique_ptr<BtnAtt> playAtt, syncAtt;
    std::unique_ptr<SldAtt> bpmAtt, swingAtt;
    std::unique_ptr<CmbAtt> divAtt, dirAtt;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(SequencerViewComponent)
};

} // namespace LadderUI

class Ladder37AudioProcessorEditor : public juce::AudioProcessorEditor,
                                     private juce::Timer {
public:
    explicit Ladder37AudioProcessorEditor(Ladder37AudioProcessor&);
    ~Ladder37AudioProcessorEditor() override;

    void paint(juce::Graphics&) override;
    void resized() override;
    bool keyPressed(const juce::KeyPress& key) override;
    bool keyStateChanged(bool isKeyDown) override;

private:
    void timerCallback() override;
    void setActiveTab(int tabIndex);
    void shiftOctave(int delta);
    void releaseAllDigitNotes();
    void updatePresetComboFromProcessor();

    Ladder37AudioProcessor& processor;
    LadderUI::LadderLookAndFeel lnf;

    int activeTab = 0; // 0 = Synth, 1 = Sequencer
    bool learnMode = false;
    int baseOctave = 3; // C3 = MIDI 48
    int lastPresetIdx = -1;
    std::array<int, 10> activeDigitNotes;

    juce::Rectangle<int> headerBounds, brandBounds, kbdOctLabelBounds;

    juce::TextButton prevPresetBtn { "<" };
    juce::ComboBox presetBox;
    juce::TextButton nextPresetBtn { ">" };
    juce::TextButton initBtn { "Init" };

    juce::TextButton synthTabBtn;
    juce::TextButton seqTabBtn;
    juce::TextButton learnBtn;
    juce::TextButton panicBtn { "Panic" };

    LadderUI::OscilloscopeComponent oscilloscope;
    LadderUI::FilterResponseComponent filterResponse;
    LadderUI::DrumStripComponent drumStrip;
    LadderUI::SynthViewComponent synthView;
    LadderUI::SequencerViewComponent seqView;

    juce::TextButton octUpBtn { "+8" };
    juce::TextButton octDownBtn { "-8" };
    juce::MidiKeyboardComponent midiKeyboard;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(Ladder37AudioProcessorEditor)
};
`;
}

export function buildEditorCpp(): string {
  return `#include "PluginEditor.h"
#include <algorithm>
#include <cmath>
#include <initializer_list>

namespace {

juce::String midiNoteName(int note) {
    static constexpr const char* kNames[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
    const int n = std::clamp(note, 0, 127);
    const int oct = (n / 12) - 1;
    return juce::String(kNames[n % 12]) + juce::String(oct);
}

constexpr int kDigitKeyCodes[10] = { '1', '2', '3', '4', '5', '6', '7', '8', '9', '0' };
constexpr int kDigitSemis[10]    = {  0,   2,   4,   5,   7,   9,  11,  12,  14,  16 };

bool isTypingInTextEditor() {
    return dynamic_cast<juce::TextEditor*>(juce::Component::getCurrentlyFocusedComponent()) != nullptr;
}

void drawPanelCard(juce::Graphics& g, const juce::Rectangle<int>& r, const juce::String& title = {}) {
    const auto rf = r.toFloat();
    g.setColour(juce::Colour(LadderUI::kPanel));
    g.fillRoundedRectangle(rf, 6.0f);
    g.setColour(juce::Colour(LadderUI::kBorder));
    g.drawRoundedRectangle(rf.reduced(0.5f), 6.0f, 1.0f);

    if (title.isNotEmpty()) {
        g.setColour(juce::Colour(LadderUI::kBorder).withAlpha(0.75f));
        g.drawHorizontalLine(r.getY() + 24, rf.getX() + 6.0f, rf.getRight() - 6.0f);

        g.setColour(juce::Colour(LadderUI::kTextDim));
        g.setFont(LadderUI::makeFont(10.5f, true));
        g.drawText(title, r.getX() + 8, r.getY() + 3, r.getWidth() - 16, 18, juce::Justification::centredLeft, true);
    }
}

void setupCombo(juce::Component& parent, juce::ComboBox& box, const juce::StringArray& items) {
    box.clear(juce::dontSendNotification);
    for (int i = 0; i < items.size(); ++i) {
        box.addItem(items[i], i + 1);
    }
    box.setJustificationType(juce::Justification::centredLeft);
    parent.addAndMakeVisible(box);
}

void styleToggleBtn(juce::TextButton& btn,
                    const juce::String& text,
                    juce::uint32 onBg = LadderUI::kAmber,
                    juce::uint32 onText = 0xFF090B0F) {
    btn.setButtonText(text);
    btn.setClickingTogglesState(true);
    btn.setColour(juce::TextButton::buttonColourId, juce::Colour(LadderUI::kPanelAlt));
    btn.setColour(juce::TextButton::buttonOnColourId, juce::Colour(onBg));
    btn.setColour(juce::TextButton::textColourOffId, juce::Colour(LadderUI::kTextDim));
    btn.setColour(juce::TextButton::textColourOnId, juce::Colour(onText));
}

void styleActionBtn(juce::TextButton& btn, const juce::String& text = {}, juce::uint32 textCol = LadderUI::kText) {
    if (text.isNotEmpty()) btn.setButtonText(text);
    btn.setClickingTogglesState(false);
    btn.setColour(juce::TextButton::buttonColourId, juce::Colour(LadderUI::kPanelAlt));
    btn.setColour(juce::TextButton::buttonOnColourId, juce::Colour(LadderUI::kBorderHi));
    btn.setColour(juce::TextButton::textColourOffId, juce::Colour(textCol));
    btn.setColour(juce::TextButton::textColourOnId, juce::Colour(textCol));
}

} // namespace

namespace LadderUI {

// ============================================================================
// LadderLookAndFeel
// ============================================================================
LadderLookAndFeel::LadderLookAndFeel() {
    setColour(juce::ResizableWindow::backgroundColourId, juce::Colour(kBg));
    setColour(juce::ComboBox::backgroundColourId, juce::Colour(kPanelAlt));
    setColour(juce::ComboBox::textColourId, juce::Colour(kText));
    setColour(juce::ComboBox::outlineColourId, juce::Colour(kBorderHi));
    setColour(juce::ComboBox::arrowColourId, juce::Colour(kTextDim));

    setColour(juce::PopupMenu::backgroundColourId, juce::Colour(kPanel));
    setColour(juce::PopupMenu::textColourId, juce::Colour(kText));
    setColour(juce::PopupMenu::highlightedBackgroundColourId, juce::Colour(kAmber));
    setColour(juce::PopupMenu::highlightedTextColourId, juce::Colour(0xFF090B0F));

    setColour(juce::Slider::backgroundColourId, juce::Colour(kTrack));
    setColour(juce::Slider::trackColourId, juce::Colour(kAmber));
    setColour(juce::Slider::thumbColourId, juce::Colour(kText));
}

void LadderLookAndFeel::drawButtonBackground(juce::Graphics& g,
                                             juce::Button& button,
                                             const juce::Colour& backgroundColour,
                                             bool shouldDrawButtonAsHighlighted,
                                             bool shouldDrawButtonAsDown) {
    auto bounds = button.getLocalBounds().toFloat().reduced(0.5f);
    auto fill = backgroundColour;
    if (shouldDrawButtonAsDown) fill = fill.brighter(0.14f);
    else if (shouldDrawButtonAsHighlighted) fill = fill.brighter(0.08f);

    g.setColour(fill);
    g.fillRoundedRectangle(bounds, 4.0f);

    const bool isOn = button.getToggleState();
    g.setColour(isOn ? fill.brighter(0.2f) : juce::Colour(kBorderHi));
    g.drawRoundedRectangle(bounds, 4.0f, 1.0f);
}

juce::Font LadderLookAndFeel::getTextButtonFont(juce::TextButton&, int buttonHeight) {
    return makeFont(juce::jlimit(9.0f, 11.5f, static_cast<float>(buttonHeight) * 0.50f), true);
}

void LadderLookAndFeel::drawComboBox(juce::Graphics& g,
                                     int width, int height,
                                     bool /*isButtonDown*/,
                                     int /*buttonX*/, int /*buttonY*/, int /*buttonW*/, int /*buttonH*/,
                                     juce::ComboBox& box) {
    const auto bounds = juce::Rectangle<float>(0.0f, 0.0f, static_cast<float>(width), static_cast<float>(height)).reduced(0.5f);
    g.setColour(box.findColour(juce::ComboBox::backgroundColourId));
    g.fillRoundedRectangle(bounds, 4.0f);
    g.setColour(box.findColour(juce::ComboBox::outlineColourId));
    g.drawRoundedRectangle(bounds, 4.0f, 1.0f);

    const float cx = static_cast<float>(width) - 10.0f;
    const float cy = static_cast<float>(height) * 0.5f;
    juce::Path arrow;
    arrow.startNewSubPath(cx - 3.0f, cy - 1.5f);
    arrow.lineTo(cx, cy + 2.0f);
    arrow.lineTo(cx + 3.0f, cy - 1.5f);
    g.setColour(box.findColour(juce::ComboBox::arrowColourId));
    g.strokePath(arrow, juce::PathStrokeType(1.4f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
}

juce::Font LadderLookAndFeel::getComboBoxFont(juce::ComboBox& box) {
    return makeFont(juce::jlimit(9.5f, 11.5f, static_cast<float>(box.getHeight()) * 0.54f), false);
}

void LadderLookAndFeel::positionComboBoxText(juce::ComboBox& box, juce::Label& label) {
    label.setBounds(5, 0, std::max(4, box.getWidth() - 18), box.getHeight());
    label.setFont(getComboBoxFont(box));
}

void LadderLookAndFeel::drawLinearSlider(juce::Graphics& g,
                                         int x, int y, int width, int height,
                                         float sliderPos, float /*minSliderPos*/, float /*maxSliderPos*/,
                                         juce::Slider::SliderStyle style,
                                         juce::Slider& slider) {
    const auto trackCol = slider.findColour(juce::Slider::backgroundColourId);
    const auto fillCol = slider.findColour(juce::Slider::trackColourId);
    const auto thumbCol = slider.findColour(juce::Slider::thumbColourId);

    if (style == juce::Slider::LinearHorizontal || style == juce::Slider::LinearBar) {
        const float cy = static_cast<float>(y) + static_cast<float>(height) * 0.5f;
        const float th = 4.0f;
        const float left = static_cast<float>(x) + 3.0f;
        const float right = static_cast<float>(x + width) - 3.0f;
        const float clamped = juce::jlimit(left, right, sliderPos);

        g.setColour(trackCol);
        g.fillRoundedRectangle(left, cy - th * 0.5f, std::max(1.0f, right - left), th, 2.0f);
        g.setColour(fillCol);
        g.fillRoundedRectangle(left, cy - th * 0.5f, std::max(0.0f, clamped - left), th, 2.0f);

        g.setColour(thumbCol);
        g.fillEllipse(clamped - 4.5f, cy - 4.5f, 9.0f, 9.0f);
        return;
    }

    // Vertical slider
    const float cx = static_cast<float>(x) + static_cast<float>(width) * 0.5f;
    const float tw = 5.0f;
    const float top = static_cast<float>(y) + 3.0f;
    const float bottom = static_cast<float>(y + height) - 3.0f;
    const float clamped = juce::jlimit(top, bottom, sliderPos);

    g.setColour(trackCol);
    g.fillRoundedRectangle(cx - tw * 0.5f, top, tw, std::max(1.0f, bottom - top), 2.5f);

    if (slider.getMinimum() < 0.0 && slider.getMaximum() > 0.0) {
        const float mid = (top + bottom) * 0.5f;
        const float y0 = std::min(mid, clamped);
        const float y1 = std::max(mid, clamped);
        g.setColour(fillCol);
        g.fillRoundedRectangle(cx - tw * 0.5f, y0, tw, std::max(1.0f, y1 - y0), 2.0f);
    } else {
        g.setColour(fillCol);
        g.fillRoundedRectangle(cx - tw * 0.5f, clamped, tw, std::max(0.0f, bottom - clamped), 2.5f);
    }

    g.setColour(thumbCol);
    g.fillRoundedRectangle(cx - 5.0f, clamped - 2.0f, 10.0f, 4.0f, 2.0f);
}

// ============================================================================
// MidiKnob
// ============================================================================
MidiKnob::MidiKnob(Ladder37AudioProcessor& proc,
                   const juce::String& parameterId,
                   const juce::String& labelText,
                   Unit displayUnit)
    : processor(proc),
      paramId(parameterId),
      title(labelText),
      unit(displayUnit),
      ccParamIndex(Ladder37AudioProcessor::findCcParamIndex(parameterId))
{
    slider.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
    slider.setTextBoxStyle(juce::Slider::NoTextBox, true, 0, 0);
    slider.setMouseDragSensitivity(130);
    slider.setRotaryParameters(juce::MathConstants<float>::pi * 1.25f,
                               juce::MathConstants<float>::pi * 2.75f,
                               true);
    slider.onValueChange = [this] { repaint(); };
    addAndMakeVisible(slider);

    attachment = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(
        processor.apvts, paramId, slider);

    if (auto* p = processor.apvts.getParameter(paramId)) {
        slider.setDoubleClickReturnValue(true, static_cast<double>(p->convertFrom0to1(p->getDefaultValue())));
    }

    if (ccParamIndex >= 0) {
        assignedCc = processor.getAssignedCc(ccParamIndex);
    }
}

juce::String MidiKnob::formatValue(double v) const {
    switch (unit) {
        case Unit::Hz:
            if (v >= 1000.0) return juce::String(v / 1000.0, 2) + "k";
            return juce::String(static_cast<int>(std::lround(v))) + " Hz";
        case Unit::RateHz:
            return juce::String(v, v < 10.0 ? 2 : 1) + " Hz";
        case Unit::Semis: {
            const int s = static_cast<int>(std::lround(v));
            return (s > 0 ? "+" : "") + juce::String(s) + " st";
        }
        case Unit::SignedSemis:
            return (v > 0.05 ? "+" : "") + juce::String(v, 1) + " st";
        case Unit::Cents: {
            const int c = static_cast<int>(std::lround(v));
            return (c > 0 ? "+" : "") + juce::String(c) + " ct";
        }
        case Unit::TimeSec:
            if (v < 0.1) return juce::String(static_cast<int>(std::lround(v * 1000.0))) + " ms";
            return juce::String(v, 2) + " s";
        case Unit::SignedPercent: {
            const int p = static_cast<int>(std::lround(v * 100.0));
            return (p > 0 ? "+" : "") + juce::String(p) + "%";
        }
        case Unit::Plain:
            return juce::String(v, 2);
        case Unit::Percent:
        default:
            return juce::String(static_cast<int>(std::lround(v * 100.0))) + "%";
    }
}

void MidiKnob::refreshState(bool globalLearnMode, int learningIdx, int64_t nowMs) {
    if (ccParamIndex < 0) return;

    const bool newArmed = globalLearnMode;
    const bool newLearning = (learningIdx == ccParamIndex);
    const int newCc = processor.getAssignedCc(ccParamIndex);
    float newAutoNorm = 0.0f;
    const bool newAutoActive = processor.getActiveMidiAutomation(ccParamIndex, newAutoNorm, nowMs);

    const bool blockSlider = newArmed || newLearning;
    if (blockSlider != (learnArmed || learningThis)) {
        slider.setInterceptsMouseClicks(!blockSlider, !blockSlider);
    }

    const bool changed = (newArmed != learnArmed)
        || (newLearning != learningThis)
        || (newCc != assignedCc)
        || (newAutoActive != autoActive)
        || (newAutoActive && std::abs(newAutoNorm - autoNorm) > 0.002f);

    learnArmed = newArmed;
    learningThis = newLearning;
    assignedCc = newCc;
    autoActive = newAutoActive;
    autoNorm = newAutoNorm;

    if (changed) repaint();
}

void MidiKnob::mouseDown(const juce::MouseEvent&) {
    if (ccParamIndex >= 0 && (learnArmed || learningThis) && onLearnSelected) {
        onLearnSelected(ccParamIndex);
    }
}

void MidiKnob::resized() {
    slider.setBounds(getLocalBounds());
}

void MidiKnob::paint(juce::Graphics& g) {
    const auto bounds = getLocalBounds();
    const int w = bounds.getWidth();
    const int h = bounds.getHeight();
    if (w < 20 || h < 36) return;

    // Subtle learn / active automation frame
    if (learningThis) {
        g.setColour(juce::Colour(kAmber).withAlpha(0.18f));
        g.fillRoundedRectangle(bounds.toFloat().reduced(1.0f), 5.0f);
        g.setColour(juce::Colour(kAmber));
        g.drawRoundedRectangle(bounds.toFloat().reduced(1.0f), 5.0f, 1.2f);
    } else if (learnArmed && ccParamIndex >= 0) {
        g.setColour(juce::Colour(kAmber).withAlpha(0.35f));
        g.drawRoundedRectangle(bounds.toFloat().reduced(1.0f), 5.0f, 1.0f);
    } else if (autoActive) {
        g.setColour(juce::Colour(kCyanGlow).withAlpha(0.14f));
        g.fillRoundedRectangle(bounds.toFloat().reduced(1.0f), 5.0f);
    }

    const int titleH = 12;
    const int valH = 12;
    const int ccH = (ccParamIndex >= 0 && h >= 72) ? 11 : 0;
    const int dialAreaH = std::max(22, h - titleH - valH - ccH - 4);
    const float dialSize = static_cast<float>(std::min(w - 10, dialAreaH));
    const float cx = static_cast<float>(w) * 0.5f;
    const float cy = static_cast<float>(titleH) + 2.0f + static_cast<float>(dialAreaH) * 0.5f;
    const float radius = std::max(10.0f, dialSize * 0.5f - 2.0f);

    // Title
    g.setColour(juce::Colour(learningThis ? kAmber : kTextDim));
    g.setFont(makeFont(9.5f, true));
    g.drawText(title, 2, 0, w - 4, titleH, juce::Justification::centred, true);

    const float startAng = juce::MathConstants<float>::pi * 1.25f;
    const float endAng = juce::MathConstants<float>::pi * 2.75f;
    const float norm = static_cast<float>(juce::jlimit(0.0, 1.0, slider.valueToProportionOfLength(slider.getValue())));
    const float angle = startAng + norm * (endAng - startAng);

    // Outer cyan MIDI automation arc when active
    if (autoActive) {
        const float outerR = radius + 2.6f;
        const float autoAng = startAng + juce::jlimit(0.0f, 1.0f, autoNorm) * (endAng - startAng);
        juce::Path autoBg;
        autoBg.addCentredArc(cx, cy, outerR, outerR, 0.0f, startAng, endAng, true);
        g.setColour(juce::Colour(kCyan).withAlpha(0.22f));
        g.strokePath(autoBg, juce::PathStrokeType(2.0f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

        juce::Path autoArc;
        autoArc.addCentredArc(cx, cy, outerR, outerR, 0.0f, startAng, autoAng, true);
        g.setColour(juce::Colour(kCyan));
        g.strokePath(autoArc, juce::PathStrokeType(2.2f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
    }

    // Background track arc
    juce::Path trackArc;
    trackArc.addCentredArc(cx, cy, radius, radius, 0.0f, startAng, endAng, true);
    g.setColour(juce::Colour(kTrack));
    g.strokePath(trackArc, juce::PathStrokeType(2.8f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    // Active value arc (bipolar when range crosses 0)
    juce::Path valueArc;
    if (slider.getMinimum() < 0.0 && slider.getMaximum() > 0.0) {
        const float zeroNorm = static_cast<float>(slider.valueToProportionOfLength(0.0));
        const float zeroAng = startAng + zeroNorm * (endAng - startAng);
        valueArc.addCentredArc(cx, cy, radius, radius, 0.0f, std::min(zeroAng, angle), std::max(zeroAng, angle), true);
    } else {
        valueArc.addCentredArc(cx, cy, radius, radius, 0.0f, startAng, angle, true);
    }
    g.setColour(juce::Colour(autoActive ? kCyan : kAmber));
    g.strokePath(valueArc, juce::PathStrokeType(2.8f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    // Knob cap
    const float capR = std::max(6.0f, radius - 4.2f);
    g.setColour(juce::Colour(0xFF171C26));
    g.fillEllipse(cx - capR, cy - capR, capR * 2.0f, capR * 2.0f);
    g.setColour(juce::Colour(kBorderHi));
    g.drawEllipse(cx - capR, cy - capR, capR * 2.0f, capR * 2.0f, 1.0f);

    // Pointer notch
    const float px0 = cx + std::sin(angle) * (capR * 0.25f);
    const float py0 = cy - std::cos(angle) * (capR * 0.25f);
    const float px1 = cx + std::sin(angle) * (capR * 0.88f);
    const float py1 = cy - std::cos(angle) * (capR * 0.88f);
    g.setColour(juce::Colour(autoActive ? kCyan : kText));
    g.drawLine(px0, py0, px1, py1, 1.8f);

    // Value readout
    const int valY = titleH + dialAreaH + 2;
    g.setColour(juce::Colour(autoActive ? kCyan : kText));
    g.setFont(makeFont(9.5f, false));
    g.drawText(formatValue(slider.getValue()), 2, valY, w - 4, valH, juce::Justification::centred, true);

    // CC tag + tiny linear automation bar
    if (ccH > 0) {
        const int ccY = valY + valH;
        const juce::String ccText = learningThis ? ${cppUtf8('Крутіть CC')}
                                                 : (assignedCc >= 0 ? ("CC " + juce::String(assignedCc)) : juce::String("CC --"));
        g.setColour(juce::Colour(learningThis ? kAmber : (autoActive ? kCyan : kTextMuted)));
        g.setFont(makeFont(8.5f, learningThis || autoActive));
        g.drawText(ccText, 2, ccY - 1, w - 4, ccH - 1, juce::Justification::centred, true);

        if (autoActive) {
            const float barW = static_cast<float>(std::min(44, w - 16));
            const float bx = cx - barW * 0.5f;
            const float by = static_cast<float>(h) - 2.5f;
            g.setColour(juce::Colour(kCyan).withAlpha(0.25f));
            g.fillRect(bx, by, barW, 2.0f);
            g.setColour(juce::Colour(kCyan));
            g.fillRect(bx, by, barW * juce::jlimit(0.0f, 1.0f, autoNorm), 2.0f);
        }
    }
}

// ============================================================================
// OscilloscopeComponent
// ============================================================================
OscilloscopeComponent::OscilloscopeComponent(Ladder37AudioProcessor& proc)
    : processor(proc) {}

void OscilloscopeComponent::refresh(int64_t nowMs) {
    processor.copyScopeSamples(samples.data(), static_cast<int>(samples.size()));
    activeCcCount = processor.countActiveMidiAutomation(nowMs);
    repaint();
}

void OscilloscopeComponent::paint(juce::Graphics& g) {
    const auto r = getLocalBounds().toFloat();
    g.setColour(juce::Colour(kWell));
    g.fillRoundedRectangle(r, 6.0f);
    g.setColour(juce::Colour(kBorder));
    g.drawRoundedRectangle(r.reduced(0.5f), 6.0f, 1.0f);

    const auto inner = r.reduced(6.0f, 5.0f);
    const float midY = inner.getCentreY();

    // Subtle grid
    g.setColour(juce::Colour(kBorder).withAlpha(0.55f));
    g.drawHorizontalLine(static_cast<int>(midY), inner.getX(), inner.getRight());
    for (int i = 1; i < 4; ++i) {
        const float gx = inner.getX() + inner.getWidth() * (static_cast<float>(i) / 4.0f);
        g.drawVerticalLine(static_cast<int>(gx), inner.getY(), inner.getBottom());
    }

    // Rising zero-crossing trigger
    const int n = static_cast<int>(samples.size());
    int trigger = 0;
    const int searchLimit = n / 2;
    for (int i = 1; i < searchLimit; ++i) {
        if (samples[static_cast<size_t>(i - 1)] < 0.0f && samples[static_cast<size_t>(i)] >= 0.0f) {
            trigger = i;
            break;
        }
    }

    const int visible = n - trigger;
    juce::Path trace;
    const float amp = inner.getHeight() * 0.42f;
    for (int i = 0; i < visible; ++i) {
        const float x = inner.getX() + (static_cast<float>(i) / static_cast<float>(std::max(1, visible - 1))) * inner.getWidth();
        const float s = juce::jlimit(-1.0f, 1.0f, samples[static_cast<size_t>(trigger + i)]);
        const float y = midY - s * amp;
        if (i == 0) trace.startNewSubPath(x, y);
        else trace.lineTo(x, y);
    }

    g.setColour(juce::Colour(kAmberGlow));
    g.strokePath(trace, juce::PathStrokeType(4.0f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
    g.setColour(juce::Colour(kAmber));
    g.strokePath(trace, juce::PathStrokeType(1.6f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    g.setColour(juce::Colour(kTextMuted));
    g.setFont(makeFont(9.5f, true));
    g.drawText(${cppUtf8('ОСЦИЛОГРАФ')}, getLocalBounds().reduced(10, 4), juce::Justification::topLeft, false);

    if (activeCcCount > 0) {
        g.setColour(juce::Colour(kCyan));
        g.setFont(makeFont(9.5f, true));
        g.drawText(${cppUtf8('MIDI CC: ')} + juce::String(activeCcCount),
                   getLocalBounds().reduced(10, 4), juce::Justification::topRight, false);
    }
}

// ============================================================================
// FilterResponseComponent
// ============================================================================
FilterResponseComponent::FilterResponseComponent(Ladder37AudioProcessor& proc)
    : processor(proc) {}

void FilterResponseComponent::refresh() {
    auto* cutP = processor.apvts.getRawParameterValue("filter_cutoff");
    auto* resP = processor.apvts.getRawParameterValue("filter_resonance");
    auto* slpP = processor.apvts.getRawParameterValue("filter_slope");
    const float newCut = cutP ? cutP->load(std::memory_order_relaxed) : 1650.0f;
    const float newRes = resP ? resP->load(std::memory_order_relaxed) : 0.32f;
    const bool newSlope = slpP ? (slpP->load(std::memory_order_relaxed) < 0.5f) : false;

    if (std::abs(newCut - cutoffHz) > 0.5f || std::abs(newRes - resonance) > 0.002f || newSlope != slope12) {
        cutoffHz = newCut;
        resonance = newRes;
        slope12 = newSlope;
        repaint();
    }
}

void FilterResponseComponent::paint(juce::Graphics& g) {
    const auto r = getLocalBounds().toFloat();
    g.setColour(juce::Colour(kWell));
    g.fillRoundedRectangle(r, 6.0f);
    g.setColour(juce::Colour(kBorder));
    g.drawRoundedRectangle(r.reduced(0.5f), 6.0f, 1.0f);

    const auto inner = r.reduced(8.0f, 10.0f);
    const float minF = 20.0f;
    const float maxF = 20000.0f;
    const float logSpan = std::log10(maxF / minF);
    auto freqToX = [&](float hz) {
        return inner.getX() + (std::log10(std::max(minF, hz) / minF) / logSpan) * inner.getWidth();
    };
    auto dbToY = [&](float db) {
        const float norm = juce::jlimit(0.0f, 1.0f, (db + 36.0f) / 54.0f);
        return inner.getBottom() - norm * inner.getHeight();
    };

    g.setColour(juce::Colour(kBorder).withAlpha(0.55f));
    g.drawHorizontalLine(static_cast<int>(dbToY(0.0f)), inner.getX(), inner.getRight());
    constexpr float marks[3] = { 100.0f, 1000.0f, 10000.0f };
    for (float m : marks) {
        const float gx = freqToX(m);
        g.drawVerticalLine(static_cast<int>(gx), inner.getY(), inner.getBottom());
    }

    // Ladder magnitude approximation
    const int steps = std::max(48, static_cast<int>(inner.getWidth()) / 2);
    const float k = juce::jlimit(0.0f, 0.99f, resonance) * 3.85f;
    const int poles = slope12 ? 2 : 4;
    juce::Path curve;
    juce::Path fill;

    for (int i = 0; i <= steps; ++i) {
        const float t = static_cast<float>(i) / static_cast<float>(steps);
        const float hz = minF * std::pow(10.0f, t * logSpan);
        const float w = hz / std::max(20.0f, cutoffHz);
        // (1 + jw)^poles -> polar
        const float mag1 = std::sqrt(1.0f + w * w);
        const float ang1 = std::atan(w);
        const float magP = std::pow(mag1, static_cast<float>(poles));
        const float angP = ang1 * static_cast<float>(poles);
        const float re = magP * std::cos(angP) + (slope12 ? k * 0.45f : k);
        const float im = magP * std::sin(angP);
        const float denom = std::max(0.06f, std::sqrt(re * re + im * im));
        const float mag = (1.0f + resonance * 0.45f) / denom;
        const float db = 20.0f * std::log10(std::max(0.001f, mag));
        const float x = inner.getX() + t * inner.getWidth();
        const float y = dbToY(db);
        if (i == 0) {
            curve.startNewSubPath(x, y);
            fill.startNewSubPath(x, inner.getBottom());
            fill.lineTo(x, y);
        } else {
            curve.lineTo(x, y);
            fill.lineTo(x, y);
        }
    }
    fill.lineTo(inner.getRight(), inner.getBottom());
    fill.closeSubPath();

    g.setColour(juce::Colour(kAmber).withAlpha(0.14f));
    g.fillPath(fill);
    g.setColour(juce::Colour(kAmber));
    g.strokePath(curve, juce::PathStrokeType(1.8f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    // Cutoff vertical dashed line
    const float cx = freqToX(cutoffHz);
    const float dashes[2] = { 3.0f, 3.0f };
    g.setColour(juce::Colour(kAmber).withAlpha(0.65f));
    g.drawDashedLine(juce::Line<float>(cx, inner.getY(), cx, inner.getBottom()), dashes, 2, 1.0f);

    g.setColour(juce::Colour(kTextMuted));
    g.setFont(makeFont(9.5f, true));
    g.drawText("ZDF LADDER", getLocalBounds().reduced(10, 4), juce::Justification::topLeft, false);

    const juce::String cutStr = cutoffHz >= 1000.0f
        ? juce::String(cutoffHz / 1000.0f, 2) + " kHz"
        : juce::String(static_cast<int>(std::lround(cutoffHz))) + " Hz";
    g.setColour(juce::Colour(kTextDim));
    g.drawText(cutStr + (slope12 ? "  |  12 dB" : "  |  24 dB"),
               getLocalBounds().reduced(10, 4), juce::Justification::topRight, false);
}

// ============================================================================
// DrumStripComponent
// ============================================================================
DrumStripComponent::DrumStripComponent(Ladder37AudioProcessor& proc)
    : processor(proc)
{
    styleToggleBtn(playBtn, ${cppUtf8('Ударні')}, kAmber, 0xFF090B0F);
    addAndMakeVisible(playBtn);

    juce::StringArray patNames;
    const auto& pats = Ladder37::getDrumPatterns();
    for (int i = 0; i < Ladder37::kNumDrumPatterns; ++i) {
        patNames.add(juce::String::fromUTF8(pats[static_cast<size_t>(i)].name)
                     + " (" + juce::String(static_cast<int>(pats[static_cast<size_t>(i)].bpm)) + ")");
    }
    setupCombo(*this, patternBox, patNames);

    styleToggleBtn(muteKickBtn, "Kick", kRose, kText);
    styleToggleBtn(muteSnareBtn, "Snr", kRose, kText);
    styleToggleBtn(muteHatBtn, "Hat", kRose, kText);
    styleToggleBtn(mutePercBtn, "Prc", kRose, kText);
    addAndMakeVisible(muteKickBtn);
    addAndMakeVisible(muteSnareBtn);
    addAndMakeVisible(muteHatBtn);
    addAndMakeVisible(mutePercBtn);

    auto setupMini = [this](juce::Slider& s) {
        s.setSliderStyle(juce::Slider::LinearHorizontal);
        s.setTextBoxStyle(juce::Slider::NoTextBox, true, 0, 0);
        addAndMakeVisible(s);
    };
    setupMini(volSlider);
    setupMini(toneSlider);
    setupMini(spaceSlider);

    playAtt = std::make_unique<BtnAtt>(processor.apvts, "drum_playing", playBtn);
    patternAtt = std::make_unique<CmbAtt>(processor.apvts, "drum_pattern", patternBox);
    muteKickAtt = std::make_unique<BtnAtt>(processor.apvts, "drum_mute_kick", muteKickBtn);
    muteSnareAtt = std::make_unique<BtnAtt>(processor.apvts, "drum_mute_snare", muteSnareBtn);
    muteHatAtt = std::make_unique<BtnAtt>(processor.apvts, "drum_mute_hat", muteHatBtn);
    mutePercAtt = std::make_unique<BtnAtt>(processor.apvts, "drum_mute_perc", mutePercBtn);
    volAtt = std::make_unique<SldAtt>(processor.apvts, "drum_vol", volSlider);
    toneAtt = std::make_unique<SldAtt>(processor.apvts, "drum_tone", toneSlider);
    spaceAtt = std::make_unique<SldAtt>(processor.apvts, "drum_space", spaceSlider);
}

void DrumStripComponent::refresh() {
    const int st = processor.getCurrentDrumStep();
    const int pat = std::max(0, patternBox.getSelectedId() - 1);
    const bool playing = playBtn.getToggleState();

    if (playing != isPlaying) {
        isPlaying = playing;
        playBtn.setButtonText(playing ? ${cppUtf8('Стоп')} : ${cppUtf8('Ударні')});
    }
    if (st != currentStep || pat != selectedPattern) {
        currentStep = st;
        selectedPattern = pat;
        repaint(stepStripBounds);
    }
}

void DrumStripComponent::resized() {
    auto area = getLocalBounds().reduced(8, 8);
    playBtn.setBounds(area.removeFromLeft(78));
    area.removeFromLeft(6);
    patternBox.setBounds(area.removeFromLeft(190));
    area.removeFromLeft(8);

    muteKickBtn.setBounds(area.removeFromLeft(38));
    area.removeFromLeft(3);
    muteSnareBtn.setBounds(area.removeFromLeft(36));
    area.removeFromLeft(3);
    muteHatBtn.setBounds(area.removeFromLeft(34));
    area.removeFromLeft(3);
    mutePercBtn.setBounds(area.removeFromLeft(34));
    area.removeFromLeft(10);

    auto placeMini = [&](juce::Rectangle<int>& lbl, juce::Slider& s, int lw, int sw) {
        lbl = area.removeFromLeft(lw);
        s.setBounds(area.removeFromLeft(sw));
        area.removeFromLeft(6);
    };
    placeMini(volLabelBounds, volSlider, 34, 72);
    placeMini(toneLabelBounds, toneSlider, 36, 72);
    placeMini(spaceLabelBounds, spaceSlider, 42, 72);

    area.removeFromLeft(4);
    stepStripBounds = area;
}

void DrumStripComponent::paint(juce::Graphics& g) {
    drawPanelCard(g, getLocalBounds());

    g.setColour(juce::Colour(kTextDim));
    g.setFont(makeFont(9.5f, true));
    g.drawText(${cppUtf8('Гучн.')}, volLabelBounds, juce::Justification::centredRight, false);
    g.drawText(${cppUtf8('Темр.')}, toneLabelBounds, juce::Justification::centredRight, false);
    g.drawText(${cppUtf8('Прост.')}, spaceLabelBounds, juce::Justification::centredRight, false);

    if (stepStripBounds.getWidth() < 48) return;

    const auto& pats = Ladder37::getDrumPatterns();
    const auto& pat = pats[static_cast<size_t>(std::clamp(selectedPattern, 0, Ladder37::kNumDrumPatterns - 1))];

    const float gap = 2.0f;
    const float cellW = (static_cast<float>(stepStripBounds.getWidth()) - gap * 15.0f) / 16.0f;
    const float cellH = static_cast<float>(stepStripBounds.getHeight()) - 6.0f;
    const float topY = static_cast<float>(stepStripBounds.getY()) + 3.0f;

    for (int i = 0; i < 16; ++i) {
        const float cx = static_cast<float>(stepStripBounds.getX()) + static_cast<float>(i) * (cellW + gap);
        const bool isActive = (i == currentStep);
        const uint8_t k = pat.kick[static_cast<size_t>(i)];
        const uint8_t s = pat.snare[static_cast<size_t>(i)];
        const uint8_t h = pat.hat[static_cast<size_t>(i)];
        const uint8_t p = pat.perc[static_cast<size_t>(i)];

        juce::Colour col = juce::Colour((i % 4 == 0) ? kBorder : kWell);
        if (isActive) col = juce::Colour(kAmber);
        else if (k > 0) col = juce::Colour(kAmberDim);
        else if (s > 0 || p > 0) col = juce::Colour(0xFF475569);
        else if (h > 0) col = juce::Colour(0xFF2B3242);

        g.setColour(col);
        g.fillRoundedRectangle(cx, topY, std::max(2.0f, cellW), cellH, 2.0f);
    }
}

// ============================================================================
// SynthViewComponent
// ============================================================================
SynthViewComponent::SynthViewComponent(Ladder37AudioProcessor& proc)
    : processor(proc)
{
    using U = MidiKnob::Unit;
    auto mk = [this](const char* id, const juce::String& label, U unit) {
        auto k = std::make_unique<MidiKnob>(processor, id, label, unit);
        addAndMakeVisible(*k);
        return k;
    };

    osc1Tune  = mk("osc1_tune",  ${cppUtf8('Тон')}, U::Semis);
    osc1Fine  = mk("osc1_fine",  ${cppUtf8('Точно')}, U::Cents);
    osc1Pw    = mk("osc1_pw",    "PWM", U::Percent);
    osc1Level = mk("osc1_level", ${cppUtf8('Рівень')}, U::Percent);

    osc2Tune  = mk("osc2_tune",  ${cppUtf8('Тон')}, U::Semis);
    osc2Fine  = mk("osc2_fine",  ${cppUtf8('Точно')}, U::Cents);
    osc2Pw    = mk("osc2_pw",    "PWM", U::Percent);
    osc2Level = mk("osc2_level", ${cppUtf8('Рівень')}, U::Percent);

    osc3Level  = mk("osc3_level",  "OSC 3", U::Percent);
    subLevel   = mk("sub_level",   "Sub", U::Percent);
    noiseLevel = mk("noise_level", ${cppUtf8('Шум')}, U::Percent);

    fltCutoff   = mk("filter_cutoff",    ${cppUtf8('Зріз')}, U::Hz);
    fltRes      = mk("filter_resonance", ${cppUtf8('Резонанс')}, U::Percent);
    fltDrive    = mk("filter_drive",     "Drive", U::Percent);
    fltContour  = mk("filter_contour",   ${cppUtf8('Контур')}, U::SignedPercent);
    fltKeyTrack = mk("filter_keytrack",  ${cppUtf8('Кейтрек')}, U::Percent);
    velFilter   = mk("vel_filter",       ${cppUtf8('Vel->Флт')}, U::Percent);

    fltA = mk("filter_attack",  "A", U::TimeSec);
    fltD = mk("filter_decay",   "D", U::TimeSec);
    fltS = mk("filter_sustain", "S", U::Percent);
    fltR = mk("filter_release", "R", U::TimeSec);

    ampA = mk("amp_attack",  "A", U::TimeSec);
    ampD = mk("amp_decay",   "D", U::TimeSec);
    ampS = mk("amp_sustain", "S", U::Percent);
    ampR = mk("amp_release", "R", U::TimeSec);

    lfoRate   = mk("lfo_rate",   ${cppUtf8('Частота')}, U::RateHz);
    lfoPitch  = mk("lfo_pitch",  ${cppUtf8('-> Тон')}, U::SignedSemis);
    lfoCutoff = mk("lfo_cutoff", ${cppUtf8('-> Зріз')}, U::Percent);
    lfoPw     = mk("lfo_pw",     "-> PWM", U::Percent);

    glideTime    = mk("glide_time",    "Glide", U::TimeSec);
    unisonDetune = mk("unison_detune", ${cppUtf8('Унісон')}, U::Percent);
    masterVol    = mk("master_vol",    ${cppUtf8('Майстер')}, U::Percent);

    mpeSlideCut = mk("mpe_slide_cut", ${cppUtf8('Slide->Зр')}, U::SignedPercent);
    mpePressCut = mk("mpe_press_cut", ${cppUtf8('Press->Зр')}, U::Percent);
    mpePressAmp = mk("mpe_press_amp", ${cppUtf8('Press->Гч')}, U::Percent);
    mpePressLfo = mk("mpe_press_lfo", "Press->LFO", U::Percent);

    allKnobs = {
        osc1Tune.get(), osc1Fine.get(), osc1Pw.get(), osc1Level.get(),
        osc2Tune.get(), osc2Fine.get(), osc2Pw.get(), osc2Level.get(),
        osc3Level.get(), subLevel.get(), noiseLevel.get(),
        fltCutoff.get(), fltRes.get(), fltDrive.get(), fltContour.get(), fltKeyTrack.get(), velFilter.get(),
        fltA.get(), fltD.get(), fltS.get(), fltR.get(),
        ampA.get(), ampD.get(), ampS.get(), ampR.get(),
        lfoRate.get(), lfoPitch.get(), lfoCutoff.get(), lfoPw.get(),
        glideTime.get(), unisonDetune.get(), masterVol.get(),
        mpeSlideCut.get(), mpePressCut.get(), mpePressAmp.get(), mpePressLfo.get()
    };

    const juce::StringArray waves { "Saw", "Tri", "Pulse", "Ramp" };
    const juce::StringArray octs { "-2", "-1", "0", "+1", "+2" };
    const juce::StringArray noises { "White", "Pink" };
    const juce::StringArray slopes { "12 dB", "24 dB" };
    const juce::StringArray lfoWaves { "Sine", "Tri", "Saw", "Square", "S&H" };
    const juce::StringArray modes { "Poly (8)", "Mono", "Legato", "Unison" };
    const juce::StringArray bends { "12 st", "24 st", "48 st" };

    setupCombo(*this, osc1Wave, waves);
    setupCombo(*this, osc1Oct, octs);
    setupCombo(*this, osc2Wave, waves);
    setupCombo(*this, osc2Oct, octs);
    setupCombo(*this, osc3Wave, waves);
    setupCombo(*this, osc3Oct, octs);
    setupCombo(*this, noiseType, noises);
    setupCombo(*this, fltSlope, slopes);
    setupCombo(*this, lfoWave, lfoWaves);
    setupCombo(*this, voiceMode, modes);
    setupCombo(*this, mpeBend, bends);

    styleToggleBtn(mpeEnabledBtn, "MPE", kEmerald, 0xFF06150E);
    addAndMakeVisible(mpeEnabledBtn);

    osc1WaveAtt = std::make_unique<CmbAtt>(processor.apvts, "osc1_wave", osc1Wave);
    osc1OctAtt  = std::make_unique<CmbAtt>(processor.apvts, "osc1_oct", osc1Oct);
    osc2WaveAtt = std::make_unique<CmbAtt>(processor.apvts, "osc2_wave", osc2Wave);
    osc2OctAtt  = std::make_unique<CmbAtt>(processor.apvts, "osc2_oct", osc2Oct);
    osc3WaveAtt = std::make_unique<CmbAtt>(processor.apvts, "osc3_wave", osc3Wave);
    osc3OctAtt  = std::make_unique<CmbAtt>(processor.apvts, "osc3_oct", osc3Oct);
    noiseTypeAtt = std::make_unique<CmbAtt>(processor.apvts, "noise_type", noiseType);
    fltSlopeAtt  = std::make_unique<CmbAtt>(processor.apvts, "filter_slope", fltSlope);
    lfoWaveAtt   = std::make_unique<CmbAtt>(processor.apvts, "lfo_wave", lfoWave);
    voiceModeAtt = std::make_unique<CmbAtt>(processor.apvts, "voice_mode", voiceMode);
    mpeBendAtt   = std::make_unique<CmbAtt>(processor.apvts, "mpe_bend_range", mpeBend);
    mpeEnabledAtt = std::make_unique<BtnAtt>(processor.apvts, "mpe_enabled", mpeEnabledBtn);

    cards[0].title = "OSC 1";
    cards[1].title = "OSC 2";
    cards[2].title = "OSC 3 / SUB";
    cards[3].title = ${cppUtf8('ZDF LADDER ФІЛЬТР')};
    cards[4].title = ${cppUtf8('ОГИНАЮЧА ФІЛЬТРА')};
    cards[5].title = ${cppUtf8('ОГИНАЮЧА ГУЧНОСТІ')};
    cards[6].title = "LFO";
    cards[7].title = ${cppUtf8('ГОЛОСИ ТА ВИХІД')};
    cards[8].title = ${cppUtf8('MPE ЕКСПРЕСІЯ')};
}

void SynthViewComponent::setLearnCallback(std::function<void(int)> cb) {
    for (auto* k : allKnobs) {
        if (k) k->onLearnSelected = cb;
    }
}

void SynthViewComponent::refresh(bool globalLearnMode, int learningIdx, int64_t nowMs) {
    for (auto* k : allKnobs) {
        if (k) k->refreshState(globalLearnMode, learningIdx, nowMs);
    }
}

void SynthViewComponent::paint(juce::Graphics& g) {
    for (const auto& c : cards) {
        drawPanelCard(g, c.bounds, c.title);
    }
}

void SynthViewComponent::resized() {
    auto area = getLocalBounds();
    constexpr int gap = 6;
    const int colW = (area.getWidth() - gap * 2) / 3;

    auto col1 = area.removeFromLeft(colW);
    area.removeFromLeft(gap);
    auto col2 = area.removeFromLeft(colW);
    area.removeFromLeft(gap);
    auto col3 = area;

    auto layoutRow = [](juce::Rectangle<int> row, std::initializer_list<MidiKnob*> knobs) {
        const int count = static_cast<int>(knobs.size());
        if (count <= 0) return;
        const int kw = row.getWidth() / count;
        int idx = 0;
        for (auto* k : knobs) {
            const int x = row.getX() + idx * kw;
            const int w = (idx == count - 1) ? (row.getRight() - x) : kw;
            k->setBounds(x, row.getY(), w, row.getHeight());
            ++idx;
        }
    };

    auto cardBody = [](const juce::Rectangle<int>& c) {
        return c.withTrimmedTop(26).reduced(6, 4);
    };

    // Column 1: OSC 1, OSC 2, OSC 3/Sub/Noise
    const int c1H = (col1.getHeight() - gap * 2) / 3;
    cards[0].bounds = col1.removeFromTop(c1H);
    col1.removeFromTop(gap);
    cards[1].bounds = col1.removeFromTop(c1H);
    col1.removeFromTop(gap);
    cards[2].bounds = col1;

    osc1Oct.setBounds(cards[0].bounds.getRight() - 56, cards[0].bounds.getY() + 3, 50, 18);
    osc1Wave.setBounds(osc1Oct.getX() - 72, cards[0].bounds.getY() + 3, 68, 18);
    layoutRow(cardBody(cards[0].bounds), { osc1Tune.get(), osc1Fine.get(), osc1Pw.get(), osc1Level.get() });

    osc2Oct.setBounds(cards[1].bounds.getRight() - 56, cards[1].bounds.getY() + 3, 50, 18);
    osc2Wave.setBounds(osc2Oct.getX() - 72, cards[1].bounds.getY() + 3, 68, 18);
    layoutRow(cardBody(cards[1].bounds), { osc2Tune.get(), osc2Fine.get(), osc2Pw.get(), osc2Level.get() });

    noiseType.setBounds(cards[2].bounds.getRight() - 62, cards[2].bounds.getY() + 3, 56, 18);
    osc3Oct.setBounds(noiseType.getX() - 50, cards[2].bounds.getY() + 3, 46, 18);
    osc3Wave.setBounds(osc3Oct.getX() - 64, cards[2].bounds.getY() + 3, 60, 18);
    layoutRow(cardBody(cards[2].bounds), { osc3Level.get(), subLevel.get(), noiseLevel.get() });

    // Column 2: ZDF Filter (48%), Filter ADSR (26%), Amp ADSR (26%)
    const int avail2 = col2.getHeight() - gap * 2;
    const int fltH = static_cast<int>(static_cast<float>(avail2) * 0.47f);
    const int envH = (avail2 - fltH) / 2;
    cards[3].bounds = col2.removeFromTop(fltH);
    col2.removeFromTop(gap);
    cards[4].bounds = col2.removeFromTop(envH);
    col2.removeFromTop(gap);
    cards[5].bounds = col2;

    fltSlope.setBounds(cards[3].bounds.getRight() - 72, cards[3].bounds.getY() + 3, 66, 18);
    {
        auto fb = cardBody(cards[3].bounds);
        const int r1H = (fb.getHeight() - 2) / 2;
        layoutRow(fb.removeFromTop(r1H), { fltCutoff.get(), fltRes.get(), fltDrive.get() });
        fb.removeFromTop(2);
        layoutRow(fb, { fltContour.get(), fltKeyTrack.get(), velFilter.get() });
    }
    layoutRow(cardBody(cards[4].bounds), { fltA.get(), fltD.get(), fltS.get(), fltR.get() });
    layoutRow(cardBody(cards[5].bounds), { ampA.get(), ampD.get(), ampS.get(), ampR.get() });

    // Column 3: LFO, Voices, MPE
    const int c3H = (col3.getHeight() - gap * 2) / 3;
    cards[6].bounds = col3.removeFromTop(c3H);
    col3.removeFromTop(gap);
    cards[7].bounds = col3.removeFromTop(c3H);
    col3.removeFromTop(gap);
    cards[8].bounds = col3;

    lfoWave.setBounds(cards[6].bounds.getRight() - 80, cards[6].bounds.getY() + 3, 74, 18);
    layoutRow(cardBody(cards[6].bounds), { lfoRate.get(), lfoPitch.get(), lfoCutoff.get(), lfoPw.get() });

    voiceMode.setBounds(cards[7].bounds.getRight() - 90, cards[7].bounds.getY() + 3, 84, 18);
    layoutRow(cardBody(cards[7].bounds), { glideTime.get(), unisonDetune.get(), masterVol.get() });

    mpeBend.setBounds(cards[8].bounds.getRight() - 66, cards[8].bounds.getY() + 3, 60, 18);
    mpeEnabledBtn.setBounds(mpeBend.getX() - 48, cards[8].bounds.getY() + 3, 44, 18);
    layoutRow(cardBody(cards[8].bounds), { mpeSlideCut.get(), mpePressCut.get(), mpePressAmp.get(), mpePressLfo.get() });
}

// ============================================================================
// SequencerViewComponent
// ============================================================================
SequencerViewComponent::StepColumn::StepColumn(Ladder37AudioProcessor& proc, int stepIndex)
    : processor(proc), index(stepIndex)
{
    styleToggleBtn(gateBtn, juce::String(stepIndex + 1), kAmber, 0xFF090B0F);
    gateBtn.onClick = [this] {
        if (updating) return;
        cached.active = gateBtn.getToggleState();
        processor.setSeqStep(index, cached);
        repaint();
    };
    addAndMakeVisible(gateBtn);

    styleActionBtn(upBtn, "+");
    styleActionBtn(downBtn, "-");
    upBtn.onClick = [this] {
        cached.note = std::clamp(cached.note + 1, 24, 84);
        processor.setSeqStep(index, cached);
        repaint();
    };
    downBtn.onClick = [this] {
        cached.note = std::clamp(cached.note - 1, 24, 84);
        processor.setSeqStep(index, cached);
        repaint();
    };
    addAndMakeVisible(upBtn);
    addAndMakeVisible(downBtn);

    auto setupVert = [this](juce::Slider& s, double lo, double hi, double step, juce::uint32 col) {
        s.setSliderStyle(juce::Slider::LinearVertical);
        s.setTextBoxStyle(juce::Slider::NoTextBox, true, 0, 0);
        s.setRange(lo, hi, step);
        s.setColour(juce::Slider::trackColourId, juce::Colour(col));
        addAndMakeVisible(s);
    };
    setupVert(velSlider, 1.0, 127.0, 1.0, kAmber);
    setupVert(gateSlider, 0.10, 0.98, 0.02, kEmerald);
    setupVert(cutSlider, -0.50, 0.50, 0.02, kCyan);

    velSlider.onValueChange = [this] {
        if (updating) return;
        cached.velocity = static_cast<int>(std::lround(velSlider.getValue()));
        processor.setSeqStep(index, cached);
    };
    gateSlider.onValueChange = [this] {
        if (updating) return;
        cached.gate = static_cast<float>(gateSlider.getValue());
        processor.setSeqStep(index, cached);
    };
    cutSlider.onValueChange = [this] {
        if (updating) return;
        cached.cutoffOffset = static_cast<float>(cutSlider.getValue());
        processor.setSeqStep(index, cached);
    };

    styleToggleBtn(glideBtn, "Gld", kCyan, 0xFF06131C);
    styleToggleBtn(accentBtn, "Acc", kRose, kText);
    glideBtn.onClick = [this] {
        if (updating) return;
        cached.glide = glideBtn.getToggleState();
        processor.setSeqStep(index, cached);
    };
    accentBtn.onClick = [this] {
        if (updating) return;
        cached.accent = accentBtn.getToggleState();
        processor.setSeqStep(index, cached);
    };
    addAndMakeVisible(glideBtn);
    addAndMakeVisible(accentBtn);

    syncFromProcessor(false);
}

void SequencerViewComponent::StepColumn::syncFromProcessor(bool isCurrent) {
    const auto s = processor.getSeqStep(index);
    const bool curChanged = (isCurrent != current);
    const bool noteChanged = (s.note != cached.note) || (s.active != cached.active);
    current = isCurrent;
    cached = s;

    updating = true;
    if (gateBtn.getToggleState() != s.active) gateBtn.setToggleState(s.active, juce::dontSendNotification);
    if (!velSlider.isMouseButtonDown()) velSlider.setValue(s.velocity, juce::dontSendNotification);
    if (!gateSlider.isMouseButtonDown()) gateSlider.setValue(s.gate, juce::dontSendNotification);
    if (!cutSlider.isMouseButtonDown()) cutSlider.setValue(s.cutoffOffset, juce::dontSendNotification);
    if (glideBtn.getToggleState() != s.glide) glideBtn.setToggleState(s.glide, juce::dontSendNotification);
    if (accentBtn.getToggleState() != s.accent) accentBtn.setToggleState(s.accent, juce::dontSendNotification);
    updating = false;

    if (curChanged || noteChanged) repaint();
}

void SequencerViewComponent::StepColumn::resized() {
    auto a = getLocalBounds().reduced(3, 4);
    a.removeFromTop(6); // playhead LED bar
    gateBtn.setBounds(a.removeFromTop(24));
    a.removeFromTop(4);

    upBtn.setBounds(a.removeFromTop(18));
    a.removeFromTop(20); // note name text
    downBtn.setBounds(a.removeFromTop(18));
    a.removeFromTop(6);

    auto bottom = a.removeFromBottom(20);
    a.removeFromBottom(4);
    const int half = (bottom.getWidth() - 2) / 2;
    glideBtn.setBounds(bottom.removeFromLeft(half));
    bottom.removeFromLeft(2);
    accentBtn.setBounds(bottom);

    a.removeFromBottom(12); // V / G / C tiny labels
    const int sw = a.getWidth() / 3;
    velSlider.setBounds(a.removeFromLeft(sw));
    gateSlider.setBounds(a.removeFromLeft(sw));
    cutSlider.setBounds(a);
}

void SequencerViewComponent::StepColumn::paint(juce::Graphics& g) {
    const auto rf = getLocalBounds().toFloat().reduced(0.5f);
    g.setColour(juce::Colour((index % 4 == 0) ? 0xFF12161F : kPanel));
    g.fillRoundedRectangle(rf, 5.0f);
    g.setColour(juce::Colour(current ? kAmber : kBorder));
    g.drawRoundedRectangle(rf, 5.0f, current ? 1.4f : 1.0f);

    // Top playhead LED
    g.setColour(juce::Colour(current ? kAmber : (cached.active ? kAmberDim : kTrack)));
    g.fillRoundedRectangle(4.0f, 3.0f, static_cast<float>(getWidth() - 8), 3.0f, 1.5f);

    // Note readout between + and -
    const int noteY = upBtn.getBottom();
    g.setColour(juce::Colour(cached.active ? kText : kTextMuted));
    g.setFont(makeFont(10.5f, true));
    g.drawText(midiNoteName(cached.note), 2, noteY, getWidth() - 4, 20, juce::Justification::centred, false);

    // Slider axis letters
    const int lblY = velSlider.getBottom();
    g.setFont(makeFont(8.5f, true));
    g.setColour(juce::Colour(kAmber));
    g.drawText("V", velSlider.getX(), lblY, velSlider.getWidth(), 12, juce::Justification::centred, false);
    g.setColour(juce::Colour(kEmerald));
    g.drawText("G", gateSlider.getX(), lblY, gateSlider.getWidth(), 12, juce::Justification::centred, false);
    g.setColour(juce::Colour(kCyan));
    g.drawText("C", cutSlider.getX(), lblY, cutSlider.getWidth(), 12, juce::Justification::centred, false);
}

SequencerViewComponent::SequencerViewComponent(Ladder37AudioProcessor& proc)
    : processor(proc)
{
    styleToggleBtn(playBtn, ${cppUtf8('Старт')}, kAmber, 0xFF090B0F);
    addAndMakeVisible(playBtn);

    auto setupSld = [this](juce::Slider& s) {
        s.setSliderStyle(juce::Slider::LinearHorizontal);
        s.setTextBoxStyle(juce::Slider::TextBoxRight, false, 36, 18);
        s.setColour(juce::Slider::textBoxTextColourId, juce::Colour(kText));
        s.setColour(juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
        addAndMakeVisible(s);
    };
    setupSld(bpmSlider);
    setupSld(swingSlider);

    styleToggleBtn(syncBtn, "DAW Sync", kEmerald, 0xFF06150E);
    addAndMakeVisible(syncBtn);

    setupCombo(*this, divBox, { "1/16", "1/8", "1/8T", "1/32" });
    setupCombo(*this, dirBox, { ${cppUtf8('Вперед')}, ${cppUtf8('Назад')}, ${cppUtf8('Маятник')}, ${cppUtf8('Випадк.')} });

    styleActionBtn(randomBtn, ${cppUtf8('Випадково')});
    styleActionBtn(clearBtn, ${cppUtf8('Очистити')}, kTextDim);
    randomBtn.onClick = [this] { processor.randomizeSequencer(); refresh(); };
    clearBtn.onClick = [this] { processor.clearSequencer(); refresh(); };
    addAndMakeVisible(randomBtn);
    addAndMakeVisible(clearBtn);

    for (int i = 0; i < Ladder37AudioProcessor::kSeqSteps; ++i) {
        columns[static_cast<size_t>(i)] = std::make_unique<StepColumn>(processor, i);
        addAndMakeVisible(*columns[static_cast<size_t>(i)]);
    }

    playAtt = std::make_unique<BtnAtt>(processor.apvts, "seq_playing", playBtn);
    bpmAtt = std::make_unique<SldAtt>(processor.apvts, "seq_bpm", bpmSlider);
    swingAtt = std::make_unique<SldAtt>(processor.apvts, "seq_swing", swingSlider);
    syncAtt = std::make_unique<BtnAtt>(processor.apvts, "seq_sync", syncBtn);
    divAtt = std::make_unique<CmbAtt>(processor.apvts, "seq_div", divBox);
    dirAtt = std::make_unique<CmbAtt>(processor.apvts, "seq_dir", dirBox);
}

void SequencerViewComponent::refresh() {
    const int cur = processor.getCurrentSeqStep();
    const bool playing = playBtn.getToggleState();
    if (playing != lastPlaying) {
        lastPlaying = playing;
        playBtn.setButtonText(playing ? ${cppUtf8('Стоп')} : ${cppUtf8('Старт')});
    }
    for (int i = 0; i < Ladder37AudioProcessor::kSeqSteps; ++i) {
        columns[static_cast<size_t>(i)]->syncFromProcessor(i == cur);
    }
    const float bpm = processor.getEffectiveBpm();
    if (std::abs(bpm - lastEffectiveBpm) > 0.1f || cur != lastCurrentStep) {
        lastEffectiveBpm = bpm;
        lastCurrentStep = cur;
        repaint(liveBpmBounds);
    }
}

void SequencerViewComponent::resized() {
    auto area = getLocalBounds();
    toolbarBounds = area.removeFromTop(40);
    area.removeFromTop(6);

    auto tb = toolbarBounds.reduced(8, 8);
    playBtn.setBounds(tb.removeFromLeft(74));
    tb.removeFromLeft(8);
    bpmLabelBounds = tb.removeFromLeft(30);
    bpmSlider.setBounds(tb.removeFromLeft(126));
    tb.removeFromLeft(8);
    swingLabelBounds = tb.removeFromLeft(38);
    swingSlider.setBounds(tb.removeFromLeft(108));
    tb.removeFromLeft(8);
    syncBtn.setBounds(tb.removeFromLeft(72));
    tb.removeFromLeft(8);
    divBox.setBounds(tb.removeFromLeft(66));
    tb.removeFromLeft(6);
    dirBox.setBounds(tb.removeFromLeft(94));
    tb.removeFromLeft(10);
    randomBtn.setBounds(tb.removeFromLeft(84));
    tb.removeFromLeft(6);
    clearBtn.setBounds(tb.removeFromLeft(76));
    liveBpmBounds = tb;

    constexpr int gap = 3;
    const int totalGap = gap * (Ladder37AudioProcessor::kSeqSteps - 1);
    const int colW = (area.getWidth() - totalGap) / Ladder37AudioProcessor::kSeqSteps;
    for (int i = 0; i < Ladder37AudioProcessor::kSeqSteps; ++i) {
        const int x = area.getX() + i * (colW + gap);
        const int w = (i == Ladder37AudioProcessor::kSeqSteps - 1) ? (area.getRight() - x) : colW;
        columns[static_cast<size_t>(i)]->setBounds(x, area.getY(), w, area.getHeight());
    }
}

void SequencerViewComponent::paint(juce::Graphics& g) {
    drawPanelCard(g, toolbarBounds);
    g.setColour(juce::Colour(kTextDim));
    g.setFont(makeFont(9.5f, true));
    g.drawText("BPM", bpmLabelBounds, juce::Justification::centredRight, false);
    g.drawText("Swing", swingLabelBounds, juce::Justification::centredRight, false);

    if (liveBpmBounds.getWidth() > 40) {
        g.setColour(juce::Colour(kAmber));
        g.setFont(makeFont(10.5f, true));
        g.drawText(juce::String(lastEffectiveBpm, 1) + " BPM", liveBpmBounds, juce::Justification::centredRight, false);
    }
}

} // namespace LadderUI

// ============================================================================
// Ladder37AudioProcessorEditor
// ============================================================================
Ladder37AudioProcessorEditor::Ladder37AudioProcessorEditor(Ladder37AudioProcessor& p)
    : AudioProcessorEditor(&p),
      processor(p),
      oscilloscope(p),
      filterResponse(p),
      drumStrip(p),
      synthView(p),
      seqView(p),
      midiKeyboard(p.keyboardState, juce::MidiKeyboardComponent::horizontalKeyboard)
{
    activeDigitNotes.fill(-1);
    setLookAndFeel(&lnf);
    setWantsKeyboardFocus(true);

    // Header controls
    styleActionBtn(prevPresetBtn, "<");
    styleActionBtn(nextPresetBtn, ">");
    styleActionBtn(initBtn, "Init", LadderUI::kTextDim);
    prevPresetBtn.onClick = [this] {
        const int n = processor.getNumPrograms();
        if (n <= 0) return;
        const int next = (processor.getCurrentProgram() - 1 + n) % n;
        processor.applyPreset(next);
        updatePresetComboFromProcessor();
    };
    nextPresetBtn.onClick = [this] {
        const int n = processor.getNumPrograms();
        if (n <= 0) return;
        const int next = (processor.getCurrentProgram() + 1) % n;
        processor.applyPreset(next);
        updatePresetComboFromProcessor();
    };
    initBtn.onClick = [this] {
        processor.applyInitPatch();
        presetBox.setSelectedId(0, juce::dontSendNotification);
        presetBox.setTextWhenNothingSelected("Init Patch");
        lastPresetIdx = processor.getCurrentProgram();
    };
    addAndMakeVisible(prevPresetBtn);
    addAndMakeVisible(nextPresetBtn);
    addAndMakeVisible(initBtn);

    const int numPresets = processor.getNumPrograms();
    for (int i = 0; i < numPresets; ++i) {
        presetBox.addItem(processor.getProgramName(i), i + 1);
    }
    presetBox.onChange = [this] {
        const int idx = presetBox.getSelectedId() - 1;
        if (idx >= 0 && idx < processor.getNumPrograms() && idx != processor.getCurrentProgram()) {
            processor.applyPreset(idx);
            lastPresetIdx = idx;
        }
    };
    addAndMakeVisible(presetBox);
    updatePresetComboFromProcessor();

    styleToggleBtn(synthTabBtn, ${cppUtf8('Синтезатор')}, LadderUI::kAmber, 0xFF090B0F);
    styleToggleBtn(seqTabBtn, ${cppUtf8('Секвенсор')}, LadderUI::kAmber, 0xFF090B0F);
    synthTabBtn.setClickingTogglesState(false);
    seqTabBtn.setClickingTogglesState(false);
    synthTabBtn.onClick = [this] { setActiveTab(0); };
    seqTabBtn.onClick = [this] { setActiveTab(1); };
    addAndMakeVisible(synthTabBtn);
    addAndMakeVisible(seqTabBtn);

    styleToggleBtn(learnBtn, "MIDI Learn", LadderUI::kCyan, 0xFF06131C);
    learnBtn.onClick = [this] {
        learnMode = learnBtn.getToggleState();
        if (!learnMode) processor.setLearningParam(-1);
        synthView.refresh(learnMode, processor.getLearningParam(), juce::Time::currentTimeMillis());
    };
    addAndMakeVisible(learnBtn);

    styleActionBtn(panicBtn, "Panic", LadderUI::kRose);
    panicBtn.onClick = [this] {
        releaseAllDigitNotes();
        processor.keyboardState.allNotesOff(0);
        processor.requestPanic();
    };
    addAndMakeVisible(panicBtn);

    synthView.setLearnCallback([this](int ccIdx) {
        const int cur = processor.getLearningParam();
        processor.setLearningParam(cur == ccIdx ? -1 : ccIdx);
        synthView.refresh(learnMode, processor.getLearningParam(), juce::Time::currentTimeMillis());
    });

    addAndMakeVisible(oscilloscope);
    addAndMakeVisible(filterResponse);
    addAndMakeVisible(drumStrip);
    addAndMakeVisible(synthView);
    addChildComponent(seqView);

    // Bottom playable keyboard
    styleActionBtn(octUpBtn, "+8");
    styleActionBtn(octDownBtn, "-8");
    octUpBtn.onClick = [this] { shiftOctave(1); };
    octDownBtn.onClick = [this] { shiftOctave(-1); };
    addAndMakeVisible(octUpBtn);
    addAndMakeVisible(octDownBtn);

    midiKeyboard.setAvailableRange(24, 96);
    midiKeyboard.setLowestVisibleKey(baseOctave * 12 + 12);
    midiKeyboard.setKeyWidth(24.0f);
    midiKeyboard.setScrollButtonsVisible(false);
    midiKeyboard.setWantsKeyboardFocus(false);
    midiKeyboard.setColour(juce::MidiKeyboardComponent::whiteNoteColourId, juce::Colour(0xFFE2E8F0));
    midiKeyboard.setColour(juce::MidiKeyboardComponent::blackNoteColourId, juce::Colour(0xFF11151E));
    midiKeyboard.setColour(juce::MidiKeyboardComponent::keySeparatorLineColourId, juce::Colour(0xFF334155));
    midiKeyboard.setColour(juce::MidiKeyboardComponent::keyDownOverlayColourId, juce::Colour(LadderUI::kAmber));
    midiKeyboard.setColour(juce::MidiKeyboardComponent::mouseOverKeyOverlayColourId, juce::Colour(LadderUI::kAmberGlow));
    midiKeyboard.setColour(juce::MidiKeyboardComponent::textLabelColourId, juce::Colour(0xFF475569));
    addAndMakeVisible(midiKeyboard);

    setActiveTab(0);
    setResizable(true, true);
    setResizeLimits(960, 640, 1600, 1040);
    setSize(1140, 740);
    startTimerHz(30);
}

Ladder37AudioProcessorEditor::~Ladder37AudioProcessorEditor() {
    stopTimer();
    releaseAllDigitNotes();
    setLookAndFeel(nullptr);
}

void Ladder37AudioProcessorEditor::setActiveTab(int tabIndex) {
    activeTab = tabIndex;
    synthTabBtn.setToggleState(activeTab == 0, juce::dontSendNotification);
    seqTabBtn.setToggleState(activeTab == 1, juce::dontSendNotification);
    synthView.setVisible(activeTab == 0);
    seqView.setVisible(activeTab == 1);
    if (activeTab == 1) seqView.refresh();
}

void Ladder37AudioProcessorEditor::shiftOctave(int delta) {
    releaseAllDigitNotes();
    baseOctave = std::clamp(baseOctave + delta, 1, 5);
    midiKeyboard.setLowestVisibleKey(baseOctave * 12 + 12);
    repaint(kbdOctLabelBounds);
}

void Ladder37AudioProcessorEditor::releaseAllDigitNotes() {
    for (int& n : activeDigitNotes) {
        if (n >= 0) {
            processor.keyboardState.noteOff(1, n, 0.0f);
            n = -1;
        }
    }
}

void Ladder37AudioProcessorEditor::updatePresetComboFromProcessor() {
    const int cur = processor.getCurrentProgram();
    if (cur != lastPresetIdx && cur >= 0 && cur < processor.getNumPrograms()) {
        lastPresetIdx = cur;
        presetBox.setSelectedId(cur + 1, juce::dontSendNotification);
    }
}

bool Ladder37AudioProcessorEditor::keyPressed(const juce::KeyPress& key) {
    if (isTypingInTextEditor()) return false;
    const int code = key.getKeyCode();
    if (code >= '0' && code <= '9') return true;
    return false;
}

bool Ladder37AudioProcessorEditor::keyStateChanged(bool /*isKeyDown*/) {
    if (isTypingInTextEditor()) {
        releaseAllDigitNotes();
        return false;
    }
    bool handled = false;
    const int rootMidi = (baseOctave + 1) * 12; // C3 = 48
    for (int i = 0; i < 10; ++i) {
        const bool down = juce::KeyPress::isKeyCurrentlyDown(kDigitKeyCodes[i]);
        int& held = activeDigitNotes[static_cast<size_t>(i)];
        if (down && held < 0) {
            const int note = std::clamp(rootMidi + kDigitSemis[i], 0, 127);
            processor.keyboardState.noteOn(1, note, 0.85f);
            held = note;
            handled = true;
        } else if (!down && held >= 0) {
            processor.keyboardState.noteOff(1, held, 0.0f);
            held = -1;
            handled = true;
        }
    }
    return handled;
}

void Ladder37AudioProcessorEditor::timerCallback() {
    const int64_t nowMs = static_cast<int64_t>(juce::Time::currentTimeMillis());
    oscilloscope.refresh(nowMs);
    filterResponse.refresh();
    drumStrip.refresh();

    if (activeTab == 0) {
        synthView.refresh(learnMode, processor.getLearningParam(), nowMs);
    } else {
        seqView.refresh();
    }

    updatePresetComboFromProcessor();
}

void Ladder37AudioProcessorEditor::resized() {
    auto area = getLocalBounds().reduced(10, 8);
    constexpr int gap = 6;

    // 1. Header
    headerBounds = area.removeFromTop(38);
    auto hb = headerBounds.reduced(8, 7);
    brandBounds = hb.removeFromLeft(185);
    hb.removeFromLeft(8);

    prevPresetBtn.setBounds(hb.removeFromLeft(24));
    hb.removeFromLeft(3);
    presetBox.setBounds(hb.removeFromLeft(std::min(250, std::max(160, getWidth() / 4))));
    hb.removeFromLeft(3);
    nextPresetBtn.setBounds(hb.removeFromLeft(24));
    hb.removeFromLeft(4);
    initBtn.setBounds(hb.removeFromLeft(40));

    panicBtn.setBounds(hb.removeFromRight(54));
    hb.removeFromRight(6);
    learnBtn.setBounds(hb.removeFromRight(84));
    hb.removeFromRight(12);
    seqTabBtn.setBounds(hb.removeFromRight(90));
    hb.removeFromRight(4);
    synthTabBtn.setBounds(hb.removeFromRight(94));

    area.removeFromTop(gap);

    // 2. Visualizers
    auto visRow = area.removeFromTop(82);
    const int scopeW = static_cast<int>(static_cast<float>(visRow.getWidth() - gap) * 0.58f);
    oscilloscope.setBounds(visRow.removeFromLeft(scopeW));
    visRow.removeFromLeft(gap);
    filterResponse.setBounds(visRow);

    area.removeFromTop(gap);

    // 3. Drum loop strip
    drumStrip.setBounds(area.removeFromTop(42));
    area.removeFromTop(gap);

    // 5. Bottom keyboard
    auto kbdRow = area.removeFromBottom(82);
    area.removeFromBottom(gap);

    auto octCol = kbdRow.removeFromLeft(38);
    octUpBtn.setBounds(octCol.removeFromTop(24));
    octDownBtn.setBounds(octCol.removeFromBottom(24));
    kbdOctLabelBounds = octCol;
    kbdRow.removeFromLeft(6);
    midiKeyboard.setBounds(kbdRow);

    // 4. Active tab workspace
    synthView.setBounds(area);
    seqView.setBounds(area);
}

void Ladder37AudioProcessorEditor::paint(juce::Graphics& g) {
    g.fillAll(juce::Colour(LadderUI::kBg));
    drawPanelCard(g, headerBounds);

    // Brand mark
    const float dotY = static_cast<float>(brandBounds.getCentreY()) - 4.0f;
    g.setColour(juce::Colour(LadderUI::kAmber));
    g.fillRoundedRectangle(static_cast<float>(brandBounds.getX()), dotY, 8.0f, 8.0f, 2.0f);

    g.setColour(juce::Colour(LadderUI::kText));
    g.setFont(LadderUI::makeFont(13.0f, true));
    g.drawText("LADDER-37 STUDIO", brandBounds.withTrimmedLeft(14).withTrimmedBottom(6),
               juce::Justification::centredLeft, false);

    g.setColour(juce::Colour(LadderUI::kTextMuted));
    g.setFont(LadderUI::makeFont(8.5f, false));
    g.drawText("ZDF LADDER  |  MPE  |  1-0 KEYS", brandBounds.withTrimmedLeft(14).withTrimmedTop(12),
               juce::Justification::centredLeft, false);

    // Octave badge next to keyboard
    g.setColour(juce::Colour(LadderUI::kTextDim));
    g.setFont(LadderUI::makeFont(10.5f, true));
    g.drawText("C" + juce::String(baseOctave), kbdOctLabelBounds, juce::Justification::centred, false);
}
`;
}
