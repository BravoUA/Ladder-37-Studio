#include "PluginProcessor.h"
#include "PluginEditor.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace {
constexpr const char* kCcParamIds[Ladder37AudioProcessor::kNumCcParams] = {
    "osc1_tune",
    "osc1_fine",
    "osc1_pw",
    "osc1_level",
    "osc2_tune",
    "osc2_fine",
    "osc2_pw",
    "osc2_level",
    "osc3_level",
    "sub_level",
    "noise_level",
    "filter_cutoff",
    "filter_resonance",
    "filter_drive",
    "filter_contour",
    "filter_keytrack",
    "filter_attack",
    "filter_decay",
    "filter_sustain",
    "filter_release",
    "amp_attack",
    "amp_decay",
    "amp_sustain",
    "amp_release",
    "lfo_rate",
    "lfo_pitch",
    "lfo_cutoff",
    "lfo_pw",
    "glide_time",
    "unison_detune",
    "vel_filter",
    "master_vol"
};

constexpr int kDefaultCc[Ladder37AudioProcessor::kNumCcParams] = {
    18, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 74, 71, 25, 26, 27, 28, 29, 30, 31, 73, 75, 76, 72, 3, 1, 9, 12, 5, 13, 85, 7
};
} // namespace

Ladder37AudioProcessor::Ladder37AudioProcessor()
    : AudioProcessor(BusesProperties().withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      apvts(*this, nullptr, "Ladder37State", createParameterLayout())
{
    cp.osc1Wave = apvts.getRawParameterValue("osc1_wave");
    cp.osc1Oct = apvts.getRawParameterValue("osc1_oct");
    cp.osc1Tune = apvts.getRawParameterValue("osc1_tune");
    cp.osc1Fine = apvts.getRawParameterValue("osc1_fine");
    cp.osc1Pw = apvts.getRawParameterValue("osc1_pw");
    cp.osc1Level = apvts.getRawParameterValue("osc1_level");

    cp.osc2Wave = apvts.getRawParameterValue("osc2_wave");
    cp.osc2Oct = apvts.getRawParameterValue("osc2_oct");
    cp.osc2Tune = apvts.getRawParameterValue("osc2_tune");
    cp.osc2Fine = apvts.getRawParameterValue("osc2_fine");
    cp.osc2Pw = apvts.getRawParameterValue("osc2_pw");
    cp.osc2Level = apvts.getRawParameterValue("osc2_level");

    cp.osc3Wave = apvts.getRawParameterValue("osc3_wave");
    cp.osc3Oct = apvts.getRawParameterValue("osc3_oct");
    cp.osc3Level = apvts.getRawParameterValue("osc3_level");
    cp.subLevel = apvts.getRawParameterValue("sub_level");
    cp.noiseLevel = apvts.getRawParameterValue("noise_level");
    cp.noiseType = apvts.getRawParameterValue("noise_type");

    cp.cutoff = apvts.getRawParameterValue("filter_cutoff");
    cp.resonance = apvts.getRawParameterValue("filter_resonance");
    cp.drive = apvts.getRawParameterValue("filter_drive");
    cp.filterContour = apvts.getRawParameterValue("filter_contour");
    cp.filterKeyTrack = apvts.getRawParameterValue("filter_keytrack");
    cp.filterSlope = apvts.getRawParameterValue("filter_slope");

    cp.filterAttack = apvts.getRawParameterValue("filter_attack");
    cp.filterDecay = apvts.getRawParameterValue("filter_decay");
    cp.filterSustain = apvts.getRawParameterValue("filter_sustain");
    cp.filterRelease = apvts.getRawParameterValue("filter_release");

    cp.ampAttack = apvts.getRawParameterValue("amp_attack");
    cp.ampDecay = apvts.getRawParameterValue("amp_decay");
    cp.ampSustain = apvts.getRawParameterValue("amp_sustain");
    cp.ampRelease = apvts.getRawParameterValue("amp_release");

    cp.lfoWave = apvts.getRawParameterValue("lfo_wave");
    cp.lfoRate = apvts.getRawParameterValue("lfo_rate");
    cp.lfoToPitch = apvts.getRawParameterValue("lfo_pitch");
    cp.lfoToCutoff = apvts.getRawParameterValue("lfo_cutoff");
    cp.lfoToPw = apvts.getRawParameterValue("lfo_pw");

    cp.voiceMode = apvts.getRawParameterValue("voice_mode");
    cp.glideTime = apvts.getRawParameterValue("glide_time");
    cp.unisonDetune = apvts.getRawParameterValue("unison_detune");
    cp.velocityToFilter = apvts.getRawParameterValue("vel_filter");
    cp.masterVolume = apvts.getRawParameterValue("master_vol");

    cp.mpeEnabled = apvts.getRawParameterValue("mpe_enabled");
    cp.mpeBendRange = apvts.getRawParameterValue("mpe_bend_range");
    cp.mpeSlideCut = apvts.getRawParameterValue("mpe_slide_cut");
    cp.mpePressCut = apvts.getRawParameterValue("mpe_press_cut");
    cp.mpePressAmp = apvts.getRawParameterValue("mpe_press_amp");
    cp.mpePressLfo = apvts.getRawParameterValue("mpe_press_lfo");

    cp.seqPlaying = apvts.getRawParameterValue("seq_playing");
    cp.seqBpm = apvts.getRawParameterValue("seq_bpm");
    cp.seqSwing = apvts.getRawParameterValue("seq_swing");
    cp.seqDiv = apvts.getRawParameterValue("seq_div");
    cp.seqDir = apvts.getRawParameterValue("seq_dir");
    cp.seqSync = apvts.getRawParameterValue("seq_sync");

    cp.drumPlaying = apvts.getRawParameterValue("drum_playing");
    cp.drumPattern = apvts.getRawParameterValue("drum_pattern");
    cp.drumVol = apvts.getRawParameterValue("drum_vol");
    cp.drumTone = apvts.getRawParameterValue("drum_tone");
    cp.drumSpace = apvts.getRawParameterValue("drum_space");
    cp.drumMuteKick = apvts.getRawParameterValue("drum_mute_kick");
    cp.drumMuteSnare = apvts.getRawParameterValue("drum_mute_snare");
    cp.drumMuteHat = apvts.getRawParameterValue("drum_mute_hat");
    cp.drumMutePerc = apvts.getRawParameterValue("drum_mute_perc");

    for (int i = 0; i < kNumCcParams; ++i) {
        ccParamPtrs[static_cast<size_t>(i)] = apvts.getParameter(kCcParamIds[i]);
        paramCc[static_cast<size_t>(i)].store(kDefaultCc[i], std::memory_order_relaxed);
        midiAutoNorm[static_cast<size_t>(i)].store(0.0f, std::memory_order_relaxed);
        midiAutoTimeMs[static_cast<size_t>(i)].store(0, std::memory_order_relaxed);
    }

    for (auto& s : scopeRing) s.store(0.0f, std::memory_order_relaxed);

    seqSteps = {{
        { true, 36, 112, 0.72f, false, true, 0.15f },
        { true, 36, 85, 0.45f, false, false, -0.05f },
        { true, 48, 105, 0.60f, true, false, 0.10f },
        { true, 36, 90, 0.50f, false, false, 0.00f },
        { true, 43, 115, 0.78f, false, true, 0.22f },
        { false, 43, 80, 0.50f, false, false, 0.00f },
        { true, 46, 98, 0.65f, true, false, 0.08f },
        { true, 48, 108, 0.55f, false, false, 0.12f },
        { true, 36, 116, 0.75f, false, true, 0.20f },
        { true, 39, 88, 0.48f, false, false, -0.08f },
        { true, 43, 94, 0.62f, false, false, 0.05f },
        { false, 48, 80, 0.50f, false, false, 0.00f },
        { true, 46, 110, 0.80f, true, true, 0.25f },
        { true, 43, 92, 0.55f, false, false, 0.02f },
        { true, 41, 96, 0.60f, true, false, 0.10f },
        { true, 39, 104, 0.68f, false, false, 0.05f }
    }};

    presets = {
    {
        juce::String::fromUTF8("Taurus Sub Bass [Bass]"),
        0, 1, 0.0000f, 0.0000f, 0.5000f, 0.9000f,
        0, 1, 0.0000f, -11.0000f, 0.5000f, 0.7800f,
        1, 0, 0.6000f, 0.6500f, 0.0200f, 1,
        420.0000f, 0.2400f, 0.4800f, 0.6800f, 0.3500f, 1,
        0.0050f, 0.3200f, 0.1500f, 0.2000f,
        0.0040f, 0.3500f, 0.8500f, 0.1800f,
        1, 2.8000f, 0.0000f, 0.0000f, 0.0000f,
        1, 0.0350f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        118.0f
    },
    {
        juce::String::fromUTF8("Classic 3-Osc Lead [Lead]"),
        0, 2, 0.0000f, 0.0000f, 0.5000f, 0.8500f,
        0, 2, 0.0000f, 12.0000f, 0.5000f, 0.8200f,
        2, 1, 0.6500f, 0.2000f, 0.0000f, 1,
        2400.0000f, 0.3800f, 0.3200f, 0.4500f, 0.7500f, 1,
        0.0150f, 0.5500f, 0.5200f, 0.4000f,
        0.0100f, 0.2500f, 0.9000f, 0.3500f,
        1, 5.4000f, 0.1400f, 0.0300f, 0.0000f,
        2, 0.0850f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("MPE Expressive Brass Pad [Pad]"),
        0, 2, 0.0000f, -8.0000f, 0.5000f, 0.7500f,
        2, 2, 0.0000f, 9.0000f, 0.3800f, 0.7000f,
        1, 3, 0.3500f, 0.1500f, 0.0600f, 1,
        680.0000f, 0.2800f, 0.2200f, 0.3800f, 0.6000f, 0,
        0.2800f, 1.4000f, 0.4500f, 1.2000f,
        0.2200f, 0.8000f, 0.8200f, 1.1000f,
        1, 1.3000f, 0.0000f, 0.0800f, 0.1800f,
        0, 0.0200f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.8500f, 0.7500f, 0.3500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("Berlin School Pulse [Arp/Seq]"),
        2, 2, 0.0000f, 0.0000f, 0.2800f, 0.9000f,
        0, 1, 0.0000f, 5.0000f, 0.5000f, 0.6500f,
        0, 2, 0.3500f, 0.3500f, 0.0300f, 1,
        520.0000f, 0.5600f, 0.3500f, 0.7400f, 0.5000f, 1,
        0.0020f, 0.2100f, 0.0800f, 0.1500f,
        0.0020f, 0.2400f, 0.2500f, 0.1400f,
        1, 0.4500f, 0.0000f, 0.1200f, 0.2200f,
        1, 0.0250f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        126.0f
    },
    {
        juce::String::fromUTF8("Rubber Ladder Funk [Bass]"),
        0, 1, 0.0000f, 0.0000f, 0.5000f, 0.8800f,
        2, 1, 0.0000f, -4.0000f, 0.2200f, 0.7400f,
        1, 2, 0.2500f, 0.5500f, 0.0000f, 1,
        310.0000f, 0.6200f, 0.4200f, 0.8200f, 0.4000f, 1,
        0.0030f, 0.1900f, 0.0500f, 0.1200f,
        0.0020f, 0.2800f, 0.6500f, 0.1400f,
        1, 2.8000f, 0.0000f, 0.0600f, 0.0000f,
        2, 0.0450f, 0.2500f, 0.7200f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("Sub37 Acid Squelch [Arp/Seq]"),
        0, 1, 0.0000f, 0.0000f, 0.5000f, 0.9500f,
        2, 1, 0.0000f, 7.0000f, 0.5000f, 0.0000f,
        1, 2, 0.0000f, 0.2500f, 0.0000f, 1,
        360.0000f, 0.8400f, 0.7800f, 0.8800f, 0.5500f, 1,
        0.0020f, 0.2600f, 0.0000f, 0.1400f,
        0.0020f, 0.3200f, 0.4000f, 0.1000f,
        1, 2.8000f, 0.0000f, 0.0600f, 0.0000f,
        1, 0.0600f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        134.0f
    },
    {
        juce::String::fromUTF8("Polyphonic Studio Brass [Brass]"),
        0, 2, 0.0000f, -9.0000f, 0.5000f, 0.8500f,
        0, 2, 0.0000f, 9.0000f, 0.5000f, 0.8500f,
        3, 1, 0.3000f, 0.1000f, 0.0200f, 1,
        720.0000f, 0.1800f, 0.2500f, 0.5800f, 0.6500f, 1,
        0.0750f, 0.6500f, 0.4200f, 0.4500f,
        0.0450f, 0.4500f, 0.8800f, 0.4200f,
        1, 4.8000f, 0.0800f, 0.0200f, 0.0000f,
        0, 0.0000f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("Unison Dark Reese [Bass]"),
        0, 1, 0.0000f, -16.0000f, 0.5000f, 0.9000f,
        0, 1, 0.0000f, 16.0000f, 0.5000f, 0.9000f,
        2, 0, 0.5000f, 0.5500f, 0.0400f, 1,
        920.0000f, 0.3400f, 0.6400f, 0.3500f, 0.2500f, 1,
        0.0200f, 0.7000f, 0.4800f, 0.4000f,
        0.0150f, 0.4000f, 0.9200f, 0.3500f,
        1, 0.3500f, 0.0000f, 0.1800f, 0.0000f,
        3, 0.0700f, 0.4800f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("MPE Hollow Glide [Lead]"),
        1, 2, 0.0000f, 0.0000f, 0.5000f, 0.9200f,
        1, 3, 0.0000f, 4.0000f, 0.5000f, 0.3600f,
        0, 2, 0.1800f, 0.0000f, 0.0300f, 1,
        1400.0000f, 0.4200f, 0.1500f, 0.2500f, 0.8500f, 0,
        0.0400f, 0.5000f, 0.6000f, 0.5000f,
        0.0300f, 0.3000f, 0.8800f, 0.5500f,
        1, 2.8000f, 0.0000f, 0.0600f, 0.0000f,
        0, 0.0400f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.7800f, 0.6200f, 0.2500f, 0.4500f,
        0.0f
    },
    {
        juce::String::fromUTF8("Self-Oscillating Sweep [FX]"),
        0, 1, 0.0000f, 0.0000f, 0.5000f, 0.2500f,
        2, 2, 0.0000f, 7.0000f, 0.5000f, 0.1500f,
        1, 2, 0.0000f, 0.0000f, 0.2800f, 0,
        880.0000f, 1.0100f, 0.5500f, 0.8500f, 1.0000f, 1,
        0.4500f, 2.2000f, 0.2500f, 1.6000f,
        0.0500f, 1.5000f, 0.6500f, 1.4000f,
        4, 6.5000f, 0.0000f, 0.4200f, 0.0000f,
        0, 0.0400f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        0.0f
    },
    {
        juce::String::fromUTF8("Night City Midtempo Bass [Bass]"),
        0, 1, 0.0000f, -14.0000f, 0.5000f, 0.9600f,
        2, 1, 0.0000f, 15.0000f, 0.2400f, 0.8800f,
        0, 0, 0.6200f, 0.7000f, 0.0500f, 1,
        540.0000f, 0.4600f, 0.8800f, 0.7600f, 0.3500f, 1,
        0.0020f, 0.2400f, 0.2800f, 0.1600f,
        0.0020f, 0.3200f, 0.8800f, 0.1400f,
        2, 1.6600f, 0.0000f, 0.1400f, 0.1600f,
        3, 0.0450f, 0.5800f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        100.0f
    },
    {
        juce::String::fromUTF8("Dystopian Cyber Lead [Lead]"),
        0, 2, 0.0000f, -10.0000f, 0.5000f, 0.9200f,
        3, 2, 0.0000f, 11.0000f, 0.5000f, 0.8600f,
        2, 1, 0.5200f, 0.2200f, 0.0400f, 1,
        1280.0000f, 0.4800f, 0.7200f, 0.5600f, 0.6500f, 1,
        0.0140f, 0.4200f, 0.4400f, 0.3800f,
        0.0080f, 0.3000f, 0.8600f, 0.3600f,
        1, 5.2000f, 0.1200f, 0.0800f, 0.0000f,
        2, 0.0750f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.8200f, 0.6500f, 0.2500f, 0.3000f,
        118.0f
    }
    };

    readSynthParams(engineParams);
    synthEngine.snapSmoothers(engineParams);
}

juce::AudioProcessorValueTreeState::ParameterLayout Ladder37AudioProcessor::createParameterLayout() {
    std::vector<std::unique_ptr<juce::RangedAudioParameter>> list;
    auto add = [&list](auto ptr) { list.push_back(std::move(ptr)); };

    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc1_tune", 1),
        juce::String::fromUTF8("OSC 1 \xd0\xa1\xd0\xb5\xd0\xbc\xd1\x96\xd1\x82\xd0\xbe\xd0\xbd\xd0\xb8"),
        juce::NormalisableRange<float>(-12.0000f, 12.0000f, 1.0000f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc1_fine", 1),
        juce::String::fromUTF8("OSC 1 \xd0\x9c\xd1\x96\xd0\xba\xd1\x80\xd0\xbe\xd0\xbf\xd1\x96\xd0\xb4\xd1\x81\xd1\x82\xd1\x80."),
        juce::NormalisableRange<float>(-100.0000f, 100.0000f, 1.0000f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc1_pw", 1),
        juce::String::fromUTF8("OSC 1 \xd0\xa8\xd0\xbf\xd0\xb0\xd1\x80\xd1\x83\xd0\xb2\xd0\xb0\xd1\x82\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"),
        juce::NormalisableRange<float>(0.0500f, 0.9500f, 0.0100f, 1.0f),
        0.5000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc1_level", 1),
        juce::String::fromUTF8("OSC 1 \xd0\xa0\xd1\x96\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x8c"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.9000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc2_tune", 1),
        juce::String::fromUTF8("OSC 2 \xd0\xa1\xd0\xb5\xd0\xbc\xd1\x96\xd1\x82\xd0\xbe\xd0\xbd\xd0\xb8"),
        juce::NormalisableRange<float>(-12.0000f, 12.0000f, 1.0000f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc2_fine", 1),
        juce::String::fromUTF8("OSC 2 \xd0\xa0\xd0\xbe\xd0\xb7\xd0\xbb\xd0\xb0\xd0\xb4"),
        juce::NormalisableRange<float>(-100.0000f, 100.0000f, 1.0000f, 1.0f),
        -11.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc2_pw", 1),
        juce::String::fromUTF8("OSC 2 \xd0\xa8\xd0\xbf\xd0\xb0\xd1\x80\xd1\x83\xd0\xb2\xd0\xb0\xd1\x82\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"),
        juce::NormalisableRange<float>(0.0500f, 0.9500f, 0.0100f, 1.0f),
        0.5000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc2_level", 1),
        juce::String::fromUTF8("OSC 2 \xd0\xa0\xd1\x96\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x8c"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.7800f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("osc3_level", 1),
        juce::String::fromUTF8("OSC 3 \xd0\xa0\xd1\x96\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x8c"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.6000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("sub_level", 1),
        juce::String::fromUTF8("\xd0\xa1\xd1\x83\xd0\xb1-\xd0\xbe\xd1\x81\xd1\x86\xd0\xb8\xd0\xbb\xd1\x8f\xd1\x82\xd0\xbe\xd1\x80"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.6500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("noise_level", 1),
        juce::String::fromUTF8("\xd0\x93\xd0\xb5\xd0\xbd\xd0\xb5\xd1\x80\xd0\xb0\xd1\x82\xd0\xbe\xd1\x80 \xd1\x88\xd1\x83\xd0\xbc\xd1\x83"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.0200f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_cutoff", 1),
        juce::String::fromUTF8("\xd0\x97\xd1\x80\xd1\x96\xd0\xb7 \xd1\x84\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80\xd0\xb0 (Cutoff)"),
        juce::NormalisableRange<float>(20.0000f, 18000.0000f, 1.0000f, 0.35f),
        420.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_resonance", 1),
        juce::String::fromUTF8("\xd0\xa0\xd0\xb5\xd0\xb7\xd0\xbe\xd0\xbd\xd0\xb0\xd0\xbd\xd1\x81 (Emphasis)"),
        juce::NormalisableRange<float>(0.0000f, 1.0500f, 0.0100f, 1.0f),
        0.2400f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_drive", 1),
        juce::String::fromUTF8("\xd0\x90\xd0\xbd\xd0\xb0\xd0\xbb\xd0\xbe\xd0\xb3\xd0\xbe\xd0\xb2\xd0\xb8\xd0\xb9 Drive"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.4800f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_contour", 1),
        juce::String::fromUTF8("\xd0\x93\xd0\xbb\xd0\xb8\xd0\xb1\xd0\xb8\xd0\xbd\xd0\xb0 \xd0\xbe\xd0\xb1\xd0\xb2\xd1\x96\xd0\xb4\xd0\xbd\xd0\xbe\xd1\x97"),
        juce::NormalisableRange<float>(-1.0000f, 1.0000f, 0.0100f, 1.0f),
        0.6800f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_keytrack", 1),
        juce::String::fromUTF8("\xd0\xa2\xd1\x80\xd0\xb5\xd0\xba\xd1\x96\xd0\xbd\xd0\xb3 \xd0\xba\xd0\xbb\xd0\xb0\xd0\xb2\xd1\x96\xd0\xb0\xd1\x82\xd1\x83\xd1\x80\xd0\xb8"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.3500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_attack", 1),
        juce::String::fromUTF8("\xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80 Attack"),
        juce::NormalisableRange<float>(0.0010f, 5.0000f, 0.0010f, 0.35f),
        0.0050f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_decay", 1),
        juce::String::fromUTF8("\xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80 Decay"),
        juce::NormalisableRange<float>(0.0050f, 8.0000f, 0.0050f, 0.35f),
        0.3200f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_sustain", 1),
        juce::String::fromUTF8("\xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80 Sustain"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.1500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("filter_release", 1),
        juce::String::fromUTF8("\xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80 Release"),
        juce::NormalisableRange<float>(0.0050f, 8.0000f, 0.0050f, 0.35f),
        0.2000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("amp_attack", 1),
        juce::String::fromUTF8("\xd0\x9f\xd1\x96\xd0\xb4\xd1\x81\xd0\xb8\xd0\xbb. Attack"),
        juce::NormalisableRange<float>(0.0010f, 5.0000f, 0.0010f, 0.35f),
        0.0040f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("amp_decay", 1),
        juce::String::fromUTF8("\xd0\x9f\xd1\x96\xd0\xb4\xd1\x81\xd0\xb8\xd0\xbb. Decay"),
        juce::NormalisableRange<float>(0.0050f, 8.0000f, 0.0050f, 0.35f),
        0.3500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("amp_sustain", 1),
        juce::String::fromUTF8("\xd0\x9f\xd1\x96\xd0\xb4\xd1\x81\xd0\xb8\xd0\xbb. Sustain"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.8500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("amp_release", 1),
        juce::String::fromUTF8("\xd0\x9f\xd1\x96\xd0\xb4\xd1\x81\xd0\xb8\xd0\xbb. Release"),
        juce::NormalisableRange<float>(0.0050f, 8.0000f, 0.0050f, 0.35f),
        0.1800f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("lfo_rate", 1),
        juce::String::fromUTF8("LFO \xd0\xa7\xd0\xb0\xd1\x81\xd1\x82\xd0\xbe\xd1\x82\xd0\xb0"),
        juce::NormalisableRange<float>(0.0500f, 30.0000f, 0.0100f, 0.35f),
        2.8000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("lfo_pitch", 1),
        juce::String::fromUTF8("LFO -> \xd0\x92\xd0\xb8\xd1\x81\xd0\xbe\xd1\x82\xd0\xb0 \xd1\x82\xd0\xbe\xd0\xbd\xd1\x83"),
        juce::NormalisableRange<float>(0.0000f, 12.0000f, 0.0500f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("lfo_cutoff", 1),
        juce::String::fromUTF8("LFO -> \xd0\x97\xd1\x80\xd1\x96\xd0\xb7 \xd1\x84\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80\xd0\xb0"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("lfo_pw", 1),
        juce::String::fromUTF8("LFO -> \xd0\xa8\xd0\xbf\xd0\xb0\xd1\x80\xd1\x83\xd0\xb2\xd0\xb0\xd1\x82\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"),
        juce::NormalisableRange<float>(0.0000f, 0.4500f, 0.0100f, 1.0f),
        0.0000f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("glide_time", 1),
        juce::String::fromUTF8("Portamento / Glide"),
        juce::NormalisableRange<float>(0.0000f, 2.0000f, 0.0050f, 1.0f),
        0.0350f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("unison_detune", 1),
        juce::String::fromUTF8("\xd0\xa3\xd0\xbd\xd1\x96\xd1\x81\xd0\xbe\xd0\xbd \xd1\x80\xd0\xbe\xd0\xb7\xd0\xbb\xd0\xb0\xd0\xb4"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.2500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("vel_filter", 1),
        juce::String::fromUTF8("Velocity -> \xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.4500f));
    add(std::make_unique<juce::AudioParameterFloat>(
        juce::ParameterID("master_vol", 1),
        juce::String::fromUTF8("\xd0\x9c\xd0\xb0\xd0\xb9\xd1\x81\xd1\x82\xd0\xb5\xd1\x80 \xd0\xb3\xd1\x83\xd1\x87\xd0\xbd\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"),
        juce::NormalisableRange<float>(0.0000f, 1.0000f, 0.0100f, 1.0f),
        0.7500f));

    const juce::StringArray waveChoices { "Saw", "Tri", "Pulse", "Ramp" };
    const juce::StringArray octChoices { "-2", "-1", "0", "+1", "+2" };
    const juce::StringArray noiseChoices { "White", "Pink" };
    const juce::StringArray slopeChoices { "12 dB/oct", "24 dB/oct" };
    const juce::StringArray lfoWaveChoices { "Sine", "Tri", "Saw", "Square", "S&H" };
    const juce::StringArray voiceModeChoices { "Poly (8)", "Mono", "Legato", "Unison" };
    const juce::StringArray bendChoices { "12 st", "24 st", "48 st" };
    const juce::StringArray divChoices { "1/16", "1/8", "1/8T", "1/32" };
    const juce::StringArray dirChoices { juce::String::fromUTF8("\xd0\x92\xd0\xbf\xd0\xb5\xd1\x80\xd0\xb5\xd0\xb4"), juce::String::fromUTF8("\xd0\x9d\xd0\xb0\xd0\xb7\xd0\xb0\xd0\xb4"), juce::String::fromUTF8("\xd0\x9c\xd0\xb0\xd1\x8f\xd1\x82\xd0\xbd\xd0\xb8\xd0\xba"), juce::String::fromUTF8("\xd0\x92\xd0\xb8\xd0\xbf\xd0\xb0\xd0\xb4\xd0\xba\xd0\xbe\xd0\xb2\xd0\xb8\xd0\xb9") };
    const juce::StringArray drumChoices { juce::String::fromUTF8("Dark Industrial Halftime"), juce::String::fromUTF8("Midtempo Dark Stomp"), juce::String::fromUTF8("Coldwave / Darkwave"), juce::String::fromUTF8("Warehouse Dark Techno"), juce::String::fromUTF8("Cinematic Dark Noir"), juce::String::fromUTF8("Subterranean Trip-Hop"), juce::String::fromUTF8("Cyberpunk: Night City Midtempo"), juce::String::fromUTF8("Cyberpunk: Darksynth Chase"), juce::String::fromUTF8("Cyberpunk: Megacorp Sub-Break") };

    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc1_wave", 1), juce::String::fromUTF8("OSC 1 \xd0\xa5\xd0\xb2\xd0\xb8\xd0\xbb\xd1\x8f"), waveChoices, 0));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc1_oct", 1), juce::String::fromUTF8("OSC 1 \xd0\x9e\xd0\xba\xd1\x82\xd0\xb0\xd0\xb2\xd0\xb0"), octChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc2_wave", 1), juce::String::fromUTF8("OSC 2 \xd0\xa5\xd0\xb2\xd0\xb8\xd0\xbb\xd1\x8f"), waveChoices, 0));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc2_oct", 1), juce::String::fromUTF8("OSC 2 \xd0\x9e\xd0\xba\xd1\x82\xd0\xb0\xd0\xb2\xd0\xb0"), octChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc3_wave", 1), juce::String::fromUTF8("OSC 3 \xd0\xa5\xd0\xb2\xd0\xb8\xd0\xbb\xd1\x8f"), waveChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("osc3_oct", 1), juce::String::fromUTF8("OSC 3 \xd0\x9e\xd0\xba\xd1\x82\xd0\xb0\xd0\xb2\xd0\xb0"), octChoices, 0));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("noise_type", 1), juce::String::fromUTF8("\xd0\xa2\xd0\xb8\xd0\xbf \xd1\x88\xd1\x83\xd0\xbc\xd1\x83"), noiseChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("filter_slope", 1), juce::String::fromUTF8("\xd0\x9a\xd1\x80\xd1\x83\xd1\x82\xd0\xb8\xd0\xb7\xd0\xbd\xd0\xb0 \xd1\x84\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80\xd0\xb0"), slopeChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("lfo_wave", 1), juce::String::fromUTF8("LFO \xd0\xa5\xd0\xb2\xd0\xb8\xd0\xbb\xd1\x8f"), lfoWaveChoices, 1));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("voice_mode", 1), juce::String::fromUTF8("\xd0\xa0\xd0\xb5\xd0\xb6\xd0\xb8\xd0\xbc \xd0\xb3\xd0\xbe\xd0\xbb\xd0\xbe\xd1\x81\xd1\x96\xd0\xb2"), voiceModeChoices, 1));

    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("mpe_enabled", 1), juce::String::fromUTF8("MPE \xd0\xa3\xd0\xb2\xd1\x96\xd0\xbc\xd0\xba\xd0\xbd\xd0\xb5\xd0\xbd\xd0\xbe"), true));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("mpe_bend_range", 1), juce::String::fromUTF8("MPE Pitch Bend"), bendChoices, 2));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("mpe_slide_cut", 1), juce::String::fromUTF8("MPE Slide -> \xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80"), juce::NormalisableRange<float>(-1.0f, 1.0f, 0.01f), 0.6500f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("mpe_press_cut", 1), juce::String::fromUTF8("MPE Press -> \xd0\xa4\xd1\x96\xd0\xbb\xd1\x8c\xd1\x82\xd1\x80"), juce::NormalisableRange<float>(0.0f, 1.0f, 0.01f), 0.5500f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("mpe_press_amp", 1), juce::String::fromUTF8("MPE Press -> \xd0\x93\xd1\x83\xd1\x87\xd0\xbd\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"), juce::NormalisableRange<float>(0.0f, 1.0f, 0.01f), 0.2500f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("mpe_press_lfo", 1), juce::String::fromUTF8("MPE Press -> LFO"), juce::NormalisableRange<float>(0.0f, 1.0f, 0.01f), 0.3000f));

    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("seq_playing", 1), juce::String::fromUTF8("\xd0\xa1\xd0\xb5\xd0\xba\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x81\xd0\xbe\xd1\x80 \xd0\xa1\xd1\x82\xd0\xb0\xd1\x80\xd1\x82"), false));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("seq_bpm", 1), juce::String::fromUTF8("\xd0\xa2\xd0\xb5\xd0\xbc\xd0\xbf BPM"), juce::NormalisableRange<float>(50.0f, 200.0f, 1.0f), 118.0f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("seq_swing", 1), juce::String::fromUTF8("\xd0\xa1\xd0\xb5\xd0\xba\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x81\xd0\xbe\xd1\x80 Swing"), juce::NormalisableRange<float>(0.0f, 0.55f, 0.01f), 0.08f));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("seq_div", 1), juce::String::fromUTF8("\xd0\xa0\xd0\xbe\xd0\xb7\xd0\xbc\xd1\x96\xd1\x80 \xd0\xba\xd1\x80\xd0\xbe\xd0\xba\xd1\x96\xd0\xb2"), divChoices, 0));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("seq_dir", 1), juce::String::fromUTF8("\xd0\x9d\xd0\xb0\xd0\xbf\xd1\x80\xd1\x8f\xd0\xbc\xd0\xbe\xd0\xba \xd1\x81\xd0\xb5\xd0\xba\xd0\xb2\xd0\xb5\xd0\xbd\xd1\x81\xd0\xbe\xd1\x80\xd0\xb0"), dirChoices, 0));
    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("seq_sync", 1), juce::String::fromUTF8("\xd0\xa1\xd0\xb8\xd0\xbd\xd1\x85\xd1\x80. BPM \xd0\xb7 DAW"), true));

    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("drum_playing", 1), juce::String::fromUTF8("\xd0\xa3\xd0\xb4\xd0\xb0\xd1\x80\xd0\xbd\xd1\x96 \xd0\xa1\xd1\x82\xd0\xb0\xd1\x80\xd1\x82"), false));
    add(std::make_unique<juce::AudioParameterChoice>(juce::ParameterID("drum_pattern", 1), juce::String::fromUTF8("\xd0\xa3\xd0\xb4\xd0\xb0\xd1\x80\xd0\xbd\xd0\xb8\xd0\xb9 \xd0\xbb\xd1\x83\xd0\xbf"), drumChoices, 0));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("drum_vol", 1), juce::String::fromUTF8("\xd0\xa3\xd0\xb4\xd0\xb0\xd1\x80\xd0\xbd\xd1\x96 \xd0\x93\xd1\x83\xd1\x87\xd0\xbd\xd1\x96\xd1\x81\xd1\x82\xd1\x8c"), juce::NormalisableRange<float>(0.0f, 1.0f, 0.01f), 0.72f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("drum_tone", 1), juce::String::fromUTF8("\xd0\xa3\xd0\xb4\xd0\xb0\xd1\x80\xd0\xbd\xd1\x96 \xd0\xa2\xd0\xb5\xd0\xbc\xd1\x80\xd1\x8f\xd0\xb2\xd0\xb0 (Hz)"), juce::NormalisableRange<float>(350.0f, 12000.0f, 10.0f, 0.35f), 3400.0f));
    add(std::make_unique<juce::AudioParameterFloat>(juce::ParameterID("drum_space", 1), juce::String::fromUTF8("\xd0\xa3\xd0\xb4\xd0\xb0\xd1\x80\xd0\xbd\xd1\x96 \xd0\x9f\xd1\x80\xd0\xbe\xd1\x81\xd1\x82\xd1\x96\xd1\x80"), juce::NormalisableRange<float>(0.0f, 1.0f, 0.01f), 0.36f));
    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("drum_mute_kick", 1), juce::String::fromUTF8("\xd0\x9c\xca\xbc\xd1\x8e\xd1\x82 Sub Kick"), false));
    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("drum_mute_snare", 1), juce::String::fromUTF8("\xd0\x9c\xca\xbc\xd1\x8e\xd1\x82 Dark Snare"), false));
    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("drum_mute_hat", 1), juce::String::fromUTF8("\xd0\x9c\xca\xbc\xd1\x8e\xd1\x82 Dust Hat"), false));
    add(std::make_unique<juce::AudioParameterBool>(juce::ParameterID("drum_mute_perc", 1), juce::String::fromUTF8("\xd0\x9c\xca\xbc\xd1\x8e\xd1\x82 Metal Perc"), false));

    return { list.begin(), list.end() };
}

