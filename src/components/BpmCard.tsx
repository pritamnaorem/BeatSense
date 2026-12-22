"use client";

import React, { useEffect, useState } from "react";
import { Gauge, ShieldCheck } from "lucide-react";
import type { TempoCategory } from "@/lib/audio-analysis/types";
import { TEMPO_STYLES } from "@/lib/audio-analysis/constants";

interface BpmCardProps {
  bpm: number;
  tempoCategory: TempoCategory;
  confidence: number;
  isPlaying: boolean;
  beatPulseId: number;
  isDownbeat?: boolean;
  compact?: boolean;
  subtitle?: string;
}

export function BpmCard({
  bpm,
  tempoCategory,
  confidence,
  isPlaying,
  beatPulseId,
  isDownbeat = false,
  compact = false,
  subtitle,
}: BpmCardProps) {
  const [displayedBpm, setDisplayedBpm] = useState(0);
  const style = TEMPO_STYLES[tempoCategory];

  useEffect(() => {
    if (bpm <= 0) return;
    const duration = 680;
    const t0 = performance.now();
    let raf = 0;

    const animate = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayedBpm(bpm * eased);
      if (p < 1) raf = requestAnimationFrame(animate);
    };

    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [bpm]);

  // SVG circular confidence ring
  const ringSize = compact ? 54 : 74;
  const strokeW = compact ? 5 : 6;
  const r = (ringSize - strokeW) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(100, confidence)) / 100);

  return (
    <div
      className={`glass-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl transition-all ${
        compact ? "p-5" : "p-6 sm:p-7"
      }`}
    >
      {/* Subtle beat-reactive ambient glow */}
      {isPlaying && (
        <div
          key={`glow-${beatPulseId}`}
          className={`pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full blur-3xl transition-opacity ${
            isDownbeat ? "bg-emerald-400/28" : "bg-purple-500/22"
          }`}
        />
      )}

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
            <Gauge className="h-3.5 w-3.5 text-purple-400" />
            <span>Detected Tempo</span>
          </div>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`font-mono font-bold tracking-tight text-white tabular-nums ${
                compact ? "text-4xl" : "text-5xl sm:text-7xl"
              }`}
            >
              {bpm > 0 ? Math.round(displayedBpm) : "—"}
            </span>
            <span className="text-sm font-semibold text-zinc-300">BPM</span>
            {bpm > 0 && !compact && (
              <span className="whitespace-nowrap font-mono text-[11px] text-zinc-500">
                {bpm.toFixed(1)} exact
              </span>
            )}
          </div>
          {bpm > 0 && compact && (
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
              {bpm.toFixed(1)} BPM exact
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.bg} ${style.border} ${style.color}`}
            >
              {tempoCategory}
            </span>
            <span className="text-xs text-zinc-500">{style.range}</span>
          </div>

          {subtitle && (
            <p className="mt-2 text-xs text-zinc-400">{subtitle}</p>
          )}
        </div>

        {/* Confidence ring + live beat pulse orb */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative flex items-center justify-center">
            <svg width={ringSize} height={ringSize} className="-rotate-90">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={strokeW}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                fill="none"
                stroke="url(#bpmConfGrad)"
                strokeWidth={strokeW}
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700"
              />
              <defs>
                <linearGradient id="bpmConfGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="55%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#22c55e" />
                </linearGradient>
              </defs>
            </svg>

            {/* Pulse ring inside confidence meter when playing */}
            {isPlaying && (
              <span
                key={`ring-${beatPulseId}`}
                className={`animate-beat-ring pointer-events-none absolute inset-2 rounded-full border ${
                  isDownbeat ? "border-emerald-400/80" : "border-sky-400/60"
                }`}
              />
            )}

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono font-bold text-white ${
                  compact ? "text-xs" : "text-sm"
                }`}
              >
                {confidence}%
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Confidence
          </span>
        </div>
      </div>
    </div>
  );
}
