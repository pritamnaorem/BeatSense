import type { FrameFeatures } from "./energyAnalyzer";
import type { SectionLabel, SongSection } from "./types";
import { clamp, cosineSimilarity, formatTime, mean, stdDev } from "./utils";

/**
 * Estimate song structure using self-similarity & checkerboard novelty over
 * multi-feature audio vectors (RMS, low/mid/high energy, spectral centroid, chroma).
 *
 * IMPORTANT: All returned labels are algorithmic estimates based purely on
 * acoustic features, energy changes, and structural repetition — not lyrics
 * or guaranteed semantic classifications.
 */
export function detectSongStructure(
  frameFeatures: FrameFeatures,
  duration: number,
  energyThresholds: { low: number; high: number; peak: number },
  energyCurveTimes: number[],
  energyCurveValues: number[],
): SongSection[] {
  const nFrames = frameFeatures.times.length;
  if (nFrames < 6 || duration < 4) {
    return [
      {
        id: "section-0",
        label: "Instrumental",
        start: 0,
        end: Math.round(duration * 100) / 100,
        duration: Math.round(duration * 100) / 100,
        avgEnergy: Math.round(mean(energyCurveValues)),
        peakEnergy: Math.max(...energyCurveValues, 0),
        brightness: 50,
        repetitionScore: 0,
        reason: "Clip is too short for multi-section segmentation.",
        clusterId: 0,
      },
    ];
  }

  // Group frames into uniform analysis blocks (~2-4 seconds each depending on song length)
  const blockSec = clamp(duration / 42, 1.5, 4.5);
  const blockCount = Math.max(4, Math.floor(duration / blockSec));
  const blockDuration = duration / blockCount;

  // Build normalized feature vectors per block: [low, mid, high, rms, centroid, ...chroma(12)]
  const rawLow: number[] = [];
  const rawMid: number[] = [];
  const rawHigh: number[] = [];
  const rawRms: number[] = [];
  const rawCent: number[] = [];
  const rawChroma: number[][] = [];

  for (let b = 0; b < blockCount; b++) {
    const t0 = b * blockDuration;
    const t1 = (b + 1) * blockDuration;
    const idxs: number[] = [];
    for (let i = 0; i < nFrames; i++) {
      const t = frameFeatures.times[i];
      if (t >= t0 && (t < t1 || b === blockCount - 1)) idxs.push(i);
    }
    if (idxs.length === 0) {
      const nearest = clamp(
        Math.round((t0 / duration) * (nFrames - 1)),
        0,
        nFrames - 1,
      );
      idxs.push(nearest);
    }

    rawLow.push(mean(idxs.map((i) => frameFeatures.lowBand[i] ?? 0)));
    rawMid.push(mean(idxs.map((i) => frameFeatures.midBand[i] ?? 0)));
    rawHigh.push(mean(idxs.map((i) => frameFeatures.highBand[i] ?? 0)));
    rawRms.push(mean(idxs.map((i) => frameFeatures.rms[i] ?? 0)));
    rawCent.push(mean(idxs.map((i) => frameFeatures.spectralCentroid[i] ?? 0)));

    const cAvg = new Array<number>(12).fill(0);
    for (const i of idxs) {
      const c = frameFeatures.chroma[i];
      if (!c) continue;
      for (let k = 0; k < 12; k++) cAvg[k] += c[k] ?? 0;
    }
    for (let k = 0; k < 12; k++) cAvg[k] /= idxs.length;
    rawChroma.push(cAvg);
  }

  // Standardize scalar features (z-score) so every dimension contributes fairly
  const zLow = zNormalize(rawLow);
  const zMid = zNormalize(rawMid);
  const zHigh = zNormalize(rawHigh);
  const zRms = zNormalize(rawRms);
  const zCent = zNormalize(rawCent);

  const vectors: number[][] = [];
  for (let b = 0; b < blockCount; b++) {
    // Normalize chroma vector to unit sum for harmonic similarity
    const c = rawChroma[b];
    const cNorm = Math.sqrt(c.reduce((s, v) => s + v * v, 0)) || 1;
    vectors.push([
      zLow[b] * 1.1,
      zMid[b] * 1.0,
      zHigh[b] * 0.9,
      zRms[b] * 1.45,
      zCent[b] * 0.95,
      ...c.map((v) => (v / cNorm) * 0.9),
    ]);
  }

  // Compute block-to-block self-similarity matrix (cosine similarity)
  const sim: number[][] = Array.from({ length: blockCount }, () =>
    new Array<number>(blockCount).fill(0),
  );
  for (let i = 0; i < blockCount; i++) {
    sim[i][i] = 1;
    for (let j = i + 1; j < blockCount; j++) {
      const s = cosineSimilarity(vectors[i], vectors[j]);
      sim[i][j] = s;
      sim[j][i] = s;
    }
  }

  // Checkerboard kernel novelty along the diagonal (Foote 2000)
  const halfK = clamp(Math.floor(blockCount / 10), 2, 4);
  const novelty = new Array<number>(blockCount).fill(0);
  for (let t = halfK; t < blockCount - halfK; t++) {
    let posSum = 0;
    let negSum = 0;
    for (let i = -halfK; i < halfK; i++) {
      for (let j = -halfK; j < halfK; j++) {
        const bi = t + i;
        const bj = t + j;
        if (bi < 0 || bi >= blockCount || bj < 0 || bj >= blockCount) continue;
        // Gaussian taper around kernel center
        const distSq = i * i + j * j;
        const w = Math.exp(-distSq / (2 * halfK * halfK * 0.55));
        const sameSide = (i < 0 && j < 0) || (i >= 0 && j >= 0);
        if (sameSide) posSum += w * sim[bi][bj];
        else negSum += w * sim[bi][bj];
      }
    }
    // Also add direct RMS energy jump emphasis
    const energyJump = Math.abs(zRms[t] - zRms[t - 1]) * 0.45;
    novelty[t] = Math.max(0, posSum - negSum) + energyJump;
  }

  // Pick prominent novelty peaks respecting minimum section duration
  const minSectionSec = clamp(duration * 0.065, 4.0, 14.0);
  const minGapBlocks = Math.max(2, Math.round(minSectionSec / blockDuration));
  const maxSections = clamp(Math.floor(duration / Math.max(minSectionSec, 8)), 3, 10);

  const meanNov = mean(novelty);
  const sdNov = stdDev(novelty, meanNov);
  const novThreshold = meanNov + sdNov * 0.35;

  const peaks: Array<{ idx: number; val: number }> = [];
  for (let t = 2; t < blockCount - 2; t++) {
    if (
      novelty[t] >= novelty[t - 1] &&
      novelty[t] >= novelty[t + 1] &&
      novelty[t] >= novThreshold
    ) {
      peaks.push({ idx: t, val: novelty[t] });
    }
  }
  peaks.sort((a, b) => b.val - a.val);

  const boundaries: number[] = [0];
  for (const p of peaks) {
    if (boundaries.length >= maxSections) break;
    const tooClose =
      boundaries.some((b) => Math.abs(b - p.idx) < minGapBlocks) ||
      blockCount - p.idx < minGapBlocks;
    if (!tooClose) boundaries.push(p.idx);
  }
  boundaries.sort((a, b) => a - b);
  boundaries.push(blockCount);

  // Build initial section descriptors
  interface DraftSection {
    start: number;
    end: number;
    duration: number;
    avgEnergy: number;
    peakEnergy: number;
    brightness: number;
    vector: number[];
    energySlope: number; // positive = rising, negative = falling
    clusterId: number;
    repetitionScore: number;
    similarIdx: number;
    label: SectionLabel;
    reason: string;
  }

  const maxCent = Math.max(...rawCent, 1);
  const drafts: DraftSection[] = [];
  for (let s = 0; s < boundaries.length - 1; s++) {
    const b0 = boundaries[s];
    const b1 = boundaries[s + 1];
    const start = b0 * blockDuration;
    const end = s === boundaries.length - 2 ? duration : b1 * blockDuration;

    // Average normalized energy curve inside this section
    const eVals: number[] = [];
    for (let i = 0; i < energyCurveTimes.length; i++) {
      const t = energyCurveTimes[i];
      if (t >= start && (t <= end || s === boundaries.length - 2)) {
        eVals.push(energyCurveValues[i]);
      }
    }
    const avgEnergy = eVals.length > 0 ? Math.round(mean(eVals)) : 50;
    const peakEnergy = eVals.length > 0 ? Math.round(Math.max(...eVals)) : avgEnergy;

    // Energy slope across the section (last third minus first third)
    let energySlope = 0;
    if (eVals.length >= 3) {
      const third = Math.max(1, Math.floor(eVals.length / 3));
      energySlope =
        mean(eVals.slice(eVals.length - third)) - mean(eVals.slice(0, third));
    }

    // Average feature vector & brightness
    const dim = vectors[0].length;
    const avgVec = new Array<number>(dim).fill(0);
    let centSum = 0;
    for (let b = b0; b < b1; b++) {
      centSum += rawCent[b];
      for (let d = 0; d < dim; d++) avgVec[d] += vectors[b][d];
    }
    const count = Math.max(1, b1 - b0);
    for (let d = 0; d < dim; d++) avgVec[d] /= count;

    drafts.push({
      start: Math.round(start * 100) / 100,
      end: Math.round(end * 100) / 100,
      duration: Math.round((end - start) * 100) / 100,
      avgEnergy,
      peakEnergy,
      brightness: Math.round(clamp((centSum / count / maxCent) * 100, 0, 100)),
      vector: avgVec,
      energySlope,
      clusterId: s,
      repetitionScore: 0,
      similarIdx: -1,
      label: "Verse",
      reason: "",
    });
  }

  // Pairwise similarity between sections to group repeating parts (e.g. Verse/Chorus)
  const numSec = drafts.length;
  const clusterIds = new Array<number>(numSec).fill(-1);
  let nextCluster = 0;
  const simThreshold = 0.52;

  for (let i = 0; i < numSec; i++) {
    let bestSim = -1;
    let bestJ = -1;
    for (let j = 0; j < numSec; j++) {
      if (i === j) continue;
      const s = cosineSimilarity(drafts[i].vector, drafts[j].vector);
      if (s > bestSim) {
        bestSim = s;
        bestJ = j;
      }
    }
    drafts[i].repetitionScore = Math.round(clamp((bestSim + 0.15) / 1.15, 0, 1) * 100) / 100;
    drafts[i].similarIdx = bestSim >= 0.42 ? bestJ : -1;
  }

  // Greedy clustering by feature similarity
  for (let i = 0; i < numSec; i++) {
    if (clusterIds[i] !== -1) continue;
    clusterIds[i] = nextCluster;
    for (let j = i + 1; j < numSec; j++) {
      if (clusterIds[j] !== -1) continue;
      const s = cosineSimilarity(drafts[i].vector, drafts[j].vector);
      if (s >= simThreshold) {
        clusterIds[j] = nextCluster;
      }
    }
    nextCluster++;
  }
  drafts.forEach((d, i) => {
    d.clusterId = clusterIds[i];
  });

  // Compute global track energy median & cluster stats
  const trackAvgEnergy = mean(drafts.map((d) => d.avgEnergy));
  const maxSectionEnergy = Math.max(...drafts.map((d) => d.avgEnergy), 1);

  const clusterEnergy = new Map<number, number>();
  const clusterCount = new Map<number, number>();
  for (const d of drafts) {
    clusterEnergy.set(
      d.clusterId,
      (clusterEnergy.get(d.clusterId) ?? 0) + d.avgEnergy,
    );
    clusterCount.set(d.clusterId, (clusterCount.get(d.clusterId) ?? 0) + 1);
  }

  // Identify chorus cluster: highest average energy (preferring repeating clusters if close)
  let chorusCluster = -1;
  let bestChorusScore = -Infinity;
  for (const [cid, sumE] of clusterEnergy.entries()) {
    const cnt = clusterCount.get(cid) ?? 1;
    const avgE = sumE / cnt;
    const repeatBonus = cnt >= 2 ? 12 : 0;
    const score = avgE + repeatBonus;
    if (score > bestChorusScore) {
      bestChorusScore = score;
      chorusCluster = cid;
    }
  }

  // Find index of the first chorus-like peak so we know whether a contrasting
  // section comes before the chorus (Verse/build) or after it (Bridge/breakdown)
  const firstChorusIdx = drafts.findIndex(
    (d) =>
      d.clusterId === chorusCluster ||
      d.avgEnergy >= Math.max(energyThresholds.high, maxSectionEnergy * 0.88),
  );

  // Heuristic section labeling (transparent & clearly framed as estimates)
  for (let i = 0; i < numSec; i++) {
    const d = drafts[i];
    const isFirst = i === 0;
    const isLast = i === numSec - 1;
    const similarTime =
      d.similarIdx >= 0 ? formatTime(drafts[d.similarIdx].start) : undefined;
    const repeats = (clusterCount.get(d.clusterId) ?? 1) >= 2;
    const afterFirstChorus = firstChorusIdx >= 0 && i > firstChorusIdx;

    if (
      isFirst &&
      numSec >= 3 &&
      (d.avgEnergy <= trackAvgEnergy * 0.92 || d.energySlope > 6)
    ) {
      d.label = "Intro";
      d.reason =
        d.energySlope > 6
          ? `Opening build-up (+${Math.round(d.energySlope)} energy rise)`
          : `Lower opening intensity (${d.avgEnergy}% vs ${Math.round(trackAvgEnergy)}% avg)`;
    } else if (
      isLast &&
      numSec >= 3 &&
      (d.avgEnergy <= trackAvgEnergy * 0.92 || d.energySlope < -6)
    ) {
      d.label = "Outro";
      d.reason =
        d.energySlope < -6
          ? `Closing fade/release (${Math.round(d.energySlope)} energy drop)`
          : `Lower closing intensity (${d.avgEnergy}% avg energy)`;
    } else if (
      d.clusterId === chorusCluster ||
      d.avgEnergy >= Math.max(energyThresholds.high, maxSectionEnergy * 0.88)
    ) {
      d.label = "Chorus";
      d.reason = similarTime
        ? `High intensity (${d.avgEnergy}%), echoes section at ${similarTime}`
        : `Peak intensity segment (${d.avgEnergy}% avg, ${d.peakEnergy}% peak)`;
    } else if (
      !repeats &&
      afterFirstChorus &&
      i < numSec - 1 &&
      numSec >= 4 &&
      d.repetitionScore < 0.72
    ) {
      // Unique contrasting section after the first chorus
      if (d.avgEnergy < trackAvgEnergy * 0.92 || d.brightness < 50) {
        d.label = "Bridge";
        d.reason = `Contrasting texture & lower intensity (${d.avgEnergy}% avg) after main peak`;
      } else {
        d.label = "Instrumental";
        d.reason = `Distinct spectral character with steady energy (${d.avgEnergy}% avg)`;
      }
    } else if (d.avgEnergy <= energyThresholds.low && afterFirstChorus && !repeats) {
      d.label = "Bridge";
      d.reason = `Low-energy breakdown (${d.avgEnergy}% avg) creating dynamic contrast`;
    } else if (
      !repeats &&
      d.brightness > 72 &&
      d.avgEnergy >= trackAvgEnergy * 0.92
    ) {
      d.label = "Instrumental";
      d.reason = `Bright, contrasting texture (${d.brightness}% brightness, ${d.avgEnergy}% energy)`;
    } else {
      d.label = "Verse";
      d.reason = similarTime
        ? `Moderate intensity (${d.avgEnergy}%), similar profile to ${similarTime}`
        : `Steady narrative intensity (${d.avgEnergy}% avg energy)`;
    }
  }

  return drafts.map((d, i) => ({
    id: `section-${i}`,
    label: d.label,
    start: d.start,
    end: d.end,
    duration: d.duration,
    avgEnergy: d.avgEnergy,
    peakEnergy: d.peakEnergy,
    brightness: d.brightness,
    repetitionScore: d.repetitionScore,
    similarTo:
      d.similarIdx >= 0 ? formatTime(drafts[d.similarIdx].start) : undefined,
    reason: d.reason,
    clusterId: d.clusterId,
  }));
}

function zNormalize(values: number[]): number[] {
  const m = mean(values);
  const sd = stdDev(values, m);
  if (sd < 1e-6) return values.map(() => 0);
  return values.map((v) => (v - m) / sd);
}