void Ladder37AudioProcessor::prepareToPlay(double sampleRate, int) {
    currentSampleRate = std::max(8000.0, sampleRate);
    synthEngine.prepare(currentSampleRate);
    drumEngine.prepare(currentSampleRate);
    readSynthParams(engineParams);
    synthEngine.snapSmoothers(engineParams);
    seqWasPlaying = false;
    seqActiveNote = -1;
    seqCursor = 0;
    seqPingDir = 1;
    seqSamplesUntilStep = 0.0;
    seqSamplesUntilNoteOff = 0.0;
    currentSeqStep.store(-1, std::memory_order_relaxed);
    currentDrumStep.store(-1, std::memory_order_relaxed);
}

void Ladder37AudioProcessor::releaseResources() {
    synthEngine.panic();
    drumEngine.reset();
}

bool Ladder37AudioProcessor::isBusesLayoutSupported(const BusesLayout& layouts) const {
    return layouts.getMainOutputChannelSet() == juce::AudioChannelSet::stereo();
}

void Ladder37AudioProcessor::readSynthParams(Ladder37::SynthEngineParams& out) const noexcept {
    auto ld = [](const std::atomic<float>* p, float fb = 0.0f) noexcept {
        return p ? p->load(std::memory_order_relaxed) : fb;
    };
    out.osc1Wave = static_cast<int>(std::lround(ld(cp.osc1Wave)));
    out.osc1Octave = static_cast<int>(std::lround(ld(cp.osc1Oct, 2.0f))) - 2;
    out.osc1Tune = ld(cp.osc1Tune);
    out.osc1Fine = ld(cp.osc1Fine);
    out.osc1Pw = ld(cp.osc1Pw, 0.5f);
    out.osc1Level = ld(cp.osc1Level, 0.85f);

    out.osc2Wave = static_cast<int>(std::lround(ld(cp.osc2Wave)));
    out.osc2Octave = static_cast<int>(std::lround(ld(cp.osc2Oct, 2.0f))) - 2;
    out.osc2Tune = ld(cp.osc2Tune);
    out.osc2Fine = ld(cp.osc2Fine);
    out.osc2Pw = ld(cp.osc2Pw, 0.5f);
    out.osc2Level = ld(cp.osc2Level, 0.72f);

    out.osc3Wave = static_cast<int>(std::lround(ld(cp.osc3Wave, 1.0f)));
    out.osc3Octave = static_cast<int>(std::lround(ld(cp.osc3Oct, 1.0f))) - 2;
    out.osc3Level = ld(cp.osc3Level, 0.45f);
    out.subLevel = ld(cp.subLevel, 0.35f);
    out.noiseLevel = ld(cp.noiseLevel, 0.04f);
    out.noisePink = ld(cp.noiseType, 1.0f) >= 0.5f;

    out.cutoff = ld(cp.cutoff, 1650.0f);
    out.resonance = ld(cp.resonance, 0.32f);
    out.drive = ld(cp.drive, 0.25f);
    out.filterContour = ld(cp.filterContour, 0.52f);
    out.filterKeyTrack = ld(cp.filterKeyTrack, 0.5f);
    out.filterSlope12 = ld(cp.filterSlope, 1.0f) < 0.5f;

    out.filterAttack = ld(cp.filterAttack, 0.012f);
    out.filterDecay = ld(cp.filterDecay, 0.48f);
    out.filterSustain = ld(cp.filterSustain, 0.24f);
    out.filterRelease = ld(cp.filterRelease, 0.35f);

    out.ampAttack = ld(cp.ampAttack, 0.008f);
    out.ampDecay = ld(cp.ampDecay, 0.38f);
    out.ampSustain = ld(cp.ampSustain, 0.78f);
    out.ampRelease = ld(cp.ampRelease, 0.28f);

    out.lfoWave = static_cast<int>(std::lround(ld(cp.lfoWave, 1.0f)));
    out.lfoRate = ld(cp.lfoRate, 2.8f);
    out.lfoToPitch = ld(cp.lfoToPitch);
    out.lfoToCutoff = ld(cp.lfoToCutoff, 0.06f);
    out.lfoToPw = ld(cp.lfoToPw);

    out.voiceMode = static_cast<int>(std::lround(ld(cp.voiceMode)));
    out.glideTime = ld(cp.glideTime, 0.04f);
    out.unisonDetune = ld(cp.unisonDetune, 0.25f);
    out.velocityToFilter = ld(cp.velocityToFilter, 0.45f);
    out.masterVolume = ld(cp.masterVolume, 0.75f);

    out.mpeEnabled = ld(cp.mpeEnabled, 1.0f) >= 0.5f;
    const int bendIdx = static_cast<int>(std::lround(ld(cp.mpeBendRange, 2.0f)));
    out.mpePitchBendRange = bendIdx == 0 ? 12.0f : (bendIdx == 1 ? 24.0f : 48.0f);
    out.mpeSlideToCutoff = ld(cp.mpeSlideCut, 0.65f);
    out.mpePressToCutoff = ld(cp.mpePressCut, 0.55f);
    out.mpePressToAmp = ld(cp.mpePressAmp, 0.25f);
    out.mpePressToLfo = ld(cp.mpePressLfo, 0.3f);
}

