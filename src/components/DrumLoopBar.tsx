import React from 'react';
import { Play, Square, Volume2 } from 'lucide-react';
import {
  DrumChannel,
  DrumEngineConfig,
  MOOG_DRUM_LOOPS,
} from '../audio/AnalogDrumEngine';

interface DrumLoopBarProps {
  config: DrumEngineConfig;
  currentStep: number;
  onChange: (next: DrumEngineConfig) => void;
  onSyncBpm: (bpm: number) => void;
}

const CHANNEL_LABELS: Array<{ key: DrumChannel; label: string }> = [
  { key: 'kick', label: 'Sub Kick' },
  { key: 'snare', label: 'Dark Snare' },
  { key: 'hat', label: 'Dust Hat' },
  { key: 'perc', label: 'Metal Perc' },
];

export const DrumLoopBar: React.FC<DrumLoopBarProps> = ({
  config,
  currentStep,
  onChange,
  onSyncBpm,
}) => {
  const activePattern =
    MOOG_DRUM_LOOPS.find((p) => p.id === config.patternId) || MOOG_DRUM_LOOPS[0];

  const handleSelectPattern = (patternId: string) => {
    const found = MOOG_DRUM_LOOPS.find((p) => p.id === patternId);
    onChange({
      ...config,
      patternId,
      bpm: found ? found.recommendedBpm : config.bpm,
    });
    if (found) {
      onSyncBpm(found.recommendedBpm);
    }
  };

  const toggleMute = (ch: DrumChannel) => {
    onChange({
      ...config,
      mutes: {
        ...config.mutes,
        [ch]: !config.mutes[ch],
      },
    });
  };

  return (
    <section className="bg-[#0F1218] border border-zinc-800 rounded-lg px-3.5 py-2.5 flex flex-col gap-2.5">
      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChange({ ...config, playing: !config.playing })}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              config.playing
                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                : 'bg-[#161A23] text-zinc-100 border border-zinc-700 hover:bg-zinc-800'
            }`}
          >
            {config.playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {config.playing ? 'Стоп ударні' : 'Темні ударні'}
          </button>

          <select
            value={config.patternId}
            onChange={(e) => handleSelectPattern(e.target.value)}
            aria-label="Стиль темного аналогового ударного лупу"
            className="bg-[#141720] border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-100 outline-none focus:border-amber-500 min-w-[205px]"
          >
            {MOOG_DRUM_LOOPS.map((loop) => (
              <option key={loop.id} value={loop.id}>
                {loop.name} ({loop.recommendedBpm} BPM)
              </option>
            ))}
          </select>

          <span className="text-[11px] text-zinc-400 hidden 2xl:inline max-w-[320px] truncate">
            {activePattern.description}
          </span>
        </div>

        {/* Channel Mutes + Volume / Dark Filter / Space Reverb */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-[#0A0C10] border border-zinc-800/80 rounded-md p-0.5">
            {CHANNEL_LABELS.map((ch) => {
              const muted = config.mutes[ch.key];
              return (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => toggleMute(ch.key)}
                  className={`px-2 py-1 text-[11px] font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                    muted
                      ? 'text-zinc-600 line-through hover:text-zinc-400'
                      : 'bg-[#171B25] text-zinc-200 hover:bg-zinc-800'
                  }`}
                  title={muted ? `Увімкнути ${ch.label}` : `Вимкнути ${ch.label}`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={config.volume}
              onChange={(e) => onChange({ ...config, volume: Number(e.target.value) })}
              className="w-16 accent-amber-500"
              aria-label="Гучність ударного лупу"
            />
            <span className="text-[11px] font-mono tabular-nums text-zinc-300 w-8 text-right">
              {Math.round(config.volume * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 whitespace-nowrap">Темрява</span>
            <input
              type="range"
              min={350}
              max={12000}
              step={100}
              value={config.tone}
              onChange={(e) => onChange({ ...config, tone: Number(e.target.value) })}
              className="w-16 accent-amber-500"
              aria-label="Темний аналоговий фільтр ударних"
            />
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 w-10 text-right">
              {config.tone >= 1000 ? `${(config.tone / 1000).toFixed(1)}k` : `${config.tone}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 whitespace-nowrap">Простір</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={config.space}
              onChange={(e) => onChange({ ...config, space: Number(e.target.value) })}
              className="w-16 accent-amber-500"
              aria-label="Темна реверберація приміщення"
            />
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 w-8 text-right">
              {Math.round(config.space * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Live 16-Step Dark Analog Drum Grid Indicator */}
      <div className="grid grid-cols-16 gap-1 pt-1 border-t border-zinc-800/70">
        {Array.from({ length: 16 }).map((_, idx) => {
          const isCurrent = config.playing && currentStep === idx;
          const hasKick = !config.mutes.kick && activePattern.kick[idx] > 0;
          const hasSnare = !config.mutes.snare && activePattern.snare[idx] > 0;
          const hasHat = !config.mutes.hat && activePattern.hat[idx] > 0;
          const hasPerc = !config.mutes.perc && activePattern.perc[idx] > 0;
          const isDownbeat = idx % 4 === 0;

          return (
            <div
              key={idx}
              className={`flex flex-col gap-0.5 p-1 rounded border transition-colors ${
                isCurrent
                  ? 'bg-amber-500/20 border-amber-400'
                  : isDownbeat
                    ? 'bg-[#131720] border-zinc-800'
                    : 'bg-[#0B0D12] border-zinc-800/50'
              }`}
            >
              <div className="flex items-center justify-between text-[9px] font-mono tabular-nums text-zinc-500 leading-none mb-0.5">
                <span className={isCurrent ? 'text-amber-300 font-semibold' : ''}>
                  {idx + 1}
                </span>
              </div>
              <div className={`h-1 rounded-xs ${hasKick ? (isCurrent ? 'bg-amber-400' : 'bg-amber-500/80') : 'bg-zinc-800/60'}`} title="Sub Kick" />
              <div className={`h-1 rounded-xs ${hasSnare ? (isCurrent ? 'bg-zinc-100' : 'bg-zinc-300/75') : 'bg-zinc-800/60'}`} title="Dark Snare" />
              <div className={`h-1 rounded-xs ${hasHat ? (isCurrent ? 'bg-zinc-400' : 'bg-zinc-500/70') : 'bg-zinc-800/60'}`} title="Dust Hat" />
              <div className={`h-1 rounded-xs ${hasPerc ? (isCurrent ? 'bg-sky-300' : 'bg-sky-400/60') : 'bg-zinc-800/60'}`} title="Metal Perc" />
            </div>
          );
        })}
      </div>
    </section>
  );
};
