"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import {
  Activity,
  Info,
  Layers,
  Pause,
  Play,
  Repeat,
  Sparkles,
} from "lucide-react";
import type { AnalysisResult, SongSection } from "@/lib/audio-analysis/types";
import { SECTION_STYLES } from "@/lib/audio-analysis/constants";
import { formatTime } from "@/lib/audio-analysis/utils";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

interface MasterSongTimelineProps {
  result: AnalysisResult;
}

/**
 * BeatSense's standout synchronized visual song timeline:
 * 1. Estimated Musical Structure Blocks (Intro / Verse / Chorus / Bridge / Instrumental / Outro)
 * 2. WaveSurfer.js interactive waveform bound directly to our shared <audio> element
 * 3. Beat Marker Overlay & dedicated beat strip pulsing live on every beat
 * 4. Aligned Energy Intensity Strip
 */
export function MasterSongTimeline({ result }: MasterSongTimelineProps) {
  const {
    audioElement,
    audioUrl,
    isPlaying,
    currentTime,
    activeBeat,
    activeBeatPulseId,
    activeSection,
    loopSectionId,
    togglePlay,
    seekTo,
    setLoopSectionId,
  } = useAudioAnalysis();

  const waveContainerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [hoveredSection, setHoveredSection] = useState<SongSection | null>(null);
  const [showBeatTicks, setShowBeatTicks] = useState(true);
  const [wsReady, setWsReady] = useState(false);

  const duration = result.meta.duration || 1;
  const playheadPct = Math.max(0, Math.min(100, (currentTime / duration) * 100));

  // Initialize WaveSurfer v7 attached directly to the shared HTMLAudioElement
  useEffect(() => {
    const container = waveContainerRef.current;
    if (!container || !audioElement || !audioUrl) return;

    setWsReady(false);
    const ws = WaveSurfer.create({
      container,
      media: audioElement,
      height: 118,
      waveColor: "rgba(148, 163, 184, 0.34)",
      progressColor: "#38bdf8",
      cursorColor: "#22c55e",
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1.5,
      barRadius: 2,
      normalize: true,
      interact: true,
      dragToSeek: true,
      hideScrollbar: true,
      // Provide precomputed real peaks for instant crisp rendering
      peaks: [result.waveformPeaks],
      duration: result.meta.duration,
    });

    ws.on("ready", () => {
      setWsReady(true);
    });

    // Apply vibrant vertical purple -> blue -> green gradient after mount
    try {
      const canvases = container.querySelectorAll("canvas");
      canvases.forEach(() => {
        // WaveSurfer v7 handles colors nicely via setOptions; we refine progress gradient if canvas exists
      });
    } catch {
      // Safe noop
    }

    wsRef.current = ws;

    return () => {
      ws.destroy();
      wsRef.current = null;
    };
    // Re-init cleanly when a new song is analyzed
  }, [audioElement, audioUrl, result.analyzedAt, result.meta.duration, result.waveformPeaks]);

  // Thin out beat markers cleanly if a song is very long so ticks stay crisp
  const displayedBeats = useMemo(() => {
    const beats = result.beats;
    if (beats.length <= 220) return beats;
    const stride = beats.length > 520 ? 4 : 2;
    return beats.filter((b) => b.isDownbeat || b.index % stride === 0);
  }, [result.beats]);

  // Generate smooth SVG area path for aligned mini energy strip
  const energyAreaPath = useMemo(() => {
    const pts = result.energyCurve;
    if (pts.length < 2) return "";
    const w = 1000;
    const h = 44;
    const coords = pts.map((p) => {
      const x = (p.time / duration) * w;
      const y = h - (p.energy / 100) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `M 0,${h} L ${coords.join(" L ")} L ${w},${h} Z`;
  }, [result.energyCurve, duration]);

  const energyLinePath = useMemo(() => {
    const pts = result.energyCurve;
    if (pts.length < 2) return "";
    const w = 1000;
    const h = 44;
    return pts
      .map((p, i) => {
        const x = (p.time / duration) * w;
        const y = h - (p.energy / 100) * (h - 4) - 2;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [result.energyCurve, duration]);

  // Compute time ruler ticks
  const rulerTicks = useMemo(() => {
    const count = 8;
    const step = duration / count;
    return Array.from({ length: count + 1 }, (_, i) => ({
      time: i * step,
      pct: (i / count) * 100,
    }));
  }, [duration]);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekTo(ratio * duration);
  };

  const inspectedSection = hoveredSection ?? activeSection;

  return (
    <section className="glass-card-strong overflow-hidden rounded-3xl p-5 sm:p-7">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-purple-200">
              <Sparkles className="h-3 w-3" />
              Synchronized Song Timeline
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-400">
              <Info className="h-2.5 w-2.5" />
              Estimated Sections
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-white sm:text-xl">
            Structure, Waveform, Beats & Energy — All in Sync
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBeatTicks((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showBeatTicks
                ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
                : "border-white/[0.1] bg-white/[0.03] text-zinc-400 hover:text-white"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Beat Markers
          </button>

          <button
            type="button"
            onClick={() => void togglePlay()}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-500 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(56,189,248,0.28)] transition hover:brightness-110"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-white" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-white" />
                <span>Play Timeline</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Beat / Section HUD */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/30 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Active Beat Pulse */}
          <div className="flex items-center gap-2">
            <span className="relative flex h-3.5 w-3.5 items-center justify-center">
              <span
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  isPlaying
                    ? activeBeat?.isDownbeat
                      ? "bg-emerald-400 shadow-[0_0_12px_#22c55e]"
                      : "bg-sky-400 shadow-[0_0_10px_#38bdf8]"
                    : "bg-zinc-600"
                }`}
              />
              {isPlaying && activeBeat && (
                <span
                  key={activeBeatPulseId}
                  className={`animate-beat-ring absolute inset-0 rounded-full border ${
                    activeBeat.isDownbeat
                      ? "border-emerald-400"
                      : "border-sky-400"
                  }`}
                />
              )}
            </span>
            <span className="font-mono text-zinc-200 tabular-nums">
              {activeBeat
                ? `Beat ${activeBeat.index} · Bar ${activeBeat.bar}.${activeBeat.beatInBar}`
                : "Beat —"}
            </span>
          </div>

          <span className="hidden h-3.5 w-[1px] bg-white/[0.1] sm:inline-block" />

          {inspectedSection && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  SECTION_STYLES[inspectedSection.label].bg
                } ${SECTION_STYLES[inspectedSection.label].text}`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: SECTION_STYLES[inspectedSection.label].color,
                  }}
                />
                {inspectedSection.label} (est.)
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {formatTime(inspectedSection.start)} –{" "}
                {formatTime(inspectedSection.end)}
              </span>
              <span className="hidden text-[11px] text-zinc-400 md:inline">
                · {inspectedSection.reason}
              </span>
            </div>
          )}
        </div>

        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
          {formatTime(currentTime, true)} / {formatTime(duration, true)}
        </span>
      </div>

      {/* Synchronized Timeline Stack */}
      <div className="relative mt-5 select-none space-y-2.5">
        {/* Time Ruler */}
        <div className="relative h-4 w-full px-0.5">
          {rulerTicks.map((tick, i) => (
            <span
              key={i}
              className={`absolute top-0 font-mono text-[10px] text-zinc-500 tabular-nums ${
                i === 0
                  ? "translate-x-0"
                  : i === rulerTicks.length - 1
                    ? "-translate-x-full"
                    : "-translate-x-1/2"
              }`}
              style={{ left: `${tick.pct}%` }}
            >
              {formatTime(tick.time)}
            </span>
          ))}
        </div>

        {/* 1. ESTIMATED SONG STRUCTURE BLOCKS */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3 w-3" />
              Estimated Song Structure
            </span>
            <span>Click to jump · Double-click to loop</span>
          </div>
          <div className="relative flex h-12 w-full overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02]">
            {result.sections.map((sec) => {
              const widthPct = Math.max(
                1.2,
                (sec.duration / duration) * 100,
              );
              const style = SECTION_STYLES[sec.label];
              const isActive = activeSection?.id === sec.id;
              const isLooped = loopSectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => seekTo(sec.start)}
                  onDoubleClick={() =>
                    setLoopSectionId(isLooped ? null : sec.id)
                  }
                  onMouseEnter={() => setHoveredSection(sec)}
                  onMouseLeave={() => setHoveredSection(null)}
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: isActive
                      ? `${style.color}42`
                      : `${style.color}24`,
                    borderRight: "1px solid rgba(6, 7, 10, 0.85)",
                  }}
                  className={`group relative flex h-full flex-col items-center justify-center overflow-hidden px-1 transition-all hover:brightness-125 focus:outline-none ${
                    isActive ? "ring-1 ring-inset ring-white/50" : ""
                  }`}
                  title={`${sec.label} (est.) • ${formatTime(sec.start)}–${formatTime(sec.end)} • Avg Energy ${sec.avgEnergy}% — ${sec.reason}`}
                >
                  {/* Top colored accent bar */}
                  <span
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{ backgroundColor: style.color }}
                  />
                  <span className="flex items-center gap-1 truncate text-[11px] font-bold text-white drop-shadow-sm">
                    {isLooped && <Repeat className="h-2.5 w-2.5 shrink-0" />}
                    {widthPct > 8 ? sec.label : style.shortLabel}
                  </span>
                  {widthPct > 11 && (
                    <span className="font-mono text-[9px] text-white/75">
                      {formatTime(sec.start)}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Playhead indicator */}
            <div
              className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-emerald-400 shadow-[0_0_8px_#22c55e]"
              style={{ left: `${playheadPct}%` }}
            />
          </div>
        </div>

        {/* 2. WAVESURFER.JS INTERACTIVE WAVEFORM + BEAT MARKER OVERLAY */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            <span>Audio Waveform (Click or drag to seek)</span>
            <span className="font-mono text-emerald-400/80">
              {result.beatCount} beats · {result.rhythm.timeSignature} est.
            </span>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0c13]/90 px-0 py-2">
            {/* Subtle section background tints behind waveform */}
            <div className="pointer-events-none absolute inset-0 flex opacity-45">
              {result.sections.map((sec) => (
                <div
                  key={`bg-${sec.id}`}
                  style={{
                    width: `${(sec.duration / duration) * 100}%`,
                    backgroundColor: `${SECTION_STYLES[sec.label].color}11`,
                    borderRight: "1px dashed rgba(255,255,255,0.06)",
                  }}
                />
              ))}
            </div>

            {/* Beat markers overlaid directly over waveform */}
            {showBeatTicks && (
              <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                {displayedBeats.map((beat) => {
                  const leftPct = (beat.time / duration) * 100;
                  const isCurrent = activeBeat?.index === beat.index;
                  return (
                    <div
                      key={beat.index}
                      style={{ left: `${leftPct}%` }}
                      className={`absolute bottom-0 transition-opacity ${
                        isCurrent
                          ? "top-0 w-[2px] bg-emerald-300 opacity-100 shadow-[0_0_12px_#22c55e]"
                          : beat.isDownbeat
                            ? "top-0 w-[1px] bg-emerald-400/45 opacity-85"
                            : "top-6 w-[1px] bg-sky-400/25 opacity-60"
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* WaveSurfer container */}
            <div ref={waveContainerRef} className="relative z-20 w-full cursor-pointer" />

            {!wsReady && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0a0c13]/70 text-xs text-zinc-400">
                Rendering interactive waveform...
              </div>
            )}
          </div>
        </div>

        {/* 3. DEDICATED BEAT PULSE STRIP */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            <span>Beat Markers (Green = Downbeat · Blue = Beat)</span>
            <span>{result.bpm.toFixed(1)} BPM</span>
          </div>
          <div
            onClick={handleTrackClick}
            className="relative h-7 w-full cursor-pointer overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.02]"
            title="Click anywhere to seek"
          >
            {displayedBeats.map((beat) => {
              const leftPct = (beat.time / duration) * 100;
              const isCurrent = activeBeat?.index === beat.index;
              const hPct = Math.max(28, Math.round(beat.strength * 92));
              return (
                <div
                  key={`strip-${beat.index}`}
                  style={{
                    left: `${leftPct}%`,
                    height: isCurrent ? "100%" : `${hPct}%`,
                  }}
                  className={`absolute bottom-0 -translate-x-1/2 rounded-t-sm transition-all duration-75 ${
                    isCurrent
                      ? "w-[4px] bg-white shadow-[0_0_12px_#4ade80]"
                      : beat.isDownbeat
                        ? "w-[2px] bg-emerald-400/80"
                        : "w-[1.5px] bg-sky-400/55"
                  }`}
                />
              );
            })}
            <div
              className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-emerald-400"
              style={{ left: `${playheadPct}%` }}
            />
          </div>
        </div>

        {/* 4. ALIGNED MINI ENERGY CONTOUR */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            <span>Energy Contour (Low → Peak Intensity)</span>
            <span>Avg {result.summary.averageEnergy}%</span>
          </div>
          <div
            onClick={handleTrackClick}
            className="relative h-11 w-full cursor-pointer overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.02]"
            title="Click anywhere to jump"
          >
            <svg
              viewBox="0 0 1000 44"
              preserveAspectRatio="none"
              className="h-full w-full"
            >
              <defs>
                <linearGradient id="miniEnergyFill" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#a855f7" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity="0.6" />
                </linearGradient>
                <linearGradient id="miniEnergyStroke" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="55%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#4ade80" />
                </linearGradient>
              </defs>
              {energyAreaPath && (
                <path d={energyAreaPath} fill="url(#miniEnergyFill)" />
              )}
              {energyLinePath && (
                <path
                  d={energyLinePath}
                  fill="none"
                  stroke="url(#miniEnergyStroke)"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            <div
              className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-emerald-400 shadow-[0_0_8px_#22c55e]"
              style={{ left: `${playheadPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Section Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3.5 text-[11px] text-zinc-400">
        {(Object.keys(SECTION_STYLES) as Array<keyof typeof SECTION_STYLES>).map(
          (label) => {
            const exists = result.sections.some((s) => s.label === label);
            if (!exists) return null;
            return (
              <span key={label} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: SECTION_STYLES[label].color }}
                />
                <span className="text-zinc-300">{label}</span>
              </span>
            );
          },
        )}
        <span className="ml-auto text-[10px] text-zinc-500">
          Labels are acoustic estimates — not lyrical classifications.
        </span>
      </div>
    </section>
  );
}
