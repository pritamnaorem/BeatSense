"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AnalysisProgress,
  AnalysisResult,
  BeatInfo,
  SongSection,
} from "@/lib/audio-analysis/types";
import {
  analyzeAudioFile,
  validateAudioFile,
} from "@/lib/audio-analysis/analyzeAudio";
import { generateDemoTrackFile } from "@/lib/audio-analysis/sampleSynth";

interface AudioAnalysisContextValue {
  file: File | null;
  audioUrl: string | null;
  audioElement: HTMLAudioElement | null;
  analyserNode: AnalyserNode | null;
  result: AnalysisResult | null;
  progress: AnalysisProgress;
  error: string | null;
  isAnalyzing: boolean;
  isDemoLoading: boolean;

  // Playback state synced to real <audio> element
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  loopSectionId: string | null;

  // Live musical cursor derived from real detected beats/sections
  activeBeat: BeatInfo | null;
  activeBeatPulseId: number;
  activeSection: SongSection | null;

  // Actions
  loadAndAnalyzeFile: (file: File, options?: { isDemo?: boolean }) => Promise<boolean>;
  loadDemoTrack: () => Promise<boolean>;
  resetAnalysis: () => void;
  clearError: () => void;
  togglePlay: () => Promise<void>;
  play: () => Promise<void>;
  pause: () => void;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSeconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  setLoopSectionId: (id: string | null) => void;
}

const INITIAL_PROGRESS: AnalysisProgress = {
  stage: "idle",
  percent: 0,
  message: "Ready for audio input",
};

const AudioAnalysisContext = createContext<AudioAnalysisContextValue | null>(
  null,
);

