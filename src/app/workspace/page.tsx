"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
  FileAudio,
  HardDrive,
  Radio,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";
import { UploadDropzone } from "@/components/UploadDropzone";
import { AnalysisProgressPanel } from "@/components/AnalysisProgressPanel";
import { AudioPlayerBar } from "@/components/AudioPlayerBar";
import { BpmCard } from "@/components/BpmCard";
import { LiveSpectrumCanvas } from "@/components/LiveSpectrumCanvas";
import { formatBytes, formatTime } from "@/lib/audio-analysis/utils";

export default function WorkspacePage() {
  const {
    file,
    analyserNode,
    result,
    progress,
    error,
    isAnalyzing,
    isDemoLoading,
    isPlaying,
    activeBeat,
    activeBeatPulseId,
    activeSection,
    loadAndAnalyzeFile,
    loadDemoTrack,
    resetAnalysis,
    clearError,
  } = useAudioAnalysis();

  const beatsPerBar = result?.rhythm.timeSignature === "3/4" ? 3 : 4;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
            <Radio className="h-3.5 w-3.5" />
            <span>Analysis Workspace</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Upload & Inspect Your Audio
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
            Drop any audio file to run real-time client-side BPM detection, beat
            tracking, energy extraction, and song structure estimation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(file || result) && (
            <button
              type="button"
              onClick={resetAnalysis}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.09] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
          {result && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-500 px-5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(34,197,94,0.3)] transition hover:brightness-110 sm:text-sm"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Open Results Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="mt-7">
        <UploadDropzone
          onFileSelected={(f) => void loadAndAnalyzeFile(f)}
          onTryDemo={() => void loadDemoTrack()}
          error={error}
          onClearError={clearError}
          isBusy={isAnalyzing || isDemoLoading}
          isDemoLoading={isDemoLoading}
          compact={Boolean(file && (isAnalyzing || result))}
        />
      </div>

      {/* Analysis Progress */}
      {(isAnalyzing || (progress.stage !== "idle" && progress.stage !== "error")) && (
        <div className="mt-6">
          <AnalysisProgressPanel progress={progress} />
        </div>
      )}

      {/* File Info Metadata Card */}
      {file && (
        <div className="glass-card mt-6 grid gap-3 rounded-2xl p-4 sm:grid-cols-4 sm:p-5">
          <div className="flex items-center gap-3 sm:col-span-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-500/15 text-purple-300">
              <FileAudio className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Loaded Audio File
              </p>
              <p className="truncate text-sm font-semibold text-white">
                {file.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.025] px-3 py-2">
            <Clock className="h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Duration
              </p>
              <p className="font-mono text-sm font-semibold text-white">
                {result ? formatTime(result.meta.duration, true) : "Decoding…"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.025] px-3 py-2">
            <HardDrive className="h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Size & Rate
              </p>
              <p className="font-mono text-sm font-semibold text-white">
                {formatBytes(file.size)}
                {result ? ` · ${(result.meta.sampleRate / 1000).toFixed(1)}kHz` : ""}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Audio Playback Player */}
      {file && (
        <div className="mt-5">
          <AudioPlayerBar showPlaybackRate />
        </div>
      )}

      {/* Warnings (if any) */}
      {result && result.warnings.length > 0 && (
        <div className="mt-5 space-y-2">
          {result.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Live BPM & Beat Visualization Grid */}
      {result && (
        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          {/* Prominent BPM Detection Display */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <BpmCard
              bpm={result.bpm}
              tempoCategory={result.tempoCategory}
              confidence={result.tempoConfidence}
              isPlaying={isPlaying}
              beatPulseId={activeBeatPulseId}
              isDownbeat={activeBeat?.isDownbeat}
              subtitle={`Detected ${result.beatCount} beats in ${result.processingTimeMs} ms`}
            />

            {/* Alternate Tempo Candidates */}
            {result.bpmCandidates.length > 1 && (
              <div className="glass-card rounded-2xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  Tempo Autocorrelation Candidates
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {result.bpmCandidates.map((cand, idx) => (
                    <span
                      key={cand.bpm}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs ${
                        idx === 0
                          ? "border-emerald-400/45 bg-emerald-500/15 font-semibold text-emerald-200"
                          : "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                      }`}
                    >
                      {cand.bpm.toFixed(1)} BPM
                      <span className="text-[10px] text-zinc-400">
                        {Math.round(cand.score * 100)}%
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Beat Pulse & Spectrum Visualizer */}
          <div className="glass-card flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-emerald-300">
                  <Activity className="h-3.5 w-3.5" />
                  <span>Live Beat Visualization</span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {isPlaying
                    ? "Synchronized in real time with your audio playback."
                    : "Press Play above to watch the beat pulse and live FFT spectrum."}
                </p>
              </div>
              {activeSection && (
                <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-zinc-200">
                  {activeSection.label} (est.)
                </span>
              )}
            </div>

            {/* Interactive Bar Beat Pads */}
            <div className="my-5 flex items-center justify-center gap-4">
              {Array.from({ length: beatsPerBar }, (_, i) => {
                const beatNum = i + 1;
                const isActive = isPlaying && activeBeat?.beatInBar === beatNum;
                const isOne = beatNum === 1;
                return (
                  <div
                    key={beatNum}
                    className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-2xl border transition-all duration-75 sm:h-20 sm:w-20 ${
                      isActive
                        ? isOne
                          ? "scale-105 border-emerald-300 bg-emerald-500/30 shadow-[0_0_28px_rgba(34,197,94,0.45)]"
                          : "scale-105 border-sky-300 bg-sky-500/25 shadow-[0_0_24px_rgba(56,189,248,0.4)]"
                        : "border-white/[0.09] bg-white/[0.03]"
                    }`}
                  >
                    <span
                      className={`font-mono text-xl font-bold sm:text-2xl ${
                        isActive ? "text-white" : "text-zinc-500"
                      }`}
                    >
                      {beatNum}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-zinc-400">
                      {isOne ? "Down" : "Beat"}
                    </span>
                    {isActive && (
                      <span
                        key={`${beatNum}-${activeBeatPulseId}`}
                        className={`animate-beat-ring pointer-events-none absolute inset-0 rounded-2xl border-2 ${
                          isOne ? "border-emerald-300" : "border-sky-300"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Real-time Web Audio AnalyserNode Spectrum */}
            <div className="rounded-xl border border-white/[0.07] bg-black/35 px-3 pt-3 pb-1">
              <LiveSpectrumCanvas
                analyserNode={analyserNode}
                isPlaying={isPlaying}
                beatPulseId={activeBeatPulseId}
                isDownbeat={activeBeat?.isDownbeat}
                height={110}
              />
            </div>

            {/* Jump to Results Dashboard */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <Sparkles className="h-4 w-4 text-purple-300" />
                <span>
                  Ready: <strong>{result.sections.length} estimated sections</strong>,
                  waveform & energy curve
                </span>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#06070a] transition hover:bg-zinc-200 sm:text-sm"
              >
                <span>Explore Full Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
