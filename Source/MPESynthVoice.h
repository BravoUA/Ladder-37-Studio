#pragma once
#include "LadderFilterDSP.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace Ladder37 {

struct SynthEngineParams {
    int osc1Wave = 0; // 0=saw, 1=tri, 2=pulse, 3=ramp
    int osc1Octave = 0;
    float osc1Tune = 0.0f, osc1Fine = 0.0f, osc1Pw = 0.5f, osc1Level = 0.85f;

    int osc2Wave = 0;
    int osc2Octave = 0;
    float osc2Tune = 0.0f, osc2Fine = 7.0f, osc2Pw = 0.5f, osc2Level = 0.72f;

    int osc3Wave = 1;
    int osc3Octave = -1;
    float osc3Level = 0.45f, subLevel = 0.35f, noiseLevel = 0.04f;
    bool noisePink = true;

    float cutoff = 1650.0f, resonance = 0.32f, drive = 0.25f;
    float filterContour = 0.52f, filterKeyTrack = 0.5f;
    bool filterSlope12 = false;

    float filterAttack = 0.012f, filterDecay = 0.48f, filterSustain = 0.24f, filterRelease = 0.35f;
    float ampAttack = 0.008f, ampDecay = 0.38f, ampSustain = 0.78f, ampRelease = 0.28f;

    int lfoWave = 1; // 0=sin, 1=tri, 2=saw, 3=sqr, 4=sh
    float lfoRate = 2.8f, lfoToPitch = 0.0f, lfoToCutoff = 0.06f, lfoToPw = 0.0f;

    int voiceMode = 0; // 0=poly, 1=mono, 2=legato, 3=unison
    float glideTime = 0.04f, unisonDetune = 0.25f, velocityToFilter = 0.45f, masterVolume = 0.75f;

    bool mpeEnabled = true;
    float mpePitchBendRange = 48.0f;
    float mpeSlideToCutoff = 0.65f;
    float mpePressToCutoff = 0.55f;
    float mpePressToAmp = 0.25f;
    float mpePressToLfo = 0.3f;
};

struct MonoNoteEntry {
    int note = 60;
    float velocity = 0.8f;
    int channel = 1;
    float cutoffOffset = 0.0f;
};

struct Voice {
    bool active = false;
    bool gate = false;
    int note = 60;
    int channel = 1;
    float velocity = 0.8f;
    uint64_t age = 0;
    float targetFreq = 261.63f;
    float currentFreq = 0.0f;
    float phase1 = 0.0f, phase2 = 0.0f, phase3 = 0.0f, subPhase = 0.0f;

    float mpeBend = 0.0f, mpeBendTarget = 0.0f;
    float mpeSlide = 0.5f, mpeSlideTarget = 0.5f;
    float mpePressure = 0.0f, mpePressureTarget = 0.0f;
    float cutoffOffset = 0.0f;

    int ampStage = 0; // 0=idle, 1=A, 2=D, 3=S, 4=R
    float ampEnv = 0.0f;
    int fltStage = 0;
    float fltEnv = 0.0f;

    ZdfLadderFilter filter;
};

// Zero-allocation 8-voice Moog Ladder Synthesizer with Poly/Mono/Legato/Unison + MPE
class LadderSynthEngine {
public:
    static constexpr int kMaxVoices = 8;

    void prepare(double sampleRate) noexcept {
        sr = static_cast<float>(std::max(8000.0, sampleRate));
        invSr = 1.0f / sr;
        for (int i = 0; i < kMaxVoices; ++i) {
            voices[static_cast<size_t>(i)].filter.prepare(sampleRate);
            voices[static_cast<size_t>(i)].phase1 = rng.nextUnipolar();
            voices[static_cast<size_t>(i)].phase2 = rng.nextUnipolar();
            voices[static_cast<size_t>(i)].phase3 = rng.nextUnipolar();
            voices[static_cast<size_t>(i)].subPhase = rng.nextUnipolar();
        }
        panic();
    }