void Ladder37AudioProcessor::readDrumParams(Ladder37::DrumParams& out, float bpm) const noexcept {
    auto ld = [](const std::atomic<float>* p, float fb = 0.0f) noexcept {
        return p ? p->load(std::memory_order_relaxed) : fb;
    };
    out.playing = ld(cp.drumPlaying) >= 0.5f;
    out.patternIndex = static_cast<int>(std::lround(ld(cp.drumPattern)));
    out.bpm = bpm;
    out.swing = ld(cp.seqSwing, 0.08f);
    out.volume = ld(cp.drumVol, 0.72f);
    out.tone = ld(cp.drumTone, 3400.0f);
    out.space = ld(cp.drumSpace, 0.36f);
    out.muteKick = ld(cp.drumMuteKick) >= 0.5f;
    out.muteSnare = ld(cp.drumMuteSnare) >= 0.5f;
    out.muteHat = ld(cp.drumMuteHat) >= 0.5f;
    out.mutePerc = ld(cp.drumMutePerc) >= 0.5f;
}

void Ladder37AudioProcessor::handleMidiMessage(const juce::MidiMessage& msg, const Ladder37::SynthEngineParams& sp, int64_t nowMs) {
    const int ch = msg.getChannel();
    if (msg.isNoteOn() && msg.getVelocity() > 0) {
        synthEngine.noteOn(sp, msg.getNoteNumber(), static_cast<float>(msg.getVelocity()) / 127.0f, ch);
        return;
    }
    if (msg.isNoteOff() || (msg.isNoteOn() && msg.getVelocity() == 0)) {
        synthEngine.noteOff(sp, msg.getNoteNumber(), ch);
        return;
    }
    if (msg.isPitchWheel()) {
        const float norm = (static_cast<float>(msg.getPitchWheelValue()) - 8192.0f) / 8192.0f;
        synthEngine.setPitchBend(sp, ch, std::clamp(norm, -1.0f, 1.0f));
        return;
    }
    if (msg.isChannelPressure()) {
        synthEngine.setPressure(sp, ch, static_cast<float>(msg.getChannelPressureValue()) / 127.0f);
        return;
    }
    if (msg.isAllNotesOff() || msg.isAllSoundOff()) {
        synthEngine.panic();
        return;
    }
    if (msg.isController()) {
        const int cc = msg.getControllerNumber();
        const float norm = static_cast<float>(msg.getControllerValue()) / 127.0f;

        // MPE Per-Note Slide (CC74 on member channels 2-16)
        if (sp.mpeEnabled && cc == 74 && ch >= 2) {
            synthEngine.setSlide(sp, ch, norm);
            return;
        }

        // MIDI Learn capture
        const int learnIdx = learningParamIdx.load(std::memory_order_relaxed);
        if (learnIdx >= 0 && learnIdx < kNumCcParams) {
            paramCc[static_cast<size_t>(learnIdx)].store(cc, std::memory_order_relaxed);
            learningParamIdx.store(-1, std::memory_order_relaxed);
        }

        for (int i = 0; i < kNumCcParams; ++i) {
            if (paramCc[static_cast<size_t>(i)].load(std::memory_order_relaxed) == cc) {
                if (auto* p = ccParamPtrs[static_cast<size_t>(i)]) {
                    p->setValueNotifyingHost(norm);
                }
                midiAutoNorm[static_cast<size_t>(i)].store(norm, std::memory_order_relaxed);
                midiAutoTimeMs[static_cast<size_t>(i)].store(nowMs, std::memory_order_relaxed);
            }
        }
    }
}

