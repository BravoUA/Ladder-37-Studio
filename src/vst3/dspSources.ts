import { MOOG_DRUM_LOOPS } from '../audio/AnalogDrumEngine';

export function buildLadderDspH(): string {
  const patternCount = MOOG_DRUM_LOOPS.length;
  const patternRows = MOOG_DRUM_LOOPS.map((p) => {
    const arr = (xs: number[]) => `{ ${xs.slice(0, 16).join(', ')} }`;
    const safeName = p.name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `    { "${safeName}", ${p.recommendedBpm.toFixed(1)}f, ${arr(p.kick)}, ${arr(p.snare)}, ${arr(p.hat)}, ${arr(p.perc)}, ${arr(p.percPitch)} }`;
  }).join(',\n');

  return `#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

namespace Ladder37 {

constexpr float kPi = 3.14159265358979323846f;
constexpr float kTwoPi = 6.28318530717958647692f;
constexpr float kHalfPi = 1.57079632679489661923f;

// Fast deterministic PRNG (zero allocation, real-time safe)
class FastRng {
public:
    explicit FastRng(uint32_t seed = 0x12345678u) noexcept : state(seed ? seed : 0x12345678u) {}

    float nextBipolar() noexcept {
        uint32_t x = state;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        state = x;
        return static_cast<float>(static_cast<int32_t>(x)) * 4.6566128730773926e-10f;
    }

    float nextUnipolar() noexcept {
        return nextBipolar() * 0.5f + 0.5f;
    }

    uint32_t state;
};

inline float fastTanh(float x) noexcept {
    if (x < -3.0f) return -1.0f;
    if (x > 3.0f) return 1.0f;
    const float x2 = x * x;
    return (x * (27.0f + x2)) / (27.0f + 9.0f * x2);
}

inline float darkSaturate(float x, float amount) noexcept {
    const float driven = (x + 0.06f * x * x) * amount;
    return fastTanh(driven) / std::max(0.001f, fastTanh(amount));
}

inline float polyBlep(float t, float dt) noexcept {
    if (dt <= 0.0f) return 0.0f;
    if (t < dt) {
        const float x = t / dt;
        return x + x - x * x - 1.0f;
    }
    if (t > 1.0f - dt) {
        const float x = (t - 1.0f) / dt;
        return x * x + x + x + 1.0f;
    }
    return 0.0f;
}

inline float renderOsc(int wave, float phase, float dt, float pw) noexcept {
    if (wave == 0) { // Saw
        return (2.0f * phase - 1.0f) - polyBlep(phase, dt);
    }
    if (wave == 3) { // Ramp (reverse saw)
        return (1.0f - 2.0f * phase) + polyBlep(phase, dt);
    }
    if (wave == 2) { // Pulse / PWM
        float v = phase < pw ? 1.0f : -1.0f;
        v += polyBlep(phase, dt);
        float p2 = phase - pw;
        if (p2 < 0.0f) p2 += 1.0f;
        v -= polyBlep(p2, dt);
        return v;
    }
    // Triangle (wave == 1)
    return 4.0f * std::abs(phase - 0.5f) - 1.0f;
}

inline float midiToFreq(int note) noexcept {
    return 440.0f * std::pow(2.0f, (static_cast<float>(note) - 69.0f) / 12.0f);
}

// Zero-Delay Feedback (ZDF) 4-Pole Transistor Ladder Filter
class ZdfLadderFilter {
public:
    void prepare(double sampleRate) noexcept {
        sr = static_cast<float>(std::max(8000.0, sampleRate));
        invSr = 1.0f / sr;
        reset();
    }

    void reset() noexcept {
        s1 = s2 = s3 = s4 = 0.0f;
    }

    float processSample(float input, float cutoffHz, float resonance, float drive, bool slope12) noexcept {
        const float clampedCutoff = std::clamp(cutoffHz, 20.0f, sr * 0.44f);
        const float g = std::tan(kPi * clampedCutoff * invSr);
        const float G = g / (1.0f + g);
        const float k = std::clamp(resonance, 0.0f, 1.05f) * 3.92f;

        const float driven = fastTanh(input * (1.0f + drive * 3.8f));

        const float G2 = G * G;
        const float G3 = G2 * G;
        const float G4 = G3 * G;

        const float S = G3 * s1 + G2 * s2 + G * s3 + s4;
        const float u = (driven - k * S) / (1.0f + k * G4);

        const float v1 = (u - s1) * G;
        const float y1 = fastTanh(v1 + s1);
        s1 = y1 + v1;

        const float v2 = (y1 - s2) * G;
        const float y2 = fastTanh(v2 + s2);
        s2 = y2 + v2;

        const float v3 = (y2 - s3) * G;
        const float y3 = fastTanh(v3 + s3);
        s3 = y3 + v3;

        const float v4 = (y3 - s4) * G;
        const float y4 = fastTanh(v4 + s4);
        s4 = y4 + v4;

        const float out = slope12 ? y2 : y4;
        return out * (1.0f + resonance * 0.45f);
    }

private:
    float sr = 48000.0f;
    float invSr = 1.0f / 48000.0f;
    float s1 = 0.0f, s2 = 0.0f, s3 = 0.0f, s4 = 0.0f;
};

// Simple 2-pole SVF for drum shaping (lowpass / bandpass)
class SvfFilter {
public:
    void prepare(double sampleRate) noexcept {
        sr = static_cast<float>(std::max(8000.0, sampleRate));
        invSr = 1.0f / sr;
        reset();
    }

    void reset() noexcept { ic1eq = ic2eq = 0.0f; }

    float processLP(float v0, float cutoffHz, float q) noexcept {
        const float fc = std::clamp(cutoffHz, 25.0f, sr * 0.44f);
        const float g = std::tan(kPi * fc * invSr);
        const float k = 1.0f / std::max(0.5f, q);
        const float a1 = 1.0f / (1.0f + g * (g + k));
        const float a2 = g * a1;
        const float a3 = g * a2;
        const float v3 = v0 - ic2eq;
        const float v1 = a1 * ic1eq + a2 * v3;
        const float v2 = ic2eq + a2 * ic1eq + a3 * v3;
        ic1eq = 2.0f * v1 - ic1eq;
        ic2eq = 2.0f * v2 - ic2eq;
        return v2;
    }

    float processBP(float v0, float cutoffHz, float q) noexcept {
        const float fc = std::clamp(cutoffHz, 25.0f, sr * 0.44f);
        const float g = std::tan(kPi * fc * invSr);
        const float k = 1.0f / std::max(0.5f, q);
        const float a1 = 1.0f / (1.0f + g * (g + k));
        const float a2 = g * a1;
        const float a3 = g * a2;
        const float v3 = v0 - ic2eq;
        const float v1 = a1 * ic1eq + a2 * v3;
        const float v2 = ic2eq + a2 * ic1eq + a3 * v3;
        ic1eq = 2.0f * v1 - ic1eq;
        ic2eq = 2.0f * v2 - ic2eq;
        return v1 * k;
    }

private:
    float sr = 48000.0f;
    float invSr = 1.0f / 48000.0f;
    float ic1eq = 0.0f, ic2eq = 0.0f;
};

// Lightweight dark warehouse stereo reverb (4 damped comb + 2 allpass per channel)
class DarkWarehouseReverb {
public:
    void prepare(double sampleRate) {
        const float scale = static_cast<float>(sampleRate / 48000.0);
        constexpr int baseComb[4] = { 1357, 1619, 1877, 2113 };
        constexpr int baseAp[2] = { 347, 509 };
        for (int ch = 0; ch < 2; ++ch) {
            const int spread = ch == 0 ? 0 : 29;
            for (int i = 0; i < 4; ++i) {
                const size_t sz = static_cast<size_t>(std::max(64, static_cast<int>(static_cast<float>(baseComb[i] + spread) * scale)));
                combs[ch][i].assign(sz, 0.0f);
                combIdx[ch][i] = 0;
                combLp[ch][i] = 0.0f;
            }
            for (int i = 0; i < 2; ++i) {
                const size_t sz = static_cast<size_t>(std::max(32, static_cast<int>(static_cast<float>(baseAp[i] + spread) * scale)));
                aps[ch][i].assign(sz, 0.0f);
                apIdx[ch][i] = 0;
            }
        }
        prepared = true;
    }

    void reset() noexcept {
        for (int ch = 0; ch < 2; ++ch) {
            for (int i = 0; i < 4; ++i) {
                std::fill(combs[ch][i].begin(), combs[ch][i].end(), 0.0f);
                combLp[ch][i] = 0.0f;
            }
            for (int i = 0; i < 2; ++i) {
                std::fill(aps[ch][i].begin(), aps[ch][i].end(), 0.0f);
            }
        }
    }

    void process(float inMono, float& outL, float& outR) noexcept {
        if (!prepared) { outL = outR = 0.0f; return; }
        const float feedback = 0.81f;
        const float damp = 0.58f;
        float outs[2] = { 0.0f, 0.0f };
        for (int ch = 0; ch < 2; ++ch) {
            float acc = 0.0f;
            for (int i = 0; i < 4; ++i) {
                auto& buf = combs[ch][i];
                size_t idx = combIdx[ch][i];
                const float delayed = buf[idx];
                combLp[ch][i] = delayed * (1.0f - damp) + combLp[ch][i] * damp;
                buf[idx] = inMono + combLp[ch][i] * feedback;
                if (++idx >= buf.size()) idx = 0;
                combIdx[ch][i] = idx;
                acc += delayed;
            }
            float y = acc * 0.25f;
            for (int i = 0; i < 2; ++i) {
                auto& buf = aps[ch][i];
                size_t idx = apIdx[ch][i];
                const float delayed = buf[idx];
                const float g = 0.5f;
                buf[idx] = y + delayed * g;
                y = delayed - y * g;
                if (++idx >= buf.size()) idx = 0;
                apIdx[ch][i] = idx;
            }
            outs[ch] = y;
        }
        outL = outs[0];
        outR = outs[1];
    }

private:
    bool prepared = false;
    std::vector<float> combs[2][4];
    size_t combIdx[2][4] = {};
    float combLp[2][4] = {};
    std::vector<float> aps[2][2];
    size_t apIdx[2][2] = {};
};

struct DrumPattern {
    const char* name;
    float bpm;
    std::array<uint8_t, 16> kick;
    std::array<uint8_t, 16> snare;
    std::array<uint8_t, 16> hat;
    std::array<uint8_t, 16> perc;
    std::array<int8_t, 16> percPitch;
};

constexpr int kNumDrumPatterns = ${patternCount};

inline const std::array<DrumPattern, kNumDrumPatterns>& getDrumPatterns() noexcept {
    static const std::array<DrumPattern, kNumDrumPatterns> kPatterns = {{
${patternRows}
    }};
    return kPatterns;
}

struct DrumParams {
    bool playing = false;
    int patternIndex = 0;
    float bpm = 92.0f;
    float swing = 0.08f;
    float volume = 0.72f;
    float tone = 3400.0f;
    float space = 0.36f;
    bool muteKick = false;
    bool muteSnare = false;
    bool muteHat = false;
    bool mutePerc = false;
};

class DarkDrumEngine {
public:
    void prepare(double sampleRate) {
        sr = static_cast<float>(std::max(8000.0, sampleRate));
        invSr = 1.0f / sr;
        kickLp.prepare(sampleRate);
        snareBp.prepare(sampleRate);
        hatBp.prepare(sampleRate);
        percLp.prepare(sampleRate);
        busLpL.prepare(sampleRate);
        busLpR.prepare(sampleRate);
        reverb.prepare(sampleRate);
        reset();
    }

    void reset() noexcept {
        wasPlaying = false;
        stepIndex = 0;
        samplesUntilStep = 0.0;
        currentVisualStep = -1;
        kickEnv = kickThud = snareBodyEnv = snareNoiseEnv = hatEnv = percEnv = 0.0f;
        kickLp.reset(); snareBp.reset(); hatBp.reset(); percLp.reset();
        busLpL.reset(); busLpR.reset();
        reverb.reset();
    }

    int getCurrentStep() const noexcept { return currentVisualStep; }

    void processSample(const DrumParams& p, float& outL, float& outR) noexcept {
        if (!p.playing) {
            if (wasPlaying) {
                wasPlaying = false;
                currentVisualStep = -1;
                stepIndex = 0;
            }
            outL = outR = 0.0f;
            return;
        }

        if (!wasPlaying) {
            wasPlaying = true;
            stepIndex = 0;
            samplesUntilStep = 0.0;
        }

        if (samplesUntilStep <= 0.0) {
            triggerStep(p, stepIndex);
            currentVisualStep = stepIndex;
            const double stepSamples = (60.0 / std::max(40.0, static_cast<double>(p.bpm))) * 0.25 * static_cast<double>(sr);
            const bool isOdd = (stepIndex & 1) == 1;
            const double swingShift = stepSamples * static_cast<double>(p.swing) * 0.45;
            samplesUntilStep += std::max(64.0, stepSamples + (isOdd ? -swingShift : swingShift));
            stepIndex = (stepIndex + 1) & 15;
        }
        samplesUntilStep -= 1.0;

        // Dusty analog-tilted noise
        const float white = rng.nextBipolar();
        dustNoise = dustNoise * 0.35f + white * 0.65f;

        float dry = 0.0f;
        float wetSend = 0.0f;

        // 1. Sub Kick
        if (kickEnv > 0.0005f || kickThud > 0.0005f) {
            kickFreq = 31.0f + (kickFreq - 31.0f) * kickPitchDecay;
            kickPhase += kickFreq * invSr;
            if (kickPhase >= 1.0f) kickPhase -= 1.0f;
            float k = std::sin(kickPhase * kTwoPi) * kickEnv;
            k = kickLp.processLP(k, 110.0f + kickEnv * 240.0f, 0.75f);
            const float thud = dustNoise * kickThud * 0.25f;
            dry += k * 0.95f + thud;
            wetSend += k * 0.24f;
            kickEnv *= kickAmpDecay;
            kickThud *= kickThudDecay;
        }

        // 2. Dark Industrial Snare
        if (snareBodyEnv > 0.0005f || snareNoiseEnv > 0.0005f) {
            snareFreq = 76.0f + (snareFreq - 76.0f) * snarePitchDecay;
            snarePhase += snareFreq * invSr;
            if (snarePhase >= 1.0f) snarePhase -= 1.0f;
            const float body = (4.0f * std::abs(snarePhase - 0.5f) - 1.0f) * snareBodyEnv * 0.55f;
            const float n = snareBp.processBP(dustNoise, 520.0f + snareNoiseEnv * 480.0f, 0.95f) * snareNoiseEnv * 0.85f;
            dry += body + n;
            wetSend += n * 0.72f;
            snareBodyEnv *= snareBodyDecay;
            snareNoiseEnv *= snareNoiseDecay;
        }

        // 3. Dust Hat
        if (hatEnv > 0.0005f) {
            const float h = hatBp.processBP(dustNoise, hatFreq, 2.2f) * hatEnv;
            dry += h;
            if (hatOpen) wetSend += h * 0.35f;
            hatEnv *= hatDecay;
        }

        // 4. Industrial Metal Perc (inharmonic FM 2.83x)
        if (percEnv > 0.0005f) {
            percFreq = percBaseFreq + (percFreq - percBaseFreq) * percPitchDecay;
            percModPhase += (percBaseFreq * 2.83f) * invSr;
            if (percModPhase >= 1.0f) percModPhase -= 1.0f;
            const float modSig = std::sin(percModPhase * kTwoPi) * percModIndex * percEnv;
            percPhase += std::max(20.0f, percFreq + modSig) * invSr;
            if (percPhase >= 1.0f) percPhase -= 1.0f;
            const float tri = 4.0f * std::abs(percPhase - 0.5f) - 1.0f;
            const float pr = percLp.processLP(tri, 190.0f + percEnv * 980.0f, 2.4f) * percEnv * 0.52f;
            dry += pr;
            wetSend += pr * 0.85f;
            percEnv *= percDecay;
        }

        const float sat = darkSaturate(dry * 0.78f, 3.2f);
        float revL = 0.0f, revR = 0.0f;
        reverb.process(wetSend * p.space * 0.55f, revL, revR);

        outL = busLpL.processLP(sat, p.tone, 0.85f) + revL;
        outR = busLpR.processLP(sat, p.tone, 0.85f) + revR;
        outL *= p.volume;
        outR *= p.volume;
    }

private:
    void triggerStep(const DrumParams& p, int idx) noexcept {
        const int patIdx = std::clamp(p.patternIndex, 0, kNumDrumPatterns - 1);
        const auto& pat = getDrumPatterns()[static_cast<size_t>(patIdx)];

        if (!p.muteKick && pat.kick[static_cast<size_t>(idx)] > 0) {
            const float acc = pat.kick[static_cast<size_t>(idx)] == 2 ? 1.0f : 0.68f;
            kickPhase = 0.0f;
            kickFreq = 112.0f * (0.94f + acc * 0.1f);
            kickEnv = acc;
            kickThud = acc;
            kickPitchDecay = std::exp(-1.0f / (0.045f * sr));
            kickAmpDecay = std::exp(-1.0f / (0.14f * sr));
            kickThudDecay = std::exp(-1.0f / (0.009f * sr));
        }
        if (!p.muteSnare && pat.snare[static_cast<size_t>(idx)] > 0) {
            const float acc = pat.snare[static_cast<size_t>(idx)] == 2 ? 0.96f : 0.52f;
            snarePhase = 0.0f;
            snareFreq = 152.0f;
            snareBodyEnv = acc;
            snareNoiseEnv = acc;
            snarePitchDecay = std::exp(-1.0f / (0.035f * sr));
            snareBodyDecay = std::exp(-1.0f / (0.055f * sr));
            snareNoiseDecay = std::exp(-1.0f / (0.088f * sr));
        }
        if (!p.muteHat && pat.hat[static_cast<size_t>(idx)] > 0) {
            hatOpen = pat.hat[static_cast<size_t>(idx)] == 2;
            hatFreq = hatOpen ? 3400.0f : 4200.0f;
            hatEnv = hatOpen ? 0.24f : 0.15f;
            hatDecay = std::exp(-1.0f / ((hatOpen ? 0.055f : 0.015f) * sr));
        }
        if (!p.mutePerc && pat.perc[static_cast<size_t>(idx)] > 0) {
            const float acc = pat.perc[static_cast<size_t>(idx)] == 2 ? 0.92f : 0.55f;
            const int semis = static_cast<int>(pat.percPitch[static_cast<size_t>(idx)]);
            percBaseFreq = 64.0f * std::pow(2.0f, static_cast<float>(semis) / 12.0f);
            percFreq = percBaseFreq * 1.18f;
            percModIndex = percBaseFreq * 2.2f;
            percPhase = 0.0f;
            percModPhase = 0.0f;
            percEnv = acc;
            percPitchDecay = std::exp(-1.0f / (0.04f * sr));
            percDecay = std::exp(-1.0f / (0.095f * sr));
        }
    }

    float sr = 48000.0f;
    float invSr = 1.0f / 48000.0f;
    bool wasPlaying = false;
    int stepIndex = 0;
    double samplesUntilStep = 0.0;
    int currentVisualStep = -1;

    FastRng rng { 0xCAFEBABEu };
    float dustNoise = 0.0f;

    float kickPhase = 0.0f, kickFreq = 50.0f, kickEnv = 0.0f, kickThud = 0.0f;
    float kickPitchDecay = 0.99f, kickAmpDecay = 0.99f, kickThudDecay = 0.99f;

    float snarePhase = 0.0f, snareFreq = 120.0f, snareBodyEnv = 0.0f, snareNoiseEnv = 0.0f;
    float snarePitchDecay = 0.99f, snareBodyDecay = 0.99f, snareNoiseDecay = 0.99f;

    float hatEnv = 0.0f, hatFreq = 4000.0f, hatDecay = 0.99f;
    bool hatOpen = false;

    float percPhase = 0.0f, percModPhase = 0.0f, percFreq = 64.0f, percBaseFreq = 64.0f, percModIndex = 120.0f, percEnv = 0.0f;
    float percPitchDecay = 0.99f, percDecay = 0.99f;

    SvfFilter kickLp, snareBp, hatBp, percLp, busLpL, busLpR;
    DarkWarehouseReverb reverb;
};

} // namespace Ladder37
`;
}

export function buildMpeVoiceH(): string {
  return `#pragma once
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
`;
}
