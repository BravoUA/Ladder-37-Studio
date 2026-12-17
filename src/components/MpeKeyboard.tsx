import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MpeVoiceTelemetry } from '../types/synth';

interface MpeKeyboardProps {
  mpeEnabled: boolean;
  pitchBendRange: number;
  activeVoices: MpeVoiceTelemetry[];
  onNoteOn: (note: number, velocity: number, channel: number) => void;
  onNoteOff: (note: number, channel: number) => void;
  onMpeBend: (channel: number, bendNorm: number) => void;
  onMpeSlide: (channel: number, slideNorm: number) => void;
  onMpePressure: (channel: number, pressNorm: number) => void;
  onPanic: () => void;
}

const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Layout-independent physical key codes (works identically with Ukrainian and English keyboard layouts)
// Number row 1..0 maps diatonically: 1=До(C), 2=Ре(D), 3=Мі(E), 4=Фа(F), 5=Соль(G), 6=Ля(A), 7=Сі(B), 8=До(+8va), 9=Ре(+8va), 0=Мі(+8va)
const DIGIT_CODE_MAP: Record<string, number> = {
  Digit1: 0,
  Digit2: 2,
  Digit3: 4,
  Digit4: 5,
  Digit5: 7,
  Digit6: 9,
  Digit7: 11,
  Digit8: 12,
  Digit9: 14,
  Digit0: 16,
};

const QWERTY_CODE_MAP: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
};

// Visual keycap hints mapped by semitone offset from base C
const DIGIT_HINT_BY_OFFSET: Record<number, { key: string; solfege: string }> = {
  0: { key: '1', solfege: 'До' },
  2: { key: '2', solfege: 'Ре' },
  4: { key: '3', solfege: 'Мі' },
  5: { key: '4', solfege: 'Фа' },
  7: { key: '5', solfege: 'Соль' },
  9: { key: '6', solfege: 'Ля' },
  11: { key: '7', solfege: 'Сі' },
  12: { key: '8', solfege: 'До' },
  14: { key: '9', solfege: 'Ре' },
  16: { key: '0', solfege: 'Мі' },
};

const QWERTY_HINT_BY_OFFSET: Record<number, string> = {
  0: 'A',
  1: 'W',
  2: 'S',
  3: 'E',
  4: 'D',
  5: 'F',
  6: 'T',
  7: 'G',
  8: 'Y',
  9: 'H',
  10: 'U',
  11: 'J',
  12: 'K',
  13: 'O',
  14: 'L',
  15: 'P',
  16: ';',
};

