"use client";

import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";

const CONCEPTS = [
  {
    title: "BPM & Tempo",
    accent: "text-purple-300",
    body: "Beats Per Minute (BPM) measures how fast a song's pulse moves. BeatSense computes a spectral-flux onset envelope and uses autocorrelation with a perceptual tempo prior to lock onto the dominant pulse. Confidence reflects how clear that pulse is compared to surrounding noise.",
  },
  {
    title: "Beats & Rhythm",
    accent: "text-emerald-300",
    body: "Individual beats are tracked using dynamic programming that balances steady tempo spacing with real transient peaks (like kicks and snares). BeatSense also averages onset energy across bars to reveal your track's 16-step groove signature and syncopation level.",
  },
  {
    title: "Musical Energy (RMS)",
    accent: "text-sky-300",
    body: "Energy measures acoustic intensity over short time windows using Root Mean Square (RMS) amplitude. High-energy moments typically correspond to choruses, drops, or dense instrumentation, while low-energy dips reveal intros, breakdowns, and outros.",
  },
  {
    title: "Estimated Song Structure",
    accent: "text-amber-300",
    body: "BeatSense builds a self-similarity matrix comparing RMS, frequency bands, brightness (Meyda spectral centroid), and chroma across time blocks. A checkerboard novelty filter detects structural shifts, then groups repeating segments. Because audio alone cannot read lyrics, all section names are clearly labeled as estimates.",
  },
];

export function MusicGuidePanel() {
  const [open, setOpen] = useState(false);

  return (
    <section className="glass-card overflow-hidden rounded-3xl">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-white/[0.025] sm:px-6"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300">
            <BookOpen className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              How BeatSense Analyzes Your Music
            </h3>
            <p className="text-xs text-zinc-400">
              Plain-English guide to BPM, beats, energy, and estimated song structure.
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400" />
        )}
      </button>

      {open && (
        <div className="grid gap-4 border-t border-white/[0.07] p-5 sm:grid-cols-2 sm:p-6">
          {CONCEPTS.map((c) => (
            <div
              key={c.title}
              className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4"
            >
              <h4 className={`text-sm font-semibold ${c.accent}`}>{c.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {c.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
