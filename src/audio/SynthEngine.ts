import { PARAMETER_DESCRIPTORS } from '../data/presets';
import {
  MidiCcMap,
  MidiDeviceInfo,
  MidiEventLogEntry,
  MpeVoiceTelemetry,
  NumericParamKey,
  SequencerState,
  SynthParams,
} from '../types/synth';
import { LADDER_WORKLET_CODE } from './ladderWorkletCode';

export type LatencyMode = 'interactive' | 'balanced' | 'playback';

export class SynthEngine {
  private ctx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private midiAccess: MIDIAccess | null = null;
  private isReady = false;
  private latencyMode: LatencyMode = 'interactive';

  private currentParams: SynthParams;
  private ccMap: MidiCcMap = {};
  private learningParam: NumericParamKey | null = null;

  // Sequencer timing
  private seqTimer: number | null = null;
  private seqState: SequencerState | null = null;
  private nextStepTime = 0;
  private pingPongDir = 1;
  private activeSeqNotes: Array<{ note: number; channel: number; offTime: number }> = [];

  // Telemetry & callbacks
  private activeMpeVoices: Map<number, MpeVoiceTelemetry> = new Map();
  private onParamChange?: (key: NumericParamKey, value: number, viaMidi: boolean, normalizedCc?: number) => void;
  private onMidiLearnComplete?: (key: NumericParamKey, cc: number) => void;
  private onMidiDevicesChange?: (devices: MidiDeviceInfo[]) => void;
  private onMidiEvent?: (entry: MidiEventLogEntry) => void;
  private onStepChange?: (stepIndex: number) => void;
  private onMpeTelemetry?: (voices: MpeVoiceTelemetry[]) => void;

  private midiLogCounter = 0;

  constructor(initialParams: SynthParams, initialCcMap: MidiCcMap) {
    this.currentParams = { ...initialParams };
    this.ccMap = { ...initialCcMap };
  }

  public setCallbacks(callbacks: {
    onParamChange?: (key: NumericParamKey, value: number, viaMidi: boolean, normalizedCc?: number) => void;
    onMidiLearnComplete?: (key: NumericParamKey, cc: number) => void;
    onMidiDevicesChange?: (devices: MidiDeviceInfo[]) => void;
    onMidiEvent?: (entry: MidiEventLogEntry) => void;
    onStepChange?: (stepIndex: number) => void;
    onMpeTelemetry?: (voices: MpeVoiceTelemetry[]) => void;
  }) {
    this.onParamChange = callbacks.onParamChange;
    this.onMidiLearnComplete = callbacks.onMidiLearnComplete;
    this.onMidiDevicesChange = callbacks.onMidiDevicesChange;
    this.onMidiEvent = callbacks.onMidiEvent;
    this.onStepChange = callbacks.onStepChange;
    this.onMpeTelemetry = callbacks.onMpeTelemetry;
  }

