"use client";

import React from "react";
import { Drum, Waves } from "lucide-react";
import type { AnalysisResult } from "@/lib/audio-analysis/types";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

interface RhythmVisualizerProps {
  result: AnalysisResult;
}

export function RhythmVisualizer({ result }: RhythmVisualizerProps) {
  const { activeBeat, currentTime, isPlaying } = useAudioAnalysis();
  const { rhythm, summary } = result;
  const beatsPerBar = rhythm.timeSignature === "4/4" ? 4 : 3;

  // Estimate live 16th-note step index inside the current bar while playing
  let activeStep = -1;
  if (isPlaying && activeBeat) {
    const nextBeat = result.beats[activeBeat.index]; // index is 1-based so beats[activeBeat.index] is next
    const beatDur = nextBeat
      ? Math.max(0.15, nextBeat.time - activeBeat.time)
      : 60 / Math.max(result.bpm, 60);
    const subFloat = Math.max(
      0,
      Math.min(3.99, ((currentTime - activeBeat.time) / beatDur) * 4),
    );
    activeStep = (activeBeat.beatInBar - 1) * 4 + Math.floor(subFloat);
  }

  return (
    <section className="glass-card flex h-full flex-col rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-emerald-300">
            <Drum className="h-3.5 w-3.5" />
            <span>Rhythm & Groove Signature</span>
          </div>
          <h3 className="mt-1 text-lg font-bold text-white">
            {rhythm.styleHint}
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Average onset intensity per {rhythm.stepsPerBar}-step bar (est.{" "}
            {rhythm.timeSignature}).
          </p>
        </div>

        <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
          {rhythm.timeSignature} est.
        </span>
      </div>

      {/* Real Bar Groove Grid */}
      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-black/30 p-4">
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${rhythm.stepsPerBar}, minmax(0, 1fr))`,
          }}
        >
          {rhythm.stepEnergies.map((val, idx) => {
            const isQuarter = idx % 4 === 0;
            const isCurrent = idx === activeStep;
            const beatLabel = isQuarter ? Math.floor(idx / 4) + 1 : null;
            const heightPct = Math.max(12, Math.round(val * 100));

            return (
              <div key={idx} className="flex flex-col items-center gap-1.5">
                <div className="relative flex h-24 w-full items-end justify-center overflow-hidden rounded-md bg-white/[0.035]">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-100 ${
                      isCurrent
                        ? "bg-white shadow-[0_0_16px_#22c55e]"
                        : isQuarter
                          ? "bg-gradient-to-t from-emerald-600/80 to-emerald-400"
                          : idx % 2 === 0
                            ? "bg-gradient-to-t from-sky-600/75 to-sky-400"
                            : "bg-gradient-to-t from-purple-600/70 to-purple-400"
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`Step ${idx + 1}: ${Math.round(val * 100)}% avg onset intensity`}
                  />
                </div>
                <span
                  className={`font-mono text-[10px] ${
                    isCurrent
                      ? "font-bold text-emerald-300"
                      : isQuarter
                        ? "font-semibold text-zinc-200"
                        : "text-zinc-600"
                  }`}
                >
                  {beatLabel ?? "·"}
                </span>
              </div>
            );
          })}
        </div>

        {/* Bar Beat Dots */}
        <div className="mt-3 flex items-center justify-center gap-2 border-t border-white/[0.06] pt-3">
          {Array.from({ length: beatsPerBar }, (_, i) => {
            const beatNum = i + 1;
            const active = isPlaying && activeBeat?.beatInBar === beatNum;
            return (
              <div
                key={beatNum}
                className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold transition-all ${
                  active
                    ? beatNum === 1
                      ? "scale-110 border-emerald-300 bg-emerald-400 text-[#06070a] shadow-[0_0_16px_#22c55e]"
                      : "scale-105 border-sky-300 bg-sky-400 text-[#06070a] shadow-[0_0_12px_#38bdf8]"
                    : "border-white/[0.1] bg-white/[0.04] text-zinc-400"
                }`}
              >
                {beatNum}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rhythm Metrics */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Regularity
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-white">
            {rhythm.beatRegularity}%
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Syncopation
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-sky-300">
            {Math.round(rhythm.syncopationIndex * 100)}%
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Onsets/sec
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-purple-300">
            {summary.onsetDensityPerSec}
          </p>
        </div>
      </div>

      {/* 3-Band Frequency Balance */}
      <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
            <Waves className="h-3.5 w-3.5 text-purple-400" />
            Spectral Frequency Balance
          </span>
          <span className="font-mono text-[11px] text-zinc-400">
            Brightness {summary.brightness}%
          </span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="bg-purple-500 transition-all"
            style={{ width: `${summary.frequencyBalance.low}%` }}
            title={`Low / Bass: ${summary.frequencyBalance.low}%`}
          />
          <div
            className="bg-sky-400 transition-all"
            style={{ width: `${summary.frequencyBalance.mid}%` }}
            title={`Mids / Vocals: ${summary.frequencyBalance.mid}%`}
          />
          <div
            className="bg-emerald-400 transition-all"
            style={{ width: `${summary.frequencyBalance.high}%` }}
            title={`Highs / Air: ${summary.frequencyBalance.high}%`}
          />
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
          <span className="text-purple-300">
            Low {summary.frequencyBalance.low}%
          </span>
          <span className="text-sky-300">
            Mid {summary.frequencyBalance.mid}%
          </span>
          <span className="text-emerald-300">
            High {summary.frequencyBalance.high}%
          </span>
        </div>
      </div>
    </section>
  );
}