void Ladder37AudioProcessor::advanceSequencerSample(const Ladder37::SynthEngineParams& sp, float bpm) noexcept {
    const bool playing = cp.seqPlaying && cp.seqPlaying->load(std::memory_order_relaxed) >= 0.5f;
    if (!playing) {
        if (seqWasPlaying) {
            seqWasPlaying = false;
            if (seqActiveNote >= 0) {
                synthEngine.noteOff(sp, seqActiveNote, 1);
                seqActiveNote = -1;
            }
            seqCursor = 0;
            seqPingDir = 1;
            currentSeqStep.store(-1, std::memory_order_relaxed);
        }
        return;
    }

    if (!seqWasPlaying) {
        seqWasPlaying = true;
        seqCursor = 0;
        seqPingDir = 1;
        seqSamplesUntilStep = 0.0;
        seqSamplesUntilNoteOff = 0.0;
        seqActiveNote = -1;
    }

    if (seqActiveNote >= 0) {
        seqSamplesUntilNoteOff -= 1.0;
        if (seqSamplesUntilNoteOff <= 0.0) {
            synthEngine.noteOff(sp, seqActiveNote, 1);
            seqActiveNote = -1;
        }
    }

    if (seqSamplesUntilStep <= 0.0) {
        const int idx = std::clamp(seqCursor, 0, kSeqSteps - 1);
        SequencerStep step;
        {
            const juce::SpinLock::ScopedTryLockType lock(seqLock);
            if (lock.isLocked()) step = seqSteps[static_cast<size_t>(idx)];
        }

        const int divIdx = cp.seqDiv ? static_cast<int>(std::lround(cp.seqDiv->load(std::memory_order_relaxed))) : 0;
        double beatsPerStep = 0.25;
        if (divIdx == 1) beatsPerStep = 0.5;
        else if (divIdx == 2) beatsPerStep = 1.0 / 3.0;
        else if (divIdx == 3) beatsPerStep = 0.125;

        const double stepSamples = (60.0 / std::max(40.0, static_cast<double>(bpm))) * beatsPerStep * currentSampleRate;
        const float swing = cp.seqSwing ? cp.seqSwing->load(std::memory_order_relaxed) : 0.08f;
        const bool isOdd = (idx & 1) == 1;
        const double swingShift = stepSamples * static_cast<double>(swing) * 0.45;
        const double dur = std::max(64.0, stepSamples + (isOdd ? -swingShift : swingShift));

        if (step.active) {
            const float vel = std::min(127.0f, static_cast<float>(step.velocity) * (step.accent ? 1.18f : 1.0f)) / 127.0f;
            if (!step.glide && seqActiveNote >= 0) {
                synthEngine.noteOff(sp, seqActiveNote, 1);
                seqActiveNote = -1;
            }
            const int prevNote = seqActiveNote;
            synthEngine.noteOn(sp, step.note, vel, 1, step.cutoffOffset);
            if (step.glide && prevNote >= 0 && prevNote != step.note) {
                synthEngine.noteOff(sp, prevNote, 1);
            }
            seqActiveNote = step.note;
            seqSamplesUntilNoteOff = dur * (step.glide ? 1.08 : static_cast<double>(std::clamp(step.gate, 0.1f, 0.98f)));
        }

        currentSeqStep.store(idx, std::memory_order_relaxed);

        const int dirIdx = cp.seqDir ? static_cast<int>(std::lround(cp.seqDir->load(std::memory_order_relaxed))) : 0;
        if (dirIdx == 1) {
            seqCursor = (idx - 1 + kSeqSteps) % kSeqSteps;
        } else if (dirIdx == 2) {
            int next = idx + seqPingDir;
            if (next >= kSeqSteps) { seqPingDir = -1; next = kSeqSteps - 2; }
            else if (next < 0) { seqPingDir = 1; next = 1; }
            seqCursor = next;
        } else if (dirIdx == 3) {
            seqCursor = static_cast<int>(seqRng.nextUnipolar() * static_cast<float>(kSeqSteps)) % kSeqSteps;
        } else {
            seqCursor = (idx + 1) % kSeqSteps;
        }

        seqSamplesUntilStep += dur;
    }

    seqSamplesUntilStep -= 1.0;
}

