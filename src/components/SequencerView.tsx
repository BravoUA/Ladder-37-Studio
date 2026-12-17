import React from 'react';
import { Play, Square, Shuffle, RotateCcw } from 'lucide-react';
import { SeqDirection, SeqDivision, SequencerState, SequencerStep } from '../types/synth';

interface SequencerViewProps {
  sequencer: SequencerState;
  onChange: (next: SequencerState) => void;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function formatNote(midi: number): string {
  const n = NOTE_NAMES[midi % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${n}${oct}`;
}

export const SequencerView: React.FC<SequencerViewProps> = ({ sequencer, onChange }) => {
  const updateStep = (idx: number, patch: Partial<SequencerStep>) => {
    const nextSteps = sequencer.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange({ ...sequencer, steps: nextSteps });
  };

  const generateAcidPattern = () => {
    const minorScale = [36, 38, 39, 41, 43, 44, 46, 48, 51, 55];
    const nextSteps: SequencerStep[] = sequencer.steps.map((_, i) => {
      const active = i % 4 === 0 || Math.random() > 0.25;
      const note = minorScale[Math.floor(Math.random() * minorScale.length)];
      return {
        active,
        note,
        velocity: 80 + Math.floor(Math.random() * 44),
        gate: 0.35 + Math.random() * 0.55,
        glide: Math.random() > 0.72,
        accent: i % 4 === 0 || Math.random() > 0.78,
        cutoffOffset: Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
      };
    });
    onChange({ ...sequencer, steps: nextSteps });
  };

  const clearPattern = () => {
    const nextSteps = sequencer.steps.map((s) => ({
      ...s,
      active: false,
      glide: false,
      accent: false,
      cutoffOffset: 0,
    }));
    onChange({ ...sequencer, steps: nextSteps });
  };

  return (
    <div className="bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
      {/* Transport & Timing Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChange({ ...sequencer, playing: !sequencer.playing })}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              sequencer.playing
                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                : 'bg-[#171B24] text-zinc-100 border border-zinc-700 hover:bg-zinc-800'
            }`}
          >
            {sequencer.playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {sequencer.playing ? 'Зупинити секвенсор' : 'Запустити секвенсор'}
          </button>

          <div className="flex items-center gap-2 bg-[#141720] border border-zinc-800 rounded-md px-3 py-1.5">
            <span className="text-xs text-zinc-400">Темп (BPM)</span>
            <input
              type="range"
              min={50}
              max={200}
              value={sequencer.bpm}
              onChange={(e) => onChange({ ...sequencer, bpm: Number(e.target.value) })}
              className="w-24 accent-amber-500"
            />
            <span className="text-xs font-mono tabular-nums text-amber-400 w-9 text-right">
              {sequencer.bpm}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-[#141720] border border-zinc-800 rounded-md px-3 py-1.5">
            <span className="text-xs text-zinc-400">Swing</span>
            <input
              type="range"
              min={0}
              max={0.55}
              step={0.01}
              value={sequencer.swing}
              onChange={(e) => onChange({ ...sequencer, swing: Number(e.target.value) })}
              className="w-20 accent-amber-500"
            />
            <span className="text-xs font-mono tabular-nums text-zinc-200 w-9 text-right">
              {Math.round(sequencer.swing * 100)}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sequencer.division}
            onChange={(e) => onChange({ ...sequencer, division: e.target.value as SeqDivision })}
            className="bg-[#141720] border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500"
            aria-label="Розмір кроків"
          >
            <option value="1/16">1/16</option>
            <option value="1/8">1/8</option>
            <option value="1/8T">1/8T</option>
            <option value="1/32">1/32</option>
          </select>

          <select
            value={sequencer.direction}
            onChange={(e) => onChange({ ...sequencer, direction: e.target.value as SeqDirection })}
            className="bg-[#141720] border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-amber-500"
            aria-label="Напрямок руху"
          >
            <option value="forward">Вперед</option>
            <option value="reverse">Назад</option>
            <option value="pingpong">Маятник</option>
            <option value="random">Випадковий</option>
          </select>

          <select
            value={sequencer.stepCount}
            onChange={(e) => onChange({ ...sequencer, stepCount: Number(e.target.value) })}
            className="bg-[#141720] border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500"
            aria-label="Кількість кроків"
          >
            <option value={8}>8 кроків</option>
            <option value={12}>12 кроків</option>
            <option value={16}>16 кроків</option>
          </select>

          <button
            type="button"
            onClick={generateAcidPattern}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161A23] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Згенерувати патерн
          </button>

          <button
            type="button"
            onClick={clearPattern}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161A23] hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Очистити
          </button>
        </div>
      </div>

