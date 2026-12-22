"use client";

import React from "react";
import { Info, Layers, Play, Repeat } from "lucide-react";
import type { AnalysisResult } from "@/lib/audio-analysis/types";
import { SECTION_STYLES } from "@/lib/audio-analysis/constants";
import { formatTime } from "@/lib/audio-analysis/utils";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

interface SectionBreakdownProps {
  result: AnalysisResult;
}

export function SectionBreakdown({ result }: SectionBreakdownProps) {
  const { activeSection, loopSectionId, seekTo, play, setLoopSectionId } =
    useAudioAnalysis();

  const handleJumpAndPlay = (start: number) => {
    seekTo(start);
    void play();
  };

  return (
    <section className="glass-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-purple-300">
            <Layers className="h-3.5 w-3.5" />
            <span>Section Breakdown</span>
          </div>
          <h3 className="mt-1 text-lg font-bold text-white">
            Estimated Musical Segments ({result.sections.length})
          </h3>
        </div>
        <div className="inline-flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3 py-2 text-[11px] text-amber-200/90 sm:max-w-sm">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            Labels are <strong>algorithmic estimates</strong> derived from energy
            shifts, brightness, and repetition — not guaranteed lyrical labels.
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {result.sections.map((sec, idx) => {
          const style = SECTION_STYLES[sec.label];
          const isActive = activeSection?.id === sec.id;
          const isLooped = loopSectionId === sec.id;
          return (
            <div
              key={sec.id}
              className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                isActive
                  ? `${style.bgSoft} ${style.border} ${style.glow}`
                  : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.04]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-zinc-500">
                      #{idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.bg} ${style.border} ${style.text}`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: style.color }}
                      />
                      {sec.label}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {sec.duration.toFixed(1)}s
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-xs text-zinc-200">
                  <span>
                    {formatTime(sec.start)} – {formatTime(sec.end)}
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Energy {sec.avgEnergy}%
                  </span>
                </div>

                {/* Energy mini-bar */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${sec.avgEnergy}%`,
                      backgroundColor: style.color,
                    }}
                  />
                </div>

                <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-400">
                  {sec.reason}
                </p>
              </div>

              <div className="mt-3.5 flex items-center gap-2 border-t border-white/[0.06] pt-3">
                <button
                  type="button"
                  onClick={() => handleJumpAndPlay(sec.start)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/[0.1]"
                >
                  <Play className="h-3 w-3 fill-white" />
                  <span>Jump & Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isLooped) {
                      setLoopSectionId(null);
                    } else {
                      setLoopSectionId(sec.id);
                      handleJumpAndPlay(sec.start);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    isLooped
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/[0.09] bg-white/[0.03] text-zinc-400 hover:text-white"
                  }`}
                  title={isLooped ? "Disable loop" : "Loop this section"}
                  aria-label={isLooped ? "Disable loop" : "Loop this section"}
                >
                  <Repeat className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
