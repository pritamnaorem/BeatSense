"use client";

import React from "react";
import { CheckCircle2, Loader2, Circle } from "lucide-react";
import type { AnalysisProgress, AnalysisStage } from "@/lib/audio-analysis/types";

const STAGES: Array<{ id: AnalysisStage; label: string; detail: string }> = [
  { id: "decoding", label: "Decode Audio", detail: "Web Audio API buffer" },
  { id: "extracting", label: "Prepare Signal", detail: "Mono downmix & windows" },
  { id: "bpm", label: "BPM Detection", detail: "STFT flux & autocorrelation" },
  { id: "beats", label: "Beat Tracking", detail: "DP beat grid & groove" },
  { id: "energy", label: "Energy & Spectra", detail: "RMS & Meyda features" },
  { id: "structure", label: "Song Structure", detail: "Self-similarity novelty" },
];

const ORDER: AnalysisStage[] = [
  "decoding",
  "extracting",
  "bpm",
  "beats",
  "energy",
  "structure",
  "finalizing",
  "complete",
];

export function AnalysisProgressPanel({
  progress,
}: {
  progress: AnalysisProgress;
}) {
  const currentIdx = ORDER.indexOf(progress.stage);

  return (
    <div className="glass-card overflow-hidden rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">
            Audio Intelligence Pipeline
          </p>
          <p className="mt-1 text-sm font-medium text-white">
            {progress.message}
          </p>
        </div>
        <span className="font-mono text-2xl font-bold text-white tabular-nums">
          {Math.round(progress.percent)}%
        </span>
      </div>

      {/* Gradient shimmer progress bar */}
      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="shimmer-progress h-full rounded-full transition-all duration-300 ease-out"
          style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
        />
      </div>

      {/* Stage grid */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((stage, idx) => {
          const isComplete =
            progress.stage === "complete" || currentIdx > idx;
          const isActive = progress.stage === stage.id;
          return (
            <div
              key={stage.id}
              className={`rounded-xl border px-3 py-2.5 transition-all ${
                isComplete
                  ? "border-emerald-500/35 bg-emerald-500/10"
                  : isActive
                    ? "border-sky-400/50 bg-sky-500/12 shadow-[0_0_18px_rgba(56,189,248,0.18)]"
                    : "border-white/[0.06] bg-white/[0.02]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                {isComplete ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : isActive ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-300" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                )}
                <span
                  className={`truncate text-xs font-semibold ${
                    isComplete
                      ? "text-emerald-200"
                      : isActive
                        ? "text-white"
                        : "text-zinc-500"
                  }`}
                >
                  {stage.label}
                </span>
              </div>
              <p className="mt-1 truncate text-[10px] text-zinc-400">
                {stage.detail}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
