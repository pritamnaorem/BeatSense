import type { TempoCategory } from "./types";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTime(seconds: number, includeTenths = false): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const base = `${mins}:${secs.toString().padStart(2, "0")}`;
  if (!includeTenths) return base;
  const tenths = Math.floor((seconds % 1) * 10);
  return `${base}.${tenths}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value < 10 && idx > 0 ? value.toFixed(1) : Math.round(value)} ${units[idx]}`;
}

export function getTempoCategory(bpm: number): TempoCategory {
  if (bpm < 70) return "Very Slow";
  if (bpm < 96) return "Slow";
  if (bpm < 125) return "Moderate";
  if (bpm < 156) return "Fast";
  return "Very Fast";
}

export function mean(values: ArrayLike<number>): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

export function stdDev(values: ArrayLike<number>, avg?: number): number {
  if (values.length === 0) return 0;
  const m = avg ?? mean(values);
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / values.length);
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = clamp((p / 100) * (sorted.length - 1), 0, sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 1e-12 ? clamp(dot / denom, -1, 1) : 0;
}

export function rmsToDb(rms: number): number {
  if (rms <= 1e-6) return -60;
  return clamp(20 * Math.log10(rms), -60, 0);
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Downmix multi-channel audio data into a single mono Float32Array.
 */
export function downmixToMono(channels: Float32Array[]): Float32Array {
  const count = channels.length;
  if (count === 0) return new Float32Array(0);
  if (count === 1) return channels[0];
  const length = channels[0].length;
  const mono = new Float32Array(length);
  const scale = 1 / count;
  for (let c = 0; c < count; c++) {
    const ch = channels[c];
    for (let i = 0; i < length; i++) {
      mono[i] += ch[i] * scale;
    }
  }
  return mono;
}

/**
 * Simple averaging resampler to target sample rate for fast, reliable DSP.
 */
export function downsampleLinear(
  input: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (toRate >= fromRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLength = Math.floor(input.length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    const span = Math.max(1, end - start);
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / span;
  }
  return out;
}

/**
 * In-place iterative Cooley-Tukey radix-2 FFT.
 * `real` and `imag` lengths must be a power of 2.
 */
export function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  // Bit reversal
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  // Butterfly stages
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    const wRealStep = Math.cos(angleStep);
    const wImagStep = Math.sin(angleStep);
    for (let start = 0; start < n; start += size) {
      let wReal = 1;
      let wImag = 0;
      for (let k = 0; k < half; k++) {
        const even = start + k;
        const odd = even + half;
        const tReal = wReal * real[odd] - wImag * imag[odd];
        const tImag = wReal * imag[odd] + wImag * real[odd];
        real[odd] = real[even] - tReal;
        imag[odd] = imag[even] - tImag;
        real[even] += tReal;
        imag[even] += tImag;
        const nextWReal = wReal * wRealStep - wImag * wImagStep;
        wImag = wReal * wImagStep + wImag * wRealStep;
        wReal = nextWReal;
      }
    }
  }
}

export function createHannWindow(size: number): Float32Array {
  const win = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)));
  }
  return win;
}

/**
 * Generates clean downsampled peaks (0..1) for custom mini-timeline rendering.
 */
export function computeWaveformPeaks(
  samples: Float32Array,
  bins = 320,
): number[] {
  if (samples.length === 0 || bins <= 0) return [];
  const step = samples.length / bins;
  const peaks: number[] = new Array(bins).fill(0);
  let maxPeak = 0;

  for (let i = 0; i < bins; i++) {
    const start = Math.floor(i * step);
    const end = Math.min(samples.length, Math.floor((i + 1) * step));
    let localMax = 0;
    let sumSq = 0;
    const count = Math.max(1, end - start);
    // Stride if bin is very large to stay super fast
    const stride = count > 2000 ? Math.floor(count / 1000) : 1;
    let sampled = 0;
    for (let j = start; j < end; j += stride) {
      const v = Math.abs(samples[j]);
      if (v > localMax) localMax = v;
      sumSq += samples[j] * samples[j];
      sampled++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, sampled));
    // Blend peak & RMS for visually musical waveform silhouette
    const blended = localMax * 0.55 + rms * 0.45;
    peaks[i] = blended;
    if (blended > maxPeak) maxPeak = blended;
  }

  if (maxPeak > 1e-6) {
    for (let i = 0; i < bins; i++) {
      peaks[i] = clamp(peaks[i] / maxPeak, 0, 1);
    }
  }
  return peaks;
}
