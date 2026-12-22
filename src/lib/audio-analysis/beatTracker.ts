import type { BeatInfo, RhythmPattern } from "./types";
import type { OnsetEnvelope } from "./bpmDetector";
import { clamp, mean, stdDev } from "./utils";

export interface BeatTrackingResult {
  beats: BeatInfo[];
  rhythm: RhythmPattern;
}

/**
 * Dynamic-programming beat tracker (Ellis 2007 inspired) over the onset envelope.
 * Finds globally optimal beat positions aligned with rhythmic transients and target BPM.
 */
export function trackBeats(
  onsetEnvelope: OnsetEnvelope,
  bpm: number,
  duration: number,
): BeatTrackingResult {
  const { values, lowValues, frameDuration, envRate } = onsetEnvelope;
  const n = values.length;

  if (n < 16 || bpm <= 0 || duration < 1) {
    return {
      beats: [],
      rhythm: {
        stepsPerBar: 16,
        timeSignature: "4/4",
        stepEnergies: new Array(16).fill(0),
        syncopationIndex: 0,
        density: 0,
        styleHint: "Insufficient rhythmic data",
        beatRegularity: 0,
      },
    };
  }

  // Emphasize low-end transients slightly for strong beat anchoring
  const onset = new Float32Array(n);
  let maxOnset = 0;
  for (let i = 0; i < n; i++) {
    const v = values[i] * 0.6 + lowValues[i] * 0.4;
    onset[i] = v;
    if (v > maxOnset) maxOnset = v;
  }

  const periodFrames = (60 / bpm) * envRate;
  const minStep = Math.max(4, Math.floor(periodFrames * 0.65));
  const maxStep = Math.min(n - 1, Math.ceil(periodFrames * 1.45));

  // Penalty controls tempo elasticity vs transient snapping
  const alpha = 1.65;
  const score = new Float32Array(n);
  const backPtr = new Int32Array(n).fill(-1);

  for (let t = 0; t < n; t++) {
    const localScore = onset[t];
    let bestPrevScore = -Infinity;
    let bestPrevIdx = -1;

    const pStart = Math.max(0, t - maxStep);
    const pEnd = t - minStep;

    if (pEnd >= 0) {
      for (let p = pStart; p <= pEnd; p++) {
        const dt = t - p;
        const ratio = dt / periodFrames;
        const logErr = Math.log2(ratio);
        const penalty = -alpha * logErr * logErr;
        const candidate = score[p] + penalty;
        if (candidate > bestPrevScore) {
          bestPrevScore = candidate;
          bestPrevIdx = p;
        }
      }
      score[t] = localScore + Math.max(0, bestPrevScore);
      backPtr[t] = bestPrevIdx;
    } else {
      score[t] = localScore;
    }
  }

  // Pick the best ending frame in the last beat period * 2.5
  let endFrame = n - 1;
  const searchStart = Math.max(0, n - Math.round(periodFrames * 2.5));
  let bestEndScore = -Infinity;
  for (let t = searchStart; t < n; t++) {
    if (score[t] > bestEndScore) {
      bestEndScore = score[t];
      endFrame = t;
    }
  }

  // Backtrack beat frames
  const beatFrames: number[] = [];
  let cursor = endFrame;
  while (cursor >= 0) {
    beatFrames.push(cursor);
    cursor = backPtr[cursor];
  }
  beatFrames.reverse();

  // Remove spurious silence beats at extreme edges if they have almost zero onset
  // while keeping evenly spaced beats inside the track
  const avgOnset = mean(onset);
  const beatTimesRaw = beatFrames.map((f) => ({
    frame: f,
    time: clamp(f * frameDuration, 0, duration),
    strength: maxOnset > 1e-6 ? clamp(onset[f] / maxOnset, 0, 1) : 0,
  }));

  // Refine beat strength using a ±1 frame window max so tiny 11ms jitter reads accurately
  for (const b of beatTimesRaw) {
    let peak = onset[b.frame] ?? 0;
    if (b.frame > 0) peak = Math.max(peak, onset[b.frame - 1]);
    if (b.frame + 1 < n) peak = Math.max(peak, onset[b.frame + 1]);
    b.strength = maxOnset > 1e-6 ? clamp(peak / maxOnset, 0, 1) : 0;
  }

  // Trim leading/trailing near-silent beats only when onset is virtually zero
  let startIdx = 0;
  while (
    startIdx < beatTimesRaw.length - 4 &&
    onset[beatTimesRaw[startIdx].frame] < avgOnset * 0.12
  ) {
    startIdx++;
  }
  let endIdx = beatTimesRaw.length - 1;
  while (
    endIdx > startIdx + 3 &&
    onset[beatTimesRaw[endIdx].frame] < avgOnset * 0.12
  ) {
    endIdx--;
  }

  const trimmed = beatTimesRaw.slice(startIdx, endIdx + 1);
  if (trimmed.length === 0) {
    return {
      beats: [],
      rhythm: {
        stepsPerBar: 16,
        timeSignature: "4/4",
        stepEnergies: new Array(16).fill(0),
        syncopationIndex: 0,
        density: 0,
        styleHint: "Ambient / Free-Time",
        beatRegularity: 0,
      },
    };
  }

  // Estimate time signature (4/4 vs 3/4) by checking beat-strength periodicity
  const beatStrengths = trimmed.map((b) => b.strength);
  const meterScore4 = periodicStrengthScore(beatStrengths, 4);
  const meterScore3 = periodicStrengthScore(beatStrengths, 3);
  const timeSignature: "4/4" | "3/4" =
    meterScore3 > meterScore4 * 1.18 ? "3/4" : "4/4";
  const beatsPerBar = timeSignature === "4/4" ? 4 : 3;

  // Estimate downbeat phase offset (which beat offset 0..beatsPerBar-1 has strongest average accent)
  let bestPhase = 0;
  let bestPhaseAvg = -1;
  for (let phase = 0; phase < beatsPerBar; phase++) {
    let sum = 0;
    let count = 0;
    for (let i = phase; i < beatStrengths.length; i += beatsPerBar) {
      sum += beatStrengths[i];
      count++;
    }
    const avg = count > 0 ? sum / count : 0;
    if (avg > bestPhaseAvg) {
      bestPhaseAvg = avg;
      bestPhase = phase;
    }
  }

  const beats: BeatInfo[] = trimmed.map((b, idx) => {
    const shifted = idx - bestPhase;
    const beatInBar =
      (((shifted % beatsPerBar) + beatsPerBar) % beatsPerBar) + 1;
    const bar = Math.max(1, Math.floor((idx - bestPhase) / beatsPerBar) + 1);
    return {
      index: idx + 1,
      time: Math.round(b.time * 1000) / 1000,
      strength: Math.round(b.strength * 1000) / 1000,
      bar,
      beatInBar,
      isDownbeat: beatInBar === 1,
    };
  });

  // Compute inter-beat interval regularity (consistency of beat spacing)
  const intervals: number[] = [];
  for (let i = 1; i < beats.length; i++) {
    intervals.push(beats[i].time - beats[i - 1].time);
  }
  const avgInterval = mean(intervals);
  const sdInterval = stdDev(intervals, avgInterval);
  const cv = avgInterval > 1e-6 ? sdInterval / avgInterval : 1;
  const beatRegularity = Math.round(clamp((1 - cv * 3.2) * 100, 10, 99));

  // Build real 16-step (4/4) or 12-step (3/4) bar groove signature
  const stepsPerBar = beatsPerBar * 4;
  const stepSums = new Float64Array(stepsPerBar);
  const stepCounts = new Uint32Array(stepsPerBar);

  for (let i = 0; i < beats.length - 1; i++) {
    const bStart = beats[i].time;
    const bEnd = beats[i + 1].time;
    const beatSpan = bEnd - bStart;
    if (beatSpan <= 0.15 || beatSpan > 1.8) continue;

    const baseStep = (beats[i].beatInBar - 1) * 4;
    for (let sub = 0; sub < 4; sub++) {
      const subTime = bStart + (beatSpan * sub) / 4;
      const frame = Math.round(subTime / frameDuration);
      if (frame >= 0 && frame < n) {
        // Take local max across ±1 frame
        let e = onset[frame];
        if (frame > 0) e = Math.max(e, onset[frame - 1]);
        if (frame + 1 < n) e = Math.max(e, onset[frame + 1]);
        const sIdx = baseStep + sub;
        stepSums[sIdx] += e;
        stepCounts[sIdx]++;
      }
    }
  }

  let maxStepEnergy = 0;
  const rawSteps = new Array<number>(stepsPerBar).fill(0);
  for (let s = 0; s < stepsPerBar; s++) {
    const val = stepCounts[s] > 0 ? stepSums[s] / stepCounts[s] : 0;
    rawSteps[s] = val;
    if (val > maxStepEnergy) maxStepEnergy = val;
  }

  const stepEnergies = rawSteps.map((v) =>
    maxStepEnergy > 1e-6 ? Math.round((v / maxStepEnergy) * 100) / 100 : 0,
  );

  // Syncopation index: ratio of off-beat 16th/8th energy to on-beat energy
  let onBeatSum = 0;
  let onBeatCount = 0;
  let offBeatSum = 0;
  let offBeatCount = 0;
  for (let s = 0; s < stepsPerBar; s++) {
    if (s % 4 === 0) {
      onBeatSum += stepEnergies[s];
      onBeatCount++;
    } else {
      offBeatSum += stepEnergies[s];
      offBeatCount++;
    }
  }
  const onBeatAvg = onBeatSum / Math.max(1, onBeatCount);
  const offBeatAvg = offBeatSum / Math.max(1, offBeatCount);
  const syncopationIndex =
    Math.round(clamp(offBeatAvg / Math.max(onBeatAvg, 0.08), 0, 1) * 100) / 100;

  const density =
    Math.round(
      (stepEnergies.filter((e) => e >= 0.42).length / stepsPerBar) * 100,
    ) / 100;

  const styleHint = classifyRhythmStyle(
    stepEnergies,
    timeSignature,
    bpm,
    syncopationIndex,
    density,
  );

  return {
    beats,
    rhythm: {
      stepsPerBar,
      timeSignature,
      stepEnergies,
      syncopationIndex,
      density,
      styleHint,
      beatRegularity,
    },
  };
}