function midiNoteLabel(midi: number): string {
  const name = KEY_NAMES[midi % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${name}${oct}`;
}

export const MpeKeyboard: React.FC<MpeKeyboardProps> = ({
  mpeEnabled,
  pitchBendRange,
  activeVoices,
  onNoteOn,
  onNoteOff,
  onMpeBend,
  onMpeSlide,
  onMpePressure,
  onPanic,
}) => {
  const [baseOctave, setBaseOctave] = useState(3); // C3 = MIDI 48
  const [surfaceMode, setSurfaceMode] = useState<'keys' | 'mpe-pad'>('keys');
  const [keyHintLayout, setKeyHintLayout] = useState<'digits' | 'qwerty'>('digits');
  const [heldNotes, setHeldNotes] = useState<Set<number>>(new Set());

  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerSessionsRef = useRef<
    Map<
      number,
      {
        channel: number;
        baseNote: number;
        startX: number;
        startY: number;
      }
    >
  >(new Map());
  const nextMpeChannelRef = useRef(2);

  const allocateChannel = useCallback(() => {
    if (!mpeEnabled) return 1;
    const ch = nextMpeChannelRef.current;
    nextMpeChannelRef.current = ch >= 16 ? 2 : ch + 1;
    return ch;
  }, [mpeEnabled]);

  // Computer keyboard support: 1–0 (До–Мі) AND QWERTY (A–L) via layout-independent e.code
  useEffect(() => {
    const activeCodes = new Map<string, { note: number; channel: number }>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const code = e.code;
      if (code === 'KeyZ' || code === 'Minus') {
        setBaseOctave((o) => Math.max(1, o - 1));
        return;
      }
      if (code === 'KeyX' || code === 'Equal') {
        setBaseOctave((o) => Math.min(6, o + 1));
        return;
      }

      const offset = DIGIT_CODE_MAP[code] ?? QWERTY_CODE_MAP[code];
      if (offset !== undefined) {
        const note = (baseOctave + 1) * 12 + offset;
        const ch = allocateChannel();
        activeCodes.set(code, { note, channel: ch });
        setHeldNotes((prev) => new Set(prev).add(note));
        onNoteOn(note, 108, ch);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const entry = activeCodes.get(code);
      if (entry) {
        activeCodes.delete(code);
        setHeldNotes((prev) => {
          const next = new Set(prev);
          next.delete(entry.note);
          return next;
        });
        onNoteOff(entry.note, entry.channel);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [baseOctave, allocateChannel, onNoteOn, onNoteOff]);

  // Expressive Piano Key Pointer Interaction (vertical MPE slide + horizontal pitch bend while holding)
  const handleKeyPointerDown = (note: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const channel = allocateChannel();
    const rect = e.currentTarget.getBoundingClientRect();
    const slideY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));

    pointerSessionsRef.current.set(e.pointerId, {
      channel,
      baseNote: note,
      startX: e.clientX,
      startY: e.clientY,
    });

    setHeldNotes((prev) => new Set(prev).add(note));
    onNoteOn(note, 105, channel);
    if (mpeEnabled) {
      onMpeSlide(channel, slideY);
      onMpePressure(channel, 0.35);
    }
  };

  const handleKeyPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const sess = pointerSessionsRef.current.get(e.pointerId);
    if (!sess) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const slideY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    const dx = e.clientX - sess.startX;
    const semis = (dx / 140) * 12;
    const normBend = Math.max(-1, Math.min(1, semis / Math.max(1, pitchBendRange)));
    const press = Math.max(0, Math.min(1, 0.25 + Math.abs(dx) / 180 + slideY * 0.4));

    if (mpeEnabled) {
      onMpeBend(sess.channel, normBend);
      onMpeSlide(sess.channel, slideY);
      onMpePressure(sess.channel, press);
    } else {
      onMpeBend(1, Math.max(-1, Math.min(1, dx / 90)));
    }
  };

  const handleKeyPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const sess = pointerSessionsRef.current.get(e.pointerId);
    if (!sess) return;
    pointerSessionsRef.current.delete(e.pointerId);
    setHeldNotes((prev) => {
      const next = new Set(prev);
      next.delete(sess.baseNote);
      return next;
    });
    onNoteOff(sess.baseNote, sess.channel);
  };

  // Continuous MPE XY Ribbon Pad
  const startMidi = (baseOctave + 1) * 12;
  const totalNotes = 25; // 2 octaves + top C

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padRef.current) return;
    e.preventDefault();
    padRef.current.setPointerCapture(e.pointerId);
    const rect = padRef.current.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));

    const exactNote = startMidi + normX * (totalNotes - 1);
    const baseNote = Math.round(exactNote);
    const fracSemis = exactNote - baseNote;
    const channel = allocateChannel();

    pointerSessionsRef.current.set(e.pointerId, {
      channel,
      baseNote,
      startX: e.clientX,
      startY: e.clientY,
    });

    setHeldNotes((prev) => new Set(prev).add(baseNote));
    onNoteOn(baseNote, Math.round(70 + normY * 57), channel);
    onMpeBend(channel, fracSemis / Math.max(1, pitchBendRange));
    onMpeSlide(channel, normY);
    onMpePressure(channel, normY * 0.85);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = pointerSessionsRef.current.get(e.pointerId);
    if (!sess || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));

    const exactNote = startMidi + normX * (totalNotes - 1);
    const deltaSemis = exactNote - sess.baseNote;
    const normBend = Math.max(-1, Math.min(1, deltaSemis / Math.max(1, pitchBendRange)));

    onMpeBend(sess.channel, normBend);
    onMpeSlide(sess.channel, normY);
    onMpePressure(sess.channel, normY * 0.9);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = pointerSessionsRef.current.get(e.pointerId);
    if (!sess) return;
    pointerSessionsRef.current.delete(e.pointerId);
    setHeldNotes((prev) => {
      const next = new Set(prev);
      next.delete(sess.baseNote);
      return next;
    });
    onNoteOff(sess.baseNote, sess.channel);
  };

  // Build 2-octave key list
  const whiteKeys: number[] = [];
  const blackKeys: Array<{ note: number; whiteIndex: number }> = [];
  let whiteCount = 0;
  for (let i = 0; i < totalNotes; i++) {
    const midi = startMidi + i;
    const semitone = midi % 12;
    const isBlack = [1, 3, 6, 8, 10].includes(semitone);
    if (isBlack) {
      blackKeys.push({ note: midi, whiteIndex: whiteCount - 1 });
    } else {
      whiteKeys.push(midi);
      whiteCount++;
    }
  }

  return (
    <div className="bg-[#0D0F14] border border-zinc-800 rounded-lg p-3 flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-[#141720] border border-zinc-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setSurfaceMode('keys')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                surfaceMode === 'keys' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Клавіатура (MPE-жести)
            </button>
            <button
              type="button"
              onClick={() => setSurfaceMode('mpe-pad')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                surfaceMode === 'mpe-pad' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Стрічковий MPE-контролер
            </button>
          </div>

          <div className="flex items-center bg-[#141720] border border-zinc-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setKeyHintLayout('digits')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                keyHintLayout === 'digits' ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Цифровий ряд: 1=До, 2=Ре, 3=Мі, 4=Фа, 5=Соль, 6=Ля, 7=Сі, 8=До..."
            >
              Цифри 1–0 (До–Мі)
            </button>
            <button
              type="button"
              onClick={() => setKeyHintLayout('qwerty')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                keyHintLayout === 'qwerty' ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Хроматична розкладка A–L"
            >
              QWERTY (A–L)
            </button>
          </div>

          <span className="text-xs text-zinc-500 hidden lg:inline">
            Октава: <strong className="text-zinc-300 font-mono">C{baseOctave}–C{baseOctave + 2}</strong> (Z/X або −/=)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center border border-zinc-800 rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => setBaseOctave((o) => Math.max(1, o - 1))}
              className="px-2.5 py-1 text-xs font-mono text-zinc-300 hover:bg-zinc-800 transition-colors"
              title="Октава вниз (Z або -)"
            >
              -8va
            </button>
            <span className="px-2 py-1 text-xs font-mono tabular-nums text-amber-400 bg-[#141720] border-x border-zinc-800">
              C{baseOctave}
            </span>
            <button
              type="button"
              onClick={() => setBaseOctave((o) => Math.min(6, o + 1))}
              className="px-2.5 py-1 text-xs font-mono text-zinc-300 hover:bg-zinc-800 transition-colors"
              title="Октава вгору (X або =)"
            >
              +8va
            </button>
          </div>

          <button
            type="button"
            onClick={onPanic}
            className="px-3 py-1 text-xs font-medium text-zinc-300 bg-[#141720] hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Стоп нот (Panic)
          </button>
        </div>
      </div>

      {/* Playable Surface */}
      {surfaceMode === 'keys' ? (
        <div className="relative w-full h-32 select-none touch-none overflow-hidden rounded border border-zinc-800 bg-[#080A0D]">
          <div className="flex w-full h-full">
            {whiteKeys.map((midi) => {
              const isHeld = heldNotes.has(midi) || activeVoices.some((v) => v.note === midi);
              const offset = midi - startMidi;
              const digitHint = DIGIT_HINT_BY_OFFSET[offset];
              const qwertyHint = QWERTY_HINT_BY_OFFSET[offset];

              return (
                <button
                  key={midi}
                  type="button"
                  onPointerDown={(e) => handleKeyPointerDown(midi, e)}
                  onPointerMove={handleKeyPointerMove}
                  onPointerUp={handleKeyPointerUp}
                  onPointerCancel={handleKeyPointerUp}
                  className={`relative flex-1 h-full border-r border-zinc-800 last:border-r-0 flex flex-col justify-end items-center pb-1.5 gap-0.5 transition-colors duration-75 ${
                    isHeld
                      ? 'bg-amber-500/25 border-b-2 border-b-amber-400'
                      : 'bg-[#171A23] hover:bg-[#1E222E]'
                  }`}
                >
                  {keyHintLayout === 'digits' && digitHint ? (
                    <>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold leading-none ${
                          isHeld ? 'text-amber-300' : 'text-amber-400/90'
                        }`}
                      >
                        {digitHint.key}
                      </span>
                      <span className="text-[9px] text-zinc-400 leading-none">{digitHint.solfege}</span>
                    </>
                  ) : keyHintLayout === 'qwerty' && qwertyHint ? (
                    <span className="text-[10px] font-mono text-zinc-400 leading-none">{qwertyHint}</span>
                  ) : null}

                  <span className="text-[9px] font-mono tabular-nums text-zinc-500 leading-none">
                    {midi % 12 === 0 ? midiNoteLabel(midi) : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Black Keys */}
          {blackKeys.map(({ note, whiteIndex }) => {
            const isHeld = heldNotes.has(note) || activeVoices.some((v) => v.note === note);
            const leftPct = ((whiteIndex + 0.68) / whiteKeys.length) * 100;
            const widthPct = (0.64 / whiteKeys.length) * 100;
            const offset = note - startMidi;
            const qwertyHint = QWERTY_HINT_BY_OFFSET[offset];

            return (
              <button
                key={note}
                type="button"
                onPointerDown={(e) => handleKeyPointerDown(note, e)}
                onPointerMove={handleKeyPointerMove}
                onPointerUp={handleKeyPointerUp}
                onPointerCancel={handleKeyPointerUp}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute top-0 h-[62%] z-10 rounded-b border border-zinc-900 flex flex-col justify-end items-center pb-1 transition-colors duration-75 ${
                  isHeld ? 'bg-amber-500 border-amber-300' : 'bg-[#090B0F] hover:bg-[#13161F]'
                }`}
                aria-label={midiNoteLabel(note)}
              >
                {keyHintLayout === 'qwerty' && qwertyHint && (
                  <span className={`text-[9px] font-mono ${isHeld ? 'text-zinc-950' : 'text-zinc-500'}`}>
                    {qwertyHint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div
          ref={padRef}
          onPointerDown={handlePadDown}
          onPointerMove={handlePadMove}
          onPointerUp={handlePadUp}
          onPointerCancel={handlePadUp}
          className="relative w-full h-32 rounded border border-zinc-800 bg-[#0A0C10] cursor-crosshair touch-none overflow-hidden"
        >
          {/* Pitch grid lines */}
          <div className="absolute inset-0 flex pointer-events-none">
            {Array.from({ length: totalNotes }).map((_, idx) => {
              const midi = startMidi + idx;
              const isC = midi % 12 === 0;
              return (
                <div
                  key={midi}
                  className={`flex-1 h-full border-r ${
                    isC ? 'border-amber-500/30' : 'border-zinc-800/50'
                  } flex items-end justify-center pb-1`}
                >
                  {isC && (
                    <span className="text-[10px] font-mono tabular-nums text-amber-400/80">
                      {midiNoteLabel(midi)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="absolute top-2 left-3 text-[11px] text-zinc-400 pointer-events-none">
            Вісь X: безперервний Pitch Bend (±{pitchBendRange} st) · Вісь Y: MPE Slide (CC74) + Pressure
          </div>
        </div>
      )}

      {/* Live MPE Voice Expression Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/70 text-[11px] font-mono tabular-nums">
        <span className="text-zinc-400">
          MPE Потік: {mpeEnabled ? `Lower Zone (Ch 2–16, ±${pitchBendRange} st)` : 'Стандартний MIDI (Ch 1)'}
        </span>
        <div className="flex items-center gap-3 overflow-x-auto">
          {activeVoices.length === 0 ? (
            <span className="text-zinc-500">
              Грайте цифрами 1–0 (1=До, 2=Ре, 3=Мі...) або тягніть клавіші для MPE-експресії
            </span>
          ) : (
            activeVoices.slice(0, 4).map((v) => (
              <span key={v.id} className="text-zinc-300 whitespace-nowrap">
                <strong className="text-amber-400">Ch{v.channel}</strong> {midiNoteLabel(v.note)} · Bend{' '}
                {(v.bend * pitchBendRange).toFixed(1)}st · Slide {Math.round(v.slide * 100)}% · Press{' '}
                {Math.round(v.pressure * 100)}%
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
