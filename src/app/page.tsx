"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Drum,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";
import { WaveformHeroCanvas } from "@/components/WaveformHeroCanvas";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

const FEATURES = [
  {
    icon: Drum,
    title: "BPM & Beat Detection",
    description:
      "Spectral-flux onset tracking and autocorrelation lock onto tempo, downbeats, and rhythmic subdivisions.",
    accent: "text-purple-300",
    bg: "bg-purple-500/12 border-purple-400/25",
  },
  {
    icon: Zap,
    title: "Energy & Dynamics",
    description:
      "Interactive RMS intensity curve and Meyda spectral brightness highlight builds, drops, and low-energy breaks.",
    accent: "text-sky-300",
    bg: "bg-sky-500/12 border-sky-400/25",
  },
  {
    icon: Activity,
    title: "Synced Waveform",
    description:
      "Interactive WaveSurfer waveform with beat markers overlaid and millisecond-accurate click-to-seek playback.",
    accent: "text-emerald-300",
    bg: "bg-emerald-500/12 border-emerald-400/25",
  },
  {
    icon: Layers,
    title: "Estimated Structure",
    description:
      "Self-similarity novelty detection maps approximate Intro, Verse, Chorus, Bridge, and Outro sections.",
    accent: "text-amber-300",
    bg: "bg-amber-500/12 border-amber-400/25",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { loadAndAnalyzeFile, loadDemoTrack, isDemoLoading, isAnalyzing, result } =
    useAudioAnalysis();

  const handleDirectUpload = async (file: File) => {
    const analyzePromise = loadAndAnalyzeFile(file);
    router.push("/workspace");
    await analyzePromise;
  };

  const handleDemo = async () => {
    const demoPromise = loadDemoTrack();
    router.push("/workspace");
    await demoPromise;
  };

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      {/* Animated harmonic waveform hero background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-85">
        <WaveformHeroCanvas />
        <div className="absolute inset-0 bg-gradient-to-b from-[#06070a]/65 via-[#06070a]/30 to-[#06070a]" />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus,.aiff"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleDirectUpload(f);
          e.target.value = "";
        }}
        aria-label="Choose audio file to upload"
      />

      {/* Hero Section */}
      <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-md">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>100% Local Browser DSP · Zero Server Uploads</span>
        </div>

        <h1 className="mt-7 max-w-4xl text-5xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-7xl">
          Understand <span className="text-gradient-brand">Every Beat.</span>
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
          BeatSense transforms any MP3, WAV, or audio file into an interactive
          music intelligence dashboard — revealing real BPM, beat markers,
          rhythm grooves, RMS energy, waveforms, and estimated song structure.
        </p>

        {/* Primary CTAs */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-500 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_rgba(168,85,247,0.38)] transition-all hover:scale-[1.03] hover:brightness-110 active:scale-[0.98] sm:text-base"
          >
            <Upload className="h-4.5 w-4.5 transition-transform group-hover:-translate-y-0.5" />
            <span>Upload Music</span>
          </button>

          <button
            type="button"
            disabled={isDemoLoading || isAnalyzing}
            onClick={() => void handleDemo()}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.06] px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-purple-400/50 hover:bg-white/[0.11] disabled:opacity-60 sm:text-base"
          >
            {isDemoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-purple-300" />
            ) : (
              <Sparkles className="h-4 w-4 text-purple-300" />
            )}
            <span>Try Demo Track</span>
          </button>

          {result && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/12 px-5 py-3.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20 sm:text-base"
            >
              <BarChart3 className="h-4 w-4" />
              <span>View Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {/* Supported Formats Strip */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-500">
          <span>Supports</span>
          {["MP3", "WAV", "M4A", "OGG", "FLAC", "WebM"].map((ext) => (
            <span
              key={ext}
              className="rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-300"
            >
              {ext}
            </span>
          ))}
        </div>

        {/* Schematic Timeline Concept Strip (no fake numbers) */}
        <div className="glass-card mt-14 w-full max-w-4xl rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between px-1 pb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
            <span>What BeatSense Maps For Your Track</span>
            <span className="font-mono text-zinc-500">Timeline Preview</span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            <div className="col-span-2 flex h-9 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/20 text-[11px] font-semibold text-sky-200">
              Intro
            </div>
            <div className="col-span-3 flex h-9 items-center justify-center rounded-lg border border-purple-400/40 bg-purple-500/20 text-[11px] font-semibold text-purple-200">
              Verse
            </div>
            <div className="col-span-3 flex h-9 items-center justify-center rounded-lg border border-emerald-400/45 bg-emerald-500/22 text-[11px] font-semibold text-emerald-200">
              Chorus
            </div>
            <div className="col-span-2 flex h-9 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/20 text-[11px] font-semibold text-amber-200">
              Bridge
            </div>
            <div className="col-span-2 flex h-9 items-center justify-center rounded-lg border border-indigo-400/40 bg-indigo-500/20 text-[11px] font-semibold text-indigo-200">
              Outro
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-zinc-400">
            <span>
              Aligned with real <strong className="text-zinc-200">WaveSurfer waveform</strong>,{" "}
              <strong className="text-zinc-200">beat markers</strong>, and{" "}
              <strong className="text-zinc-200">RMS energy curve</strong>
            </span>
            <Link
              href="/workspace"
              className="hidden items-center gap-1 font-medium text-sky-300 transition hover:text-sky-200 sm:inline-flex"
            >
              Open Workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* 4 Core Feature Cards */}
        <div className="mt-10 grid w-full max-w-6xl gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="glass-card rounded-2xl p-5 transition-all hover:border-white/[0.16] hover:bg-white/[0.05]"
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border ${feat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${feat.accent}`} />
                </div>
                <h2 className="mt-4 text-sm font-semibold text-white">
                  {feat.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
