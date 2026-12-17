#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include "MPESynthVoice.h"
#include <array>
#include <atomic>
#include <cstdint>
#include <vector>

struct SequencerStep {
    bool active = false;
    int note = 48;
    int velocity = 100;
    float gate = 0.6f;
    bool glide = false;
    bool accent = false;
    float cutoffOffset = 0.0f;
};

struct FactoryPreset {
    juce::String name;
    int osc1Wave, osc1Oct; float osc1Tune, osc1Fine, osc1Pw, osc1Level;
    int osc2Wave, osc2Oct; float osc2Tune, osc2Fine, osc2Pw, osc2Level;
    int osc3Wave, osc3Oct; float osc3Level, subLevel, noiseLevel; int noiseType;
    float cutoff, resonance, drive, filterContour, filterKeyTrack; int filterSlope;
    float filterAttack, filterDecay, filterSustain, filterRelease;
    float ampAttack, ampDecay, ampSustain, ampRelease;
    int lfoWave; float lfoRate, lfoToPitch, lfoToCutoff, lfoToPw;
    int voiceMode; float glideTime, unisonDetune, velocityToFilter, masterVolume;
    bool mpeEnabled; int mpeBendRange; float mpeSlideCut, mpePressCut, mpePressAmp, mpePressLfo;
    float bpm;
};

class Ladder37AudioProcessor : public juce::AudioProcessor {
public:
    static constexpr int kNumCcParams = 32;
    static constexpr int kScopeSize = 1024;
    static constexpr int kSeqSteps = 16;

    Ladder37AudioProcessor();
    ~Ladder37AudioProcessor() override = default;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;
    bool isBusesLayoutSupported(const BusesLayout& layouts) const override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return "Ladder-37 Studio"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 1.2; }

    int getNumPrograms() override;
    int getCurrentProgram() override { return currentPresetIndex.load(std::memory_order_relaxed); }
    void setCurrentProgram(int index) override;
    const juce::String getProgramName(int index) override;
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock& destData) override;
    void setStateInformation(const void* data, int sizeInBytes) override;

    // Preset & transport helpers called from Editor (message thread)
    void applyPreset(int index);
    void applyInitPatch();
    void requestPanic() noexcept { panicRequested.store(true, std::memory_order_relaxed); }

    // Sequencer access (thread-safe)
    SequencerStep getSeqStep(int index) const;
    void setSeqStep(int index, const SequencerStep& step);
    void randomizeSequencer();
    void clearSequencer();
    int getCurrentSeqStep() const noexcept { return currentSeqStep.load(std::memory_order_relaxed); }
    int getCurrentDrumStep() const noexcept { return currentDrumStep.load(std::memory_order_relaxed); }
    float getEffectiveBpm() const noexcept { return effectiveBpm.load(std::memory_order_relaxed); }

    // MIDI Learn & automation indicator helpers
    static int findCcParamIndex(const juce::String& paramId) noexcept;
    void setLearningParam(int ccParamIndex) noexcept { learningParamIdx.store(ccParamIndex, std::memory_order_relaxed); }
    int getLearningParam() const noexcept { return learningParamIdx.load(std::memory_order_relaxed); }
    int getAssignedCc(int ccParamIndex) const noexcept;
    bool getActiveMidiAutomation(int ccParamIndex, float& outNorm, int64_t nowMs) const noexcept;
    int countActiveMidiAutomation(int64_t nowMs) const noexcept;

    // Live oscilloscope readout
    void copyScopeSamples(float* dest, int count) const noexcept;

    juce::AudioProcessorValueTreeState apvts;
    juce::MidiKeyboardState keyboardState;

    static juce::AudioProcessorValueTreeState::ParameterLayout createParameterLayout();

