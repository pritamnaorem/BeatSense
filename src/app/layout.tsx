import type { Metadata } from "next";
import "./globals.css";
import { AudioAnalysisProvider } from "@/context/AudioAnalysisContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "BeatSense – Music Intelligence Analyzer",
  description:
    "Upload any audio file to analyze BPM, beats, rhythm patterns, energy curves, waveform dynamics, and estimated song structure — 100% locally in your browser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#06070a] text-[#f4f6fb] font-sans studio-backdrop selection:bg-purple-500/35 selection:text-white">
        <AudioAnalysisProvider>
          <Navbar />
          <main className="flex-1 flex flex-col">{children}</main>
        </AudioAnalysisProvider>
      </body>
    </html>
  );
}
