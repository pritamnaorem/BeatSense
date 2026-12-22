"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, Home, Radio, Upload } from "lucide-react";
import { useAudioAnalysis } from "@/context/AudioAnalysisContext";

export function Navbar() {
  const pathname = usePathname();
  const { result, isPlaying, activeBeatPulseId } = useAudioAnalysis();

  const navItems = [
    { href: "/", label: "Overview", icon: Home },
    { href: "/workspace", label: "Workspace", icon: Radio },
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: BarChart3,
      hasBadge: Boolean(result),
    },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#06070a]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 via-sky-500 to-emerald-400 p-[1px] shadow-[0_0_24px_rgba(168,85,247,0.35)] transition-transform group-hover:scale-105">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#090b12]">
              <Activity className="h-4.5 w-4.5 text-sky-300" />
            </div>
            {isPlaying && (
              <span
                key={activeBeatPulseId}
                className="animate-beat-ring pointer-events-none absolute inset-0 rounded-xl border border-emerald-400/70"
              />
            )}
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight text-white">
              Beat<span className="text-gradient-brand">Sense</span>
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-400 sm:block">
              Music Intelligence
            </span>
          </div>
        </Link>

        {/* Center Nav */}
        <nav className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-sm ${
                  active
                    ? "bg-white/[0.11] text-white shadow-inner"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.hasBadge && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#22c55e]"
                    title="Analysis ready"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Action */}
        <div className="flex items-center gap-2.5">
          {result && (
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300 lg:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {result.bpmRounded} BPM
            </span>
          )}
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all hover:brightness-110 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Upload Music</span>
            <span className="sm:hidden">Upload</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
