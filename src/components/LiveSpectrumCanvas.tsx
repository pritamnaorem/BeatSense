"use client";

import React, { useEffect, useRef } from "react";

interface LiveSpectrumCanvasProps {
  analyserNode: AnalyserNode | null;
  isPlaying: boolean;
  beatPulseId: number;
  isDownbeat?: boolean;
  height?: number;
}

/**
 * Live Web Audio API FFT frequency visualizer powered directly by the
 * real AnalyserNode attached to the playing track.
 */
export function LiveSpectrumCanvas({
  analyserNode,
  isPlaying,
  beatPulseId,
  isDownbeat = false,
  height = 112,
}: LiveSpectrumCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef(0);

  useEffect(() => {
    pulseRef.current = isDownbeat ? 1.0 : 0.72;
  }, [beatPulseId, isDownbeat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const freqData = analyserNode
      ? new Uint8Array(analyserNode.frequencyBinCount)
      : new Uint8Array(64);
    let idlePhase = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 400;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = canvas.clientWidth || 400;
      const h = height;
      ctx.clearRect(0, 0, w, h);

      const bars = 48;
      const gap = w / bars;
      const barW = Math.max(3, gap * 0.62);

      if (analyserNode && isPlaying) {
        analyserNode.getByteFrequencyData(freqData);
      }

      pulseRef.current *= 0.88;
      idlePhase += 0.035;

      for (let i = 0; i < bars; i++) {
        let val = 0.08;
        if (analyserNode && isPlaying) {
          // Focus on musically useful lower 72% of FFT bins
          const binIdx = Math.min(
            freqData.length - 1,
            Math.floor((i / bars) * freqData.length * 0.72),
          );
          val = freqData[binIdx] / 255;
        } else {
          // Subtle breathing resting state
          const env = Math.sin((i / bars) * Math.PI);
          val =
            0.09 +
            (Math.sin(i * 0.4 + idlePhase) * 0.5 + 0.5) * 0.14 * env;
        }

        const barH = Math.max(4, val * (h - 16) + (isPlaying ? pulseRef.current * 4 : 0));
        const x = i * gap + (gap - barW) / 2;
        const y = h - barH - 4;

        const norm = i / bars;
        const grad = ctx.createLinearGradient(0, h, 0, 0);
        if (norm < 0.35) {
          grad.addColorStop(0, "rgba(168, 85, 247, 0.45)");
          grad.addColorStop(1, "#c084fc");
        } else if (norm < 0.7) {
          grad.addColorStop(0, "rgba(56, 189, 248, 0.4)");
          grad.addColorStop(1, "#38bdf8");
        } else {
          grad.addColorStop(0, "rgba(34, 197, 94, 0.38)");
          grad.addColorStop(1, "#4ade80");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [4, 4, 2, 2]);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [analyserNode, isPlaying, height]);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full"
      aria-label="Live audio frequency spectrum"
    />
  );
}