private:
    struct CachedParams {
        std::atomic<float>* osc1Wave = nullptr;
        std::atomic<float>* osc1Oct = nullptr;
        std::atomic<float>* osc1Tune = nullptr;
        std::atomic<float>* osc1Fine = nullptr;
        std::atomic<float>* osc1Pw = nullptr;
        std::atomic<float>* osc1Level = nullptr;

        std::atomic<float>* osc2Wave = nullptr;
        std::atomic<float>* osc2Oct = nullptr;
        std::atomic<float>* osc2Tune = nullptr;
        std::atomic<float>* osc2Fine = nullptr;
        std::atomic<float>* osc2Pw = nullptr;
        std::atomic<float>* osc2Level = nullptr;

        std::atomic<float>* osc3Wave = nullptr;
        std::atomic<float>* osc3Oct = nullptr;
        std::atomic<float>* osc3Level = nullptr;
        std::atomic<float>* subLevel = nullptr;
        std::atomic<float>* noiseLevel = nullptr;
        std::atomic<float>* noiseType = nullptr;

        std::atomic<float>* cutoff = nullptr;
        std::atomic<float>* resonance = nullptr;
        std::atomic<float>* drive = nullptr;
        std::atomic<float>* filterContour = nullptr;
        std::atomic<float>* filterKeyTrack = nullptr;
        std::atomic<float>* filterSlope = nullptr;

        std::atomic<float>* filterAttack = nullptr;
        std::atomic<float>* filterDecay = nullptr;
        std::atomic<float>* filterSustain = nullptr;
        std::atomic<float>* filterRelease = nullptr;

        std::atomic<float>* ampAttack = nullptr;
        std::atomic<float>* ampDecay = nullptr;
        std::atomic<float>* ampSustain = nullptr;
        std::atomic<float>* ampRelease = nullptr;

        std::atomic<float>* lfoWave = nullptr;
        std::atomic<float>* lfoRate = nullptr;
        std::atomic<float>* lfoToPitch = nullptr;
        std::atomic<float>* lfoToCutoff = nullptr;
        std::atomic<float>* lfoToPw = nullptr;

        std::atomic<float>* voiceMode = nullptr;
        std::atomic<float>* glideTime = nullptr;
        std::atomic<float>* unisonDetune = nullptr;
        std::atomic<float>* velocityToFilter = nullptr;
        std::atomic<float>* masterVolume = nullptr;

        std::atomic<float>* mpeEnabled = nullptr;
        std::atomic<float>* mpeBendRange = nullptr;
        std::atomic<float>* mpeSlideCut = nullptr;
        std::atomic<float>* mpePressCut = nullptr;
        std::atomic<float>* mpePressAmp = nullptr;
        std::atomic<float>* mpePressLfo = nullptr;

        std::atomic<float>* seqPlaying = nullptr;
        std::atomic<float>* seqBpm = nullptr;
        std::atomic<float>* seqSwing = nullptr;
        std::atomic<float>* seqDiv = nullptr;
        std::atomic<float>* seqDir = nullptr;
        std::atomic<float>* seqSync = nullptr;

        std::atomic<float>* drumPlaying = nullptr;
        std::atomic<float>* drumPattern = nullptr;
        std::atomic<float>* drumVol = nullptr;
        std::atomic<float>* drumTone = nullptr;
        std::atomic<float>* drumSpace = nullptr;
        std::atomic<float>* drumMuteKick = nullptr;
        std::atomic<float>* drumMuteSnare = nullptr;
        std::atomic<float>* drumMuteHat = nullptr;
        std::atomic<float>* drumMutePerc = nullptr;
    };

    void readSynthParams(Ladder37::SynthEngineParams& out) const noexcept;
    void readDrumParams(Ladder37::DrumParams& out, float bpm) const noexcept;
    void handleMidiMessage(const juce::MidiMessage& msg, const Ladder37::SynthEngineParams& sp, int64_t nowMs);
    void advanceSequencerSample(const Ladder37::SynthEngineParams& sp, float bpm) noexcept;
    void setParamPlain(const char* id, float plainValue);
    void applyPresetStruct(const FactoryPreset& p);

    CachedParams cp;
    Ladder37::SynthEngineParams engineParams;
    Ladder37::DrumParams drumParams;
    Ladder37::LadderSynthEngine synthEngine;
    Ladder37::DarkDrumEngine drumEngine;

    double currentSampleRate = 48000.0;
    std::vector<FactoryPreset> presets;
    std::atomic<int> currentPresetIndex { 0 };
    std::atomic<bool> panicRequested { false };

    // Sequencer state
    mutable juce::SpinLock seqLock;
    std::array<SequencerStep, kSeqSteps> seqSteps;
    bool seqWasPlaying = false;
    int seqCursor = 0;
    int seqPingDir = 1;
    double seqSamplesUntilStep = 0.0;
    int seqActiveNote = -1;
    double seqSamplesUntilNoteOff = 0.0;
    Ladder37::FastRng seqRng { 0xDEADBEEFu };
    std::atomic<int> currentSeqStep { -1 };
    std::atomic<int> currentDrumStep { -1 };
    std::atomic<float> effectiveBpm { 118.0f };

    // MIDI CC automation & Learn
    std::array<juce::RangedAudioParameter*, kNumCcParams> ccParamPtrs {};
    std::array<std::atomic<int>, kNumCcParams> paramCc {};
    std::array<std::atomic<float>, kNumCcParams> midiAutoNorm {};
    std::array<std::atomic<int64_t>, kNumCcParams> midiAutoTimeMs {};
    std::atomic<int> learningParamIdx { -1 };

    // Oscilloscope ring buffer
    std::array<std::atomic<float>, kScopeSize> scopeRing {};
    std::atomic<int> scopeWritePos { 0 };

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(Ladder37AudioProcessor)
};
