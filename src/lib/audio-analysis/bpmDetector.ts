import type { BpmCandidate, TempoCategory } from "./types";
import { clamp, createHannWindow, fftInPlace, getTempoCategory } from "./utils";

export interface OnsetEnvelope {
  /** Combined multi-band spectral flux onset strength, normalized roughly 0..1 */
  values: Float32Array;
  /** Low-frequency onset emphasis (kick/bass) */
  lowValues: Float32Array;
  /** Time step between consecutive envelope frames (seconds) */
  frameDuration: number;
  /** Envelope sample rate (Hz) */
  envRate: number;
}

export interface BpmDetectionResult {
  bpm: number;
  bpmRounded: number;
  tempoCategory: TempoCategory;
  tempoConfidence: number; // 0..100
  candidates: BpmCandidate[];
  onsetEnvelope: OnsetEnvelope;
}

/**
 * Compute a perceptual spectral-flux onset strength envelope using STFT.
 * Runs at target analysis rate (~22050 Hz) with 1024-sample window and 256-sample hop
 * for sharp ~11.6ms rhythmic resolution.
 */
export function computeOnsetEnvelope(
  mono: Float32Array,
  sampleRate: number,
): OnsetEnvelope {
  const fftSize = 1024;
  const hopSize = 256;
  const envRate = sampleRate / hopSize;
  const frameDuration = hopSize / sampleRate;

  if (mono.length < fftSize) {
    return {
      values: new Float32Array(0),
      lowValues: new Float32Array(0),
      frameDuration,
      envRate,
    };
  }

  const numFrames = Math.floor((mono.length - fftSize) / hopSize) + 1;
  const halfBins = fftSize >> 1;
  const window = createHannWindow(fftSize);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  const prevMag = new Float32Array(halfBins);
  const prevLowMag = new Float32Array(halfBins);

  const rawFlux = new Float32Array(numFrames);
  const rawLowFlux = new Float32Array(numFrames);

  const hzPerBin = sampleRate / fftSize;
  const lowMaxBin = Math.min(halfBins, Math.ceil(180 / hzPerBin));
  const midMaxBin = Math.min(halfBins, Math.ceil(2500 / hzPerBin));
  const logGamma = 10; // log compression boosts subtle acoustic transients

  for (let f = 0; f < numFrames; f++) {
    const offset = f * hopSize;
    for (let i = 0; i < fftSize; i++) {
      real[i] = mono[offset + i] * window[i];
      imag[i] = 0;
    }
    fftInPlace(real, imag);

    let flux = 0;
    let lowFlux = 0;
    for (let k = 1; k < halfBins; k++) {
      const mag = Math.hypot(real[k], imag[k]);
      const logMag = Math.log1p(logGamma * mag);
      const diff = logMag - prevMag[k];
      if (diff > 0) {
        // Weight bass slightly higher for steady pulse tracking
        const weight = k <= lowMaxBin ? 1.7 : k <= midMaxBin ? 1.0 : 0.7;
        flux += diff * weight;
      }
      prevMag[k] = logMag;

      if (k <= lowMaxBin) {
        const lDiff = logMag - prevLowMag[k];
        if (lDiff > 0) lowFlux += lDiff;
        prevLowMag[k] = logMag;
      }
    }

    rawFlux[f] = flux;
    rawLowFlux[f] = lowFlux;
  }

  // Subtract local moving average (adaptive thresholding) to isolate true transients
  const smoothWin = Math.max(3, Math.round(0.25 * envRate)); // ~250ms
  const cleaned = subtractLocalMean(rawFlux, smoothWin);
  const cleanedLow = subtractLocalMean(rawLowFlux, smoothWin);

  // Normalize robustly using 99.5th percentile approximation
  normalizeInPlace(cleaned);
  normalizeInPlace(cleanedLow);

  return {
    values: cleaned,
    lowValues: cleanedLow,
    frameDuration,
    envRate,
  };
}