    void panic() noexcept {
        monoCount = 0;
        for (auto& v : voices) {
            v.active = false;
            v.gate = false;
            v.ampStage = 0;
            v.ampEnv = 0.0f;
            v.fltStage = 0;
            v.fltEnv = 0.0f;
            v.filter.reset();
        }
    }

    void snapSmoothers(const SynthEngineParams& p) noexcept {
        smoothCutoff = p.cutoff;
        smoothRes = p.resonance;
        smoothDrive = p.drive;
        smoothMaster = p.masterVolume;
    }

    void noteOn(const SynthEngineParams& p, int note, float vel01, int channel, float cutoffOffset = 0.0f) noexcept {
        const float vel = std::clamp(vel01, 0.01f, 1.0f);
        const float freq = midiToFreq(note);

        if (p.voiceMode == 1 || p.voiceMode == 2) { // Mono / Legato
            const bool wasEmpty = (monoCount == 0);
            removeMonoNote(note);
            if (monoCount < 32) {
                monoStack[static_cast<size_t>(monoCount++)] = { note, vel, channel, cutoffOffset };
            }
            auto& v = voices[0];
            v.note = note;
            v.channel = channel;
            v.velocity = vel;
            v.cutoffOffset = cutoffOffset;
            v.targetFreq = freq;
            if (v.currentFreq <= 0.0f || (wasEmpty && p.glideTime < 0.002f)) {
                v.currentFreq = freq;
            }
            v.active = true;
            v.gate = true;
            if (p.voiceMode == 1 || wasEmpty || v.ampStage == 0 || v.ampStage == 4) {
                v.ampStage = 1;
                v.fltStage = 1;
            }
            if (!p.mpeEnabled) {
                v.mpeBendTarget = 0.0f;
                v.mpeSlideTarget = 0.5f;
                v.mpePressureTarget = 0.0f;
            }
            return;
        }

        if (p.voiceMode == 3) { // Unison (4 stacked)
            for (int i = 0; i < 4; ++i) {
                auto& v = voices[static_cast<size_t>(i)];
                v.note = note;
                v.channel = channel;
                v.velocity = vel;
                v.cutoffOffset = cutoffOffset;
                v.targetFreq = freq;
                if (v.currentFreq <= 0.0f || p.glideTime < 0.002f) {
                    v.currentFreq = freq;
                }
                v.active = true;
                v.gate = true;
                v.ampStage = 1;
                v.fltStage = 1;
                v.age = ++ageCounter;
            }
            return;
        }

        // Poly (8 voices)
        Voice* chosen = nullptr;
        for (auto& v : voices) {
            if (v.active && v.note == note && v.channel == channel) { chosen = &v; break; }
        }
        if (!chosen) {
            for (auto& v : voices) {
                if (!v.active) { chosen = &v; break; }
            }
        }
        if (!chosen) {
            float lowest = 2.0f;
            for (auto& v : voices) {
                if (v.ampStage == 4 && v.ampEnv < lowest) { lowest = v.ampEnv; chosen = &v; }
            }
        }
        if (!chosen) {
            chosen = &voices[0];
            for (auto& v : voices) {
                if (v.age < chosen->age) chosen = &v;
            }
        }

        chosen->note = note;
        chosen->channel = channel;
        chosen->velocity = vel;
        chosen->cutoffOffset = cutoffOffset;
        chosen->targetFreq = freq;
        chosen->currentFreq = (p.glideTime > 0.003f && chosen->currentFreq > 0.0f) ? chosen->currentFreq : freq;
        chosen->active = true;
        chosen->gate = true;
        chosen->ampStage = 1;
        chosen->fltStage = 1;
        chosen->age = ++ageCounter;
        chosen->mpeBend = chosen->mpeBendTarget = 0.0f;
        chosen->mpeSlide = chosen->mpeSlideTarget = 0.5f;
        chosen->mpePressure = chosen->mpePressureTarget = 0.0f;
    }

