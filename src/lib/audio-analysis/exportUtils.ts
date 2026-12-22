import type { AnalysisResult } from "./types";
import { formatBytes, formatTime } from "./utils";

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeBaseName(filename: string): string {
  return filename
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48) || "beatsense_track";
}

export function exportAnalysisJson(result: AnalysisResult): void {
  const base = safeBaseName(result.meta.name);
  triggerDownload(
    JSON.stringify(result, null, 2),
    `${base}_beatsense_report.json`,
    "application/json",
  );
}

export function exportAnalysisMarkdown(result: AnalysisResult): void {
  const base = safeBaseName(result.meta.name);
  const lines: string[] = [
    `# BeatSense Music Intelligence Report`,
    ``,
    `**Track:** ${result.meta.name}`,
    `**Analyzed:** ${new Date(result.analyzedAt).toLocaleString()}`,
    `**Processing Time:** ${result.processingTimeMs} ms (100% local in-browser DSP)`,
    ``,
    `## File Information`,
    `- **Duration:** ${formatTime(result.meta.duration, true)} (${result.meta.duration.toFixed(2)}s)`,
    `- **File Size:** ${formatBytes(result.meta.size)}`,
    `- **Sample Rate:** ${result.meta.sampleRate} Hz`,
    `- **Channels:** ${result.meta.channels}`,
    ``,
    `## Tempo & Rhythm`,
    `- **Estimated BPM:** ${result.bpm.toFixed(1)} BPM (${result.tempoCategory})`,
    `- **Tempo Confidence:** ${result.tempoConfidence}%`,
    `- **Detected Beats:** ${result.beatCount}`,
    `- **Estimated Time Signature:** ${result.rhythm.timeSignature}`,
    `- **Beat Regularity:** ${result.rhythm.beatRegularity}%`,
    `- **Rhythmic Style (est.):** ${result.rhythm.styleHint}`,
    `- **Syncopation Index:** ${(result.rhythm.syncopationIndex * 100).toFixed(0)}%`,
    ``,
    `## Energy & Spectral Profile`,
    `- **Average Energy:** ${result.summary.averageEnergy}/100`,
    `- **Peak Energy:** ${result.summary.peakEnergy}/100`,
    `- **Dynamic Range:** ${result.summary.dynamicRangeDb} dB`,
    `- **Average Loudness:** ${result.summary.loudnessDb} dBFS`,
    `- **High/Peak Energy Share:** ${result.summary.highEnergyPercent}%`,
    `- **Low Energy Share:** ${result.summary.lowEnergyPercent}%`,
    `- **Spectral Brightness:** ${result.summary.brightness}/100`,
    `- **Frequency Balance:** Low ${result.summary.frequencyBalance.low}% / Mid ${result.summary.frequencyBalance.mid}% / High ${result.summary.frequencyBalance.high}%`,
    ``,
    `## Estimated Song Structure`,
    `> *Note: Section labels are algorithmic estimates based on energy, spectral features, and repetition — not guaranteed lyrical or semantic classifications.*`,
    ``,
    `| # | Section (Est.) | Time Range | Duration | Avg Energy | Basis |`,
    `|---|----------------|------------|----------|------------|-------|`,
    ...result.sections.map(
      (s, i) =>
        `| ${i + 1} | ${s.label} | ${formatTime(s.start)} – ${formatTime(s.end)} | ${s.duration.toFixed(1)}s | ${s.avgEnergy}% | ${s.reason} |`,
    ),
    ``,
    `## First 40 Detected Beats`,
    `| Beat | Time (s) | Formatted | Bar.Beat | Strength |`,
    `|------|----------|-----------|----------|----------|`,
    ...result.beats
      .slice(0, 40)
      .map(
        (b) =>
          `| ${b.index} | ${b.time.toFixed(3)} | ${formatTime(b.time, true)} | ${b.bar}.${b.beatInBar} | ${(b.strength * 100).toFixed(0)}% |`,
      ),
    ...(result.beats.length > 40
      ? [``, `*...and ${result.beats.length - 40} more beats (export CSV for full list).*`]
      : []),
    ``,
  ];

  triggerDownload(
    lines.join("\n"),
    `${base}_beatsense_report.md`,
    "text/markdown;charset=utf-8",
  );
}

export function exportBeatsCsv(result: AnalysisResult): void {
  const base = safeBaseName(result.meta.name);
  const header = "beat_index,time_seconds,time_formatted,bar,beat_in_bar,is_downbeat,strength";
  const rows = result.beats.map(
    (b) =>
      `${b.index},${b.time.toFixed(3)},${formatTime(b.time, true)},${b.bar},${b.beatInBar},${b.isDownbeat},${b.strength.toFixed(3)}`,
  );
  triggerDownload(
    [header, ...rows].join("\n"),
    `${base}_beat_timestamps.csv`,
    "text/csv;charset=utf-8",
  );
}

export function exportBeatsAudacityLabels(result: AnalysisResult): void {
  const base = safeBaseName(result.meta.name);
  const rows = result.beats.map(
    (b) =>
      `${b.time.toFixed(4)}\t${b.time.toFixed(4)}\t${b.bar}.${b.beatInBar}${b.isDownbeat ? " [DOWNBEAT]" : ""}`,
  );
  triggerDownload(
    rows.join("\n"),
    `${base}_beat_labels.txt`,
    "text/plain;charset=utf-8",
  );
}