function subtractLocalMean(
  signal: Float32Array,
  halfWindow: number,
): Float32Array {
  const n = signal.length;
  const out = new Float32Array(n);
  // Prefix sum for O(n) moving average
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + signal[i];

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - halfWindow);
    const end = Math.min(n, i + halfWindow + 1);
    const localAvg = (prefix[end] - prefix[start]) / (end - start);
    out[i] = Math.max(0, signal[i] - localAvg * 1.02);
  }
  return out;
}

function normalizeInPlace(arr: Float32Array): void {
  if (arr.length === 0) return;
  let maxVal = 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v > maxVal) maxVal = v;
    sum += v;
  }
  const avg = sum / arr.length;
  if (maxVal <= 1e-6) return;

  // Use a capped scale so one huge glitch doesn't crush the whole envelope
  const scale = Math.max(avg * 6, maxVal * 0.65);
  const denom = Math.min(maxVal, Math.max(scale, maxVal * 0.25));
  for (let i = 0; i < arr.length; i++) {
    arr[i] = clamp(arr[i] / denom, 0, 1.5);
  }
}

/**
 * Estimate BPM using autocorrelation of the onset envelope across 55–205 BPM,
 * reinforced with a Gaussian perceptual tempo prior and harmonic lag weighting.
 */
