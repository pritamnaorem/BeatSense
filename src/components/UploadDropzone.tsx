"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  FileAudio,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  onTryDemo: () => void;
  error: string | null;
  onClearError: () => void;
  isBusy: boolean;
  isDemoLoading?: boolean;
  compact?: boolean;
}

const ACCEPTED_TYPES =
  "audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus,.aiff";

export function UploadDropzone({
  onFileSelected,
  onTryDemo,
  error,
  onClearError,
  isBusy,
  isDemoLoading = false,
  compact = false,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || isBusy) return;
    onFileSelected(files[0]);
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isBusy && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isBusy) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`group relative overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-sky-400/60 ${
          isDragging
            ? "border-sky-400 bg-sky-500/10 shadow-[0_0_40px_rgba(56,189,248,0.2)]"
            : "border-white/[0.14] bg-white/[0.025] hover:border-purple-400/60 hover:bg-white/[0.045]"
        } ${isBusy ? "cursor-wait opacity-75" : "cursor-pointer"} ${
          compact ? "px-6 py-7" : "px-6 py-12 sm:px-10 sm:py-16"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
          aria-label="Upload audio file"
        />

        <div className="pointer-events-none relative flex flex-col items-center text-center">
          <div
            className={`mb-4 flex items-center justify-center rounded-2xl border border-white/[0.12] bg-gradient-to-br from-purple-500/20 via-sky-500/20 to-emerald-500/20 transition-transform duration-200 group-hover:scale-105 ${
              compact ? "h-12 w-12" : "h-16 w-16"
            }`}
          >
            {isBusy ? (
              <Loader2 className="h-7 w-7 animate-spin text-sky-300" />
            ) : isDragging ? (
              <FileAudio className="h-7 w-7 text-sky-300" />
            ) : (
              <Upload className="h-7 w-7 text-purple-300 transition-colors group-hover:text-sky-300" />
            )}
          </div>

          <h3
            className={`font-semibold text-white ${
              compact ? "text-base" : "text-lg sm:text-xl"
            }`}
          >
            {isDragging
              ? "Drop your audio file to analyze"
              : isBusy
                ? "Analyzing audio locally..."
                : "Drag & drop your song here"}
          </h3>

          <p className="mt-1.5 max-w-md text-xs text-zinc-400 sm:text-sm">
            or click to browse files from your device. Supports{" "}
            <span className="font-medium text-zinc-200">
              MP3, WAV, M4A, OGG, FLAC, WebM
            </span>
            .
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {["MP3", "WAV", "M4A", "OGG", "FLAC"].map((fmt) => (
              <span
                key={fmt}
                className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-300"
              >
                {fmt}
              </span>
            ))}
          </div>

          <div className="mt-5 inline-flex items-center gap-1.5 text-[11px] text-emerald-300/90">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              100% private — your audio never leaves your browser
            </span>
          </div>
        </div>
      </div>

      {/* Convenient demo track button */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <span className="text-xs text-zinc-500">No track handy?</span>
          <button
            type="button"
            disabled={isBusy}
            onClick={onTryDemo}
            className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/12 px-4 py-1.5 text-xs font-medium text-purple-200 transition hover:border-purple-400/60 hover:bg-purple-500/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDemoLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
            )}
            <span>
              {isDemoLoading
                ? "Synthesizing demo track..."
                : "Try synthesized demo track (122 BPM)"}
            </span>
          </button>
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 sm:text-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="text-rose-300 transition hover:text-white"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
