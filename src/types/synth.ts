export type Waveform = 'saw' | 'triangle' | 'pulse' | 'ramp';
export type LfoWaveform = 'sine' | 'triangle' | 'saw' | 'square' | 'sh';
export type VoiceMode = 'poly' | 'mono' | 'legato' | 'unison';
export type FilterSlope = 12 | 24;
export type NoiseType = 'white' | 'pink';

export interface SynthParams {
  // Oscillator 1
  osc1Wave: Waveform;
  osc1Octave: number; // -2 to +2
  osc1Tune: number; // -12 to +12 semitones
  osc1Fine: number; // -100 to +100 cents
  osc1Pw: number; // 0.05 to 0.95
  osc1Level: number; // 0 to 1

  // Oscillator 2
  osc2Wave: Waveform;
  osc2Octave: number; // -2 to +2
  osc2Tune: number; // -12 to +12 semitones
  osc2Fine: number; // -100 to +100 cents
  osc2Pw: number; // 0.05 to 0.95
  osc2Level: number; // 0 to 1

  // Oscillator 3 / Sub & Noise
  osc3Wave: Waveform;
  osc3Octave: number; // -2 to +2
  osc3Level: number; // 0 to 1
  subLevel: number; // 0 to 1 (-1 oct square sub)
  noiseLevel: number; // 0 to 1
  noiseType: NoiseType;

  // Moog ZDF Ladder Filter
  cutoff: number; // 20 Hz to 18000 Hz
  resonance: number; // 0 to 1.05 (self-oscillates > 0.95)
  drive: number; // 0 to 1 (analog ladder saturation)
  filterContour: number; // -1 to +1
  filterKeyTrack: number; // 0 to 1
  filterSlope: FilterSlope; // 12 or 24 dB/oct

  // Filter Envelope (ADSR)
  filterAttack: number; // 0.001 to 5.0 s
  filterDecay: number; // 0.005 to 8.0 s
  filterSustain: number; // 0 to 1
  filterRelease: number; // 0.005 to 8.0 s

  // Amp Envelope (ADSR)
  ampAttack: number; // 0.001 to 5.0 s
  ampDecay: number; // 0.005 to 8.0 s
  ampSustain: number; // 0 to 1
  ampRelease: number; // 0.005 to 8.0 s

  // LFO & Modulation
  lfoWave: LfoWaveform;
  lfoRate: number; // 0.05 to 30 Hz
  lfoToPitch: number; // 0 to 12 semitones
  lfoToCutoff: number; // 0 to 1
  lfoToPw: number; // 0 to 0.45

  // Voicing, Glide & Master
  voiceMode: VoiceMode;
  glideTime: number; // 0 to 2.0 s
  unisonDetune: number; // 0 to 1
  masterVolume: number; // 0 to 1
  velocityToFilter: number; // 0 to 1

  // MPE Configuration
  mpeEnabled: boolean;
  mpePitchBendRange: number; // 12, 24, 48 semitones
  mpeSlideToCutoff: number; // -1 to +1
  mpePressToCutoff: number; // 0 to 1
  mpePressToAmp: number; // 0 to 1
  mpePressToLfo: number; // 0 to 1
}

export type NumericParamKey = {
  [K in keyof SynthParams]: SynthParams[K] extends number ? K : never;
}[keyof SynthParams];

export interface ParameterDescriptor {
  key: NumericParamKey;
  vstId: string;
  label: string;
  section: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  curve: 'linear' | 'log';
  defaultCc: number;
}

export interface SequencerStep {
  active: boolean;
  note: number; // MIDI note 24..96
  velocity: number; // 1..127
  gate: number; // 0.1..1.0
  glide: boolean;
  accent: boolean;
  cutoffOffset: number; // -0.5 to +0.5 normalized filter lock
}

export type SeqDirection = 'forward' | 'reverse' | 'pingpong' | 'random';
export type SeqDivision = '1/16' | '1/8' | '1/8T' | '1/32';

export interface SequencerState {
  playing: boolean;
  bpm: number; // 40..240
  swing: number; // 0..0.6
  division: SeqDivision;
  direction: SeqDirection;
  stepCount: number; // 4..16
  currentStep: number;
  steps: SequencerStep[];
}

export type PresetCategory = 'Bass' | 'Lead' | 'Pad' | 'Arp/Seq' | 'Brass' | 'FX';

export interface Preset {
  id: string;
  name: string;
  category: PresetCategory;
  author: string;
  notes: string;
  favorite: boolean;
  isFactory?: boolean;
  params: SynthParams;
  sequencerSteps?: SequencerStep[];
  bpm?: number;
}

export interface MpeVoiceTelemetry {
  id: number;
  channel: number;
  note: number;
  velocity: number;
  bend: number; // -1 to +1 (normalized to pitchBendRange)
  slide: number; // 0 to 1 (CC74)
  pressure: number; // 0 to 1 (Aftertouch)
  active: boolean;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export type MidiCcMap = Partial<Record<NumericParamKey, number>>;

export interface MidiEventLogEntry {
  id: number;
  timestamp: number;
  channel: number;
  type: 'noteOn' | 'noteOff' | 'cc' | 'pitchBend' | 'aftertouch';
  detail: string;
}