  public async initAudio(latencyMode: LatencyMode = this.latencyMode): Promise<{ sampleRate: number; baseLatencyMs: number }> {
    this.latencyMode = latencyMode;

    if (this.ctx && this.ctx.state !== 'closed') {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return this.getAudioMetrics();
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({
      latencyHint: latencyMode,
    });

    const blob = new Blob([LADDER_WORKLET_CODE], { type: 'application/javascript' });
    const workletUrl = URL.createObjectURL(blob);

    try {
      await this.ctx.audioWorklet.addModule(workletUrl);
      this.workletNode = new AudioWorkletNode(this.ctx, 'ladder-synth-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.72;

      this.workletNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.workletNode.port.postMessage({
        type: 'setParams',
        params: this.currentParams,
      });

      this.isReady = true;
    } finally {
      URL.revokeObjectURL(workletUrl);
    }

    return this.getAudioMetrics();
  }

  public async switchLatencyMode(mode: LatencyMode): Promise<{ sampleRate: number; baseLatencyMs: number }> {
    if (this.ctx && this.ctx.state !== 'closed') {
      await this.ctx.close();
      this.ctx = null;
      this.workletNode = null;
      this.analyser = null;
      this.isReady = false;
    }
    return this.initAudio(mode);
  }

  public getAudioMetrics(): { sampleRate: number; baseLatencyMs: number } {
    if (!this.ctx) {
      return { sampleRate: 48000, baseLatencyMs: 2.7 };
    }
    const base = typeof this.ctx.baseLatency === 'number' ? this.ctx.baseLatency : 0.0053;
    const out = typeof this.ctx.outputLatency === 'number' ? this.ctx.outputLatency : 0;
    const totalMs = Math.max(1.3, (base + out) * 1000);
    return {
      sampleRate: this.ctx.sampleRate,
      baseLatencyMs: Number(totalMs.toFixed(1)),
    };
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public isAudioActive(): boolean {
    return this.isReady && this.ctx !== null && this.ctx.state === 'running';
  }

  public async ensureRunning(): Promise<void> {
    if (!this.ctx) {
      await this.initAudio(this.latencyMode);
    } else if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public updateParams(params: SynthParams): void {
    this.currentParams = { ...params };
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'setParams',
        params: this.currentParams,
      });
    }
  }

  public setParam<K extends keyof SynthParams>(key: K, value: SynthParams[K]): void {
    this.currentParams[key] = value;
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'setParam',
        key,
        value,
      });
    }
  }

  public noteOn(note: number, velocity = 100, channel = 1, cutoffOffset = 0): void {
    void this.ensureRunning();
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'noteOn',
        note,
        velocity,
        channel,
        cutoffOffset,
      });
    }

    const voiceId = this.currentParams.mpeEnabled ? channel : note;
    this.activeMpeVoices.set(voiceId, {
      id: voiceId,
      channel,
      note,
      velocity,
      bend: 0,
      slide: 0.5,
      pressure: 0,
      active: true,
    });
    this.emitMpeTelemetry();
  }

  public noteOff(note: number, channel = 1): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'noteOff',
        note,
        channel,
      });
    }
    const voiceId = this.currentParams.mpeEnabled ? channel : note;
    if (this.activeMpeVoices.has(voiceId)) {
      this.activeMpeVoices.delete(voiceId);
      this.emitMpeTelemetry();
    } else {
      // Remove matching note across channels if Omni
      for (const [id, v] of this.activeMpeVoices.entries()) {
        if (v.note === note) {
          this.activeMpeVoices.delete(id);
        }
      }
      this.emitMpeTelemetry();
    }
  }

  public sendMpeBend(channel: number, normalizedBend: number): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'mpeBend',
        channel,
        value: normalizedBend,
      });
    }
    const existing = this.activeMpeVoices.get(channel);
    if (existing) {
      existing.bend = normalizedBend;
      this.emitMpeTelemetry();
    }
  }

  public sendMpeSlide(channel: number, normalizedSlide: number): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'mpeSlide',
        channel,
        value: normalizedSlide,
      });
    }
    const existing = this.activeMpeVoices.get(channel);
    if (existing) {
      existing.slide = normalizedSlide;
      this.emitMpeTelemetry();
    }
  }

  public sendMpePressure(channel: number, normalizedPressure: number): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'mpePressure',
        channel,
        value: normalizedPressure,
      });
    }
    const existing = this.activeMpeVoices.get(channel);
    if (existing) {
      existing.pressure = normalizedPressure;
      this.emitMpeTelemetry();
    }
  }

  public panic(): void {
    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'panic' });
    }
    this.activeMpeVoices.clear();
    this.activeSeqNotes = [];
    this.emitMpeTelemetry();
  }

  private emitMpeTelemetry(): void {
    if (this.onMpeTelemetry) {
      this.onMpeTelemetry(Array.from(this.activeMpeVoices.values()));
    }
  }

  // --- MIDI & MPE Hardware Access ---
  public async initMidi(): Promise<MidiDeviceInfo[]> {
    if (!navigator.requestMIDIAccess) {
      return [];
    }
    try {
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      const bindInputs = () => {
        if (!this.midiAccess) return;
        const devices: MidiDeviceInfo[] = [];
        this.midiAccess.inputs.forEach((input) => {
          devices.push({
            id: input.id,
            name: input.name || 'MIDI Device',
            manufacturer: input.manufacturer || 'Generic',
            state: input.state,
          });
          input.onmidimessage = (evt) => this.handleMidiMessage(evt);
        });
        if (this.onMidiDevicesChange) {
          this.onMidiDevicesChange(devices);
        }
      };

      bindInputs();
      this.midiAccess.onstatechange = () => bindInputs();

      const list: MidiDeviceInfo[] = [];
      this.midiAccess.inputs.forEach((input) => {
        list.push({
          id: input.id,
          name: input.name || 'MIDI Device',
          manufacturer: input.manufacturer || 'Generic',
          state: input.state,
        });
      });
      return list;
    } catch {
      return [];
    }
  }

  public setCcMap(map: MidiCcMap): void {
    this.ccMap = { ...map };
  }

  public setLearningParam(param: NumericParamKey | null): void {
    this.learningParam = param;
  }

  public simulateIncomingCc(cc: number, value0to127: number, channel = 1): void {
    const status = 0xb0 | ((channel - 1) & 0x0f);
    this.processMidiBytes(status, cc & 0x7f, value0to127 & 0x7f);
  }

  private handleMidiMessage(event: MIDIMessageEvent): void {
    const data = event.data;
    if (!data || data.length < 2) return;
    this.processMidiBytes(data[0], data[1], data.length > 2 ? data[2] : 0);
  }

  private processMidiBytes(status: number, data1: number, data2: number): void {
    const command = status & 0xf0;
    const channel = (status & 0x0f) + 1;

    if (command === 0x90 && data2 > 0) {
      this.noteOn(data1, data2, channel);
      this.logMidi(channel, 'noteOn', `Note ${data1} · Vel ${data2}`);
      return;
    }

    if (command === 0x80 || (command === 0x90 && data2 === 0)) {
      this.noteOff(data1, channel);
      this.logMidi(channel, 'noteOff', `Note ${data1}`);
      return;
    }

    // Pitch Bend (14-bit)
    if (command === 0xe0) {
      const lsb = data1;
      const msb = data2;
      const raw14 = (msb << 7) | lsb;
      const normalized = (raw14 - 8192) / 8192;
      this.sendMpeBend(channel, normalized);
      this.logMidi(channel, 'pitchBend', `Bend ${(normalized * 100).toFixed(0)}%`);
      return;
    }

    // Channel Pressure (MPE Aftertouch)
    if (command === 0xd0) {
      const normalized = data1 / 127;
      this.sendMpePressure(channel, normalized);
      this.logMidi(channel, 'aftertouch', `Press ${Math.round(normalized * 100)}%`);
      return;
    }

    // Control Change
    if (command === 0xb0) {
      const cc = data1;
      const val = data2;

      // MPE Per-Note Timbre / Slide (CC 74 on Member Channels 2-16 when MPE is enabled)
      if (this.currentParams.mpeEnabled && cc === 74 && channel >= 2) {
        const normalizedSlide = val / 127;
        this.sendMpeSlide(channel, normalizedSlide);
        this.logMidi(channel, 'cc', `MPE Slide CC74 = ${val}`);
        return;
      }

      // MIDI Learn assignment
      if (this.learningParam) {
        const target = this.learningParam;
        this.ccMap[target] = cc;
        this.learningParam = null;
        if (this.onMidiLearnComplete) {
          this.onMidiLearnComplete(target, cc);
        }
      }

      // Apply mapped parameter(s)
      const norm = val / 127;
      for (const desc of PARAMETER_DESCRIPTORS) {
        if (this.ccMap[desc.key] === cc) {
          let scaled: number;
          if (desc.curve === 'log' && desc.min > 0) {
            const minLog = Math.log(desc.min);
            const maxLog = Math.log(desc.max);
            scaled = Math.exp(minLog + norm * (maxLog - minLog));
          } else {
            scaled = desc.min + norm * (desc.max - desc.min);
          }
          scaled = Math.round(scaled / desc.step) * desc.step;
          scaled = Math.max(desc.min, Math.min(desc.max, scaled));
          this.setParam(desc.key, scaled);
          if (this.onParamChange) {
            this.onParamChange(desc.key, scaled, true, norm);
          }
        }
      }

      this.logMidi(channel, 'cc', `CC ${cc} = ${val}`);
    }
  }

  private logMidi(channel: number, type: MidiEventLogEntry['type'], detail: string): void {
    if (!this.onMidiEvent) return;
    this.onMidiEvent({
      id: ++this.midiLogCounter,
      timestamp: Date.now(),
      channel,
      type,
      detail,
    });
  }

  // --- Integrated Lookahead Step Sequencer ---
  public updateSequencerState(seq: SequencerState): void {
    const wasPlaying = this.seqState?.playing ?? false;
    this.seqState = seq;

    if (seq.playing && !wasPlaying) {
      void this.startSequencer();
    } else if (!seq.playing && wasPlaying) {
      this.stopSequencer();
    }
  }

  private async startSequencer(): Promise<void> {
    await this.ensureRunning();
    if (!this.ctx || !this.seqState) return;
    this.nextStepTime = this.ctx.currentTime + 0.04;
    this.pingPongDir = 1;

    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
    }

    this.seqTimer = window.setInterval(() => {
      this.schedulerTick();
    }, 20);
  }

  private stopSequencer(): void {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    for (const active of this.activeSeqNotes) {
      this.noteOff(active.note, active.channel);
    }
    this.activeSeqNotes = [];
  }

  private getStepDurationSec(seq: SequencerState): number {
    const beatSec = 60.0 / Math.max(40, seq.bpm);
    switch (seq.division) {
      case '1/8':
        return beatSec * 0.5;
      case '1/8T':
        return beatSec / 3.0;
      case '1/32':
        return beatSec * 0.125;
      case '1/16':
      default:
        return beatSec * 0.25;
    }
  }

  private advanceStepIndex(seq: SequencerState): number {
    const count = Math.max(1, seq.stepCount);
    const cur = seq.currentStep % count;
    if (seq.direction === 'reverse') {
      return (cur - 1 + count) % count;
    }
    if (seq.direction === 'random') {
      return Math.floor(Math.random() * count);
    }
    if (seq.direction === 'pingpong') {
      let next = cur + this.pingPongDir;
      if (next >= count) {
        this.pingPongDir = -1;
        next = Math.max(0, count - 2);
      } else if (next < 0) {
        this.pingPongDir = 1;
        next = Math.min(count - 1, 1);
      }
      return next;
    }
    return (cur + 1) % count;
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.seqState || !this.seqState.playing) return;
    const now = this.ctx.currentTime;

    // Release expired sequencer notes cleanly
    for (let i = this.activeSeqNotes.length - 1; i >= 0; i--) {
      if (now >= this.activeSeqNotes[i].offTime) {
        this.noteOff(this.activeSeqNotes[i].note, this.activeSeqNotes[i].channel);
        this.activeSeqNotes.splice(i, 1);
      }
    }

    const lookahead = 0.08;
    while (this.nextStepTime < now + lookahead) {
      const seq = this.seqState;
      const stepIdx = seq.currentStep % seq.stepCount;
      const step = seq.steps[stepIdx];
      const baseDur = this.getStepDurationSec(seq);
      const isOdd = stepIdx % 2 === 1;
      const swingOffset = isOdd ? baseDur * seq.swing * 0.5 : 0;

      if (step && step.active) {
        const vel = step.accent ? Math.min(127, Math.round(step.velocity * 1.18)) : step.velocity;
        const gateDur = baseDur * (step.glide ? 1.05 : step.gate);
        const channel = 1;
        this.noteOn(step.note, vel, channel, step.cutoffOffset);
        this.activeSeqNotes.push({
          note: step.note,
          channel,
          offTime: this.nextStepTime + gateDur,
        });
      }

      if (this.onStepChange) {
        this.onStepChange(stepIdx);
      }

      const nextIdx = this.advanceStepIndex(seq);
      seq.currentStep = nextIdx;
      this.nextStepTime += baseDur + (isOdd ? -swingOffset : swingOffset);
    }
  }

  public dispose(): void {
    this.stopSequencer();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
  }
}
