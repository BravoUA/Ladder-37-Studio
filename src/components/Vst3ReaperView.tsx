import React, { useMemo, useState } from 'react';
import { Download, Play, Copy, Check } from 'lucide-react';
import { PARAMETER_DESCRIPTORS } from '../data/presets';
import {
  MidiCcMap,
  MidiDeviceInfo,
  MidiEventLogEntry,
  NumericParamKey,
  Preset,
  SequencerState,
  SynthParams,
} from '../types/synth';
import {
  exportReaperPresetBank,
  exportVst3ProjectZip,
  generateJuceVst3Files,
} from '../vst3/juceProjectGenerator';

interface Vst3ReaperViewProps {
  params: SynthParams;
  ccMap: MidiCcMap;
  presets: Preset[];
  sequencer: SequencerState;
  midiDevices: MidiDeviceInfo[];
  midiEvents: MidiEventLogEntry[];
  learningParam: NumericParamKey | null;
  onAssignCc: (key: NumericParamKey, cc: number) => void;
  onStartLearn: (key: NumericParamKey) => void;
  onResetCcMap: () => void;
  onTestAutomationSweep: (key: NumericParamKey, cc: number) => void;
}

export const Vst3ReaperView: React.FC<Vst3ReaperViewProps> = ({
  params,
  ccMap,
  presets,
  sequencer,
  midiDevices,
  midiEvents,
  learningParam,
  onAssignCc,
  onStartLearn,
  onResetCcMap,
  onTestAutomationSweep,
}) => {
  const generatedFiles = useMemo(
    () => generateJuceVst3Files(params, ccMap, sequencer, presets),
    [params, ccMap, sequencer, presets]
  );

  const [selectedFilePath, setSelectedFilePath] = useState(generatedFiles[1].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [bufferSamples, setBufferSamples] = useState<number>(128);
  const [sampleRate, setSampleRate] = useState<number>(48000);

  const activeFile = generatedFiles.find((f) => f.path === selectedFilePath) || generatedFiles[0];
  const calculatedRoundtripMs = ((bufferSamples * 2) / sampleRate) * 1000;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard denied fallback ignored silently
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Top Export & REAPER Configuration Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="lg:col-span-7 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-100">
                Пакет VST3 (JUCE 8 · C++20) для Windows та macOS
              </h2>
              <span className="text-xs font-mono text-amber-400">VST3 SDK + MPE + APVTS</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Експортуйте повний готовий до збірки CMake-проєкт VST3-плагіна для REAPER. Усі ваші поточні налаштування параметрів, карта автоматизації MIDI CC, 16-кроковий секвенсор та MPE-архітектура (Lower Zone, ±48 st) автоматично вбудовуються у C++ код.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
            <button
              type="button"
              onClick={() => exportVst3ProjectZip(params, ccMap, sequencer, presets)}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Завантажити проєкт VST3 (.zip)
            </button>

            <button
              type="button"
              onClick={() => exportReaperPresetBank(presets)}
              className="flex items-center gap-2 px-4 py-2 bg-[#161A23] hover:bg-zinc-800 text-zinc-100 border border-zinc-700 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Завантажити банк пресетів (.RPL)
            </button>
          </div>
        </section>

        {/* REAPER Low-Latency & MPE Checklist */}
        <section className="lg:col-span-5 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <h3 className="text-sm font-semibold text-zinc-100">Калькулятор затримки REAPER</h3>
            <span className="text-xs font-mono tabular-nums text-amber-400">
              {calculatedRoundtripMs.toFixed(1)} ms RTL
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-zinc-400" htmlFor="reaper-buf">
                Буфер ASIO / CoreAudio
              </label>
              <select
                id="reaper-buf"
                value={bufferSamples}
                onChange={(e) => setBufferSamples(Number(e.target.value))}
                className="bg-[#141720] border border-zinc-800 rounded px-2.5 py-1.5 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500"
              >
                <option value={32}>32 samples</option>
                <option value={64}>64 samples</option>
                <option value={128}>128 samples</option>
                <option value={256}>256 samples</option>
                <option value={512}>512 samples</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-zinc-400" htmlFor="reaper-sr">
                Частота дискретизації
              </label>
              <select
                id="reaper-sr"
                value={sampleRate}
                onChange={(e) => setSampleRate(Number(e.target.value))}
                className="bg-[#141720] border border-zinc-800 rounded px-2.5 py-1.5 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500"
              >
                <option value={44100}>44.1 kHz</option>
                <option value={48000}>48.0 kHz</option>
                <option value={96000}>96.0 kHz</option>
              </select>
            </div>
          </div>

          <div className="text-[11px] text-zinc-400 space-y-1 pt-1">
            <div>1. Windows VST3: <code className="font-mono text-zinc-300">C:\Program Files\Common Files\VST3\</code></div>
            <div>2. macOS Universal VST3: <code className="font-mono text-zinc-300">~/Library/Audio/Plug-Ins/VST3/</code></div>
            <div>3. REAPER MPE: вхід треку <code className="font-mono text-zinc-300">All MIDI Inputs -&gt; All Channels</code></div>
          </div>
        </section>
      </div>

      {/* MIDI CC Automation Matrix + Source Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Automation Table (6 cols) */}
        <section className="lg:col-span-6 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Матриця автоматизації MIDI CC та VST3 ID</h3>
              <p className="text-[11px] text-zinc-400">
                Кожен параметр має згладжування (de-zippering) і готовий до запису в REAPER FX Envelopes.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetCcMap}
              className="px-2.5 py-1 text-xs text-zinc-300 bg-[#161A23] hover:bg-zinc-800 border border-zinc-800 rounded transition-colors whitespace-nowrap shrink-0"
            >
              Скинути CC
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto border border-zinc-800 rounded-md divide-y divide-zinc-800/70">
            {PARAMETER_DESCRIPTORS.map((desc) => {
              const cc = ccMap[desc.key] ?? desc.defaultCc;
              const isLearning = learningParam === desc.key;
              return (
                <div
                  key={desc.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-[#0D1016] hover:bg-[#131720]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-200 truncate">{desc.label}</div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {desc.section} · <span className="text-zinc-400">{desc.vstId}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-[11px] font-mono text-zinc-500">CC</label>
                    <input
                      type="number"
                      min={0}
                      max={119}
                      value={cc}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(119, Number(e.target.value) || 0));
                        onAssignCc(desc.key, v);
                      }}
                      className="w-14 bg-[#161A23] border border-zinc-800 rounded px-2 py-1 text-xs font-mono tabular-nums text-amber-400 text-center outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => onStartLearn(desc.key)}
                      className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        isLearning
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-[#161A23] text-zinc-300 hover:bg-zinc-800 border border-zinc-800'
                      }`}
                    >
                      {isLearning ? 'Очікування...' : 'Learn'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onTestAutomationSweep(desc.key, cc)}
                      className="p-1.5 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded transition-colors"
                      title="Перевірити плавну MIDI CC автоматизацію на аудіорушії"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Hardware MIDI Monitor */}
          <div className="border-t border-zinc-800/80 pt-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Підключені MIDI-пристрої: {midiDevices.length > 0 ? midiDevices.map((d) => d.name).join(', ') : 'Не знайдено (використовуйте екранний MPE або тест CC)'}</span>
            </div>
            <div className="h-16 overflow-y-auto bg-[#090B0F] border border-zinc-800/80 rounded p-2 font-mono text-[11px] text-zinc-400 space-y-0.5">
              {midiEvents.length === 0 ? (
                <div className="text-zinc-600">Журнал вхідних MIDI / CC / MPE подій порожній.</div>
              ) : (
                midiEvents.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between tabular-nums">
                    <span>
                      <span className="text-amber-400">Ch{ev.channel}</span> · {ev.detail}
                    </span>
                    <span className="text-zinc-600">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Live C++20 / JUCE 8 Code Preview (6 cols) */}
        <section className="lg:col-span-6 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <h3 className="text-sm font-semibold text-zinc-100">Перегляд вихідного коду VST3 (C++20 / JUCE 8)</h3>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#161A23] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded transition-colors"
            >
              {copiedPath === activeFile.path ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPath === activeFile.path ? 'Скопійовано' : 'Копіювати'}
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {generatedFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedFilePath(file.path)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedFilePath === file.path
                    ? 'bg-amber-500 text-zinc-950 font-semibold'
                    : 'bg-[#141720] text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                {file.label}
              </button>
            ))}
          </div>

          <pre className="flex-1 max-h-[430px] overflow-auto bg-[#080A0D] border border-zinc-800 rounded-md p-3 text-[11px] font-mono text-zinc-300 leading-relaxed">
            <code>{activeFile.content}</code>
          </pre>
        </section>
      </div>
    </div>
  );
};