    void noteOff(const SynthEngineParams& p, int note, int channel) noexcept {
        if (p.voiceMode == 1 || p.voiceMode == 2) {
            removeMonoNote(note);
            auto& v = voices[0];
            if (monoCount > 0) {
                const auto& prev = monoStack[static_cast<size_t>(monoCount - 1)];
                v.note = prev.note;
                v.channel = prev.channel;
                v.cutoffOffset = prev.cutoffOffset;
                v.targetFreq = midiToFreq(prev.note);
                if (p.voiceMode == 1) { v.ampStage = 1; v.fltStage = 1; }
            } else {
                v.gate = false;
                if (v.ampStage != 0) v.ampStage = 4;
                if (v.fltStage != 0) v.fltStage = 4;
            }
            return;
        }

        if (p.voiceMode == 3) {
            for (int i = 0; i < 4; ++i) {
                auto& v = voices[static_cast<size_t>(i)];
                if (v.active && v.note == note) {
                    v.gate = false;
                    v.ampStage = 4;
                    v.fltStage = 4;
                }
            }
            return;
        }

        for (auto& v : voices) {
            if (v.active && v.note == note && (!p.mpeEnabled || channel == 1 || v.channel == channel)) {
                v.gate = false;
                v.ampStage = 4;
                v.fltStage = 4;
            }
        }
    }

    void setPitchBend(const SynthEngineParams& p, int channel, float normMinus1To1) noexcept {
        for (auto& v : voices) {
            if (v.active && (!p.mpeEnabled || channel == 1 || v.channel == channel)) {
                v.mpeBendTarget = normMinus1To1;
            }
        }
    }

    void setSlide(const SynthEngineParams& p, int channel, float norm0To1) noexcept {
        for (auto& v : voices) {
            if (v.active && (!p.mpeEnabled || channel == 1 || v.channel == channel)) {
                v.mpeSlideTarget = norm0To1;
            }
        }
    }

    void setPressure(const SynthEngineParams& p, int channel, float norm0To1) noexcept {
        for (auto& v : voices) {
            if (v.active && (!p.mpeEnabled || channel == 1 || v.channel == channel)) {
                v.mpePressureTarget = norm0To1;
            }
        }
    }

    void processSample(const SynthEngineParams& p, float& outL, float& outR) noexcept {
        constexpr float smooth = 0.0045f;
        smoothCutoff += (p.cutoff - smoothCutoff) * smooth;
        smoothRes += (p.resonance - smoothRes) * smooth;
        smoothDrive += (p.drive - smoothDrive) * smooth;
        smoothMaster += (p.masterVolume - smoothMaster) * smooth;

        // Global LFO
        lfoPhase += p.lfoRate * invSr;
        if (lfoPhase >= 1.0f) {
            lfoPhase -= 1.0f;
            shValue = rng.nextBipolar();
        }
        float lfoVal = 0.0f;
        switch (p.lfoWave) {
            case 0: lfoVal = std::sin(lfoPhase * kTwoPi); break;
            case 1: lfoVal = 1.0f - 4.0f * std::abs(std::round(lfoPhase - 0.25f) - (lfoPhase - 0.25f)); break;
            case 2: lfoVal = 2.0f * lfoPhase - 1.0f; break;
            case 3: lfoVal = lfoPhase < 0.5f ? 1.0f : -1.0f; break;
            default: lfoVal = shValue; break;
        }

        // White / Pink noise
        const float white = rng.nextBipolar();
        float noiseSample = white;
        if (p.noisePink) {
            b0 = 0.99886f * b0 + white * 0.0555179f;
            b1 = 0.99332f * b1 + white * 0.0750759f;
            b2 = 0.96900f * b2 + white * 0.1538520f;
            b3 = 0.86650f * b3 + white * 0.3104856f;
            b4 = 0.55000f * b4 + white * 0.5329522f;
            b5 = -0.7616f * b5 - white * 0.0168980f;
            noiseSample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362f) * 0.11f;
            b6 = white * 0.115926f;
        }