void Ladder37AudioProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages) {
    juce::ScopedNoDenormals noDenormals;
    const int numSamples = buffer.getNumSamples();
    if (numSamples <= 0) return;

    buffer.clear();
    keyboardState.processNextMidiBuffer(midiMessages, 0, numSamples, true);

    if (panicRequested.exchange(false, std::memory_order_relaxed)) {
        synthEngine.panic();
        seqActiveNote = -1;
    }

    readSynthParams(engineParams);

    float bpm = cp.seqBpm ? cp.seqBpm->load(std::memory_order_relaxed) : 118.0f;
    const bool syncToHost = cp.seqSync && cp.seqSync->load(std::memory_order_relaxed) >= 0.5f;
    if (syncToHost) {
        if (auto* ph = getPlayHead()) {
            if (auto pos = ph->getPosition()) {
                if (auto hostBpm = pos->getBpm()) {
                    if (*hostBpm >= 40.0 && *hostBpm <= 240.0) {
                        bpm = static_cast<float>(*hostBpm);
                    }
                }
            }
        }
    }
    effectiveBpm.store(bpm, std::memory_order_relaxed);
    readDrumParams(drumParams, bpm);

    const int64_t nowMs = juce::Time::currentTimeMillis();
    auto midiIt = midiMessages.cbegin();
    const auto midiEnd = midiMessages.cend();

    float* left = buffer.getWritePointer(0);
    float* right = buffer.getNumChannels() > 1 ? buffer.getWritePointer(1) : left;
    int writePos = scopeWritePos.load(std::memory_order_relaxed);

    for (int i = 0; i < numSamples; ++i) {
        while (midiIt != midiEnd && (*midiIt).samplePosition <= i) {
            handleMidiMessage((*midiIt).getMessage(), engineParams, nowMs);
            ++midiIt;
        }
        advanceSequencerSample(engineParams, bpm);

        float sL = 0.0f, sR = 0.0f;
        synthEngine.processSample(engineParams, sL, sR);

        float dL = 0.0f, dR = 0.0f;
        drumEngine.processSample(drumParams, dL, dR);

        const float mixL = Ladder37::fastTanh(sL + dL);
        const float mixR = Ladder37::fastTanh(sR + dR);
        left[i] = mixL;
        if (right != left) right[i] = mixR;

        scopeRing[static_cast<size_t>(writePos)].store((mixL + mixR) * 0.5f, std::memory_order_relaxed);
        writePos = (writePos + 1) & (kScopeSize - 1);
    }

    while (midiIt != midiEnd) {
        handleMidiMessage((*midiIt).getMessage(), engineParams, nowMs);
        ++midiIt;
    }

    scopeWritePos.store(writePos, std::memory_order_relaxed);
    currentDrumStep.store(drumEngine.getCurrentStep(), std::memory_order_relaxed);
    midiMessages.clear();
}

