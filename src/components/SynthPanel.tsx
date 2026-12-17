import React from 'react';
import { DEFAULT_PARAMS } from '../data/presets';
import {
  LfoWaveform,
  MidiCcMap,
  NumericParamKey,
  SynthParams,
  VoiceMode,
  Waveform,
} from '../types/synth';
import { Knob } from './Knob';

interface SynthPanelProps {
  params: SynthParams;
  ccMap: MidiCcMap;
  midiAutomation: Partial<Record<NumericParamKey, number>>;
  learnModeActive: boolean;
  learningParam: NumericParamKey | null;
  onSelectForLearn: (key: NumericParamKey) => void;
  onNumericChange: (key: NumericParamKey, value: number) => void;
  onParamChange: <K extends keyof SynthParams>(key: K, value: SynthParams[K]) => void;
}

const WAVEFORMS: Array<{ value: Waveform; label: string }> = [
  { value: 'saw', label: 'Saw' },
  { value: 'triangle', label: 'Tri' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'ramp', label: 'Ramp' },
];

const LFO_WAVES: Array<{ value: LfoWaveform; label: string }> = [
  { value: 'triangle', label: 'Tri' },
  { value: 'sine', label: 'Sin' },
  { value: 'saw', label: 'Saw' },
  { value: 'square', label: 'Sqr' },
  { value: 'sh', label: 'S&H' },
];

const VOICE_MODES: Array<{ value: VoiceMode; label: string }> = [
  { value: 'poly', label: 'Poly (8)' },
  { value: 'mono', label: 'Mono' },
  { value: 'legato', label: 'Legato' },
  { value: 'unison', label: 'Unison' },
];