export function AudioAnalysisProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress>(INITIAL_PROGRESS);
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [loopSectionId, setLoopSectionId] = useState<string | null>(null);

  const [activeBeatPulseId, setActiveBeatPulseId] = useState(0);
  const lastBeatIndexRef = useRef<number>(-1);

  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(
    null,
  );
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const loopSectionRef = useRef<SongSection | null>(null);
  const resultRef = useRef<AnalysisResult | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    if (!loopSectionId || !result) {
      loopSectionRef.current = null;
      return;
    }
    loopSectionRef.current =
      result.sections.find((s) => s.id === loopSectionId) ?? null;
  }, [loopSectionId, result]);

  // Create persistent audio element & listeners
  const setAudioElRef = useCallback((el: HTMLAudioElement | null) => {
    audioRef.current = el;
    setAudioElement(el);
  }, []);

  // Initialize Web Audio Analyser on first user playback gesture
  const ensureAudioGraph = useCallback(() => {
    const el = audioRef.current;
    if (!el || audioCtxRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      const source = ctx.createMediaElementSource(el);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceNodeRef.current = source;
      setAnalyserNode(analyser);
    } catch {
      // Safe fallback if element source already exists or browser blocks node graph
    }
  }, []);

  // Bind audio DOM events
  useEffect(() => {
    const el = audioElement;
    if (!el) return;

    const handleLoadedMetadata = () => {
      if (Number.isFinite(el.duration)) setDuration(el.duration);
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(el.duration || 0);
    };
    const handleTimeUpdate = () => {
      setCurrentTime(el.currentTime);
    };

    el.addEventListener("loadedmetadata", handleLoadedMetadata);
    el.addEventListener("play", handlePlay);
    el.addEventListener("pause", handlePause);
    el.addEventListener("ended", handleEnded);
    el.addEventListener("timeupdate", handleTimeUpdate);

    return () => {
      el.removeEventListener("loadedmetadata", handleLoadedMetadata);
      el.removeEventListener("play", handlePlay);
      el.removeEventListener("pause", handlePause);
      el.removeEventListener("ended", handleEnded);
      el.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [audioElement]);

  // Keep element volume/mute/rate synced
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = isMuted ? 0 : volume;
  }, [volume, isMuted, audioElement]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
  }, [playbackRate, audioElement]);

  // Smooth 60fps cursor + beat-trigger loop while playing
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = () => {
      const el = audioRef.current;
      if (el) {
        const t = el.currentTime;
        setCurrentTime(t);

        // Optional section looping
        const loopSec = loopSectionRef.current;
        if (loopSec && t >= loopSec.end - 0.04) {
          el.currentTime = loopSec.start;
        }

        // Detect crossing into a new beat for pulse animation
        const beats = resultRef.current?.beats;
        if (beats && beats.length > 0) {
          const idx = findActiveBeatIndex(beats, t);
          if (idx !== -1 && idx !== lastBeatIndexRef.current) {
            lastBeatIndexRef.current = idx;
            setActiveBeatPulseId((p) => p + 1);
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  // Clean up object URL & AudioContext on unmount
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const loadAndAnalyzeFile = useCallback(
    async (
      nextFile: File,
      options?: { isDemo?: boolean },
    ): Promise<boolean> => {
      const validationError = validateAudioFile(nextFile);
      if (validationError) {
        setError(validationError);
        return false;
      }

      // Stop any current playback
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setLoopSectionId(null);
      lastBeatIndexRef.current = -1;

      // Replace object URL
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(nextFile);
      audioUrlRef.current = nextUrl;

      setError(null);
      setFile(nextFile);
      setAudioUrl(nextUrl);
      setResult(null);
      setIsAnalyzing(true);
      setProgress({
        stage: "decoding",
        percent: 4,
        message: "Preparing local audio engine...",
      });

      try {
        const analysis = await analyzeAudioFile(
          nextFile,
          (p) => setProgress(p),
          options,
        );
        setResult(analysis);
        setDuration(analysis.meta.duration);
        setIsAnalyzing(false);
        return true;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while analyzing the audio file.";
        setError(msg);
        setProgress({
          stage: "error",
          percent: 0,
          message: msg,
        });
        setIsAnalyzing(false);
        return false;
      }
    },
    [],
  );

  const loadDemoTrack = useCallback(async (): Promise<boolean> => {
    setError(null);
    setIsDemoLoading(true);
    try {
      const demoFile = await generateDemoTrackFile();
      setIsDemoLoading(false);
      return await loadAndAnalyzeFile(demoFile, { isDemo: true });
    } catch {
      setIsDemoLoading(false);
      setError(
        "Could not synthesize the demo track in this browser. Please upload an audio file instead.",
      );
      return false;
    }
  }, [loadAndAnalyzeFile]);

  const resetAnalysis = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setFile(null);
    setAudioUrl(null);
    setResult(null);
    setProgress(INITIAL_PROGRESS);
    setError(null);
    setIsAnalyzing(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoopSectionId(null);
    lastBeatIndexRef.current = -1;
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const play = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !audioUrlRef.current) return;
    ensureAudioGraph();
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      await audioCtxRef.current.resume().catch(() => {});
    }
    try {
      await el.play();
    } catch {
      setError("Playback could not start. Click play again to enable audio.");
    }
  }, [ensureAudioGraph]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      await play();
    } else {
      pause();
    }
  }, [play, pause]);

  const seekTo = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    const maxD = Number.isFinite(el.duration)
      ? el.duration
      : resultRef.current?.meta.duration ?? 0;
    const clamped = Math.max(0, Math.min(maxD || 0, seconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
    if (resultRef.current?.beats) {
      lastBeatIndexRef.current = findActiveBeatIndex(
        resultRef.current.beats,
        clamped,
      );
    }
  }, []);

  const skipBy = useCallback(
    (deltaSeconds: number) => {
      const el = audioRef.current;
      if (!el) return;
      seekTo(el.currentTime + deltaSeconds);
    },
    [seekTo],
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((m) => !m);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(Math.max(0.5, Math.min(2, rate)));
  }, []);

  const activeBeat = useMemo<BeatInfo | null>(() => {
    if (!result || result.beats.length === 0) return null;
    const idx = findActiveBeatIndex(result.beats, currentTime);
    return idx >= 0 ? result.beats[idx] : null;
  }, [result, currentTime]);

  const activeSection = useMemo<SongSection | null>(() => {
    if (!result || result.sections.length === 0) return null;
    return (
      result.sections.find(
        (s) => currentTime >= s.start && currentTime < s.end,
      ) ?? result.sections[result.sections.length - 1]
    );
  }, [result, currentTime]);

  const value = useMemo<AudioAnalysisContextValue>(
    () => ({
      file,
      audioUrl,
      audioElement,
      analyserNode,
      result,
      progress,
      error,
      isAnalyzing,
      isDemoLoading,
      isPlaying,
      currentTime,
      duration,
      volume,
      isMuted,
      playbackRate,
      loopSectionId,
      activeBeat,
      activeBeatPulseId,
      activeSection,
      loadAndAnalyzeFile,
      loadDemoTrack,
      resetAnalysis,
      clearError,
      togglePlay,
      play,
      pause,
      seekTo,
      skipBy,
      setVolume,
      toggleMute,
      setPlaybackRate,
      setLoopSectionId,
    }),
    [
      file,
      audioUrl,
      audioElement,
      analyserNode,
      result,
      progress,
      error,
      isAnalyzing,
      isDemoLoading,
      isPlaying,
      currentTime,
      duration,
      volume,
      isMuted,
      playbackRate,
      loopSectionId,
      activeBeat,
      activeBeatPulseId,
      activeSection,
      loadAndAnalyzeFile,
      loadDemoTrack,
      resetAnalysis,
      clearError,
      togglePlay,
      play,
      pause,
      seekTo,
      skipBy,
      setVolume,
      toggleMute,
      setPlaybackRate,
    ],
  );

  return (
    <AudioAnalysisContext.Provider value={value}>
      {/* Single persistent HTMLAudioElement shared across all routes & WaveSurfer */}
      <audio
        ref={setAudioElRef}
        src={audioUrl ?? undefined}
        preload="metadata"
        className="hidden"
        aria-hidden="true"
      />
      {children}
    </AudioAnalysisContext.Provider>
  );
}

export function useAudioAnalysis() {
  const ctx = useContext(AudioAnalysisContext);
  if (!ctx) {
    throw new Error(
      "useAudioAnalysis must be used within an AudioAnalysisProvider",
    );
  }
  return ctx;
}

/**
 * Binary search for the most recent beat at or slightly before `time`.
 */
function findActiveBeatIndex(beats: BeatInfo[], time: number): number {
  if (beats.length === 0 || time < beats[0].time - 0.03) return -1;
  let lo = 0;
  let hi = beats.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid].time <= time + 0.025) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}