        const float oct1 = std::pow(2.0f, static_cast<float>(p.osc1Octave));
        const float oct2 = std::pow(2.0f, static_cast<float>(p.osc2Octave));
        const float oct3 = std::pow(2.0f, static_cast<float>(p.osc3Octave));
        const float tune1 = std::pow(2.0f, (p.osc1Tune + p.osc1Fine * 0.01f) / 12.0f);
        const float tune2 = std::pow(2.0f, (p.osc2Tune + p.osc2Fine * 0.01f) / 12.0f);
        const float glideCoeff = p.glideTime > 0.001f ? std::exp(-1.0f / (p.glideTime * sr)) : 0.0f;
        constexpr float unisonOffsets[4] = { -1.0f, -0.33f, 0.33f, 1.0f };

        float mixL = 0.0f;
        float mixR = 0.0f;

        for (int i = 0; i < kMaxVoices; ++i) {
            auto& v = voices[static_cast<size_t>(i)];
            if (!v.active) continue;

            v.mpeBend += (v.mpeBendTarget - v.mpeBend) * 0.01f;
            v.mpeSlide += (v.mpeSlideTarget - v.mpeSlide) * 0.01f;
            v.mpePressure += (v.mpePressureTarget - v.mpePressure) * 0.01f;

            v.currentFreq = glideCoeff > 0.0f
                ? v.targetFreq + (v.currentFreq - v.targetFreq) * glideCoeff
                : v.targetFreq;

            stepEnv(v.ampStage, v.ampEnv, p.ampAttack, p.ampDecay, p.ampSustain, p.ampRelease);
            stepEnv(v.fltStage, v.fltEnv, p.filterAttack, p.filterDecay, p.filterSustain, p.filterRelease);
            if (v.ampStage == 0) { v.active = false; continue; }

            const float bendSemis = p.mpeEnabled ? v.mpeBend * p.mpePitchBendRange : v.mpeBend * 2.0f;
            const float lfoPitch = p.lfoToPitch + (p.mpeEnabled ? v.mpePressure * p.mpePressToLfo * 1.5f : 0.0f);
            const float uniCents = (p.voiceMode == 3) ? unisonOffsets[i & 3] * p.unisonDetune * 35.0f : 0.0f;
            const float pitchMult = std::pow(2.0f, (bendSemis + lfoVal * lfoPitch + uniCents * 0.01f) / 12.0f);

            const float baseF = v.currentFreq * pitchMult;
            const float dt1 = std::min(0.45f, baseF * oct1 * tune1 * invSr);
            const float dt2 = std::min(0.45f, baseF * oct2 * tune2 * invSr);
            const float dt3 = std::min(0.45f, baseF * oct3 * invSr);
            const float dtSub = std::min(0.45f, baseF * 0.5f * invSr);

            v.phase1 += dt1; if (v.phase1 >= 1.0f) v.phase1 -= 1.0f;
            v.phase2 += dt2; if (v.phase2 >= 1.0f) v.phase2 -= 1.0f;
            v.phase3 += dt3; if (v.phase3 >= 1.0f) v.phase3 -= 1.0f;
            v.subPhase += dtSub; if (v.subPhase >= 1.0f) v.subPhase -= 1.0f;

            const float pw1 = std::clamp(p.osc1Pw + lfoVal * p.lfoToPw, 0.05f, 0.95f);
            const float pw2 = std::clamp(p.osc2Pw + lfoVal * p.lfoToPw, 0.05f, 0.95f);

            const float s1 = p.osc1Level > 0.001f ? renderOsc(p.osc1Wave, v.phase1, dt1, pw1) * p.osc1Level : 0.0f;
            const float s2 = p.osc2Level > 0.001f ? renderOsc(p.osc2Wave, v.phase2, dt2, pw2) * p.osc2Level : 0.0f;
            const float s3 = p.osc3Level > 0.001f ? renderOsc(p.osc3Wave, v.phase3, dt3, 0.5f) * p.osc3Level : 0.0f;
            const float sSub = p.subLevel > 0.001f ? (v.subPhase < 0.5f ? 1.0f : -1.0f) * p.subLevel : 0.0f;
            const float sNoise = p.noiseLevel > 0.001f ? noiseSample * p.noiseLevel : 0.0f;

            const float oscSum = (s1 + s2 + s3 + sSub + sNoise) * 0.36f;

            const float keyOct = (static_cast<float>(v.note - 60) / 12.0f) * p.filterKeyTrack;
            const float envOct = v.fltEnv * p.filterContour * 5.2f * (1.0f - p.velocityToFilter * 0.4f + v.velocity * p.velocityToFilter * 0.6f);
            const float lfoOct = lfoVal * p.lfoToCutoff * 3.5f;
            const float slideOct = p.mpeEnabled ? (v.mpeSlide - 0.5f) * 2.0f * p.mpeSlideToCutoff * 3.5f : 0.0f;
            const float pressOct = p.mpeEnabled ? v.mpePressure * p.mpePressToCutoff * 3.2f : 0.0f;
            const float lockOct = v.cutoffOffset * 4.0f;

            const float modCut = smoothCutoff * std::pow(2.0f, keyOct + envOct + lfoOct + slideOct + pressOct + lockOct);
            const float filtered = v.filter.processSample(oscSum, modCut, smoothRes, smoothDrive, p.filterSlope12);

            const float mpeAmp = p.mpeEnabled ? (1.0f + v.mpePressure * p.mpePressToAmp * 0.55f) : 1.0f;
            const float voiceOut = filtered * v.ampEnv * (0.45f + v.velocity * 0.55f) * mpeAmp;

            float pan = 0.5f;
            if (p.voiceMode == 3) pan = 0.25f + static_cast<float>(i & 3) * 0.166f;
            else if (p.voiceMode == 0) pan = 0.38f + (static_cast<float>(i) / 7.0f) * 0.24f;

            mixL += voiceOut * std::cos(pan * kHalfPi);
            mixR += voiceOut * std::sin(pan * kHalfPi);
        }

