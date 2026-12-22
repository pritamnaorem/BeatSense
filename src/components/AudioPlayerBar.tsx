"use client";

import React from "react";
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";
import { formatTime } from "@/lib/audio-analysis/utils";
import { SECTION_STYLES } from "@/lib/audio-analysis/constants";

interface AudioPlayerBarProps {
  sticky?: boolean;
  showPlaybackRate?: boolean;
}

export function AudioPlayerBar({
  sticky = false,
  showPlaybackRate = false,
}: AudioPlayerBarProps) {
  const {
    audioUrl,
    file,
    result,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    activeBeat,
    activeBeatPulseId,
    activeSection,
    loopSectionId,
    togglePlay,
    seekTo,
    skipBy,
    setVolume,
    toggleMute,
    setPlaybackRate,
    setLoopSectionId,
  } = useAudioAnalysis();

  if (!audioUrl) return null;

  const effectiveDuration = duration || result?.meta.duration || 0;
  const pct =
    effectiveDuration > 0
      ? Math.min(100, (currentTime / effectiveDuration) * 100)
      : 0;
  const secStyle = activeSection ? SECTION_STYLES[activeSection.label] : null;
  const loopingSection =
    loopSectionId && result
      ? result.sections.find((s) => s.id === loopSectionId)
      : null;

  return (
    <div
      className={`${
        sticky
          ? "fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.1] bg-[#07090f]/92 backdrop-blur-2xl"
          : "glass-card rounded-2xl"
      }`}
    >
      <div
        className={`${
          sticky ? "mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8" : "p-4 sm:p-5"
        }`}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
          {/* Left: Transport + Beat Pulse Orb */}
          <div className="flex items-center justify-between gap-3 md:justify-start">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => skipBy(-5)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
                title="Back 5 seconds"
                aria-label="Back 5 seconds"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void togglePlay()}
                className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 via-sky-500 to-emerald-400 text-white shadow-[0_0_24px_rgba(56,189,248,0.35)] transition hover:scale-105 active:scale-95"
                title={isPlaying ? "Pause" : "Play"}
                aria-label={isPlaying ? "Pause audio" : "Play audio"}
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-white" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-white" />
                )}
                {isPlaying && activeBeat && (
                  <span
                    key={activeBeatPulseId}
                    className={`animate-beat-ring pointer-events-none absolute inset-0 rounded-full border-2 ${
                      activeBeat.isDownbeat
                        ? "border-emerald-300"
                        : "border-sky-300/80"
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => skipBy(5)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
                title="Forward 5 seconds"
                aria-label="Forward 5 seconds"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Track & live section pill */}
            <div className="min-w-0 max-w-[200px] sm:max-w-[230px]">
              <p className="truncate text-xs font-semibold text-white sm:text-sm">
                {file?.name ?? result?.meta.name ?? "Audio Track"}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                {activeSection && secStyle ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.2 text-[10px] font-semibold ${secStyle.bg} ${secStyle.text}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: secStyle.color }}
                    />
                    {activeSection.label}
                  </span>
                ) : (
                  <span className="text-zinc-500">Ready</span>
                )}
                {activeBeat && (
                  <span className="font-mono text-[10px] text-zinc-400">
                    Bar {activeBeat.bar} · {activeBeat.beatInBar}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Seek Bar */}
          <div className="flex flex-1 items-center gap-3">
            <span className="w-11 text-right font-mono text-xs text-zinc-400 tabular-nums">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex flex-1 items-center">
              <div className="pointer-events-none absolute inset-x-0 h-[5px] overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-sky-400 to-emerald-400"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={effectiveDuration || 1}
                step={0.05}
                value={Math.min(currentTime, effectiveDuration || 1)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="studio-slider relative z-10 w-full bg-transparent!"
                style={{ background: "transparent" }}
                aria-label="Seek audio playback"
              />
            </div>
            <span className="w-11 font-mono text-xs text-zinc-400 tabular-nums">
              {formatTime(effectiveDuration)}
            </span>
          </div>

          {/* Right: Loop indicator, speed, volume */}
          <div className="flex items-center justify-between gap-3 md:justify-end">
            {loopingSection && (
              <button
                type="button"
                onClick={() => setLoopSectionId(null)}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/25"
                title="Stop looping section"
              >
                <Repeat className="h-3 w-3" />
                <span>{loopingSection.label}</span>
                <X className="h-3 w-3" />
              </button>
            )}

            {showPlaybackRate && (
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                aria-label="Playback speed"
                className="rounded-lg border border-white/[0.1] bg-[#0e1119] px-2 py-1 font-mono text-xs text-zinc-200 focus:border-sky-400 focus:outline-none"
              >
                <option value={0.5}>0.5x</option>
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="studio-slider w-20"
                aria-label="Volume"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
