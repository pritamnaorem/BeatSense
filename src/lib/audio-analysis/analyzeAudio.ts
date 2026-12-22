import type { AnalysisProgress, AnalysisResult } from "./types";
import { detectBpm } from "./bpmDetector";
import { trackBeats } from "./beatTracker";
import { analyzeEnergyAndFeatures } from "./energyAnalyzer";
import { detectSongStructure } from "./structureDetector";
import {
  computeWaveformPeaks,
  downmixToMono,
  downsampleLinear,
  nextFrame,
} from "./utils";

const SUPPORTED_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "flac",
  "webm",
  "opus",
  "aiff",
]);

const MAX_FILE_SIZE_BYTES = 120 * 1024 * 1024; // 120 MB safe browser decode ceiling

export function validateAudioFile(file: File): string | null {
  if (!file) return "No file selected.";
  if (file.size === 0) return "The selected file appears to be empty.";
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return "File is larger than 120 MB. Please choose a smaller audio file for smooth in-browser analysis.";
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const hasAudioMime = file.type.startsWith("audio/");
  if (!hasAudioMime && !SUPPORTED_EXTENSIONS.has(ext)) {
    return `Unsupported file format${ext ? ` (.${ext})` : ""}. Please upload MP3, WAV, OGG, M4A, FLAC, AAC, or WebM audio.`;
  }
  return null;
}

export async function analyzeAudioFile(
  file: File,
  onProgress?: (progress: AnalysisProgress) => void,
  options?: { isDemo?: boolean },
): Promise<AnalysisResult> {
  const startedAt = performance.now();
  const warnings: string[] = [];

  const report = (
    stage: AnalysisProgress["stage"],
    percent: number,
    message: string,
  ) => {
    onProgress?.({ stage, percent, message });
  };

  report("decoding", 8, "Reading and decoding audio buffer locally...");
  await nextFrame();

  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    throw new Error(
      "Your browser does not support the Web Audio API required for local audio analysis.",
    );
  }

  const audioCtx = new AudioCtx();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    await audioCtx.close().catch(() => {});
    throw new Error(
      "Could not decode this audio file. The file may be corrupted or use an unsupported codec.",
    );
  } finally {
    await audioCtx.close().catch(() => {});
  }

  const duration = audioBuffer.duration;
  const sampleRate = audioBuffer.sampleRate;
  const channels = audioBuffer.numberOfChannels;

  if (!Number.isFinite(duration) || duration < 1.0) {
    throw new Error(
      "Audio clip is too short (under 1 second). Please upload a longer clip for analysis.",
    );
  }
  if (duration < 12) {
    warnings.push(
      "Short audio clip (< 12s): BPM, rhythm, and song structure estimates may be less precise.",
    );
  }

  report("extracting", 24, "Downmixing and preparing signal windows...");
  await nextFrame();

  const channelArrays: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    channelArrays.push(audioBuffer.getChannelData(c));
  }
  const monoFull = downmixToMono(channelArrays);

  // Downsample to ~22050 Hz for snappy, accurate DSP
  const targetRate = 22050;
  const mono =
    sampleRate > targetRate
      ? downsampleLinear(monoFull, sampleRate, targetRate)
      : monoFull;
  const dspRate = sampleRate > targetRate ? targetRate : sampleRate;

  // Build compact waveform peaks for mini-timeline overlays
  const waveformPeaks = computeWaveformPeaks(mono, 320);

  // Silence guard
  let maxAbs = 0;
  const checkStride = Math.max(1, Math.floor(mono.length / 20000));
  for (let i = 0; i < mono.length; i += checkStride) {
    const a = Math.abs(mono[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 0.002) {
    warnings.push(
      "This audio track is nearly silent — energy and beat detection results will be minimal.",
    );
  }

  report("bpm", 42, "Computing STFT spectral flux & BPM autocorrelation...");
  await nextFrame();

  const bpmResult = detectBpm(mono, dspRate);
  if (bpmResult.tempoConfidence < 45 && bpmResult.bpm > 0) {
    warnings.push(
      "Moderate tempo confidence: this track may have live tempo drift, ambient phrasing, or complex polyrhythms.",
    );
  }

  report("beats", 60, "Tracking individual beats & rhythmic subdivisions...");
  await nextFrame();

  const beatResult = trackBeats(
    bpmResult.onsetEnvelope,
    bpmResult.bpm,
    duration,
  );

  report(
    "energy",
    76,
    "Extracting RMS energy, frequency balance & Meyda spectral features...",
  );
  await nextFrame();

  const energyResult = analyzeEnergyAndFeatures(mono, dspRate, duration);

  report(
    "structure",
    90,
    "Computing self-similarity matrix & estimating song sections...",
  );
  await nextFrame();

  const sections = detectSongStructure(
    energyResult.frameFeatures,
    duration,
    energyResult.energyThresholds,
    energyResult.energyCurve.map((p) => p.time),
    energyResult.energyCurve.map((p) => p.energy),
  );

  report("finalizing", 97, "Building interactive visualizations...");
  await nextFrame();

  // Compute onset density (per second)
  let strongOnsets = 0;
  const envVals = bpmResult.onsetEnvelope.values;
  for (let i = 1; i < envVals.length - 1; i++) {
    if (
      envVals[i] > 0.35 &&
      envVals[i] >= envVals[i - 1] &&
      envVals[i] >= envVals[i + 1]
    ) {
      strongOnsets++;
    }
  }
  const onsetDensityPerSec =
    Math.round((strongOnsets / Math.max(1, duration)) * 10) / 10;

  const processingTimeMs = Math.round(performance.now() - startedAt);

  report("complete", 100, "Analysis complete!");

  return {
    meta: {
      name: file.name,
      size: file.size,
      type: file.type || "audio/unknown",
      duration: Math.round(duration * 100) / 100,
      sampleRate,
      channels,
      isDemo: options?.isDemo,
    },
    bpm: bpmResult.bpm,
    bpmRounded: bpmResult.bpmRounded,
    tempoCategory: bpmResult.tempoCategory,
    tempoConfidence: bpmResult.tempoConfidence,
    bpmCandidates: bpmResult.candidates,
    beats: beatResult.beats,
    beatCount: beatResult.beats.length,
    rhythm: beatResult.rhythm,
    energyCurve: energyResult.energyCurve,
    energyThresholds: energyResult.energyThresholds,
    sections,
    summary: {
      averageEnergy: energyResult.averageEnergy,
      peakEnergy: energyResult.peakEnergy,
      dynamicRangeDb: energyResult.dynamicRangeDb,
      loudnessDb: energyResult.loudnessDb,
      highEnergyPercent: energyResult.highEnergyPercent,
      lowEnergyPercent: energyResult.lowEnergyPercent,
      brightness: energyResult.brightness,
      frequencyBalance: energyResult.frequencyBalance,
      onsetDensityPerSec,
    },
    waveformPeaks,
    analyzedAt: new Date().toISOString(),
    processingTimeMs,
    warnings,
  };
}