      {/* 16-Step Matrix */}
      <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-16 gap-2">
        {sequencer.steps.slice(0, sequencer.stepCount).map((step, idx) => {
          const isCurrent = sequencer.playing && sequencer.currentStep === idx;
          return (
            <div
              key={idx}
              className={`flex flex-col gap-2 p-2 rounded-md border transition-colors ${
                isCurrent
                  ? 'bg-amber-500/15 border-amber-500'
                  : step.active
                    ? 'bg-[#141720] border-zinc-800'
                    : 'bg-[#0B0D12] border-zinc-800/50 opacity-65'
              }`}
            >
              {/* Step Header + Gate On/Off */}
              <button
                type="button"
                onClick={() => updateStep(idx, { active: !step.active })}
                className={`w-full py-1 rounded text-[11px] font-mono tabular-nums font-semibold transition-colors ${
                  step.active
                    ? isCurrent
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-amber-500/80 text-zinc-950'
                    : 'bg-zinc-800/80 text-zinc-500'
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </button>

              {/* Pitch Stepper */}
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateStep(idx, { note: Math.min(84, step.note + 1) })}
                  className="w-full py-0.5 text-[10px] text-zinc-400 hover:text-zinc-100 bg-[#1B1F2B] rounded"
                >
                  ▲
                </button>
                <span className="text-xs font-mono tabular-nums font-semibold text-zinc-100">
                  {formatNote(step.note)}
                </span>
                <button
                  type="button"
                  onClick={() => updateStep(idx, { note: Math.max(24, step.note - 1) })}
                  className="w-full py-0.5 text-[10px] text-zinc-400 hover:text-zinc-100 bg-[#1B1F2B] rounded"
                >
                  ▼
                </button>
              </div>

              {/* Velocity Slider */}
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-500">
                  <span>Vel</span>
                  <span>{step.velocity}</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={127}
                  value={step.velocity}
                  onChange={(e) => updateStep(idx, { velocity: Number(e.target.value) })}
                  className="w-full accent-amber-500 h-1.5"
                />
              </div>

              {/* Gate Length */}
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-500">
                  <span>Gate</span>
                  <span>{Math.round(step.gate * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.98}
                  step={0.05}
                  value={step.gate}
                  onChange={(e) => updateStep(idx, { gate: Number(e.target.value) })}
                  className="w-full accent-zinc-400 h-1.5"
                />
              </div>

              {/* Filter Cutoff Lock */}
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-500">
                  <span>Flt</span>
                  <span>{step.cutoffOffset > 0 ? `+${Math.round(step.cutoffOffset * 100)}` : Math.round(step.cutoffOffset * 100)}</span>
                </div>
                <input
                  type="range"
                  min={-0.5}
                  max={0.5}
                  step={0.05}
                  value={step.cutoffOffset}
                  onChange={(e) => updateStep(idx, { cutoffOffset: Number(e.target.value) })}
                  className="w-full accent-amber-400 h-1.5"
                />
              </div>

              {/* Glide & Accent */}
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => updateStep(idx, { glide: !step.glide })}
                  className={`py-0.5 text-[10px] font-mono rounded transition-colors ${
                    step.glide ? 'bg-zinc-200 text-zinc-950 font-semibold' : 'bg-[#191D28] text-zinc-500'
                  }`}
                >
                  Gld
                </button>
                <button
                  type="button"
                  onClick={() => updateStep(idx, { accent: !step.accent })}
                  className={`py-0.5 text-[10px] font-mono rounded transition-colors ${
                    step.accent ? 'bg-amber-500 text-zinc-950 font-semibold' : 'bg-[#191D28] text-zinc-500'
                  }`}
                >
                  Acc
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-zinc-500">
        Секвенсор синхронізується безпосередньо з аудіопотоком Web Audio API з випередженням (lookahead 80 ms) для стабільного груву. При експорті у VST3 покрокова таблиця вбудовується в C++ процесор і може керуватися DAW-транспортом REAPER.
      </p>
    </div>
  );
};
