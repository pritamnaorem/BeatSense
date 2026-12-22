"use client";

import React, { useEffect, useRef } from "react";

/**
 * Full-bleed animated harmonic audio waveform background for the Landing Page.
 * Pure Canvas 2D with DPR scaling for silky 60fps performance and low CPU usage.
 */
export function WaveformHeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let phase = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = w;
      height = h;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const waves = [
      {
        color: "rgba(168, 85, 247, 0.42)",
        glow: "rgba(168, 85, 247, 0.25)",
        amp: 0.2,
        freq: 2.1,
        speed: 0.014,
        offset: 0.0,
        lineWidth: 2.4,
      },
      {
        color: "rgba(56, 189, 248, 0.46)",
        glow: "rgba(56, 189, 248, 0.28)",
        amp: 0.16,
        freq: 3.0,
        speed: 0.018,
        offset: 1.6,
        lineWidth: 2.0,
      },
      {
        color: "rgba(34, 197, 94, 0.34)",
        glow: "rgba(34, 197, 94, 0.22)",
        amp: 0.13,
        freq: 3.8,
        speed: -0.012,
        offset: 3.1,
        lineWidth: 1.7,
      },
      {
        color: "rgba(192, 132, 252, 0.18)",
        glow: "rgba(192, 132, 252, 0.08)",
        amp: 0.26,
        freq: 1.5,
        speed: 0.009,
        offset: 4.5,
        lineWidth: 1.2,
      },
    ];

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const centerY = height * 0.56;

      // Subtle vertical spectrum bars in the background center
      const barCount = Math.min(72, Math.max(36, Math.floor(width / 22)));
      const gap = width / barCount;
      for (let i = 0; i < barCount; i++) {
        const norm = i / barCount;
        const envelope = Math.sin(norm * Math.PI);
        const h1 = Math.sin(norm * 14 + phase * 1.8) * 0.5 + 0.5;
        const h2 = Math.cos(norm * 23 - phase * 1.2) * 0.5 + 0.5;
        const barH = (h1 * 0.6 + h2 * 0.4) * envelope * height * 0.22 + 4;
        const x = i * gap + gap * 0.25;
        const barW = Math.max(2, gap * 0.34);

        const grad = ctx.createLinearGradient(
          0,
          centerY - barH,
          0,
          centerY + barH,
        );
        grad.addColorStop(0, "rgba(168, 85, 247, 0.14)");
        grad.addColorStop(0.5, "rgba(56, 189, 248, 0.20)");
        grad.addColorStop(1, "rgba(34, 197, 94, 0.08)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, centerY - barH * 0.5, barW, barH, 999);
        ctx.fill();
      }

      // Harmonic wave ribbons
      for (const wave of waves) {
        ctx.save();
        ctx.beginPath();
        const step = 4;
        for (let x = 0; x <= width; x += step) {
          const nx = x / width;
          // Taper gently at the left & right edges
          const env = Math.pow(Math.sin(nx * Math.PI), 1.15);
          const y =
            centerY +
            (Math.sin(nx * Math.PI * 2 * wave.freq + phase * wave.speed * 60 + wave.offset) *
              0.68 +
              Math.sin(
                nx * Math.PI * 2 * (wave.freq * 1.9) -
                  phase * wave.speed * 35 +
                  wave.offset * 0.5,
              ) *
                0.32) *
              (height * wave.amp * env);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = wave.lineWidth;
        ctx.shadowColor = wave.glow;
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.restore();
      }

      phase += 0.02;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      aria-hidden="true"
    />
  );
}