export function detectBpm(
  mono: Float32Array,
  sampleRate: number,
): BpmDetectionResult {
  const onsetEnvelope = computeOnsetEnvelope(mono, sampleRate);
  const { values, lowValues, envRate } = onsetEnvelope;

  if (values.length < Math.round(envRate * 2)) {
    return {
      bpm: 0,
      bpmRounded: 0,
      tempoCategory: "Moderate",
      tempoConfidence: 0,
      candidates: [],
      onsetEnvelope,
    };
  }

  // Blend full-spectrum and kick/bass onset envelopes
  const combined = new Float32Array(values.length);
  let totalEnergy = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] * 0.65 + lowValues[i] * 0.35;
    combined[i] = v;
    totalEnergy += v;
  }

  if (totalEnergy < 0.5) {
    return {
      bpm: 0,
      bpmRounded: 0,
      tempoCategory: "Very Slow",
      tempoConfidence: 0,
      candidates: [],
      onsetEnvelope,
    };
  }

  const minBpm = 58;
  const maxBpm = 200;
  const minLag = Math.floor((60 / maxBpm) * envRate);
  const maxLag = Math.ceil((60 / minBpm) * envRate);

  // Use up to 90 seconds of the middle (most representative, avoids long silent intros)
  const maxFrames = Math.min(combined.length, Math.round(envRate * 90));
  const startFrame =
    combined.length > maxFrames
      ? Math.floor((combined.length - maxFrames) * 0.35)
      : 0;
  const segLen = maxFrames;

  // Compute raw autocorrelation for lags up to 2 * maxLag for harmonic checks
  const extendedMaxLag = Math.min(segLen - 1, maxLag * 2 + 2);
  const ac = new Float32Array(extendedMaxLag + 1);

  for (let lag = minLag; lag <= extendedMaxLag; lag++) {
    let sum = 0;
    const count = segLen - lag;
    for (let i = 0; i < count; i++) {
      const idx = startFrame + i;
      sum += combined[idx] * combined[idx + lag];
    }
    ac[lag] = count > 0 ? sum / count : 0;
  }

  // Apply harmonic reinforcement + mild perceptual tempo prior centered at 120 BPM
  const weighted = new Float32Array(maxLag + 1);
  let meanWeighted = 0;
  let countLags = 0;
  let maxScore = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpmAtLag = (60 * envRate) / lag;
    // Perceptual log-Gaussian prior (sigma ~ 0.85 octaves around 120 BPM)
    const logDist = Math.log2(bpmAtLag / 120);
    const prior = Math.exp(-0.5 * Math.pow(logDist / 0.82, 2));

    // Harmonic support: check double-period (half-time) and 4x / half-period subtly
    const dbl = lag * 2;
    const half = Math.round(lag / 2);
    const harmonicBoost =
      (dbl <= extendedMaxLag ? ac[dbl] * 0.25 : 0) +
      (half >= minLag ? ac[half] * 0.12 : 0);

    const score = (ac[lag] + harmonicBoost) * (0.55 + 0.45 * prior);
    weighted[lag] = score;
    meanWeighted += score;
    countLags++;
    if (score > maxScore) maxScore = score;
  }

  meanWeighted /= Math.max(1, countLags);

  if (maxScore <= 1e-6) {
    return {
      bpm: 0,
      bpmRounded: 0,
      tempoCategory: "Moderate",
      tempoConfidence: 0,
      candidates: [],
      onsetEnvelope,
    };
  }

  // Find distinct local maxima
  const peaks: Array<{ lag: number; score: number }> = [];
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (
      weighted[lag] >= weighted[lag - 1] &&
      weighted[lag] >= weighted[lag + 1] &&
      weighted[lag] > meanWeighted * 1.05
    ) {
      peaks.push({ lag, score: weighted[lag] });
    }
  }

  peaks.sort((a, b) => b.score - a.score);

  // Deduplicate peaks within 4 BPM of each other
  const candidates: BpmCandidate[] = [];
  for (const peak of peaks) {
    // Parabolic interpolation for sub-frame precision
    const y0 = weighted[peak.lag - 1] ?? peak.score;
    const y1 = peak.score;
    const y2 = weighted[peak.lag + 1] ?? peak.score;
    const denom = y0 - 2 * y1 + y2;
    const delta =
      Math.abs(denom) > 1e-9 ? clamp(0.5 * (y0 - y2) / denom, -0.5, 0.5) : 0;
    const exactLag = peak.lag + delta;
    const bpmVal = (60 * envRate) / exactLag;
    const normScore = clamp(peak.score / maxScore, 0, 1);

    if (
      bpmVal >= minBpm &&
      bpmVal <= maxBpm &&
      candidates.every((c) => Math.abs(c.bpm - bpmVal) > 4)
    ) {
      candidates.push({
        bpm: Math.round(bpmVal * 10) / 10,
        score: normScore,
      });
    }
    if (candidates.length >= 4) break;
  }

  if (candidates.length === 0) {
    // Fallback to raw maximum
    let bestLag = minLag;
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (weighted[lag] > weighted[bestLag]) bestLag = lag;
    }
    const fallbackBpm = Math.round(((60 * envRate) / bestLag) * 10) / 10;
    candidates.push({ bpm: fallbackBpm, score: 1 });
  }

  const bestBpm = candidates[0].bpm;

  // Estimate tempo confidence from peak prominence above average + separation from runner-up
  const prominenceRatio = maxScore / Math.max(meanWeighted, 1e-6);
  const runnerUpScore = candidates[1]?.score ?? 0;
  // Note: octave/half-time runner-ups are actually harmonic agreement, not confusion
  const isHarmonicRunnerUp =
    candidates[1] &&
    (Math.abs(candidates[1].bpm * 2 - bestBpm) < 5 ||
      Math.abs(candidates[1].bpm - bestBpm * 2) < 5);

  const separationFactor = isHarmonicRunnerUp
    ? 0.92
    : clamp(1 - runnerUpScore * 0.45, 0.35, 1);
  const rawConf = clamp((prominenceRatio - 1.1) / 2.2, 0.12, 1) * separationFactor;
  const tempoConfidence = Math.round(clamp(rawConf * 100, 15, 98));

  return {
    bpm: bestBpm,
    bpmRounded: Math.round(bestBpm),
    tempoCategory: getTempoCategory(bestBpm),
    tempoConfidence,
    candidates,
    onsetEnvelope,
  };
}