function periodicStrengthScore(strengths: number[], period: number): number {
  if (strengths.length < period * 3) return 0;
  let best = 0;
  for (let phase = 0; phase < period; phase++) {
    let phaseSum = 0;
    let phaseCount = 0;
    let otherSum = 0;
    let otherCount = 0;
    for (let i = 0; i < strengths.length; i++) {
      if (i % period === phase) {
        phaseSum += strengths[i];
        phaseCount++;
      } else {
        otherSum += strengths[i];
        otherCount++;
      }
    }
    const diff =
      phaseSum / Math.max(1, phaseCount) - otherSum / Math.max(1, otherCount);
    if (diff > best) best = diff;
  }
  return best;
}

function classifyRhythmStyle(
  steps: number[],
  timeSig: "4/4" | "3/4",
  bpm: number,
  syncopation: number,
  density: number,
): string {
  if (timeSig === "3/4") return "Waltz / Triple Feel";
  const quarters = [steps[0] ?? 0, steps[4] ?? 0, steps[8] ?? 0, steps[12] ?? 0];
  const minQuarter = Math.min(...quarters);
  const backbeat = ((steps[4] ?? 0) + (steps[12] ?? 0)) / 2;
  const offEighths =
    ((steps[2] ?? 0) + (steps[6] ?? 0) + (steps[10] ?? 0) + (steps[14] ?? 0)) /
    4;

  if (minQuarter >= 0.65 && syncopation < 0.72) {
    return "Four-on-the-Floor Drive";
  }
  if (syncopation >= 0.68 || offEighths >= 0.58) {
    return "Syncopated / Groovy";
  }
  if (backbeat >= 0.7 && bpm < 105) {
    return "Laid-Back Backbeat";
  }
  if (backbeat >= 0.72 && density >= 0.35) {
    return "Steady Backbeat";
  }
  if (density < 0.28) {
    return "Sparse / Atmospheric";
  }
  return "Balanced Rhythmic Pulse";
}
