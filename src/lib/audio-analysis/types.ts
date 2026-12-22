export type TempoCategory =
  | "Very Slow"
  | "Slow"
  | "Moderate"
  | "Fast"
  | "Very Fast";

export type SectionLabel =
  | "Intro"
  | "Verse"
  | "Chorus"
  | "Bridge"
  | "Instrumental"
  | "Outro";

export type EnergyLevel = "Low" | "Moderate" | "High" | "Peak";

export interface AudioFileMeta {
  name: string;
  size: number;
  type: string;
  duration: number;
  sampleRate: number;
  channels: number;
  isDemo?: boolean;
}

export interface BeatInfo {
  index: number;
  time: number; // seconds
  strength: number; // normalized 0..1
  bar: number; // 1-indexed bar number
  beatInBar: number; // 1..timeSignature
  isDownbeat: boolean;
}

export interface RhythmPattern {
  stepsPerBar: number; // 16 for 4/4, 12 for 3/4
  timeSignature: "4/4" | "3/4";
  stepEnergies: number[]; // normalized 0..1 average onset energy at each subdivision
  syncopationIndex: number; // 0..1 (higher = more off-beat accents)
  density: number; // 0..1 (proportion of strong steps)
  styleHint: string; // e.g. "Four-on-the-Floor Drive" (labeled as estimate)
  beatRegularity: number; // 0..100% consistency of inter-beat intervals
}

export interface EnergyPoint {
  time: number; // seconds
  rms: number; // raw RMS 0..1
  energy: number; // normalized 0..100
  db: number; // approximate dBFS
  level: EnergyLevel;
  spectralCentroid: number; // normalized 0..100 brightness
  lowBand: number; // normalized 0..1
  midBand: number; // normalized 0..1
  highBand: number; // normalized 0..1
}

export interface SongSection {
  id: string;
  label: SectionLabel;
  start: number; // seconds
  end: number; // seconds
  duration: number; // seconds
  avgEnergy: number; // 0..100
  peakEnergy: number; // 0..100
  brightness: number; // 0..100
  repetitionScore: number; // 0..1 similarity to another section
  similarTo?: string; // formatted timestamp of most similar section
  reason: string; // transparent explanation of why this label was chosen
  clusterId: number;
}

export interface FrequencyBalance {
  low: number; // % share (0..100)
  mid: number; // % share (0..100)
  high: number; // % share (0..100)
}

export interface AnalysisSummary {
  averageEnergy: number; // 0..100
  peakEnergy: number; // 0..100
  dynamicRangeDb: number;
  loudnessDb: number;
  highEnergyPercent: number; // % of track classified High/Peak
  lowEnergyPercent: number; // % of track classified Low
  brightness: number; // avg normalized spectral centroid 0..100
  frequencyBalance: FrequencyBalance;
  onsetDensityPerSec: number;
}

export interface BpmCandidate {
  bpm: number;
  score: number; // normalized 0..1
}

export interface AnalysisResult {
  meta: AudioFileMeta;
  bpm: number; // rounded to 1 decimal
  bpmRounded: number; // integer display
  tempoCategory: TempoCategory;
  tempoConfidence: number; // 0..100
  bpmCandidates: BpmCandidate[];
  beats: BeatInfo[];
  beatCount: number;
  rhythm: RhythmPattern;
  energyCurve: EnergyPoint[];
  energyThresholds: {
    low: number;
    high: number;
    peak: number;
  };
  sections: SongSection[];
  summary: AnalysisSummary;
  waveformPeaks: number[]; // normalized 0..1 mono peaks (~320 bins for mini-timeline & canvas)
  analyzedAt: string;
  processingTimeMs: number;
  warnings: string[];
}

export type AnalysisStage =
  | "idle"
  | "decoding"
  | "extracting"
  | "bpm"
  | "beats"
  | "energy"
  | "structure"
  | "finalizing"
  | "complete"
  | "error";

export interface AnalysisProgress {
  stage: AnalysisStage;
  percent: number; // 0..100
  message: string;
}
