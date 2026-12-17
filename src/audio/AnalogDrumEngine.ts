export type DrumChannel = 'kick' | 'snare' | 'hat' | 'perc';

export interface DrumLoopPattern {
  id: string;
  name: string;
  description: string;
  recommendedBpm: number;
  // 16 steps: 0 = off, 1 = ghost/normal, 2 = heavy accent
  kick: number[];
  snare: number[];
  hat: number[];
  perc: number[];
  // Low industrial pitch offsets (semitones around deep fundamental 58 Hz)
  percPitch: number[];
}

export const MOOG_DRUM_LOOPS: DrumLoopPattern[] = [
  {
    id: 'dark-industrial-halftime',
    name: 'Dark Industrial Halftime',
    description: 'Важкий повільний індастріал із глибоким суб-кіком, темним снейром на 3-тю долю та металевою перкусією.',
    recommendedBpm: 92,
    kick:      [2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0],
    snare:     [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1],
    hat:       [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0],
    perc:      [0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0],
    percPitch: [0, 0, 0, 0, 2, 0, 0, -3, 0, 0, 0, 0, 0, -5, 0, 0],
  },
  {
    id: 'midtempo-dark-stomp',
    name: 'Midtempo Dark Stomp',
    description: 'Похмурий перевантажений мідтемпо-ритм у дусі темного електро-індастріалу.',
    recommendedBpm: 102,
    kick:      [2, 0, 0, 0, 2, 0, 0, 1, 2, 0, 0, 0, 2, 0, 1, 0],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
    hat:       [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 2, 0],
    perc:      [0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
    percPitch: [0, 0, 0, -2, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, -4],
  },
  {
    id: 'coldwave-darkwave',
    name: 'Coldwave / Darkwave',
    description: 'Холодний похмурий пост-панк / дарквейв драм-машинний пульс із сухим темним робочим.',
    recommendedBpm: 112,
    kick:      [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 0, 0],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
    hat:       [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    perc:      [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0],
    percPitch: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -3, 0],
  },
  {
    id: 'warehouse-rumble',
    name: 'Warehouse Dark Techno',
    description: 'Підземне темне техно з низьким гулом, приглушеними хетами та глибокими томами.',
    recommendedBpm: 124,
    kick:      [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
    snare:     [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0],
    hat:       [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    perc:      [0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0],
    percPitch: [0, 0, 0, -5, 0, -2, 0, 0, 0, 0, 0, 0, 0, -7, 0, 0],
  },
  {
    id: 'cinematic-noir',
    name: 'Cinematic Dark Noir',
    description: 'Повільний кінематографічний пульс із масивним низом і далекими індустріальними ударами.',
    recommendedBpm: 84,
    kick:      [2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    snare:     [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
    hat:       [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    perc:      [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0],
    percPitch: [0, 0, 0, -4, 0, 0, 0, 0, 0, 0, 0, -7, 0, 0, 0, 0],
  },
  {
    id: 'dark-trip-dub',
    name: 'Subterranean Trip-Hop',
    description: 'Вʼязкий темний тріп-хоп / даб-грув із глибокими суб-ударами та пильними хетами.',
    recommendedBpm: 88,
    kick:      [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
    hat:       [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    perc:      [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0],
    percPitch: [0, 0, -2, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 0, -7, 0],
  },
  {
    id: 'cyberpunk-night-city',
    name: 'Cyberpunk: Night City Midtempo',
    description: 'Агресивний кіберпанк-мідтемпо з важким перевантаженим кіком, ударним снейром та індустріальним металом.',
    recommendedBpm: 100,
    kick:      [2, 0, 0, 1, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0, 0, 1],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 2, 0, 0, 0],
    hat:       [1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 1, 2, 0],
    perc:      [0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 2],
    percPitch: [0, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 0, 0, -2, 0, -7],
  },
  {
    id: 'cyberpunk-darksynth-chase',
    name: 'Cyberpunk: Darksynth Chase',
    description: 'Драйвовий дистопічний дарксинт-біт із подвійним кіком і напруженою металевою пульсацією.',
    recommendedBpm: 118,
    kick:      [2, 0, 1, 0, 2, 0, 0, 1, 2, 0, 1, 0, 2, 0, 1, 1],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
    hat:       [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
    perc:      [0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 0, 0],
    percPitch: [0, 0, 0, -3, 0, 0, 2, 0, 0, 0, 0, -5, 0, 0, 0, 0],
  },
  {
    id: 'cyberpunk-megacorp-glitch',
    name: 'Cyberpunk: Megacorp Sub-Break',
    description: 'Ламаний кіберпанк-брейкбіт із масивним низом і механічними сталевими акцентами.',
    recommendedBpm: 96,
    kick:      [2, 0, 0, 0, 0, 0, 2, 1, 0, 0, 2, 0, 0, 1, 0, 0],
    snare:     [0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1],
    hat:       [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 2, 1],
    perc:      [0, 1, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 2, 0],
    percPitch: [0, 3, 0, -4, 0, 0, 0, 0, 0, 0, 0, -6, 0, 0, -2, 0],
  },
];

export interface DrumEngineConfig {
  playing: boolean;
  patternId: string;
  bpm: number;
  swing: number;
  volume: number; // 0..1
  tone: number; // 350..12000 Hz dark analog lowpass bus filter
  space: number; // 0..1 dark warehouse reverb mix
  mutes: Record<DrumChannel, boolean>;
}

export class AnalogDrumEngine {
  private ctx: AudioContext | null = null;
  private busGain: GainNode | null = null;
  private busFilter: BiquadFilterNode | null = null;
  private busDrive: WaveShaperNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private reverbFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private timerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  private config: DrumEngineConfig = {
    playing: false,
    patternId: MOOG_DRUM_LOOPS[0].id,
    bpm: 92,
    swing: 0.08,
    volume: 0.72,
    tone: 3400,
    space: 0.36,
    mutes: { kick: false, snare: false, hat: false, perc: false },
  };

  private onStepChange?: (step: number) => void;

  public setOnStepChange(cb: (step: number) => void): void {
    this.onStepChange = cb;
  }

  public attachToContext(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx === ctx && this.busGain) return;
    this.ctx = ctx;

    this.busGain = ctx.createGain();
    this.busGain.gain.value = this.config.volume;

    // Warm dark analog bus filter
    this.busFilter = ctx.createBiquadFilter();
    this.busFilter.type = 'lowpass';
    this.busFilter.frequency.value = this.config.tone;
    this.busFilter.Q.value = 0.85;

    // Heavy tape/transistor saturation for dark punch
    this.busDrive = ctx.createWaveShaper();
    this.busDrive.curve = this.makeDarkSaturationCurve(3.4);
    this.busDrive.oversample = '2x';

    // Procedural dark warehouse reverb send
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.createDarkWarehouseImpulse(ctx, 1.35);

    this.reverbFilter = ctx.createBiquadFilter();
    this.reverbFilter.type = 'lowpass';
    this.reverbFilter.frequency.value = 1450;

    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = this.config.space * 0.65;

    // Routing:
    // Dry saturated path: busDrive -> busFilter -> busGain -> destination
    // Wet dark room path: reverbSend -> reverbNode -> reverbFilter -> busGain -> destination
    this.busDrive.connect(this.busFilter);
    this.busFilter.connect(this.busGain);

    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbFilter);
    this.reverbFilter.connect(this.busGain);

    this.busGain.connect(destination);

    // Pre-generate 1.5s dark-tinted noise buffer
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Subtle low-pass tilt so noise feels dusty/analog rather than harsh digital hiss
      last = last * 0.35 + white * 0.65;
      data[i] = last;
    }
    this.noiseBuffer = buffer;
  }

  private createDarkWarehouseImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 2.8);
        const white = Math.random() * 2 - 1;
        // Progressive dark damping over time
        const damp = 0.68 + t * 0.26;
        lp = lp * damp + white * (1 - damp);
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  private makeDarkSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Asymmetric warm dark transistor clipping
      const shaped = Math.tanh((x + 0.06 * x * x) * amount) / Math.tanh(amount);
      curve[i] = shaped;
    }
    return curve;
  }

  public updateConfig(next: DrumEngineConfig): void {
    const wasPlaying = this.config.playing;
    this.config = { ...next, mutes: { ...next.mutes } };

    if (this.ctx && this.busGain && this.busFilter && this.reverbSend) {
      const now = this.ctx.currentTime;
      this.busGain.gain.setTargetAtTime(this.config.volume, now, 0.015);
      this.busFilter.frequency.setTargetAtTime(this.config.tone, now, 0.02);
      this.reverbSend.gain.setTargetAtTime(this.config.space * 0.65, now, 0.02);
    }

    if (this.config.playing && !wasPlaying) {
      this.start();
    } else if (!this.config.playing && wasPlaying) {
      this.stop();
    }
  }

  private start(): void {
    if (!this.ctx) return;
    this.currentStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.035;

    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => this.schedulerTick(), 20);
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentStep = 0;
    if (this.onStepChange) this.onStepChange(-1);
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.config.playing || !this.busDrive) return;
    const now = this.ctx.currentTime;
    const pattern =
      MOOG_DRUM_LOOPS.find((p) => p.id === this.config.patternId) || MOOG_DRUM_LOOPS[0];

    const stepDur = (60 / Math.max(40, this.config.bpm)) * 0.25; // 16th note
    const lookahead = 0.085;

    while (this.nextStepTime < now + lookahead) {
      const idx = this.currentStep % 16;
      const isOdd = idx % 2 === 1;
      const swingOffset = isOdd ? stepDur * this.config.swing * 0.5 : 0;
      const hitTime = this.nextStepTime;

      if (!this.config.mutes.kick && pattern.kick[idx] > 0) {
        this.triggerDarkKick(hitTime, pattern.kick[idx] === 2 ? 1.0 : 0.68);
      }
      if (!this.config.mutes.snare && pattern.snare[idx] > 0) {
        this.triggerDarkSnare(hitTime, pattern.snare[idx] === 2 ? 0.96 : 0.52);
      }
      if (!this.config.mutes.hat && pattern.hat[idx] > 0) {
        this.triggerDarkHat(hitTime, pattern.hat[idx] === 2);
      }
      if (!this.config.mutes.perc && pattern.perc[idx] > 0) {
        const pitchSemis = pattern.percPitch[idx] ?? 0;
        this.triggerIndustrialPerc(hitTime, pitchSemis, pattern.perc[idx] === 2 ? 0.92 : 0.55);
      }

      const visualStep = idx;
      const delayMs = Math.max(0, (hitTime - now) * 1000);
      window.setTimeout(() => {
        if (this.config.playing && this.onStepChange) {
          this.onStepChange(visualStep);
        }
      }, delayMs);

      this.currentStep = (this.currentStep + 1) % 16;
      this.nextStepTime += stepDur + (isOdd ? -swingOffset : swingOffset);
    }
  }

  // Deep Dark Sub-Heavy Analog Kick (heavy chest thump + subtle warehouse rumble)
  private triggerDarkKick(time: number, accent: number): void {
    if (!this.ctx || !this.busDrive) return;

    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(112 * (0.94 + accent * 0.1), time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(31, time + 0.34);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, time);
    lp.frequency.exponentialRampToValueAtTime(110, time + 0.25);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(1.05 * accent, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0008, time + 0.38);

    osc.connect(lp);
    lp.connect(amp);
    amp.connect(this.busDrive);

    // Subtle dark low rumble into warehouse reverb
    if (this.reverbSend) {
      const rumbleSend = this.ctx.createGain();
      rumbleSend.gain.value = 0.28 * accent;
      amp.connect(rumbleSend);
      rumbleSend.connect(this.reverbSend);
    }

    // Muted low-mid beater transient (dark thud, no bright click)
    if (this.noiseBuffer) {
      const thud = this.ctx.createBufferSource();
      thud.buffer = this.noiseBuffer;
      const thudFlt = this.ctx.createBiquadFilter();
      thudFlt.type = 'bandpass';
      thudFlt.frequency.value = 380;
      thudFlt.Q.value = 1.2;
      const thudGain = this.ctx.createGain();
      thudGain.gain.setValueAtTime(0.001, time);
      thudGain.gain.linearRampToValueAtTime(0.32 * accent, time + 0.002);
      thudGain.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

      thud.connect(thudFlt);
      thudFlt.connect(thudGain);
      thudGain.connect(this.busDrive);
      thud.start(time, Math.random() * 0.4, 0.04);
    }

    osc.start(time);
    osc.stop(time + 0.4);
  }

  // Dark Industrial Cavernous Snare (deep tuned body + dark low-mid filtered noise + room tail)
  private triggerDarkSnare(time: number, accent: number): void {
    if (!this.ctx || !this.busDrive || !this.noiseBuffer) return;

    // Heavy low body
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(152, time);
    body.frequency.exponentialRampToValueAtTime(76, time + 0.11);

    bodyGain.gain.setValueAtTime(0.001, time);
    bodyGain.gain.linearRampToValueAtTime(0.55 * accent, time + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    body.connect(bodyGain);
    bodyGain.connect(this.busDrive);
    body.start(time);
    body.stop(time + 0.19);

    // Dark mid-range analog noise crack (no bright disco sizzle)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, time);
    bp.frequency.exponentialRampToValueAtTime(520, time + 0.24);
    bp.Q.value = 0.9;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, time);
    nGain.gain.linearRampToValueAtTime(0.68 * accent, time + 0.005);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.27);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.busDrive);

    if (this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.72 * accent;
      nGain.connect(wet);
      wet.connect(this.reverbSend);
    }

    noise.start(time, Math.random() * 0.5, 0.3);
  }

  // Dusty Dark Analog Hi-Hat (low-passed metallic grit, restrained level)
  private triggerDarkHat(time: number, isOpenAccent: boolean): void {
    if (!this.ctx || !this.busDrive || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isOpenAccent ? 3400 : 4200, time);
    bp.Q.value = 2.4;

    const gain = this.ctx.createGain();
    const decay = isOpenAccent ? 0.14 : 0.036;
    const level = isOpenAccent ? 0.18 : 0.11;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + decay);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.busDrive);

    if (this.reverbSend && isOpenAccent) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.35;
      gain.connect(wet);
      wet.connect(this.reverbSend);
    }

    noise.start(time, Math.random() * 0.6, decay + 0.02);
  }

  // Dark Industrial Metal Clang / Deep Modular Floor Tom (replaces acid zap)
  private triggerIndustrialPerc(time: number, semitones: number, accent: number): void {
    if (!this.ctx || !this.busDrive) return;

    const fundamental = 64 * Math.pow(2, semitones / 12);

    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(fundamental * 1.18, time);
    carrier.frequency.exponentialRampToValueAtTime(fundamental, time + 0.09);

    // Inharmonic metallic FM ratio (1.414 / sqrt(2) for dark industrial steel character)
    mod.type = 'sine';
    mod.frequency.setValueAtTime(fundamental * 2.83, time);
    modGain.gain.setValueAtTime(fundamental * 2.2, time);
    modGain.gain.exponentialRampToValueAtTime(4, time + 0.14);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1150 * accent + 260, time);
    lp.frequency.exponentialRampToValueAtTime(190, time + 0.24);
    lp.Q.value = 2.6;

    amp.gain.setValueAtTime(0.001, time);
    amp.gain.linearRampToValueAtTime(0.46 * accent, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0008, time + 0.28);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(lp);
    lp.connect(amp);
    amp.connect(this.busDrive);

    if (this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.85 * accent;
      amp.connect(wet);
      wet.connect(this.reverbSend);
    }

    mod.start(time);
    carrier.start(time);
    mod.stop(time + 0.3);
    carrier.stop(time + 0.3);
  }

  public dispose(): void {
    this.stop();
  }
}
