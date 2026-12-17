#pragma once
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