int Ladder37AudioProcessor::getNumPrograms() {
    return static_cast<int>(std::max<size_t>(1, presets.size()));
}

void Ladder37AudioProcessor::setCurrentProgram(int index) {
    applyPreset(index);
}

const juce::String Ladder37AudioProcessor::getProgramName(int index) {
    if (index >= 0 && index < static_cast<int>(presets.size())) {
        return presets[static_cast<size_t>(index)].name;
    }
    return "Default";
}

void Ladder37AudioProcessor::setParamPlain(const char* id, float plainValue) {
    if (auto* p = apvts.getParameter(id)) {
        p->setValueNotifyingHost(p->convertTo0to1(plainValue));
    }
}

void Ladder37AudioProcessor::applyPresetStruct(const FactoryPreset& p) {
    setParamPlain("osc1_wave", static_cast<float>(p.osc1Wave));
    setParamPlain("osc1_oct", static_cast<float>(p.osc1Oct));
    setParamPlain("osc1_tune", p.osc1Tune);
    setParamPlain("osc1_fine", p.osc1Fine);
    setParamPlain("osc1_pw", p.osc1Pw);
    setParamPlain("osc1_level", p.osc1Level);

    setParamPlain("osc2_wave", static_cast<float>(p.osc2Wave));
    setParamPlain("osc2_oct", static_cast<float>(p.osc2Oct));
    setParamPlain("osc2_tune", p.osc2Tune);
    setParamPlain("osc2_fine", p.osc2Fine);
    setParamPlain("osc2_pw", p.osc2Pw);
    setParamPlain("osc2_level", p.osc2Level);

    setParamPlain("osc3_wave", static_cast<float>(p.osc3Wave));
    setParamPlain("osc3_oct", static_cast<float>(p.osc3Oct));
    setParamPlain("osc3_level", p.osc3Level);
    setParamPlain("sub_level", p.subLevel);
    setParamPlain("noise_level", p.noiseLevel);
    setParamPlain("noise_type", static_cast<float>(p.noiseType));

    setParamPlain("filter_cutoff", p.cutoff);
    setParamPlain("filter_resonance", p.resonance);
    setParamPlain("filter_drive", p.drive);
    setParamPlain("filter_contour", p.filterContour);
    setParamPlain("filter_keytrack", p.filterKeyTrack);
    setParamPlain("filter_slope", static_cast<float>(p.filterSlope));

    setParamPlain("filter_attack", p.filterAttack);
    setParamPlain("filter_decay", p.filterDecay);
    setParamPlain("filter_sustain", p.filterSustain);
    setParamPlain("filter_release", p.filterRelease);

    setParamPlain("amp_attack", p.ampAttack);
    setParamPlain("amp_decay", p.ampDecay);
    setParamPlain("amp_sustain", p.ampSustain);
    setParamPlain("amp_release", p.ampRelease);

    setParamPlain("lfo_wave", static_cast<float>(p.lfoWave));
    setParamPlain("lfo_rate", p.lfoRate);
    setParamPlain("lfo_pitch", p.lfoToPitch);
    setParamPlain("lfo_cutoff", p.lfoToCutoff);
    setParamPlain("lfo_pw", p.lfoToPw);

    setParamPlain("voice_mode", static_cast<float>(p.voiceMode));
    setParamPlain("glide_time", p.glideTime);
    setParamPlain("unison_detune", p.unisonDetune);
    setParamPlain("vel_filter", p.velocityToFilter);
    setParamPlain("master_vol", p.masterVolume);

    setParamPlain("mpe_enabled", p.mpeEnabled ? 1.0f : 0.0f);
    setParamPlain("mpe_bend_range", static_cast<float>(p.mpeBendRange));
    setParamPlain("mpe_slide_cut", p.mpeSlideCut);
    setParamPlain("mpe_press_cut", p.mpePressCut);
    setParamPlain("mpe_press_amp", p.mpePressAmp);
    setParamPlain("mpe_press_lfo", p.mpePressLfo);

    if (p.bpm >= 50.0f && p.bpm <= 200.0f) {
        setParamPlain("seq_bpm", p.bpm);
    }
}

