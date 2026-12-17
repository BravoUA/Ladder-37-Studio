import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, Download, Play, Square, Volume2, Sliders } from 'lucide-react';
import { AnalogDrumEngine, DrumEngineConfig, MOOG_DRUM_LOOPS } from './audio/AnalogDrumEngine';
import { LatencyMode, SynthEngine } from './audio/SynthEngine';
import { DrumLoopBar } from './components/DrumLoopBar';
import { MpeKeyboard } from './components/MpeKeyboard';
import { Oscilloscope } from './components/Oscilloscope';
import { PresetManagerView } from './components/PresetManagerView';
import { SequencerView } from './components/SequencerView';
import { SynthPanel } from './components/SynthPanel';
import { Vst3ReaperView } from './components/Vst3ReaperView';
import {
  DEFAULT_PARAMS,
  DEFAULT_SEQ_STEPS,
  FACTORY_PRESETS,
  PARAMETER_DESCRIPTORS,
} from './data/presets';
import {
  MidiCcMap,
  MidiDeviceInfo,
  MidiEventLogEntry,
  MpeVoiceTelemetry,
  NumericParamKey,
  Preset,
  PresetCategory,
  SequencerState,
  SynthParams,
} from './types/synth';
import { exportVst3ProjectZip } from './vst3/juceProjectGenerator';

type WorkspaceTab = 'synth' | 'sequencer' | 'presets' | 'vst3';

const STORAGE_PRESETS_KEY = 'ladder37_user_presets_v1';
const STORAGE_CC_KEY = 'ladder37_midi_cc_map_v1';

