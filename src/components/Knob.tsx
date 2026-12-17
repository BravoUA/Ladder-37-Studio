import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NumericParamKey } from '../types/synth';

interface KnobProps {
  paramKey: NumericParamKey;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  curve?: 'linear' | 'log';
  defaultValue?: number;
  size?: 'sm' | 'md' | 'lg';
  midiCc?: number;
  midiAutomationValue?: number; // 0..1 normalized value when actively modulated via MIDI CC
  isLearning?: boolean;
  learnModeActive?: boolean;
  onSelectForLearn?: (key: NumericParamKey) => void;
  onChange: (key: NumericParamKey, value: number) => void;
  formatValue?: (val: number) => string;
}

export const Knob: React.FC<KnobProps> = ({
  paramKey,
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  curve = 'linear',
  defaultValue,
  size = 'md',
  midiCc,
  midiAutomationValue,
  isLearning = false,
  learnModeActive = false,
  onSelectForLearn,
  onChange,
  formatValue,
}) => {
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const startYRef = useRef(0);
  const startNormRef = useRef(0);

  const toNorm = useCallback(
    (v: number) => {
      const clamped = Math.max(min, Math.min(max, v));
      if (curve === 'log' && min > 0) {
        return (Math.log(clamped) - Math.log(min)) / (Math.log(max) - Math.log(min));
      }
      return (clamped - min) / (max - min);
    },
    [min, max, curve]
  );

  const fromNorm = useCallback(
    (norm: number) => {
      const n = Math.max(0, Math.min(1, norm));
      let raw: number;
      if (curve === 'log' && min > 0) {
        raw = Math.exp(Math.log(min) + n * (Math.log(max) - Math.log(min)));
      } else {
        raw = min + n * (max - min);
      }
      const stepped = Math.round(raw / step) * step;
      return Number(Math.max(min, Math.min(max, stepped)).toFixed(4));
    },
    [min, max, step, curve]
  );

  const norm = toNorm(value);
  const angle = -135 + norm * 270;

  const isMidiAutomated = midiAutomationValue !== undefined;
  const autoNorm = isMidiAutomated ? Math.max(0, Math.min(1, midiAutomationValue)) : 0;
  const autoAngle = -135 + autoNorm * 270;

  const pxSize = size === 'lg' ? 66 : size === 'sm' ? 44 : 54;
  const r = pxSize / 2 - 6;
  const autoR = r + 4;
  const cx = pxSize / 2;
  const cy = pxSize / 2;

  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  };

  const describeArc = (x: number, y: number, radius: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y].join(' ');
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (learnModeActive && onSelectForLearn) {
      e.preventDefault();
      e.stopPropagation();
      onSelectForLearn(paramKey);
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    startYRef.current = e.clientY;
    startNormRef.current = norm;
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const sensitivity = e.shiftKey ? 520 : 180;
      const deltaY = startYRef.current - e.clientY;
      const nextNorm = startNormRef.current + deltaY / sensitivity;
      onChange(paramKey, fromNorm(nextNorm));
    };
    const onUp = () => setDragging(false);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, fromNorm, onChange, paramKey]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.025 : -0.025;
    onChange(paramKey, fromNorm(norm + (e.shiftKey ? delta * 0.25 : delta)));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(paramKey, fromNorm(norm + 0.025));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(paramKey, fromNorm(norm - 0.025));
    } else if (e.key === 'Home' && defaultValue !== undefined) {
      e.preventDefault();
      onChange(paramKey, defaultValue);
    }
  };

  const handleDoubleClick = () => {
    if (learnModeActive) return;
    setDraft(String(Number(value.toFixed(3))));
    setEditing(true);
  };

  const commitDraft = () => {
    const parsed = parseFloat(draft);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(paramKey, clamped);
    }
    setEditing(false);
  };

  const displayStr = (() => {
    if (formatValue) return formatValue(value);
    if (unit === '%') return `${Math.round(value * 100)}%`;
    if (unit === 'Hz') return value >= 1000 ? `${(value / 1000).toFixed(2)}k` : `${Math.round(value)}`;
    if (unit === 's') return value < 0.1 ? `${Math.round(value * 1000)}ms` : `${value.toFixed(2)}s`;
    if (unit === 'st' || unit === 'ct') return `${value > 0 ? '+' : ''}${Math.round(value)}${unit}`;
    return `${value.toFixed(2)}${unit}`;
  })();

  const trackArc = describeArc(cx, cy, r, -135, 135);
  const activeArc = norm > 0.003 ? describeArc(cx, cy, r, -135, angle) : '';
  const indicatorEnd = polarToCartesian(cx, cy, r - 5, angle);

  const autoTrackArc = isMidiAutomated ? describeArc(cx, cy, autoR, -135, 135) : '';
  const autoActiveArc = isMidiAutomated && autoNorm > 0.003 ? describeArc(cx, cy, autoR, -135, autoAngle) : '';
  const autoTip = isMidiAutomated ? polarToCartesian(cx, cy, autoR, autoAngle) : null;

  return (
    <div className="flex flex-col items-center gap-1 no-select group">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onDoubleClick={handleDoubleClick}
        className={`relative flex items-center justify-center rounded-full cursor-ns-resize outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-transform duration-150 ${
          isLearning
            ? 'ring-2 ring-amber-400 bg-amber-500/10'
            : learnModeActive
              ? 'ring-1 ring-amber-500/50 hover:ring-amber-400 cursor-pointer'
              : ''
        }`}
        style={{ width: pxSize, height: pxSize }}
        title={
          learnModeActive
            ? `Натисніть, щоб прив'язати MIDI CC до "${label}"`
            : isMidiAutomated
              ? `${label}: ${displayStr} · MIDI CC автоматизація ${Math.round(autoNorm * 100)}%`
              : `${label}: ${displayStr} (Подвійний клік — точне введення, Shift — плавний крок)`
        }
      >
        <svg width={pxSize} height={pxSize} className="overflow-visible">
          {/* Outer MIDI Automation Telemetry Ring (visible only during active MIDI modulation) */}
          {isMidiAutomated && (
            <>
              <path
                d={autoTrackArc}
                fill="none"
                stroke="rgba(56, 189, 248, 0.22)"
                strokeWidth={2}
                strokeLinecap="round"
              />
              {autoActiveArc && (
                <path
                  d={autoActiveArc}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={2.25}
                  strokeLinecap="round"
                />
              )}
              {autoTip && (
                <circle cx={autoTip.x} cy={autoTip.y} r={2.4} fill="#7DD3FC" />
              )}
            </>
          )}

          {/* Background Track */}
          <path d={trackArc} fill="none" stroke="#1E2330" strokeWidth={3} strokeLinecap="round" />
          {/* Active Value Arc */}
          {activeArc && (
            <path
              d={activeArc}
              fill="none"
              stroke={isLearning ? '#FBBF24' : '#F59E0B'}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
          {/* Machined Aluminum Cap */}
          <circle
            cx={cx}
            cy={cy}
            r={r - 5}
            fill="#151821"
            stroke={isMidiAutomated ? '#38BDF8' : dragging ? '#F59E0B' : '#2A3142'}
            strokeWidth={isMidiAutomated ? 1.5 : 1.25}
          />
          {/* Pointer Line */}
          <line
            x1={cx}
            y1={cy}
            x2={indicatorEnd.x}
            y2={indicatorEnd.y}
            stroke={isMidiAutomated ? '#7DD3FC' : '#F8FAFC'}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </svg>

        {midiCc !== undefined && (
          <span
            className={`absolute -top-1 -right-1 text-[9px] font-mono tabular-nums px-1 border rounded transition-colors ${
              isMidiAutomated
                ? 'text-sky-300 bg-sky-950/90 border-sky-400/70 font-semibold'
                : 'text-amber-400/90 bg-[#0A0B0E] border-zinc-800'
            }`}
          >
            {midiCc}
          </span>
        )}
      </div>

      <span className={`text-[11px] font-medium leading-tight text-center whitespace-nowrap max-w-[82px] truncate ${isMidiAutomated ? 'text-sky-300' : 'text-zinc-400'}`}>
        {label}
      </span>

      {editing ? (
        <input
          autoFocus
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitDraft();
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-14 text-center text-[11px] font-mono tabular-nums bg-zinc-900 border border-amber-500 rounded px-1 py-0.5 text-zinc-100 outline-none"
        />
      ) : (
        <span
          onDoubleClick={handleDoubleClick}
          className={`text-[11px] font-mono tabular-nums leading-none ${isMidiAutomated ? 'text-sky-300' : 'text-zinc-200'}`}
        >
          {displayStr}
        </span>
      )}

      {/* Graphical Linear MIDI Automation Level Bar (zero layout shift when idle) */}
      <div
        className={`w-11 h-[3px] rounded-full overflow-hidden transition-opacity duration-150 ${
          isMidiAutomated ? 'bg-zinc-800 opacity-100' : 'bg-transparent opacity-0'
        }`}
        aria-hidden={!isMidiAutomated}
      >
        <div
          className="h-full bg-sky-400 transition-[width] duration-75"
          style={{ width: `${Math.round(autoNorm * 100)}%` }}
        />
      </div>
    </div>
  );
};