void Ladder37AudioProcessor::applyPreset(int index) {
    if (index < 0 || index >= static_cast<int>(presets.size())) return;
    currentPresetIndex.store(index, std::memory_order_relaxed);
    applyPresetStruct(presets[static_cast<size_t>(index)]);
}

void Ladder37AudioProcessor::applyInitPatch() {
    static const FactoryPreset kInit =
    {
        juce::String::fromUTF8("Init Patch [Lead]"),
        0, 2, 0.0000f, 0.0000f, 0.5000f, 0.8500f,
        0, 2, 0.0000f, 7.0000f, 0.5000f, 0.7200f,
        1, 1, 0.4500f, 0.3500f, 0.0400f, 1,
        1650.0000f, 0.3200f, 0.2500f, 0.5200f, 0.5000f, 1,
        0.0120f, 0.4800f, 0.2400f, 0.3500f,
        0.0080f, 0.3800f, 0.7800f, 0.2800f,
        1, 2.8000f, 0.0000f, 0.0600f, 0.0000f,
        0, 0.0400f, 0.2500f, 0.4500f, 0.7500f,
        true, 2, 0.6500f, 0.5500f, 0.2500f, 0.3000f,
        118.0f
    };
    applyPresetStruct(kInit);
}

SequencerStep Ladder37AudioProcessor::getSeqStep(int index) const {
    const int idx = std::clamp(index, 0, kSeqSteps - 1);
    const juce::SpinLock::ScopedLockType lock(seqLock);
    return seqSteps[static_cast<size_t>(idx)];
}

