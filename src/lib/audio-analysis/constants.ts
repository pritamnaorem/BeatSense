import type { EnergyLevel, SectionLabel, TempoCategory } from "./types";

export const SECTION_STYLES: Record<
  SectionLabel,
  {
    color: string;
    bg: string;
    bgSoft: string;
    border: string;
    text: string;
    glow: string;
    shortLabel: string;
    description: string;
  }
> = {
  Intro: {
    color: "#38bdf8",
    bg: "bg-sky-500/25",
    bgSoft: "bg-sky-500/10",
    border: "border-sky-400/50",
    text: "text-sky-300",
    glow: "shadow-[0_0_20px_rgba(56,189,248,0.28)]",
    shortLabel: "INT",
    description: "Opening segment that introduces mood, texture, or pulse.",
  },
  Verse: {
    color: "#a855f7",
    bg: "bg-purple-500/25",
    bgSoft: "bg-purple-500/10",
    border: "border-purple-400/50",
    text: "text-purple-300",
    glow: "shadow-[0_0_20px_rgba(168,85,247,0.28)]",
    shortLabel: "VRS",
    description: "Moderate, steady-energy repeating section.",
  },
  Chorus: {
    color: "#22c55e",
    bg: "bg-emerald-500/25",
    bgSoft: "bg-emerald-500/10",
    border: "border-emerald-400/55",
    text: "text-emerald-300",
    glow: "shadow-[0_0_24px_rgba(34,197,94,0.32)]",
    shortLabel: "CHR",
    description: "High-energy peak section, typically repeating across the track.",
  },
  Bridge: {
    color: "#f59e0b",
    bg: "bg-amber-500/25",
    bgSoft: "bg-amber-500/10",
    border: "border-amber-400/50",
    text: "text-amber-300",
    glow: "shadow-[0_0_20px_rgba(245,158,11,0.25)]",
    shortLabel: "BRG",
    description: "Contrasting transition or breakdown offering dynamic relief.",
  },
  Instrumental: {
    color: "#ec4899",
    bg: "bg-pink-500/25",
    bgSoft: "bg-pink-500/10",
    border: "border-pink-400/50",
    text: "text-pink-300",
    glow: "shadow-[0_0_20px_rgba(236,72,153,0.25)]",
    shortLabel: "INS",
    description: "Distinct spectral/textural passage that differs from main hooks.",
  },
  Outro: {
    color: "#6366f1",
    bg: "bg-indigo-500/25",
    bgSoft: "bg-indigo-500/10",
    border: "border-indigo-400/50",
    text: "text-indigo-300",
    glow: "shadow-[0_0_20px_rgba(99,102,241,0.25)]",
    shortLabel: "OUT",
    description: "Closing release or fade-out bringing the song to rest.",
  },
};

export const TEMPO_STYLES: Record<
  TempoCategory,
  { color: string; bg: string; border: string; range: string; feel: string }
> = {
  "Very Slow": {
    color: "text-indigo-300",
    bg: "bg-indigo-500/15",
    border: "border-indigo-400/35",
    range: "< 70 BPM",
    feel: "Ambient, ballad, or cinematic feel",
  },
  Slow: {
    color: "text-sky-300",
    bg: "bg-sky-500/15",
    border: "border-sky-400/35",
    range: "70 – 95 BPM",
    feel: "Chill, lo-fi, R&B, or boom-bap groove",
  },
  Moderate: {
    color: "text-purple-300",
    bg: "bg-purple-500/15",
    border: "border-purple-400/35",
    range: "96 – 124 BPM",
    feel: "Pop, indie, house, and upbeat walking pace",
  },
  Fast: {
    color: "text-emerald-300",
    bg: "bg-emerald-500/15",
    border: "border-emerald-400/35",
    range: "125 – 155 BPM",
    feel: "Dance, EDM, rock, and energetic hip-hop",
  },
  "Very Fast": {
    color: "text-rose-300",
    bg: "bg-rose-500/15",
    border: "border-rose-400/35",
    range: "156+ BPM",
    feel: "Drum & bass, punk, trance, or double-time sprint",
  },
};

export const ENERGY_LEVEL_COLORS: Record<EnergyLevel, string> = {
  Low: "#38bdf8",
  Moderate: "#a855f7",
  High: "#22c55e",
  Peak: "#f59e0b",
};
