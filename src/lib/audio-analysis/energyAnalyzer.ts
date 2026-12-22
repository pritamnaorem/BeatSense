import Meyda from "meyda";
import type {
  EnergyLevel,
  EnergyPoint,
  FrequencyBalance,
} from "./types";
import {
  clamp,
  createHannWindow,
  fftInPlace,
  mean,
  percentile,
  rmsToDb,
} from "./utils";

export interface FrameFeatures {
  times: number[];
  rms: number[];
  spectralCentroid: number[]; // raw Hz-like bin index or normalized
  lowBand: number[];
  midBand: number[];
  highBand: number[];
  chroma: number[][]; // 12-bin chromagram per analysis frame
}

export interface EnergyAnalysisResult {
  energyCurve: EnergyPoint[];
  energyThresholds: {
    low: number;
    high: number;
    peak: number;
  };
  averageEnergy: number;
  peakEnergy: number;
  dynamicRangeDb: number;
  loudnessDb: number;
  highEnergyPercent: number;
  lowEnergyPercent: number;
  brightness: number;
  frequencyBalance: FrequencyBalance;
  frameFeatures: FrameFeatures;
}

/**
 * Extract real spectral & energy features using Meyda + FFT band analysis.
 */
export function analyzeEnergyAndFeatures(
  mono: Float32Array,
  sampleRate: number,
  duration: number,
): EnergyAnalysisResult {
  // Aim for ~160-220 smooth energy bins for crisp charts regardless of song length
  const targetBins = clamp(Math.round(duration * 1.4), 60, 220);
  const binDuration = Math.max(0.12, duration / targetBins);
  const fftSize = 2048;
  const window = createHannWindow(fftSize);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  const frameBuf = new Float32Array(fftSize);

  const hzPerBin = sampleRate / fftSize;
  const lowEnd = Math.min(fftSize >> 1, Math.ceil(250 / hzPerBin));
  const midEnd = Math.min(fftSize >> 1, Math.ceil(3500 / hzPerBin));
  const halfBins = fftSize >> 1;

  // Configure Meyda sample rate safely
  try {
    Meyda.sampleRate = sampleRate;
    Meyda.bufferSize = fftSize;
  } catch {
    // Some environments guard property assignment; extract still works with buffer
  }

  const times: number[] = [];
  const rawRms: number[] = [];
  const rawCentroids: number[] = [];
  const rawLow: number[] = [];
  const rawMid: number[] = [];
  const rawHigh: number[] = [];
  const chromaFrames: number[][] = [];

  const totalBins = Math.max(1, Math.floor(duration / binDuration));
  for (let b = 0; b < totalBins; b++) {
    const tStart = b * binDuration;
    const tEnd = Math.min(duration, (b + 1) * binDuration);
    const sStart = Math.floor(tStart * sampleRate);
    const sEnd = Math.min(mono.length, Math.floor(tEnd * sampleRate));
    if (sEnd <= sStart) continue;

    // Exact RMS over the entire time bin
    let sumSq = 0;
    const span = sEnd - sStart;
    for (let i = sStart; i < sEnd; i++) {
      sumSq += mono[i] * mono[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, span));

    // Take centered FFT frame inside the bin for spectral features & Meyda extraction
    const center = Math.floor((sStart + sEnd) / 2);
    const fStart = clamp(
      center - (fftSize >> 1),
      0,
      Math.max(0, mono.length - fftSize),
    );
    for (let i = 0; i < fftSize; i++) {
      const sample = mono[fStart + i] ?? 0;
      frameBuf[i] = sample;
      real[i] = sample * window[i];
      imag[i] = 0;
    }

    // FFT for clean 3-band energy balance
    fftInPlace(real, imag);
    let lowE = 0;
    let midE = 0;
    let highE = 0;
    for (let k = 1; k < halfBins; k++) {
      const pwr = real[k] * real[k] + imag[k] * imag[k];
      if (k <= lowEnd) lowE += pwr;
      else if (k <= midEnd) midE += pwr;
      else highE += pwr;
    }

    // Meyda spectral centroid + chroma extraction
    let centroid = 0;
    let chroma: number[] = new Array(12).fill(0);
    try {
      const extracted = Meyda.extract(
        ["spectralCentroid", "chroma"],
        frameBuf,
      ) as { spectralCentroid?: number; chroma?: number[] } | null;
      if (extracted) {
        if (
          typeof extracted.spectralCentroid === "number" &&
          Number.isFinite(extracted.spectralCentroid)
        ) {
          centroid = extracted.spectralCentroid;
        }
        if (
          Array.isArray(extracted.chroma) &&
          extracted.chroma.length === 12
        ) {
          chroma = extracted.chroma.map((v) =>
            Number.isFinite(v) ? v : 0,
          );
        }
      }
    } catch {
      // Fallback manual spectral centroid if Meyda throws on edge buffer
      let num = 0;
      let den = 0;
      for (let k = 1; k < halfBins; k++) {
        const mag = Math.hypot(real[k], imag[k]);
        num += k * mag;
        den += mag;
      }
      centroid = den > 1e-6 ? num / den : 0;
    }

    times.push(Math.round(((tStart + tEnd) / 2) * 100) / 100);
    rawRms.push(rms);
    rawCentroids.push(centroid);
    rawLow.push(Math.sqrt(lowE));
    rawMid.push(Math.sqrt(midE));
    rawHigh.push(Math.sqrt(highE));
    chromaFrames.push(chroma);
  }

  if (rawRms.length === 0) {
    return {
      energyCurve: [],
      energyThresholds: { low: 35, high: 68, peak: 85 },
      averageEnergy: 0,
      peakEnergy: 0,
      dynamicRangeDb: 0,
      loudnessDb: -60,
      highEnergyPercent: 0,
      lowEnergyPercent: 100,
      brightness: 0,
      frequencyBalance: { low: 33, mid: 34, high: 33 },
      frameFeatures: {
        times: [],
        rms: [],
        spectralCentroid: [],
        lowBand: [],
        midBand: [],
        highBand: [],
        chroma: [],
      },
    };
  }

  // Smooth RMS lightly for clean curve readability while retaining punchy peaks
  const smoothedRms = smoothArray(rawRms, 1);
  const maxRms = Math.max(...smoothedRms, 1e-6);
  const refHigh = Math.max(percentile(smoothedRms, 98), maxRms * 0.9);
  const maxBand = Math.max(...rawLow, ...rawMid, ...rawHigh, 1e-6);
  const maxCentroid = Math.max(percentile(rawCentroids, 98), 1);

  const normalizedEnergies = smoothedRms.map((r) =>
    Math.round(clamp((r / refHigh) * 100, 0, 100)),
  );

  // Adaptive thresholds based on the track's own energy distribution
  const p28 = percentile(normalizedEnergies, 28);
  const p72 = percentile(normalizedEnergies, 72);
  const p90 = percentile(normalizedEnergies, 90);
  const lowThresh = Math.round(clamp(p28, 22, 48));
  const highThresh = Math.round(clamp(p72, Math.max(lowThresh + 14, 55), 82));
  const peakThresh = Math.round(clamp(p90, Math.max(highThresh + 8, 76), 95));

  const energyCurve: EnergyPoint[] = times.map((t, i) => {
    const energy = normalizedEnergies[i];
    let level: EnergyLevel = "Moderate";
    if (energy >= peakThresh) level = "Peak";
    else if (energy >= highThresh) level = "High";
    else if (energy <= lowThresh) level = "Low";

    return {
      time: t,
      rms: Math.round(rawRms[i] * 10000) / 10000,
      energy,
      db: Math.round(rmsToDb(rawRms[i]) * 10) / 10,
      level,
      spectralCentroid: Math.round(
        clamp((rawCentroids[i] / maxCentroid) * 100, 0, 100),
      ),
      lowBand: Math.round(clamp(rawLow[i] / maxBand, 0, 1) * 100) / 100,
      midBand: Math.round(clamp(rawMid[i] / maxBand, 0, 1) * 100) / 100,
      highBand: Math.round(clamp(rawHigh[i] / maxBand, 0, 1) * 100) / 100,
    };
  });

  const avgEnergy = Math.round(mean(normalizedEnergies));
  const peakEnergy = Math.max(...normalizedEnergies, 0);
  const avgRms = mean(rawRms);
  const peakDb = rmsToDb(maxRms);
  const quietDb = rmsToDb(Math.max(percentile(rawRms, 10), 1e-6));
  const dynamicRangeDb = Math.round(clamp(peakDb - quietDb, 0, 60) * 10) / 10;
  const loudnessDb = Math.round(rmsToDb(avgRms) * 10) / 10;

  const highCount = energyCurve.filter(
    (p) => p.level === "High" || p.level === "Peak",
  ).length;
  const lowCount = energyCurve.filter((p) => p.level === "Low").length;
  const highEnergyPercent = Math.round((highCount / energyCurve.length) * 100);
  const lowEnergyPercent = Math.round((lowCount / energyCurve.length) * 100);

  const avgBrightness = Math.round(
    mean(energyCurve.map((p) => p.spectralCentroid)),
  );

  // Overall 3-band spectral energy share
  const sumLow = rawLow.reduce((a, b) => a + b, 0);
  const sumMid = rawMid.reduce((a, b) => a + b, 0);
  const sumHigh = rawHigh.reduce((a, b) => a + b, 0);
  const sumBands = Math.max(sumLow + sumMid + sumHigh, 1e-6);
  const lowPct = Math.round((sumLow / sumBands) * 100);
  const midPct = Math.round((sumMid / sumBands) * 100);
  const highPct = Math.max(0, 100 - lowPct - midPct);

  return {
    energyCurve,
    energyThresholds: {
      low: lowThresh,
      high: highThresh,
      peak: peakThresh,
    },
    averageEnergy: avgEnergy,
    peakEnergy,
    dynamicRangeDb,
    loudnessDb,
    highEnergyPercent,
    lowEnergyPercent,
    brightness: avgBrightness,
    frequencyBalance: {
      low: lowPct,
      mid: midPct,
      high: highPct,
    },
    frameFeatures: {
      times,
      rms: rawRms,
      spectralCentroid: rawCentroids,
      lowBand: rawLow,
      midBand: rawMid,
      highBand: rawHigh,
      chroma: chromaFrames,
    },
  };
}

function smoothArray(values: number[], radius: number): number[] {
  const n = values.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let weight = 0;
    for (let r = -radius; r <= radius; r++) {
      const idx = i + r;
      if (idx >= 0 && idx < n) {
        const w = radius + 1 - Math.abs(r);
        sum += values[idx] * w;
        weight += w;
      }
    }
    out[i] = sum / Math.max(1, weight);
  }
  return out;
}