        outL = fastTanh(mixL * smoothMaster * 0.85f);
        outR = fastTanh(mixR * smoothMaster * 0.85f);
    }

private:
    void removeMonoNote(int note) noexcept {
        int dst = 0;
        for (int i = 0; i < monoCount; ++i) {
            if (monoStack[static_cast<size_t>(i)].note != note) {
                monoStack[static_cast<size_t>(dst++)] = monoStack[static_cast<size_t>(i)];
            }
        }
        monoCount = dst;
    }

    void stepEnv(int& stage, float& val, float a, float d, float s, float r) noexcept {
        if (stage == 1) {
            val += 1.0f / std::max(1.0f, a * sr);
            if (val >= 1.0f) { val = 1.0f; stage = 2; }
        } else if (stage == 2) {
            const float c = std::exp(-3.5f / std::max(1.0f, d * sr));
            val = s + (val - s) * c;
            if (std::abs(val - s) < 0.0005f) { val = s; stage = 3; }
        } else if (stage == 3) {
            val = s;
        } else if (stage == 4) {
            const float c = std::exp(-4.2f / std::max(1.0f, r * sr));
            val *= c;
            if (val < 0.0002f) { val = 0.0f; stage = 0; }
        }
    }

    float sr = 48000.0f;
    float invSr = 1.0f / 48000.0f;
    float smoothCutoff = 1650.0f, smoothRes = 0.32f, smoothDrive = 0.25f, smoothMaster = 0.75f;
    float lfoPhase = 0.0f, shValue = 0.0f;
    float b0 = 0.0f, b1 = 0.0f, b2 = 0.0f, b3 = 0.0f, b4 = 0.0f, b5 = 0.0f, b6 = 0.0f;

    FastRng rng { 0x87654321u };
    std::array<Voice, kMaxVoices> voices;
    std::array<MonoNoteEntry, 32> monoStack;
    int monoCount = 0;
    uint64_t ageCounter = 0;
};

} // namespace Ladder37
