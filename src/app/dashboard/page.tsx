"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Radio,
  RotateCcw,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";
import { BpmCard } from "@/components/BpmCard";
import { MasterSongTimeline } from "@/components/MasterSongTimeline";
import { EnergyChart } from "@/components/EnergyChart";
import { RhythmVisualizer } from "@/components/RhythmVisualizer";
import { SectionBreakdown } from "@/components/SectionBreakdown";
import { MusicGuidePanel } from "@/components/MusicGuidePanel";
import { AudioPlayerBar } from "@/components/AudioPlayerBar";
import { formatBytes, formatTime } from "@/lib/audio-analysis/utils";
import {
  exportAnalysisJson,
  exportAnalysisMarkdown,
  exportBeatsAudacityLabels,
  exportBeatsCsv,
} from "@/lib/audio-analysis/exportUtils";

export default function DashboardPage() {
  const {
    result,
    isPlaying,
    activeBeat,
    activeBeatPulseId,
    resetAnalysis,
    loadDemoTrack,
    isDemoLoading,
  } = useAudioAnalysis();

  const [exportOpen, setExportOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const notifyExport = (label: string) => {
    setExportOpen(false);
    setExportToast(`Downloaded ${label}`);
    setTimeout(() => setExportToast(null), 2600);
  };

  if (!result) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.12] bg-gradient-to-br from-purple-500/20 via-sky-500/20 to-emerald-500/20">
          <BarChart3 className="h-8 w-8 text-sky-300" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-white">
          No Song Analyzed Yet
        </h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          Upload an MP3, WAV, or other audio file in the Workspace to unlock the
          synchronized song timeline, energy graph, rhythm visualizer, and
          structure breakdown.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(56,189,248,0.3)] transition hover:brightness-110"
          >
            <Upload className="h-4 w-4" />
            <span>Go to Workspace</span>
          </Link>
          <button
            type="button"
            disabled={isDemoLoading}
            onClick={() => void loadDemoTrack()}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.05] px-5 py-3 text-sm font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 text-purple-300" />
            <span>
              {isDemoLoading ? "Synthesizing demo…" : "Analyze Demo Track"}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-7 sm:px-6 lg:px-8">
      {/* Top Track Header & Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <Radio className="h-3 w-3" />
              Analysis Complete
            </span>
            {result.meta.isDemo && (
              <span className="rounded-full border border-purple-400/35 bg-purple-500/12 px-2.5 py-0.5 text-[11px] font-medium text-purple-200">
                Synthesized Demo WAV
              </span>
            )}
            <span className="font-mono text-[11px] text-zinc-500">
              Processed locally in {result.processingTimeMs} ms
            </span>
          </div>
          <h1 className="mt-2 truncate text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {result.meta.name}
          </h1>
          <p className="mt-0.5 font-mono text-xs text-zinc-400">
            {formatBytes(result.meta.size)} · {(result.meta.sampleRate / 1000).toFixed(1)} kHz ·{" "}
            {result.meta.channels === 1 ? "Mono" : `${result.meta.channels} Channels`}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 sm:text-sm"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>

            {exportOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setExportOpen(false)}
                />
                <div className="absolute left-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0e111a]/98 p-1.5 shadow-2xl backdrop-blur-xl lg:left-auto lg:right-0">
                  <button
                    type="button"
                    onClick={() => {
                      exportAnalysisMarkdown(result);
                      notifyExport("Analysis Report (.md)");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08]"
                  >
                    <FileText className="h-4 w-4 text-purple-300" />
                    <div>
                      <p className="font-semibold">Analysis Report (.md)</p>
                      <p className="text-[10px] text-zinc-400">
                        Formatted readable summary
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportAnalysisJson(result);
                      notifyExport("Full Report (.json)");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08]"
                  >
                    <FileJson className="h-4 w-4 text-sky-300" />
                    <div>
                      <p className="font-semibold">Full Data (.json)</p>
                      <p className="text-[10px] text-zinc-400">
                        All metrics, curves & sections
                      </p>
                    </div>
                  </button>
                  <div className="my-1 border-t border-white/[0.07]" />
                  <button
                    type="button"
                    onClick={() => {
                      exportBeatsCsv(result);
                      notifyExport("Beat Timestamps (.csv)");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08]"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
                    <div>
                      <p className="font-semibold">Beat Timestamps (.csv)</p>
                      <p className="text-[10px] text-zinc-400">
                        {result.beatCount} beats with bar & strength
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportBeatsAudacityLabels(result);
                      notifyExport("Audacity Beat Labels (.txt)");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.08]"
                  >
                    <Activity className="h-4 w-4 text-amber-300" />
                    <div>
                      <p className="font-semibold">Audacity Labels (.txt)</p>
                      <p className="text-[10px] text-zinc-400">
                        Tab-delimited DAW markers
                      </p>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/[0.1] sm:text-sm"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Analyze Another</span>
          </Link>

          <button
            type="button"
            onClick={resetAnalysis}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200 sm:text-sm"
            title="Reset analysis"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Export toast */}
      {exportToast && (
        <div className="fixed right-6 top-20 z-50 rounded-full border border-emerald-400/40 bg-[#0b1514]/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-xl backdrop-blur-xl">
          ✓ {exportToast}
        </div>
      )}

      {/* Warnings Banner */}
      {result.warnings.length > 0 && (
        <div className="mt-5 space-y-2">
          {result.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-4 py-2.5 text-xs text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* KPI Summary Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <BpmCard
            bpm={result.bpm}
            tempoCategory={result.tempoCategory}
            confidence={result.tempoConfidence}
            isPlaying={isPlaying}
            beatPulseId={activeBeatPulseId}
            isDownbeat={activeBeat?.isDownbeat}
            compact
          />
        </div>

        {/* Duration KPI */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
            <Clock className="h-3.5 w-3.5 text-sky-400" />
            <span>Total Duration</span>
          </div>
          <div className="mt-3">
            <p className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
              {formatTime(result.meta.duration)}
            </p>
            <p className="mt-1.5 text-xs text-zinc-400">
              {result.meta.duration.toFixed(1)}s · {result.sections.length}{" "}
              estimated sections
            </p>
          </div>
        </div>

        {/* Detected Beats KPI */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            <span>Detected Beats</span>
          </div>
          <div className="mt-3">
            <p className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
              {result.beatCount}
            </p>
            <p className="mt-1.5 text-xs text-zinc-400">
              {result.rhythm.timeSignature} est. · {result.rhythm.beatRegularity}%
              regularity
            </p>
          </div>
        </div>

        {/* Average Energy KPI */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-zinc-400">
            <Zap className="h-3.5 w-3.5 text-purple-400" />
            <span>Average Energy</span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <p className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
                {result.summary.averageEnergy}
              </p>
              <span className="text-sm font-medium text-zinc-400">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-purple-400 to-emerald-400"
                style={{ width: `${result.summary.averageEnergy}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-400">
              Peak {result.summary.peakEnergy}% · {result.summary.loudnessDb} dBFS
            </p>
          </div>
        </div>
      </div>

      {/* STANDOUT FEATURE: Master Synchronized Song Timeline */}
      <div className="mt-6">
        <MasterSongTimeline result={result} />
      </div>

      {/* Energy Graph + Rhythm Visualizer */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <EnergyChart result={result} />
        </div>
        <div className="lg:col-span-5">
          <RhythmVisualizer result={result} />
        </div>
      </div>

      {/* Estimated Song Structure Breakdown */}
      <div className="mt-6">
        <SectionBreakdown result={result} />
      </div>

      {/* Educational Guide */}
      <div className="mt-6">
        <MusicGuidePanel />
      </div>

      {/* Sticky Synchronized Playback Bar */}
      <AudioPlayerBar sticky showPlaybackRate />
    </div>
  );
}