export const SynthPanel: React.FC<SynthPanelProps> = ({
  params,
  ccMap,
  midiAutomation,
  learnModeActive,
  learningParam,
  onSelectForLearn,
  onNumericChange,
  onParamChange,
}) => {
  const knobProps = (key: NumericParamKey) => ({
    paramKey: key,
    defaultValue: DEFAULT_PARAMS[key],
    midiCc: ccMap[key],
    midiAutomationValue: midiAutomation[key],
    learnModeActive,
    isLearning: learningParam === key,
    onSelectForLearn,
    onChange: onNumericChange,
  });

  const activeAutoCount = Object.keys(midiAutomation).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      {/* Column 1: Oscillators & Mixer (5 cols) */}
      <section className="lg:col-span-5 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <h2 className="text-sm font-semibold text-zinc-100">Осцилятори та мікшер</h2>
          <span className="text-xs font-mono text-zinc-500">3× PolyBLEP + Sub</span>
        </div>

        {/* OSC 1 */}
        <div className="flex flex-col gap-2.5 pb-3 border-b border-zinc-800/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">Осцилятор 1</span>
            <div className="flex items-center gap-1">
              {[-2, -1, 0, 1, 2].map((oct) => (
                <button
                  key={oct}
                  type="button"
                  onClick={() => onParamChange('osc1Octave', oct)}
                  className={`px-1.5 py-0.5 text-[11px] font-mono rounded transition-colors ${
                    params.osc1Octave === oct
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {oct > 0 ? `+${oct}` : oct}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {WAVEFORMS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => onParamChange('osc1Wave', w.value)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                    params.osc1Wave === w.value
                      ? 'bg-zinc-200 text-zinc-950'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            <Knob {...knobProps('osc1Tune')} label="Семітони" value={params.osc1Tune} min={-12} max={12} step={1} unit="st" size="sm" />
            <Knob {...knobProps('osc1Fine')} label="Підстр." value={params.osc1Fine} min={-100} max={100} step={1} unit="ct" size="sm" />
            <Knob {...knobProps('osc1Pw')} label="Ширина імп." value={params.osc1Pw} min={0.05} max={0.95} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('osc1Level')} label="Рівень 1" value={params.osc1Level} min={0} max={1} step={0.01} unit="%" size="sm" />
          </div>
        </div>

        {/* OSC 2 */}
        <div className="flex flex-col gap-2.5 pb-3 border-b border-zinc-800/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">Осцилятор 2</span>
            <div className="flex items-center gap-1">
              {[-2, -1, 0, 1, 2].map((oct) => (
                <button
                  key={oct}
                  type="button"
                  onClick={() => onParamChange('osc2Octave', oct)}
                  className={`px-1.5 py-0.5 text-[11px] font-mono rounded transition-colors ${
                    params.osc2Octave === oct
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {oct > 0 ? `+${oct}` : oct}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {WAVEFORMS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => onParamChange('osc2Wave', w.value)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                    params.osc2Wave === w.value
                      ? 'bg-zinc-200 text-zinc-950'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            <Knob {...knobProps('osc2Tune')} label="Семітони" value={params.osc2Tune} min={-12} max={12} step={1} unit="st" size="sm" />
            <Knob {...knobProps('osc2Fine')} label="Розлад" value={params.osc2Fine} min={-100} max={100} step={1} unit="ct" size="sm" />
            <Knob {...knobProps('osc2Pw')} label="Ширина імп." value={params.osc2Pw} min={0.05} max={0.95} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('osc2Level')} label="Рівень 2" value={params.osc2Level} min={0} max={1} step={0.01} unit="%" size="sm" />
          </div>
        </div>

        {/* OSC 3 + Sub + Noise */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">Осцилятор 3 · Суб · Шум</span>
            <div className="flex items-center gap-1">
              {WAVEFORMS.slice(0, 3).map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => onParamChange('osc3Wave', w.value)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                    params.osc3Wave === w.value
                      ? 'bg-zinc-200 text-zinc-950'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onParamChange('noiseType', params.noiseType === 'pink' ? 'white' : 'pink')}
                className="px-2 py-0.5 text-[11px] font-mono bg-[#161A23] text-amber-400 hover:bg-zinc-800 rounded transition-colors"
                title="Перемкнути тип шуму"
              >
                {params.noiseType === 'pink' ? 'Pink' : 'White'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <Knob {...knobProps('osc3Level')} label="OSC 3 Рівень" value={params.osc3Level} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('subLevel')} label="Суб (-1 oct)" value={params.subLevel} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('noiseLevel')} label="Шум" value={params.noiseLevel} min={0} max={1} step={0.01} unit="%" size="sm" />
          </div>
        </div>
      </section>

      {/* Column 2: ZDF Ladder Filter & Envelopes (4 cols) */}
      <section className="lg:col-span-4 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <h2 className="text-sm font-semibold text-zinc-100">Драбинчастий фільтр ZDF</h2>
          <div className="flex items-center gap-1 bg-[#161A23] p-0.5 rounded">
            <button
              type="button"
              onClick={() => onParamChange('filterSlope', 12)}
              className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
                params.filterSlope === 12 ? 'bg-amber-500 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              12 dB
            </button>
            <button
              type="button"
              onClick={() => onParamChange('filterSlope', 24)}
              className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
                params.filterSlope === 24 ? 'bg-amber-500 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              24 dB
            </button>
          </div>
        </div>

        {/* Primary Cutoff + Resonance + Drive */}
        <div className="flex items-center justify-around py-1 border-b border-zinc-800/60 pb-3">
          <Knob
            {...knobProps('cutoff')}
            label="Зріз (Cutoff)"
            value={params.cutoff}
            min={20}
            max={18000}
            step={1}
            unit="Hz"
            curve="log"
            size="lg"
          />
          <Knob
            {...knobProps('resonance')}
            label="Резонанс"
            value={params.resonance}
            min={0}
            max={1.05}
            step={0.01}
            unit="%"
            size="lg"
          />
          <Knob
            {...knobProps('drive')}
            label="Drive"
            value={params.drive}
            min={0}
            max={1}
            step={0.01}
            unit="%"
            size="md"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 pb-3 border-b border-zinc-800/60">
          <Knob {...knobProps('filterContour')} label="Контур Env" value={params.filterContour} min={-1} max={1} step={0.01} unit="%" size="sm" />
          <Knob {...knobProps('filterKeyTrack')} label="Key Track" value={params.filterKeyTrack} min={0} max={1} step={0.01} unit="%" size="sm" />
          <Knob {...knobProps('velocityToFilter')} label="Vel -> Filter" value={params.velocityToFilter} min={0} max={1} step={0.01} unit="%" size="sm" />
        </div>

        {/* Filter ADSR */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-300">Обвідна фільтра (Filter ADSR)</span>
          <div className="grid grid-cols-4 gap-2">
            <Knob {...knobProps('filterAttack')} label="Attack" value={params.filterAttack} min={0.001} max={5} step={0.001} unit="s" curve="log" size="sm" />
            <Knob {...knobProps('filterDecay')} label="Decay" value={params.filterDecay} min={0.005} max={8} step={0.005} unit="s" curve="log" size="sm" />
            <Knob {...knobProps('filterSustain')} label="Sustain" value={params.filterSustain} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('filterRelease')} label="Release" value={params.filterRelease} min={0.005} max={8} step={0.005} unit="s" curve="log" size="sm" />
          </div>
        </div>

        {/* Amp ADSR */}
        <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800/60">
          <span className="text-xs font-medium text-zinc-300">Обвідна гучності (Amp ADSR)</span>
          <div className="grid grid-cols-4 gap-2">
            <Knob {...knobProps('ampAttack')} label="Attack" value={params.ampAttack} min={0.001} max={5} step={0.001} unit="s" curve="log" size="sm" />
            <Knob {...knobProps('ampDecay')} label="Decay" value={params.ampDecay} min={0.005} max={8} step={0.005} unit="s" curve="log" size="sm" />
            <Knob {...knobProps('ampSustain')} label="Sustain" value={params.ampSustain} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('ampRelease')} label="Release" value={params.ampRelease} min={0.005} max={8} step={0.005} unit="s" curve="log" size="sm" />
          </div>
        </div>
      </section>

      {/* Column 3: LFO, Voicing & MPE Matrix (3 cols) */}
      <section className="lg:col-span-3 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <h2 className="text-sm font-semibold text-zinc-100">LFO · Голоси · MPE</h2>
          <span className={`text-xs font-mono tabular-nums ${activeAutoCount > 0 ? 'text-sky-400' : 'text-zinc-500'}`}>
            {activeAutoCount > 0 ? `MIDI Авто: ${activeAutoCount}` : 'Модуляція'}
          </span>
        </div>

        {/* LFO */}
        <div className="flex flex-col gap-2.5 pb-3 border-b border-zinc-800/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">LFO Генератор</span>
            <div className="flex items-center gap-1">
              {LFO_WAVES.map((lw) => (
                <button
                  key={lw.value}
                  type="button"
                  onClick={() => onParamChange('lfoWave', lw.value)}
                  className={`px-1.5 py-0.5 text-[10px] font-mono rounded transition-colors ${
                    params.lfoWave === lw.value
                      ? 'bg-zinc-200 text-zinc-950 font-semibold'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lw.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Knob {...knobProps('lfoRate')} label="Частота" value={params.lfoRate} min={0.05} max={30} step={0.01} unit="Hz" curve="log" size="sm" />
            <Knob {...knobProps('lfoToPitch')} label="-> Pitch" value={params.lfoToPitch} min={0} max={12} step={0.05} unit="st" size="sm" />
            <Knob {...knobProps('lfoToCutoff')} label="-> Cutoff" value={params.lfoToCutoff} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('lfoToPw')} label="-> PWM" value={params.lfoToPw} min={0} max={0.45} step={0.01} unit="%" size="sm" />
          </div>
        </div>

        {/* Voicing & Glide */}
        <div className="flex flex-col gap-2.5 pb-3 border-b border-zinc-800/60">
          <span className="text-xs font-medium text-zinc-300">Режим голосів та Glide</span>
          <div className="grid grid-cols-2 gap-1">
            {VOICE_MODES.map((vm) => (
              <button
                key={vm.value}
                type="button"
                onClick={() => onParamChange('voiceMode', vm.value)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                  params.voiceMode === vm.value
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {vm.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <Knob {...knobProps('glideTime')} label="Glide" value={params.glideTime} min={0} max={2} step={0.005} unit="s" curve="log" size="sm" />
            <Knob {...knobProps('unisonDetune')} label="Унісон" value={params.unisonDetune} min={0} max={1} step={0.01} unit="%" size="sm" />
            <Knob {...knobProps('masterVolume')} label="Майстер" value={params.masterVolume} min={0} max={1} step={0.01} unit="%" size="sm" />
          </div>
        </div>

        {/* MPE Expression Matrix */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">MPE Експресія</span>
            <button
              type="button"
              onClick={() => onParamChange('mpeEnabled', !params.mpeEnabled)}
              className={`px-2.5 py-0.5 text-[11px] font-medium rounded transition-colors ${
                params.mpeEnabled
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {params.mpeEnabled ? 'MPE Увімк.' : 'Вимкнено'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Діапазон Pitch Bend</span>
            <div className="flex items-center gap-1">
              {[12, 24, 48].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onParamChange('mpePitchBendRange', r)}
                  className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
                    params.mpePitchBendRange === r
                      ? 'bg-zinc-200 text-zinc-950 font-semibold'
                      : 'bg-[#161A23] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  ±{r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <Knob
              paramKey="mpeSlideToCutoff"
              label="Slide->Cut"
              value={params.mpeSlideToCutoff}
              min={-1}
              max={1}
              step={0.01}
              unit="%"
              size="sm"
              defaultValue={DEFAULT_PARAMS.mpeSlideToCutoff}
              onChange={(k, v) => onParamChange(k, v)}
            />
            <Knob
              paramKey="mpePressToCutoff"
              label="Press->Cut"
              value={params.mpePressToCutoff}
              min={0}
              max={1}
              step={0.01}
              unit="%"
              size="sm"
              defaultValue={DEFAULT_PARAMS.mpePressToCutoff}
              onChange={(k, v) => onParamChange(k, v)}
            />
            <Knob
              paramKey="mpePressToAmp"
              label="Press->Amp"
              value={params.mpePressToAmp}
              min={0}
              max={1}
              step={0.01}
              unit="%"
              size="sm"
              defaultValue={DEFAULT_PARAMS.mpePressToAmp}
              onChange={(k, v) => onParamChange(k, v)}
            />
          </div>
        </div>
      </section>
    </div>
  );
};
