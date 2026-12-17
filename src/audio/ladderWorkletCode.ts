// Real-time Zero-Delay Feedback (ZDF) 4-Pole Moog Transistor Ladder Synthesizer AudioWorkletProcessor
// Runs directly on the dedicated Web Audio rendering thread for minimal latency and zero UI-thread blocking.

export const LADDER_WORKLET_CODE = `
class LadderSynthProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [];
  }

  constructor() {
    super();
    this.sampleRate = sampleRate;
    this.invSampleRate = 1.0 / sampleRate;

    this.params = {
      osc1Wave: 'saw', osc1Octave: 0, osc1Tune: 0, osc1Fine: 0, osc1Pw: 0.5, osc1Level: 0.85,
      osc2Wave: 'saw', osc2Octave: 0, osc2Tune: 0, osc2Fine: 7, osc2Pw: 0.5, osc2Level: 0.72,
      osc3Wave: 'triangle', osc3Octave: -1, osc3Level: 0.45,
      subLevel: 0.35, noiseLevel: 0.04, noiseType: 'pink',
      cutoff: 1650, resonance: 0.32, drive: 0.25, filterContour: 0.52, filterKeyTrack: 0.5, filterSlope: 24,
      filterAttack: 0.012, filterDecay: 0.48, filterSustain: 0.24, filterRelease: 0.35,
      ampAttack: 0.008, ampDecay: 0.38, ampSustain: 0.78, ampRelease: 0.28,
      lfoWave: 'triangle', lfoRate: 2.8, lfoToPitch: 0, lfoToCutoff: 0.06, lfoToPw: 0,
      voiceMode: 'poly', glideTime: 0.04, unisonDetune: 0.25, masterVolume: 0.75, velocityToFilter: 0.45,
      mpeEnabled: true, mpePitchBendRange: 48, mpeSlideToCutoff: 0.65, mpePressToCutoff: 0.55, mpePressToAmp: 0.25, mpePressToLfo: 0.3
    };

    // Smoothed parameters to prevent zipper noise during fast MIDI CC / DAW automation
    this.smoothCutoff = 1650;
    this.smoothResonance = 0.32;
    this.smoothDrive = 0.25;
    this.smoothMaster = 0.75;

    // Global LFO state
    this.lfoPhase = 0;
    this.shValue = 0;
    this.prevLfoPhase = 0;

    // Pink noise Paul Kellet filter state
    this.b0 = 0; this.b1 = 0; this.b2 = 0; this.b3 = 0; this.b4 = 0; this.b5 = 0; this.b6 = 0;

    // Polyphonic voice pool (8 voices)
    this.maxVoices = 8;
    this.voices = [];
    for (let i = 0; i < this.maxVoices; i++) {
      this.voices.push(this.createEmptyVoice(i));
    }

    this.monoNoteStack = [];
    this.lastMonoFreq = 0;
    this.voiceAgeCounter = 0;

    this.port.onmessage = (e) => {
      const msg = e.data;
      if (!msg) return;
      switch (msg.type) {
        case 'setParams':
          Object.assign(this.params, msg.params);
          break;
        case 'setParam':
          this.params[msg.key] = msg.value;
          break;
        case 'noteOn':
          this.handleNoteOn(msg.note, msg.velocity, msg.channel || 1, msg.cutoffOffset || 0);
          break;
        case 'noteOff':
          this.handleNoteOff(msg.note, msg.channel || 1);
          break;
        case 'mpeBend':
          this.handleMpeBend(msg.channel, msg.value);
          break;
        case 'mpeSlide':
          this.handleMpeSlide(msg.channel, msg.value);
          break;
        case 'mpePressure':
          this.handleMpePressure(msg.channel, msg.value);
          break;
        case 'panic':
          this.panic();
          break;
      }
    };
  }

  createEmptyVoice(index) {
    return {
      index,
      active: false,
      gate: false,
      note: 60,
      channel: 1,
      velocity: 0.8,
      age: 0,
      targetFreq: 261.63,
      currentFreq: 261.63,
      phase1: Math.random(),
      phase2: Math.random(),
      phase3: Math.random(),
      subPhase: Math.random(),
      // MPE per-voice modulation (smoothed)
      mpeBend: 0,
      mpeBendTarget: 0,
      mpeSlide: 0.5,
      mpeSlideTarget: 0.5,
      mpePressure: 0,
      mpePressureTarget: 0,
      cutoffOffset: 0,
      // Filter ZDF 4-stage states
      s1: 0, s2: 0, s3: 0, s4: 0,
      // Envelopes: 0=idle, 1=attack, 2=decay, 3=sustain, 4=release
      ampStage: 0,
      ampEnv: 0,
      fltStage: 0,
      fltEnv: 0,
    };
  }

  midiToFreq(note) {
    return 440.0 * Math.pow(2.0, (note - 69.0) / 12.0);
  }

  panic() {
    this.monoNoteStack = [];
    for (const v of this.voices) {
      v.active = false;
      v.gate = false;
      v.ampStage = 0;
      v.ampEnv = 0;
      v.fltStage = 0;
      v.fltEnv = 0;
      v.s1 = v.s2 = v.s3 = v.s4 = 0;
    }
  }

  handleNoteOn(note, velocity, channel, cutoffOffset) {
    const vel = Math.max(0.01, Math.min(1.0, velocity / 127.0));
    const mode = this.params.voiceMode;

    if (mode === 'mono' || mode === 'legato') {
      const wasEmpty = this.monoNoteStack.length === 0;
      this.monoNoteStack = this.monoNoteStack.filter(n => n.note !== note);
      this.monoNoteStack.push({ note, velocity: vel, channel, cutoffOffset });

      const v = this.voices[0];
      const freq = this.midiToFreq(note);
      v.note = note;
      v.channel = channel;
      v.velocity = vel;
      v.cutoffOffset = cutoffOffset;
      v.targetFreq = freq;
      if (this.lastMonoFreq === 0 || (wasEmpty && this.params.glideTime < 0.002)) {
        v.currentFreq = freq;
      }
      this.lastMonoFreq = freq;
      v.active = true;
      v.gate = true;

      if (mode === 'mono' || wasEmpty || v.ampStage === 0 || v.ampStage === 4) {
        v.ampStage = 1;
        v.fltStage = 1;
      }
      // Reset MPE targets for fresh note if non-MPE channel
      if (!this.params.mpeEnabled) {
        v.mpeBendTarget = 0;
        v.mpeSlideTarget = 0.5;
        v.mpePressureTarget = 0;
      }
      return;
    }

    if (mode === 'unison') {
      // Trigger up to 4 stacked detuned voices
      const stackCount = 4;
      const baseFreq = this.midiToFreq(note);
      for (let i = 0; i < stackCount; i++) {
        const v = this.voices[i];
        v.note = note;
        v.channel = channel;
        v.velocity = vel;
        v.cutoffOffset = cutoffOffset;
        v.targetFreq = baseFreq;
        if (v.currentFreq === 0 || this.params.glideTime < 0.002) {
          v.currentFreq = baseFreq;
        }
        v.active = true;
        v.gate = true;
        v.ampStage = 1;
        v.fltStage = 1;
        v.age = ++this.voiceAgeCounter;
      }
      return;
    }

    // Polyphonic mode (8 voices with MPE channel matching or voice stealing)
    let chosen = null;
    // 1. Reuse voice already playing exact same note + channel
    chosen = this.voices.find(v => v.active && v.note === note && v.channel === channel);
    // 2. Otherwise pick an inactive voice
    if (!chosen) chosen = this.voices.find(v => !v.active);
    // 3. Otherwise pick voice in release stage with lowest envelope
    if (!chosen) {
      let lowest = Infinity;
      for (const v of this.voices) {
        if (v.ampStage === 4 && v.ampEnv < lowest) {
          lowest = v.ampEnv;
          chosen = v;
        }
      }
    }
    // 4. Otherwise steal oldest voice
    if (!chosen) {
      chosen = this.voices.reduce((oldest, v) => (v.age < oldest.age ? v : oldest), this.voices[0]);
    }

    const freq = this.midiToFreq(note);
    chosen.note = note;
    chosen.channel = channel;
    chosen.velocity = vel;
    chosen.cutoffOffset = cutoffOffset;
    chosen.targetFreq = freq;
    chosen.currentFreq = this.params.glideTime > 0.003 && chosen.currentFreq > 0 ? chosen.currentFreq : freq;
    chosen.active = true;
    chosen.gate = true;
    chosen.ampStage = 1;
    chosen.fltStage = 1;
    chosen.age = ++this.voiceAgeCounter;
    chosen.mpeBend = 0;
    chosen.mpeBendTarget = 0;
    chosen.mpeSlide = 0.5;
    chosen.mpeSlideTarget = 0.5;
    chosen.mpePressure = 0;
    chosen.mpePressureTarget = 0;
  }

  handleNoteOff(note, channel) {
    const mode = this.params.voiceMode;

    if (mode === 'mono' || mode === 'legato') {
      this.monoNoteStack = this.monoNoteStack.filter(n => n.note !== note);
      const v = this.voices[0];
      if (this.monoNoteStack.length > 0) {
        const prev = this.monoNoteStack[this.monoNoteStack.length - 1];
        v.note = prev.note;
        v.channel = prev.channel;
        v.targetFreq = this.midiToFreq(prev.note);
        if (mode === 'mono') {
          v.ampStage = 1;
          v.fltStage = 1;
        }
      } else {
        v.gate = false;
        if (v.ampStage !== 0) v.ampStage = 4;
        if (v.fltStage !== 0) v.fltStage = 4;
      }
      return;
    }

    if (mode === 'unison') {
      for (let i = 0; i < 4; i++) {
        const v = this.voices[i];
        if (v.active && v.note === note) {
          v.gate = false;
          v.ampStage = 4;
          v.fltStage = 4;
        }
      }
      return;
    }

    for (const v of this.voices) {
      if (v.active && v.note === note && (!this.params.mpeEnabled || channel === 1 || v.channel === channel)) {
        v.gate = false;
        v.ampStage = 4;
        v.fltStage = 4;
      }
    }
  }

  handleMpeBend(channel, normalizedValue) {
    for (const v of this.voices) {
      if (v.active && (channel === 1 || v.channel === channel || !this.params.mpeEnabled)) {
        v.mpeBendTarget = normalizedValue;
      }
    }
  }

  handleMpeSlide(channel, normalizedValue) {
    for (const v of this.voices) {
      if (v.active && (channel === 1 || v.channel === channel || !this.params.mpeEnabled)) {
        v.mpeSlideTarget = normalizedValue;
      }
    }
  }

  handleMpePressure(channel, normalizedValue) {
    for (const v of this.voices) {
      if (v.active && (channel === 1 || v.channel === channel || !this.params.mpeEnabled)) {
        v.mpePressureTarget = normalizedValue;
      }
    }
  }

  polyBlep(t, dt) {
    if (t < dt) {
      const x = t / dt;
      return x + x - x * x - 1.0;
    } else if (t > 1.0 - dt) {
      const x = (t - 1.0) / dt;
      return x * x + x + x + 1.0;
    }
    return 0.0;
  }

  renderOsc(wave, phase, dt, pw) {
    if (wave === 'saw') {
      let val = 2.0 * phase - 1.0;
      val -= this.polyBlep(phase, dt);
      return val;
    }
    if (wave === 'ramp') {
      let val = 1.0 - 2.0 * phase;
      val += this.polyBlep(phase, dt);
      return val;
    }
    if (wave === 'pulse') {
      let val = phase < pw ? 1.0 : -1.0;
      val += this.polyBlep(phase, dt);
      val -= this.polyBlep((phase - pw + 1.0) % 1.0, dt);
      return val;
    }
    // Triangle (soft analog rounded peak)
    const tri = 4.0 * Math.abs(phase - 0.5) - 1.0;
    return tri;
  }

  stepEnvelope(stage, value, attack, decay, sustain, release) {
    const sr = this.sampleRate;
    if (stage === 1) {
      const step = 1.0 / Math.max(1.0, attack * sr);
      value += step;
      if (value >= 1.0) {
        value = 1.0;
        stage = 2;
      }
    } else if (stage === 2) {
      const coeff = Math.exp(-3.5 / Math.max(1.0, decay * sr));
      value = sustain + (value - sustain) * coeff;
      if (Math.abs(value - sustain) < 0.0005) {
        value = sustain;
        stage = 3;
      }
    } else if (stage === 3) {
      value = sustain;
    } else if (stage === 4) {
      const coeff = Math.exp(-4.2 / Math.max(1.0, release * sr));
      value *= coeff;
      if (value < 0.0002) {
        value = 0.0;
        stage = 0;
      }
    }
    return [stage, value];
  }

  fastTanh(x) {
    // Smooth Padé-like saturation for warm analog transistor clipping
    if (x < -3.0) return -1.0;
    if (x > 3.0) return 1.0;
    const x2 = x * x;
    return (x * (27.0 + x2)) / (27.0 + 9.0 * x2);
  }

  process(inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const left = output[0];
    const right = output.length > 1 ? output[1] : left;
    const blockSize = left.length;

    const p = this.params;
    const invSr = this.invSampleRate;
    const paramSmoothCoeff = 0.0045;

    const oct1Mult = Math.pow(2.0, p.osc1Octave);
    const oct2Mult = Math.pow(2.0, p.osc2Octave);
    const oct3Mult = Math.pow(2.0, p.osc3Octave);

    const tune1Ratio = Math.pow(2.0, (p.osc1Tune + p.osc1Fine * 0.01) / 12.0);
    const tune2Ratio = Math.pow(2.0, (p.osc2Tune + p.osc2Fine * 0.01) / 12.0);
    const glideCoeff = p.glideTime > 0.001 ? Math.exp(-1.0 / (p.glideTime * this.sampleRate)) : 0.0;

    const unisonOffsets = [-1.0, -0.33, 0.33, 1.0];

    for (let i = 0; i < blockSize; i++) {
      // De-zipper continuous parameters
      this.smoothCutoff += (p.cutoff - this.smoothCutoff) * paramSmoothCoeff;
      this.smoothResonance += (p.resonance - this.smoothResonance) * paramSmoothCoeff;
      this.smoothDrive += (p.drive - this.smoothDrive) * paramSmoothCoeff;
      this.smoothMaster += (p.masterVolume - this.smoothMaster) * paramSmoothCoeff;

      // Global LFO advance
      this.prevLfoPhase = this.lfoPhase;
      this.lfoPhase += p.lfoRate * invSr;
      if (this.lfoPhase >= 1.0) {
        this.lfoPhase -= 1.0;
        this.shValue = Math.random() * 2.0 - 1.0;
      }

      let lfoVal = 0.0;
      if (p.lfoWave === 'sine') {
        lfoVal = Math.sin(this.lfoPhase * 6.283185307);
      } else if (p.lfoWave === 'triangle') {
        lfoVal = 1.0 - 4.0 * Math.abs(Math.round(this.lfoPhase - 0.25) - (this.lfoPhase - 0.25));
      } else if (p.lfoWave === 'saw') {
        lfoVal = 2.0 * this.lfoPhase - 1.0;
      } else if (p.lfoWave === 'square') {
        lfoVal = this.lfoPhase < 0.5 ? 1.0 : -1.0;
      } else {
        lfoVal = this.shValue;
      }

      // Noise generation (shared white/pink per sample)
      const white = Math.random() * 2.0 - 1.0;
      let noiseSample = white;
      if (p.noiseType === 'pink') {
        this.b0 = 0.99886 * this.b0 + white * 0.0555179;
        this.b1 = 0.99332 * this.b1 + white * 0.0750759;
        this.b2 = 0.96900 * this.b2 + white * 0.1538520;
        this.b3 = 0.86650 * this.b3 + white * 0.3104856;
        this.b4 = 0.55000 * this.b4 + white * 0.5329522;
        this.b5 = -0.7616 * this.b5 - white * 0.0168980;
        noiseSample = (this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + white * 0.5362) * 0.11;
        this.b6 = white * 0.115926;
      }

      let mixL = 0.0;
      let mixR = 0.0;

      for (let vIdx = 0; vIdx < this.maxVoices; vIdx++) {
        const v = this.voices[vIdx];
        if (!v.active) continue;

        // Smooth MPE expressions
        v.mpeBend += (v.mpeBendTarget - v.mpeBend) * 0.01;
        v.mpeSlide += (v.mpeSlideTarget - v.mpeSlide) * 0.01;
        v.mpePressure += (v.mpePressureTarget - v.mpePressure) * 0.01;

        // Glide frequency smoothing
        if (glideCoeff > 0.0) {
          v.currentFreq = v.targetFreq + (v.currentFreq - v.targetFreq) * glideCoeff;
        } else {
          v.currentFreq = v.targetFreq;
        }

        // Step Envelopes
        const ampRes = this.stepEnvelope(v.ampStage, v.ampEnv, p.ampAttack, p.ampDecay, p.ampSustain, p.ampRelease);
        v.ampStage = ampRes[0];
        v.ampEnv = ampRes[1];

        const fltRes = this.stepEnvelope(v.fltStage, v.fltEnv, p.filterAttack, p.filterDecay, p.filterSustain, p.filterRelease);
        v.fltStage = fltRes[0];
        v.fltEnv = fltRes[1];

        if (v.ampStage === 0) {
          v.active = false;
          continue;
        }

        // Pitch calculation with LFO + MPE Bend + Unison detune
        const mpeBendSemis = p.mpeEnabled ? v.mpeBend * p.mpePitchBendRange : v.mpeBend * 2.0;
        const lfoPitchDepth = p.lfoToPitch + (p.mpeEnabled ? v.mpePressure * p.mpePressToLfo * 1.5 : 0);
        const lfoSemis = lfoVal * lfoPitchDepth;
        const unisonCents = p.voiceMode === 'unison' ? unisonOffsets[vIdx % 4] * p.unisonDetune * 35.0 : 0.0;
        const totalPitchMult = Math.pow(2.0, (mpeBendSemis + lfoSemis + unisonCents * 0.01) / 12.0);

        const baseF = v.currentFreq * totalPitchMult;
        const f1 = Math.min(this.sampleRate * 0.45, baseF * oct1Mult * tune1Ratio);
        const f2 = Math.min(this.sampleRate * 0.45, baseF * oct2Mult * tune2Ratio);
        const f3 = Math.min(this.sampleRate * 0.45, baseF * oct3Mult);
        const fSub = Math.min(this.sampleRate * 0.45, baseF * 0.5);

        const dt1 = f1 * invSr;
        const dt2 = f2 * invSr;
        const dt3 = f3 * invSr;
        const dtSub = fSub * invSr;

        v.phase1 = (v.phase1 + dt1) % 1.0;
        v.phase2 = (v.phase2 + dt2) % 1.0;
        v.phase3 = (v.phase3 + dt3) % 1.0;
        v.subPhase = (v.subPhase + dtSub) % 1.0;

        const pw1 = Math.max(0.05, Math.min(0.95, p.osc1Pw + lfoVal * p.lfoToPw));
        const pw2 = Math.max(0.05, Math.min(0.95, p.osc2Pw + lfoVal * p.lfoToPw));

        const s1 = p.osc1Level > 0.001 ? this.renderOsc(p.osc1Wave, v.phase1, dt1, pw1) * p.osc1Level : 0.0;
        const s2 = p.osc2Level > 0.001 ? this.renderOsc(p.osc2Wave, v.phase2, dt2, pw2) * p.osc2Level : 0.0;
        const s3 = p.osc3Level > 0.001 ? this.renderOsc(p.osc3Wave, v.phase3, dt3, 0.5) * p.osc3Level : 0.0;
        const sSub = p.subLevel > 0.001 ? (v.subPhase < 0.5 ? 1.0 : -1.0) * p.subLevel : 0.0;
        const sNoise = p.noiseLevel > 0.001 ? noiseSample * p.noiseLevel : 0.0;

        let oscSum = (s1 + s2 + s3 + sSub + sNoise) * 0.36;

        // Nonlinear analog pre-filter drive
        const driveGain = 1.0 + this.smoothDrive * 3.8;
        oscSum = this.fastTanh(oscSum * driveGain);

        // Compute dynamic filter cutoff (Hz -> ZDF g)
        const keyOffsetOct = ((v.note - 60) / 12.0) * p.filterKeyTrack;
        const envOct = v.fltEnv * p.filterContour * 5.2 * (1.0 - p.velocityToFilter * 0.4 + v.velocity * p.velocityToFilter * 0.6);
        const lfoOct = lfoVal * p.lfoToCutoff * 3.5;
        const mpeSlideOct = p.mpeEnabled ? (v.mpeSlide - 0.5) * 2.0 * p.mpeSlideToCutoff * 3.5 : 0.0;
        const mpePressOct = p.mpeEnabled ? v.mpePressure * p.mpePressToCutoff * 3.2 : 0.0;
        const stepLockOct = v.cutoffOffset * 4.0;

        const modCutoff = Math.max(
          20.0,
          Math.min(this.sampleRate * 0.44, this.smoothCutoff * Math.pow(2.0, keyOffsetOct + envOct + lfoOct + mpeSlideOct + mpePressOct + stepLockOct))
        );

        // Zero-Delay Feedback (ZDF) 4-pole Moog Transistor Ladder Filter
        const g = Math.tan(Math.PI * modCutoff * invSr);
        const G = g / (1.0 + g);
        const k = this.smoothResonance * 3.92; // 4.0 is theoretical self-oscillation threshold

        const G2 = G * G;
        const G3 = G2 * G;
        const G4 = G3 * G;

        const S = G3 * v.s1 + G2 * v.s2 + G * v.s3 + v.s4;
        const u = (oscSum - k * S) / (1.0 + k * G4);

        // 4 cascaded one-pole TPT stages with subtle inter-stage transistor saturation
        const v1 = (u - v.s1) * G;
        const y1 = this.fastTanh(v1 + v.s1);
        v.s1 = y1 + v1;

        const v2 = (y1 - v.s2) * G;
        const y2 = this.fastTanh(v2 + v.s2);
        v.s2 = y2 + v2;

        const v3 = (y2 - v.s3) * G;
        const y3 = this.fastTanh(v3 + v.s3);
        v.s3 = y3 + v3;

        const v4 = (y3 - v.s4) * G;
        const y4 = this.fastTanh(v4 + v.s4);
        v.s4 = y4 + v4;

        // 12 dB/oct (2-pole) vs 24 dB/oct (4-pole) output selection
        let filtered = p.filterSlope === 12 ? y2 : y4;

        // Resonance gain compensation (keeps bass punchy when resonance increases)
        filtered *= 1.0 + this.smoothResonance * 0.45;

        // VCA Envelope + MPE Pressure boost
        const mpeAmpBoost = p.mpeEnabled ? 1.0 + v.mpePressure * p.mpePressToAmp * 0.55 : 1.0;
        const voiceOut = filtered * v.ampEnv * (0.45 + v.velocity * 0.55) * mpeAmpBoost;

        // Gentle stereo spread in poly/unison modes
        let pan = 0.5;
        if (p.voiceMode === 'unison') {
          pan = 0.25 + (vIdx % 4) * 0.166;
        } else if (p.voiceMode === 'poly') {
          pan = 0.38 + (vIdx / Math.max(1, this.maxVoices - 1)) * 0.24;
        }
        mixL += voiceOut * Math.cos(pan * 1.5707963);
        mixR += voiceOut * Math.sin(pan * 1.5707963);
      }

      // Master gain + gentle output safety limiter
      const outL = this.fastTanh(mixL * this.smoothMaster * 0.85);
      const outR = this.fastTanh(mixR * this.smoothMaster * 0.85);
      left[i] = outL;
      right[i] = outR;
    }

    return true;
  }
}

registerProcessor('ladder-synth-processor', LadderSynthProcessor);
`;
