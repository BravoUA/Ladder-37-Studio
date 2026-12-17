#pragma once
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

constexpr int kNumDrumPatterns = 9;

inline const std::array<DrumPattern, kNumDrumPatterns>& getDrumPatterns() noexcept {
    static const std::array<DrumPattern, kNumDrumPatterns> kPatterns = {{
    { "Dark Industrial Halftime", 92.0f, { 2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0 }, { 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1 }, { 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0 }, { 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0 }, { 0, 0, 0, 0, 2, 0, 0, -3, 0, 0, 0, 0, 0, -5, 0, 0 } },
    { "Midtempo Dark Stomp", 102.0f, { 2, 0, 0, 0, 2, 0, 0, 1, 2, 0, 0, 0, 2, 0, 1, 0 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0 }, { 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 2, 0 }, { 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2 }, { 0, 0, 0, -2, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, -4 } },
    { "Coldwave / Darkwave", 112.0f, { 2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 0, 0 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1 }, { 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1 }, { 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0 }, { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -3, 0 } },
    { "Warehouse Dark Techno", 124.0f, { 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0 }, { 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0 }, { 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0 }, { 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0 }, { 0, 0, 0, -5, 0, -2, 0, 0, 0, 0, 0, 0, 0, -7, 0, 0 } },
    { "Cinematic Dark Noir", 84.0f, { 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0 }, { 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0 }, { 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1 }, { 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0 }, { 0, 0, 0, -4, 0, 0, 0, 0, 0, 0, 0, -7, 0, 0, 0, 0 } },
    { "Subterranean Trip-Hop", 88.0f, { 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1 }, { 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0 }, { 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0 }, { 0, 0, -2, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 0, -7, 0 } },
    { "Cyberpunk: Night City Midtempo", 100.0f, { 2, 0, 0, 1, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0, 0, 1 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 2, 0, 0, 0 }, { 1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 1, 2, 0 }, { 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 2 }, { 0, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 0, 0, -2, 0, -7 } },
    { "Cyberpunk: Darksynth Chase", 118.0f, { 2, 0, 1, 0, 2, 0, 0, 1, 2, 0, 1, 0, 2, 0, 1, 1 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1 }, { 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1 }, { 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 0, 0 }, { 0, 0, 0, -3, 0, 0, 2, 0, 0, 0, 0, -5, 0, 0, 0, 0 } },
    { "Cyberpunk: Megacorp Sub-Break", 96.0f, { 2, 0, 0, 0, 0, 0, 2, 1, 0, 0, 2, 0, 0, 1, 0, 0 }, { 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1 }, { 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 2, 1 }, { 0, 1, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 2, 0 }, { 0, 3, 0, -4, 0, 0, 0, 0, 0, 0, 0, -6, 0, 0, -2, 0 } }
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
