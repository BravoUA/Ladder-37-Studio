import React, { useEffect, useRef } from 'react';
import { SynthParams } from '../types/synth';

interface OscilloscopeProps {
  analyser: AnalyserNode | null;
  params: SynthParams;
  audioActive: boolean;
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({ analyser, params, audioActive }) => {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Real-time audio waveform oscilloscope
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const bufferLen = analyser ? analyser.fftSize : 1024;
    const dataArray = new Float32Array(bufferLen);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle calibration grid
      ctx.strokeStyle = '#181C26';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 4, 0);
      ctx.lineTo(w / 4, h);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo((3 * w) / 4, 0);
      ctx.lineTo((3 * w) / 4, h);
      ctx.stroke();

      if (analyser && audioActive) {
        analyser.getFloatTimeDomainData(dataArray);

        // Zero-crossing trigger stabilization
        let triggerIdx = 0;
        for (let i = 1; i < bufferLen / 2; i++) {
          if (dataArray[i - 1] < 0 && dataArray[i] >= 0) {
            triggerIdx = i;
            break;
          }
        }

        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        const sliceCount = Math.min(512, bufferLen - triggerIdx);
        for (let i = 0; i < sliceCount; i++) {
          const x = (i / (sliceCount - 1)) * w;
          const y = h / 2 - dataArray[triggerIdx + i] * (h * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Flat baseline when idle
        ctx.strokeStyle = '#3F4758';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, audioActive]);

  // ZDF Ladder Filter Magnitude Transfer Curve (20 Hz - 20 kHz)
  useEffect(() => {
    const canvas = filterCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Log frequency grid lines (100Hz, 1kHz, 10kHz)
    ctx.strokeStyle = '#181C26';
    ctx.lineWidth = 1;
    const gridFreqs = [100, 1000, 10000];
    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    for (const f of gridFreqs) {
      const x = ((Math.log10(f) - minLog) / (maxLog - minLog)) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h * 0.45);
    ctx.lineTo(w, h * 0.45);
    ctx.stroke();

    const fc = params.cutoff;
    const res = params.resonance;
    const poles = params.filterSlope === 12 ? 2 : 4;
    const k = res * 3.85;

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.75;
    ctx.beginPath();

    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const freq = Math.pow(10, minLog + t * (maxLog - minLog));
      const ratio = freq / Math.max(20, fc);

      // Analog ladder transfer function |H(jw)| approximation
      // 1 / ((1 + j*w/wc)^poles + k)
      const re =
        poles === 4
          ? 1 - 6 * ratio * ratio + Math.pow(ratio, 4) + k
          : 1 - ratio * ratio + k * 0.45;
      const im =
        poles === 4
          ? 4 * ratio - 4 * Math.pow(ratio, 3)
          : 2 * ratio;

      const mag = (1 + k * 0.25) / Math.max(0.05, Math.sqrt(re * re + im * im));
      const db = 20 * Math.log10(Math.max(0.001, mag));
      // Map +18dB .. -36dB to canvas height
      const normY = Math.max(0.04, Math.min(0.96, (18 - db) / 54));
      const x = t * w;
      const y = normY * h;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Cutoff marker line
    const fcX = ((Math.log10(Math.max(20, Math.min(20000, fc))) - minLog) / (maxLog - minLog)) * w;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(fcX, 0);
    ctx.lineTo(fcX, h);
    ctx.stroke();
    ctx.setLineDash([]);
  }, [params.cutoff, params.resonance, params.filterSlope]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
      <div className="bg-[#0D0F14] border border-zinc-800/90 rounded-lg p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-medium text-zinc-300">Осцилограф виходу</span>
          <span className="font-mono tabular-nums text-zinc-500">
            {audioActive ? 'Активний потік' : 'Очікування ноти'}
          </span>
        </div>
        <canvas
          ref={waveCanvasRef}
          width={380}
          height={84}
          className="w-full h-[84px] rounded bg-[#080A0D]"
        />
      </div>

      <div className="bg-[#0D0F14] border border-zinc-800/90 rounded-lg p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-medium text-zinc-300">АЧХ ZDF-фільтра</span>
          <span className="font-mono tabular-nums text-amber-400">
            {params.cutoff >= 1000 ? `${(params.cutoff / 1000).toFixed(2)} kHz` : `${Math.round(params.cutoff)} Hz`} · {params.filterSlope} dB/oct
          </span>
        </div>
        <canvas
          ref={filterCanvasRef}
          width={380}
          height={84}
          className="w-full h-[84px] rounded bg-[#080A0D]"
        />
      </div>
    </div>
  );
};