function buildDefaultCcMap(): MidiCcMap {
  const map: MidiCcMap = {};
  for (const desc of PARAMETER_DESCRIPTORS) {
    map[desc.key] = desc.defaultCc;
  }
  return map;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('synth');

  const [presets, setPresets] = useState<Preset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PRESETS_KEY);
      if (saved) {
        const userPresets = JSON.parse(saved) as Preset[];
        const mergedIds = new Set(FACTORY_PRESETS.map((p) => p.id));
        const customOnly = userPresets.filter((p) => !mergedIds.has(p.id));
        const favOverrides = new Map(userPresets.map((p) => [p.id, p.favorite]));
        const factoryWithFavs = FACTORY_PRESETS.map((p) => ({
          ...p,
          favorite: favOverrides.get(p.id) ?? p.favorite,
        }));
        return [...factoryWithFavs, ...customOnly];
      }
    } catch {
      // Fallback cleanly to factory bank
    }
    return FACTORY_PRESETS;
  });

  const [activePresetId, setActivePresetId] = useState<string>(FACTORY_PRESETS[0].id);
  const [params, setParams] = useState<SynthParams>(() => ({ ...FACTORY_PRESETS[0].params }));
  const [isDirty, setIsDirty] = useState(false);

  const [ccMap, setCcMap] = useState<MidiCcMap>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CC_KEY);
      if (saved) return { ...buildDefaultCcMap(), ...JSON.parse(saved) };
    } catch {
      // Ignore parse error
    }
    return buildDefaultCcMap();
  });

  const [sequencer, setSequencer] = useState<SequencerState>({
    playing: false,
    bpm: 118,
    swing: 0.08,
    division: '1/16',
    direction: 'forward',
    stepCount: 16,
    currentStep: 0,
    steps: DEFAULT_SEQ_STEPS,
  });

  const [audioActive, setAudioActive] = useState(false);
  const [latencyMode, setLatencyMode] = useState<LatencyMode>('interactive');
  const [audioMetrics, setAudioMetrics] = useState<{ sampleRate: number; baseLatencyMs: number }>({
    sampleRate: 48000,
    baseLatencyMs: 2.7,
  });

  const [learnModeActive, setLearnModeActive] = useState(false);
  const [learningParam, setLearningParam] = useState<NumericParamKey | null>(null);
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [midiEvents, setMidiEvents] = useState<MidiEventLogEntry[]>([]);
  const [activeMpeVoices, setActiveMpeVoices] = useState<MpeVoiceTelemetry[]>([]);

  // Active MIDI CC automation telemetry per parameter (auto-expires when MIDI CC stops)
  const [midiAutoEntries, setMidiAutoEntries] = useState<
    Partial<Record<NumericParamKey, { normalized: number; lastUpdated: number }>>
  >({});
  const [midiAutoDemoActive, setMidiAutoDemoActive] = useState(false);

  // Dark analog drum loop state (industrial / coldwave / noir)
  const [drumConfig, setDrumConfig] = useState<DrumEngineConfig>({
    playing: false,
    patternId: MOOG_DRUM_LOOPS[0].id,
    bpm: MOOG_DRUM_LOOPS[0].recommendedBpm,
    swing: 0.08,
    volume: 0.72,
    tone: 3400,
    space: 0.36,
    mutes: { kick: false, snare: false, hat: false, perc: false },
  });
  const [drumStep, setDrumStep] = useState<number>(-1);

  const engineRef = useRef<SynthEngine | null>(null);
  const drumEngineRef = useRef<AnalogDrumEngine | null>(null);
  const sweepTimerRef = useRef<number | null>(null);
  const midiDemoTimerRef = useRef<number | null>(null);

  // Initialize audio & MIDI engine controllers once
  if (!engineRef.current) {
    engineRef.current = new SynthEngine(params, ccMap);
  }
  if (!drumEngineRef.current) {
    drumEngineRef.current = new AnalogDrumEngine();
  }

  useEffect(() => {
    const engine = engineRef.current!;
    const drumEngine = drumEngineRef.current!;

    drumEngine.setOnStepChange((step) => {
      setDrumStep(step);
    });

    engine.setCallbacks({
      onParamChange: (key, value, viaMidi, normalizedCc) => {
        setParams((prev) => ({ ...prev, [key]: value }));
        setIsDirty(true);
        if (viaMidi && normalizedCc !== undefined) {
          setMidiAutoEntries((prev) => ({
            ...prev,
            [key]: { normalized: normalizedCc, lastUpdated: Date.now() },
          }));
        }
      },
      onMidiLearnComplete: (key, cc) => {
        setCcMap((prev) => {
          const next = { ...prev, [key]: cc };
          localStorage.setItem(STORAGE_CC_KEY, JSON.stringify(next));
          return next;
        });
        setLearningParam(null);
      },
      onMidiDevicesChange: (devices) => {
        setMidiDevices(devices);
      },
      onMidiEvent: (entry) => {
        setMidiEvents((prev) => [entry, ...prev].slice(0, 20));
      },
      onStepChange: (stepIdx) => {
        setSequencer((prev) => (prev.currentStep === stepIdx ? prev : { ...prev, currentStep: stepIdx }));
      },
      onMpeTelemetry: (voices) => {
        setActiveMpeVoices(voices);
      },
    });

    void engine.initMidi().then((devices) => {
      setMidiDevices(devices);
    });

    return () => {
      if (sweepTimerRef.current) window.clearInterval(sweepTimerRef.current);
      if (midiDemoTimerRef.current) window.clearInterval(midiDemoTimerRef.current);
      drumEngine.dispose();
      engine.dispose();
    };
  }, []);

  // Automatically clear stale MIDI automation indicators after 2.4s of inactivity
  const hasActiveMidiAuto = Object.keys(midiAutoEntries).length > 0;
  useEffect(() => {
    if (!hasActiveMidiAuto) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setMidiAutoEntries((prev) => {
        let changed = false;
        const next: Partial<Record<NumericParamKey, { normalized: number; lastUpdated: number }>> = {};
        for (const [k, entry] of Object.entries(prev)) {
          if (entry && now - entry.lastUpdated < 2400) {
            next[k as NumericParamKey] = entry;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [hasActiveMidiAuto]);

  const midiAutomationMap = useMemo(() => {
    const map: Partial<Record<NumericParamKey, number>> = {};
    for (const [k, entry] of Object.entries(midiAutoEntries)) {
      if (entry) map[k as NumericParamKey] = entry.normalized;
    }
    return map;
  }, [midiAutoEntries]);

  // Persist user presets cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(presets));
    } catch {
      // Storage quota ignored
    }
  }, [presets]);

  // Persist CC Map
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CC_KEY, JSON.stringify(ccMap));
      engineRef.current?.setCcMap(ccMap);
    } catch {
      // Ignore
    }
  }, [ccMap]);

  const attachDrumsToAudio = useCallback(() => {
    const ctx = engineRef.current?.getAudioContext();
    const analyser = engineRef.current?.getAnalyser();
    if (ctx && analyser && drumEngineRef.current) {
      drumEngineRef.current.attachToContext(ctx, analyser);
    }
  }, []);

  const handleInitAudio = useCallback(async () => {
    if (!engineRef.current) return;
    const metrics = await engineRef.current.initAudio(latencyMode);
    attachDrumsToAudio();
    setAudioMetrics(metrics);
    setAudioActive(true);
  }, [latencyMode, attachDrumsToAudio]);

  const handleLatencyModeChange = async (mode: LatencyMode) => {
    setLatencyMode(mode);
    if (engineRef.current && audioActive) {
      drumEngineRef.current?.stop();
      const metrics = await engineRef.current.switchLatencyMode(mode);
      attachDrumsToAudio();
      if (drumConfig.playing) {
        drumEngineRef.current?.updateConfig(drumConfig);
      }
      setAudioMetrics(metrics);
    }
  };

  const handleNumericChange = useCallback((key: NumericParamKey, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
    engineRef.current?.setParam(key, value);
  }, []);

  const handleParamChange = useCallback(<K extends keyof SynthParams>(key: K, value: SynthParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
    engineRef.current?.setParam(key, value);
  }, []);

  const handleSelectPreset = useCallback((preset: Preset) => {
    setActivePresetId(preset.id);
    setParams({ ...preset.params });
    setIsDirty(false);
    engineRef.current?.updateParams(preset.params);
    if (preset.bpm) {
      setSequencer((prev) => {
        const next = { ...prev, bpm: preset.bpm! };
        engineRef.current?.updateSequencerState(next);
        return next;
      });
    }
  }, []);

  const handleStepPreset = (delta: number) => {
    const idx = presets.findIndex((p) => p.id === activePresetId);
    const nextIdx = (idx + delta + presets.length) % presets.length;
    handleSelectPreset(presets[nextIdx]);
  };

  const handleSaveNewPreset = (name: string, category: PresetCategory, notes: string) => {
    const created: Preset = {
      id: `user-${Date.now()}`,
      name,
      category,
      author: 'User Studio',
      notes,
      favorite: false,
      isFactory: false,
      params: { ...params },
      bpm: sequencer.bpm,
    };
    setPresets((prev) => [created, ...prev]);
    setActivePresetId(created.id);
    setIsDirty(false);
  };

  const handleUpdateActivePreset = () => {
    setPresets((prev) =>
      prev.map((p) =>
        p.id === activePresetId ? { ...p, params: { ...params }, bpm: sequencer.bpm } : p
      )
    );
    setIsDirty(false);
  };

  const handleDuplicatePreset = (preset: Preset) => {
    const copy: Preset = {
      ...preset,
      id: `user-${Date.now()}`,
      name: `${preset.name} (Копія)`,
      author: 'User Studio',
      isFactory: false,
      params: { ...preset.params },
    };
    setPresets((prev) => [copy, ...prev]);
    handleSelectPreset(copy);
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) {
      handleSelectPreset(FACTORY_PRESETS[0]);
    }
  };

  const handleToggleFavorite = (id: string) => {
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)));
  };

  const handleInitPatch = () => {
    setParams({ ...DEFAULT_PARAMS });
    setIsDirty(true);
    engineRef.current?.updateParams(DEFAULT_PARAMS);
  };

  const handleImportPresets = (imported: Preset[]) => {
    const sanitized = imported.map((item, idx) => ({
      ...item,
      id: `imported-${Date.now()}-${idx}`,
      isFactory: false,
    }));
    setPresets((prev) => [...sanitized, ...prev]);
  };

  const handleSequencerChange = useCallback((next: SequencerState) => {
    setSequencer(next);
    setDrumConfig((prev) => {
      if (prev.bpm === next.bpm && prev.swing === next.swing) return prev;
      const synced = { ...prev, bpm: next.bpm, swing: next.swing };
      drumEngineRef.current?.updateConfig(synced);
      return synced;
    });
    if (next.playing && !audioActive) {
      void handleInitAudio().then(() => {
        engineRef.current?.updateSequencerState(next);
      });
    } else {
      engineRef.current?.updateSequencerState(next);
    }
  }, [audioActive, handleInitAudio]);

  const handleDrumConfigChange = useCallback(
    (next: DrumEngineConfig) => {
      setDrumConfig(next);
      if (next.playing && !audioActive) {
        void handleInitAudio().then(() => {
          drumEngineRef.current?.updateConfig(next);
        });
      } else {
        attachDrumsToAudio();
        drumEngineRef.current?.updateConfig(next);
      }
    },
    [audioActive, handleInitAudio, attachDrumsToAudio]
  );

  const handleSyncBpmFromDrums = useCallback((bpm: number) => {
    setSequencer((prev) => {
      const next = { ...prev, bpm };
      engineRef.current?.updateSequencerState(next);
      return next;
    });
  }, []);

  const handleToggleMidiAutoDemo = useCallback(() => {
    if (midiAutoDemoActive) {
      if (midiDemoTimerRef.current) {
        window.clearInterval(midiDemoTimerRef.current);
        midiDemoTimerRef.current = null;
      }
      setMidiAutoDemoActive(false);
      return;
    }

    void handleInitAudio();
    setMidiAutoDemoActive(true);
    let phase = 0;
    midiDemoTimerRef.current = window.setInterval(() => {
      phase += 0.14;
      const cutoffCc = ccMap.cutoff ?? 74;
      const resCc = ccMap.resonance ?? 71;
      const driveCc = ccMap.drive ?? 25;
      const lfoCutCc = ccMap.lfoToCutoff ?? 9;

      const cutVal = Math.round(((Math.sin(phase) + 1) / 2) * 96 + 22);
      const resVal = Math.round(((Math.sin(phase * 0.7 + 1.2) + 1) / 2) * 78 + 20);
      const driveVal = Math.round(((Math.cos(phase * 0.5) + 1) / 2) * 85 + 15);
      const lfoVal = Math.round(((Math.sin(phase * 1.1 + 2.4) + 1) / 2) * 65);

      engineRef.current?.simulateIncomingCc(cutoffCc, cutVal, 1);
      engineRef.current?.simulateIncomingCc(resCc, resVal, 1);
      engineRef.current?.simulateIncomingCc(driveCc, driveVal, 1);
      engineRef.current?.simulateIncomingCc(lfoCutCc, lfoVal, 1);
    }, 65);
  }, [midiAutoDemoActive, handleInitAudio, ccMap]);

  const handleNoteOn = useCallback(
    (note: number, velocity: number, channel: number) => {
      if (!audioActive) {
        void handleInitAudio().then(() => {
          engineRef.current?.noteOn(note, velocity, channel);
        });
      } else {
        engineRef.current?.noteOn(note, velocity, channel);
      }
    },
    [audioActive, handleInitAudio]
  );

  const handleNoteOff = useCallback((note: number, channel: number) => {
    engineRef.current?.noteOff(note, channel);
  }, []);

  const handleSelectForLearn = (key: NumericParamKey) => {
    const next = learningParam === key ? null : key;
    setLearningParam(next);
    engineRef.current?.setLearningParam(next);
  };

  const handleTestAutomationSweep = (key: NumericParamKey, cc: number) => {
    void handleInitAudio();
    if (sweepTimerRef.current) window.clearInterval(sweepTimerRef.current);
    let step = 0;
    engineRef.current?.noteOn(48, 108, 1);
    sweepTimerRef.current = window.setInterval(() => {
      step++;
      const val = Math.round(((Math.sin((step / 36) * Math.PI * 2 - Math.PI / 2) + 1) / 2) * 127);
      engineRef.current?.simulateIncomingCc(cc, val, 1);
      if (step >= 36) {
        window.clearInterval(sweepTimerRef.current!);
        sweepTimerRef.current = null;
        engineRef.current?.noteOff(48, 1);
      }
    }, 35);
    void key;
  };

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-zinc-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-zinc-800/90 bg-[#0A0B0E]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('synth');
            }}
            className="font-display text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0"
          >
            Ladder-37 Studio
          </a>

          {/* Zone 2: 4 concise single-line navigation tabs */}
          <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('synth')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'synth'
                  ? 'border-amber-500 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Синтезатор
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sequencer')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'sequencer'
                  ? 'border-amber-500 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Секвенсор
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('presets')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'presets'
                  ? 'border-amber-500 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Пресети
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vst3')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'vst3'
                  ? 'border-amber-500 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              VST3 та REAPER
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => exportVst3ProjectZip(params, ccMap, sequencer, presets)}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Експорт VST3
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Console Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 flex flex-col gap-3">
        {/* Instrument Telemetry & Transport Ribbon */}
        <div className="bg-[#0F1218] border border-zinc-800 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Audio Engine & Latency */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleInitAudio}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                audioActive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {audioActive ? 'Аудіоактивний (AudioWorklet)' : 'Увімкнути звук'}
            </button>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-zinc-500">Затримка:</span>
              <select
                value={latencyMode}
                onChange={(e) => void handleLatencyModeChange(e.target.value as LatencyMode)}
                className="bg-[#141720] border border-zinc-800 rounded px-2 py-1 text-xs font-mono text-zinc-200 outline-none focus:border-amber-500"
                aria-label="Режим затримки аудіо"
              >
                <option value="interactive">Low Latency (Interactive)</option>
                <option value="balanced">Balanced</option>
                <option value="playback">Playback</option>
              </select>
              <span className="font-mono tabular-nums text-zinc-400 hidden sm:inline">
                {audioMetrics.baseLatencyMs} ms · {(audioMetrics.sampleRate / 1000).toFixed(1)} kHz
              </span>
            </div>
          </div>

          {/* Preset Quick Switcher */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepPreset(-1)}
              className="p-1.5 bg-[#141720] hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-300 transition-colors"
              aria-label="Попередній пресет"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <select
              value={activePresetId}
              onChange={(e) => {
                const found = presets.find((p) => p.id === e.target.value);
                if (found) handleSelectPreset(found);
              }}
              className="bg-[#141720] border border-zinc-800 rounded px-3 py-1.5 text-xs font-medium text-zinc-100 outline-none focus:border-amber-500 min-w-[190px]"
              aria-label="Вибір пресету"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleStepPreset(1)}
              className="p-1.5 bg-[#141720] hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-300 transition-colors"
              aria-label="Наступний пресет"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {isDirty && (
              <span className="text-[11px] font-mono text-amber-400 ml-1" title="Пресет змінено">
                *
              </span>
            )}
          </div>

          {/* MIDI Learn, MIDI Automation Test & Quick Sequencer Transport */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !learnModeActive;
                setLearnModeActive(next);
                if (!next) {
                  setLearningParam(null);
                  engineRef.current?.setLearningParam(null);
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                learnModeActive
                  ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                  : 'bg-[#141720] text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              {learnModeActive
                ? learningParam
                  ? 'Оберіть MIDI-ручку...'
                  : 'MIDI Learn (Оберіть ручку)'
                : 'MIDI Learn'}
            </button>

            <button
              type="button"
              onClick={handleToggleMidiAutoDemo}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                midiAutoDemoActive
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/60 font-semibold'
                  : 'bg-[#141720] text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
              title="Запустити потік MIDI CC для візуальної перевірки індикаторів автоматизації на ручках"
            >
              <Activity className="w-3.5 h-3.5" />
              {midiAutoDemoActive ? 'Стоп MIDI CC' : 'Тест MIDI CC'}
            </button>

            <button
              type="button"
              onClick={() => handleSequencerChange({ ...sequencer, playing: !sequencer.playing })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                sequencer.playing
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-[#141720] text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              {sequencer.playing ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span className="font-mono tabular-nums">{sequencer.bpm} BPM</span>
            </button>

            <span className="text-[11px] text-zinc-400 hidden xl:inline">
              MIDI: {midiDevices.length > 0 ? midiDevices[0].name : 'WebMIDI готовий'}
            </span>
          </div>
        </div>

        {/* Real-time Oscilloscope + ZDF Filter Response */}
        <Oscilloscope
          analyser={engineRef.current?.getAnalyser() || null}
          params={params}
          audioActive={audioActive}
        />

        {/* Integrated Moog DFAM-Style Analog Drum Loop Module */}
        <DrumLoopBar
          config={drumConfig}
          currentStep={drumStep}
          onChange={handleDrumConfigChange}
          onSyncBpm={handleSyncBpmFromDrums}
        />

        {/* Active Workspace View */}
        {activeTab === 'synth' && (
          <SynthPanel
            params={params}
            ccMap={ccMap}
            midiAutomation={midiAutomationMap}
            learnModeActive={learnModeActive}
            learningParam={learningParam}
            onSelectForLearn={handleSelectForLearn}
            onNumericChange={handleNumericChange}
            onParamChange={handleParamChange}
          />
        )}

        {activeTab === 'sequencer' && (
          <SequencerView sequencer={sequencer} onChange={handleSequencerChange} />
        )}

        {activeTab === 'presets' && (
          <PresetManagerView
            presets={presets}
            activePresetId={activePreset.id}
            isDirty={isDirty}
            onSelectPreset={handleSelectPreset}
            onSaveNewPreset={handleSaveNewPreset}
            onUpdateActivePreset={handleUpdateActivePreset}
            onDuplicatePreset={handleDuplicatePreset}
            onDeletePreset={handleDeletePreset}
            onToggleFavorite={handleToggleFavorite}
            onInitPatch={handleInitPatch}
            onImportPresets={handleImportPresets}
          />
        )}

        {activeTab === 'vst3' && (
          <Vst3ReaperView
            params={params}
            ccMap={ccMap}
            presets={presets}
            sequencer={sequencer}
            midiDevices={midiDevices}
            midiEvents={midiEvents}
            learningParam={learningParam}
            onAssignCc={(key, cc) => setCcMap((prev) => ({ ...prev, [key]: cc }))}
            onStartLearn={(key) => {
              setLearnModeActive(true);
              setLearningParam(key);
              engineRef.current?.setLearningParam(key);
            }}
            onResetCcMap={() => setCcMap(buildDefaultCcMap())}
            onTestAutomationSweep={handleTestAutomationSweep}
          />
        )}

        {/* Always-accessible Playable MPE Surface */}
        <MpeKeyboard
          mpeEnabled={params.mpeEnabled}
          pitchBendRange={params.mpePitchBendRange}
          activeVoices={activeMpeVoices}
          onNoteOn={handleNoteOn}
          onNoteOff={handleNoteOff}
          onMpeBend={(ch, val) => engineRef.current?.sendMpeBend(ch, val)}
          onMpeSlide={(ch, val) => engineRef.current?.sendMpeSlide(ch, val)}
          onMpePressure={(ch, val) => engineRef.current?.sendMpePressure(ch, val)}
          onPanic={() => engineRef.current?.panic()}
        />
      </main>
    </div>
  );
}
