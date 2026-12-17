import { DrumLoopPattern } from '../audio/AnalogDrumEngine';
import { LfoWaveform, NoiseType, Preset, SeqDirection, SeqDivision, VoiceMode, Waveform } from '../types/synth';

/**
 * Encodes any UTF-8 string into a pure-ASCII C++20 `juce::String::fromUTF8(...)` expression
 * using `\xNN` byte escapes, safely splitting before any following hex digit (`0-9a-fA-F`).
 * Completely immune to MSVC source codepage settings (Windows-1251/1252) and missing `/utf-8`.
 */
export function cppUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let out = '';
  let prevWasHex = false;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 0x20 && b <= 0x7e && b !== 0x22 && b !== 0x5c) {
      const ch = String.fromCharCode(b);
      if (prevWasHex && ((b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x46) || (b >= 0x61 && b <= 0x66))) {
        out += '" "';
      }
      out += ch;
      prevWasHex = false;
    } else {
      out += `\\x${b.toString(16).padStart(2, '0')}`;
      prevWasHex = true;
    }
  }
  return `juce::String::fromUTF8("${out}")`;
}

export function cppAscii(str: string): string {
  return `"${str.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function waveToIndex(w: Waveform): number {
  switch (w) {
    case 'saw': return 0;
    case 'triangle': return 1;
    case 'pulse': return 2;
    case 'ramp': return 3;
  }
}

export function lfoWaveToIndex(w: LfoWaveform): number {
  switch (w) {
    case 'sine': return 0;
    case 'triangle': return 1;
    case 'saw': return 2;
    case 'square': return 3;
    case 'sh': return 4;
  }
}

export function voiceModeToIndex(m: VoiceMode): number {
  switch (m) {
    case 'poly': return 0;
    case 'mono': return 1;
    case 'legato': return 2;
    case 'unison': return 3;
  }
}

export function noiseTypeToIndex(n: NoiseType): number {
  return n === 'white' ? 0 : 1;
}

export function octaveToIndex(oct: number): number {
  return Math.max(0, Math.min(4, Math.round(oct) + 2));
}

export function slopeToIndex(slope: number): number {
  return slope === 12 ? 0 : 1;
}

export function bendRangeToIndex(range: number): number {
  if (range <= 12) return 0;
  if (range <= 24) return 1;
  return 2;
}

export function seqDivToIndex(div: SeqDivision): number {
  switch (div) {
    case '1/16': return 0;
    case '1/8': return 1;
    case '1/8T': return 2;
    case '1/32': return 3;
  }
}

export function seqDirToIndex(dir: SeqDirection): number {
  switch (dir) {
    case 'forward': return 0;
    case 'reverse': return 1;
    case 'pingpong': return 2;
    case 'random': return 3;
  }
}

export function f(n: number, digits = 4): string {
  const val = Number.isFinite(n) ? n : 0;
  return `${val.toFixed(digits)}f`;
}

export function serializeDrumPatternsCpp(patterns: DrumLoopPattern[]): string {
  return patterns
    .map((p) => {
      const arr = (xs: number[]) => `{ ${xs.slice(0, 16).join(', ')} }`;
      return `    {
        ${cppUtf8(p.name)},
        ${f(p.recommendedBpm, 1)},
        ${arr(p.kick)},
        ${arr(p.snare)},
        ${arr(p.hat)},
        ${arr(p.perc)},
        ${arr(p.percPitch)}
    }`;
    })
    .join(',\n');
}

export function serializePresetsCpp(presets: Preset[]): string {
  return presets
    .map((preset) => {
      const p = preset.params;
      const displayName = `${preset.name} [${preset.category}]`;
      return `    {
        ${cppUtf8(displayName)},
        ${waveToIndex(p.osc1Wave)}, ${octaveToIndex(p.osc1Octave)}, ${f(p.osc1Tune)}, ${f(p.osc1Fine)}, ${f(p.osc1Pw)}, ${f(p.osc1Level)},
        ${waveToIndex(p.osc2Wave)}, ${octaveToIndex(p.osc2Octave)}, ${f(p.osc2Tune)}, ${f(p.osc2Fine)}, ${f(p.osc2Pw)}, ${f(p.osc2Level)},
        ${waveToIndex(p.osc3Wave)}, ${octaveToIndex(p.osc3Octave)}, ${f(p.osc3Level)}, ${f(p.subLevel)}, ${f(p.noiseLevel)}, ${noiseTypeToIndex(p.noiseType)},
        ${f(p.cutoff)}, ${f(p.resonance)}, ${f(p.drive)}, ${f(p.filterContour)}, ${f(p.filterKeyTrack)}, ${slopeToIndex(p.filterSlope)},
        ${f(p.filterAttack)}, ${f(p.filterDecay)}, ${f(p.filterSustain)}, ${f(p.filterRelease)},
        ${f(p.ampAttack)}, ${f(p.ampDecay)}, ${f(p.ampSustain)}, ${f(p.ampRelease)},
        ${lfoWaveToIndex(p.lfoWave)}, ${f(p.lfoRate)}, ${f(p.lfoToPitch)}, ${f(p.lfoToCutoff)}, ${f(p.lfoToPw)},
        ${voiceModeToIndex(p.voiceMode)}, ${f(p.glideTime)}, ${f(p.unisonDetune)}, ${f(p.velocityToFilter)}, ${f(p.masterVolume)},
        ${p.mpeEnabled ? 'true' : 'false'}, ${bendRangeToIndex(p.mpePitchBendRange)}, ${f(p.mpeSlideToCutoff)}, ${f(p.mpePressToCutoff)}, ${f(p.mpePressToAmp)}, ${f(p.mpePressToLfo)},
        ${f(preset.bpm ?? 0, 1)}
    }`;
    })
    .join(',\n');
}