void Ladder37AudioProcessor::setSeqStep(int index, const SequencerStep& step) {
    const int idx = std::clamp(index, 0, kSeqSteps - 1);
    const juce::SpinLock::ScopedLockType lock(seqLock);
    seqSteps[static_cast<size_t>(idx)] = step;
}

void Ladder37AudioProcessor::randomizeSequencer() {
    constexpr int kMinor[] = { 36, 38, 39, 41, 43, 44, 46, 48, 51, 55 };
    juce::Random r;
    const juce::SpinLock::ScopedLockType lock(seqLock);
    for (int i = 0; i < kSeqSteps; ++i) {
        SequencerStep s;
        s.active = (i % 4 == 0) || (r.nextFloat() > 0.25f);
        s.note = kMinor[r.nextInt(10)];
        s.velocity = 80 + r.nextInt(45);
        s.gate = 0.35f + r.nextFloat() * 0.55f;
        s.glide = r.nextFloat() > 0.72f;
        s.accent = (i % 4 == 0) || (r.nextFloat() > 0.78f);
        s.cutoffOffset = (r.nextFloat() - 0.5f) * 0.6f;
        seqSteps[static_cast<size_t>(i)] = s;
    }
}

void Ladder37AudioProcessor::clearSequencer() {
    const juce::SpinLock::ScopedLockType lock(seqLock);
    for (auto& s : seqSteps) {
        s.active = false;
        s.glide = false;
        s.accent = false;
        s.cutoffOffset = 0.0f;
    }
}

int Ladder37AudioProcessor::findCcParamIndex(const juce::String& paramId) noexcept {
    for (int i = 0; i < kNumCcParams; ++i) {
        if (paramId == kCcParamIds[i]) return i;
    }
    return -1;
}

int Ladder37AudioProcessor::getAssignedCc(int ccParamIndex) const noexcept {
    if (ccParamIndex < 0 || ccParamIndex >= kNumCcParams) return -1;
    return paramCc[static_cast<size_t>(ccParamIndex)].load(std::memory_order_relaxed);
}

bool Ladder37AudioProcessor::getActiveMidiAutomation(int ccParamIndex, float& outNorm, int64_t nowMs) const noexcept {
    if (ccParamIndex < 0 || ccParamIndex >= kNumCcParams) return false;
    const int64_t last = midiAutoTimeMs[static_cast<size_t>(ccParamIndex)].load(std::memory_order_relaxed);
    if (last <= 0 || (nowMs - last) > 2200) return false;
    outNorm = midiAutoNorm[static_cast<size_t>(ccParamIndex)].load(std::memory_order_relaxed);
    return true;
}

int Ladder37AudioProcessor::countActiveMidiAutomation(int64_t nowMs) const noexcept {
    int count = 0;
    for (int i = 0; i < kNumCcParams; ++i) {
        const int64_t last = midiAutoTimeMs[static_cast<size_t>(i)].load(std::memory_order_relaxed);
        if (last > 0 && (nowMs - last) <= 2200) ++count;
    }
    return count;
}

void Ladder37AudioProcessor::copyScopeSamples(float* dest, int count) const noexcept {
    const int n = std::clamp(count, 0, kScopeSize);
    const int wp = scopeWritePos.load(std::memory_order_relaxed);
    const int start = (wp - n + kScopeSize) & (kScopeSize - 1);
    for (int i = 0; i < n; ++i) {
        dest[i] = scopeRing[static_cast<size_t>((start + i) & (kScopeSize - 1))].load(std::memory_order_relaxed);
    }
}

void Ladder37AudioProcessor::getStateInformation(juce::MemoryBlock& destData) {
    auto state = apvts.copyState();
    std::unique_ptr<juce::XmlElement> xml(state.createXml());
    if (!xml) return;

    auto* seqXml = xml->createNewChildElement("SEQUENCER");
    {
        const juce::SpinLock::ScopedLockType lock(seqLock);
        for (int i = 0; i < kSeqSteps; ++i) {
            const auto& s = seqSteps[static_cast<size_t>(i)];
            auto* st = seqXml->createNewChildElement("STEP");
            st->setAttribute("i", i);
            st->setAttribute("a", s.active ? 1 : 0);
            st->setAttribute("n", s.note);
            st->setAttribute("v", s.velocity);
            st->setAttribute("g", static_cast<double>(s.gate));
            st->setAttribute("gl", s.glide ? 1 : 0);
            st->setAttribute("ac", s.accent ? 1 : 0);
            st->setAttribute("c", static_cast<double>(s.cutoffOffset));
        }
    }

    auto* ccXml = xml->createNewChildElement("MIDICC");
    for (int i = 0; i < kNumCcParams; ++i) {
        auto* m = ccXml->createNewChildElement("MAP");
        m->setAttribute("i", i);
        m->setAttribute("cc", paramCc[static_cast<size_t>(i)].load(std::memory_order_relaxed));
    }

    xml->setAttribute("presetIndex", currentPresetIndex.load(std::memory_order_relaxed));
    copyXmlToBinary(*xml, destData);
}

void Ladder37AudioProcessor::setStateInformation(const void* data, int sizeInBytes) {
    std::unique_ptr<juce::XmlElement> xmlState(getXmlFromBinary(data, sizeInBytes));
    if (!xmlState && data != nullptr && sizeInBytes > 0) {
        xmlState = juce::parseXML(juce::String::fromUTF8(static_cast<const char*>(data), sizeInBytes));
    }
    if (!xmlState || !xmlState->hasTagName(apvts.state.getType())) return;

    if (auto* seqXml = xmlState->getChildByName("SEQUENCER")) {
        const juce::SpinLock::ScopedLockType lock(seqLock);
        for (auto* st = seqXml->getFirstChildElement(); st != nullptr; st = st->getNextElement()) {
            const int i = st->getIntAttribute("i", -1);
            if (i >= 0 && i < kSeqSteps) {
                SequencerStep s;
                s.active = st->getIntAttribute("a", 0) != 0;
                s.note = std::clamp(st->getIntAttribute("n", 48), 24, 84);
                s.velocity = std::clamp(st->getIntAttribute("v", 100), 1, 127);
                s.gate = static_cast<float>(std::clamp(st->getDoubleAttribute("g", 0.6), 0.1, 0.98));
                s.glide = st->getIntAttribute("gl", 0) != 0;
                s.accent = st->getIntAttribute("ac", 0) != 0;
                s.cutoffOffset = static_cast<float>(std::clamp(st->getDoubleAttribute("c", 0.0), -0.5, 0.5));
                seqSteps[static_cast<size_t>(i)] = s;
            }
        }
        xmlState->removeChildElement(seqXml, true);
    }

    if (auto* ccXml = xmlState->getChildByName("MIDICC")) {
        for (auto* m = ccXml->getFirstChildElement(); m != nullptr; m = m->getNextElement()) {
            const int i = m->getIntAttribute("i", -1);
            const int cc = m->getIntAttribute("cc", -1);
            if (i >= 0 && i < kNumCcParams && cc >= 0 && cc <= 119) {
                paramCc[static_cast<size_t>(i)].store(cc, std::memory_order_relaxed);
            }
        }
        xmlState->removeChildElement(ccXml, true);
    }

    const int pIdx = xmlState->getIntAttribute("presetIndex", 0);
    currentPresetIndex.store(std::clamp(pIdx, 0, getNumPrograms() - 1), std::memory_order_relaxed);

    apvts.replaceState(juce::ValueTree::fromXml(*xmlState));
    readSynthParams(engineParams);
    synthEngine.snapSmoothers(engineParams);
}

juce::AudioProcessorEditor* Ladder37AudioProcessor::createEditor() {
    return new Ladder37AudioProcessorEditor(*this);
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() {
    return new Ladder37AudioProcessor();
}
