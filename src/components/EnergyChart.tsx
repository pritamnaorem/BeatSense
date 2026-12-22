"use client";

import React, { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Flame, TrendingDown, Zap } from "lucide-react";
import type { AnalysisResult, EnergyPoint } from "@/lib/audio-analysis/types";
import { ENERGY_LEVEL_COLORS } from "@/lib/audio-analysis/constants";
import { formatTime } from "@/lib/audio-analysis/utils";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

interface EnergyChartProps {
  result: AnalysisResult;
}

export function EnergyChart({ result }: EnergyChartProps) {
  const { currentTime, seekTo } = useAudioAnalysis();
  const [showBrightness, setShowBrightness] = useState(false);

  const handleChartClick = (state: { activeLabel?: string | number }) => {
    if (state?.activeLabel !== undefined) {
      const t = Number(state.activeLabel);
      if (Number.isFinite(t)) seekTo(t);
    }
  };

  return (
    <section className="glass-card flex h-full flex-col rounded-3xl p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-sky-300">
            <Zap className="h-3.5 w-3.5" />
            <span>Musical Energy Analysis</span>
          </div>
          <h3 className="mt-1 text-lg font-bold text-white">
            RMS Intensity Over Time
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Click anywhere on the curve to jump playback to that moment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowBrightness((b) => !b)}
          className={`self-start rounded-full border px-3 py-1 text-xs font-medium transition ${
            showBrightness
              ? "border-purple-400/50 bg-purple-500/15 text-purple-200"
              : "border-white/[0.1] bg-white/[0.03] text-zinc-400 hover:text-white"
          }`}
        >
          {showBrightness ? "Hide Brightness" : "Overlay Brightness"}
        </button>
      </div>

      {/* Quick Energy Breakdown Pills */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2">
          <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
            <Flame className="h-3 w-3" />
            High / Peak
          </div>
          <p className="mt-0.5 font-mono text-base font-bold text-white">
            {result.summary.highEnergyPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.07] px-3 py-2">
          <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-sky-300">
            <TrendingDown className="h-3 w-3" />
            Low Energy
          </div>
          <p className="mt-0.5 font-mono text-base font-bold text-white">
            {result.summary.lowEnergyPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-purple-500/20 bg-purple-500/[0.07] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-purple-300">
            Dynamic Range
          </div>
          <p className="mt-0.5 font-mono text-base font-bold text-white">
            {result.summary.dynamicRangeDb} dB
          </p>
        </div>
      </div>

      {/* Recharts Interactive AreaChart */}
      <div className="mt-5 h-[260px] w-full min-w-0 sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={result.energyCurve}
            margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
            onClick={(s) =>
              handleChartClick(s as { activeLabel?: string | number })
            }
          >
            <defs>
              <linearGradient id="energyStrokeGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="48%" stopColor="#a855f7" />
                <stop offset="80%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <linearGradient id="energyFillGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.05} />
                <stop offset="48%" stopColor="#a855f7" stopOpacity={0.28} />
                <stop offset="82%" stopColor="#22c55e" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.6} />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="time"
              type="number"
              domain={[0, result.meta.duration]}
              tickFormatter={(v) => formatTime(Number(v))}
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
            />
            <YAxis
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />

            <Tooltip
              content={<EnergyTooltip />}
              cursor={{
                stroke: "rgba(255,255,255,0.28)",
                strokeWidth: 1,
                strokeDasharray: "4 4",
              }}
            />

            <ReferenceLine
              y={result.summary.averageEnergy}
              stroke="rgba(168, 85, 247, 0.55)"
              strokeDasharray="4 4"
              label={{
                value: `Avg ${result.summary.averageEnergy}%`,
                position: "insideTopRight",
                fill: "#c084fc",
                fontSize: 10,
              }}
            />
            <ReferenceLine
              y={result.energyThresholds.high}
              stroke="rgba(34, 197, 94, 0.45)"
              strokeDasharray="2 4"
              label={{
                value: "High",
                position: "insideTopLeft",
                fill: "#4ade80",
                fontSize: 10,
              }}
            />

            {/* Synchronized Playhead */}
            <ReferenceLine
              x={currentTime}
              stroke="#22c55e"
              strokeWidth={2}
            />

            <Area
              type="monotone"
              dataKey="energy"
              stroke="url(#energyStrokeGrad)"
              strokeWidth={2.4}
              fill="url(#energyFillGrad)"
              activeDot={{
                r: 5,
                fill: "#22c55e",
                stroke: "#06070a",
                strokeWidth: 2,
              }}
              isAnimationActive={true}
              animationDuration={650}
            />

            {showBrightness && (
              <Area
                type="monotone"
                dataKey="spectralCentroid"
                stroke="#c084fc"
                strokeWidth={1.6}
                strokeDasharray="5 3"
                fill="none"
                dot={false}
                isAnimationActive={false}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Color-coded intensity legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
        {(["Low", "Moderate", "High", "Peak"] as const).map((lvl) => (
          <span key={lvl} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: ENERGY_LEVEL_COLORS[lvl] }}
            />
            <span>{lvl}</span>
          </span>
        ))}
        <span className="ml-auto font-mono text-[10px] text-zinc-500">
          Avg Loudness {result.summary.loudnessDb} dBFS
        </span>
      </div>
    </section>
  );
}

function EnergyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: EnergyPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  const color = ENERGY_LEVEL_COLORS[pt.level];

  return (
    <div className="rounded-xl border border-white/[0.12] bg-[#0c0f18]/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono font-semibold text-white">
          {formatTime(pt.time, true)}
        </span>
        <span
          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
          style={{ color, backgroundColor: `${color}22` }}
        >
          {pt.level}
        </span>
      </div>
      <div className="mt-2 space-y-1 text-[11px] text-zinc-300">
        <div className="flex justify-between gap-4">
          <span className="text-zinc-400">Energy</span>
          <span className="font-mono font-semibold text-white">
            {pt.energy}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-zinc-400">RMS Level</span>
          <span className="font-mono text-zinc-200">{pt.db} dBFS</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-zinc-400">Brightness</span>
          <span className="font-mono text-purple-300">
            {pt.spectralCentroid}%
          </span>
        </div>
      </div>
    </div>
  );
}
