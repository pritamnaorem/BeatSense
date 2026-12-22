/**
 * Synthesizes a real, musical multi-section demo track (122 BPM, ~47s)
 * locally in the browser using OfflineAudioContext and encodes it to WAV.
 *
 * It contains genuine Intro -> Verse -> Chorus -> Bridge -> Chorus -> Outro
 * energy & instrumentation shifts so users can test BeatSense's REAL DSP pipeline
 * with a single click when they don't have an MP3 handy.
 */
export async function generateDemoTrackFile(): Promise<File> {
  const sampleRate = 44100;
  const bpm = 122;
  const beatDur = 60 / bpm; // ~0.4918s
  const barDur = beatDur * 4;
  // 24 bars (~47.2 seconds):
  // Bars 0-3:   Intro (warm pad, filtered pulse)
  // Bars 4-7:   Verse 1 (kick on 1&3, light bass, soft hats, gentle chords)
  // Bars 8-11:  Chorus 1 (4-on-the-floor kick, driving bass, bright lead, claps, open hats)
  // Bars 12-15: Bridge (low-energy breakdown, atmospheric arpeggio, no kick)
  // Bars 16-19: Chorus 2 (full peak energy return)
  // Bars 20-23: Outro (fade-out pad & gentle pulse)
  const totalBars = 24;
  const duration = totalBars * barDur + 0.5;
  const offline = new OfflineAudioContext(
    2,
    Math.ceil(sampleRate * duration),
    sampleRate,
  );

  // Master gentle compressor/limiter + gain
  const master = offline.createGain();
  master.gain.value = 0.72;
  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.ratio.value = 4;
  master.connect(compressor);
  compressor.connect(offline.destination);

  // Create reusable noise buffer for hats/claps
  const noiseBuffer = offline.createBuffer(1, sampleRate, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  let seed = 42;
  for (let i = 0; i < noiseData.length; i++) {
    // Deterministic LCG PRNG so demo audio is reproducible
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noiseData[i] = (seed / 0xffffffff) * 2 - 1;
  }

  // Chord progression (Am - F - C - G)
  const chords = [
    [220.0, 261.63, 329.63], // Am
    [174.61, 220.0, 261.63], // F
    [196.0, 261.63, 329.63], // C (inv)
    [196.0, 246.94, 293.66], // G
  ];
  const bassRoots = [55.0, 43.65, 65.41, 49.0]; // A1, F1, C2, G1

  const triggerKick = (time: number, gainVal: number) => {
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + 0.3);
  };

  const triggerClap = (time: number, gainVal: number) => {
    const src = offline.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = offline.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1450;
    bp.Q.value = 0.9;
    const g = offline.createGain();
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.18);
  };

  const triggerHat = (time: number, gainVal: number, open = false) => {
    const src = offline.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = offline.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = open ? 6500 : 8500;
    const g = offline.createGain();
    const decay = open ? 0.18 : 0.055;
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + decay);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + decay + 0.02);
  };

  const triggerPadChord = (
    time: number,
    dur: number,
    notes: number[],
    gainVal: number,
    cutoff: number,
  ) => {
    const filter = offline.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const g = offline.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainVal, time + Math.min(0.28, dur * 0.25));
    g.gain.setValueAtTime(gainVal * 0.85, time + dur * 0.72);
    g.gain.linearRampToValueAtTime(0.001, time + dur);
    filter.connect(g);
    g.connect(master);

    notes.forEach((freq) => {
      const osc = offline.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  };

  const triggerBass = (
    time: number,
    dur: number,
    freq: number,
    gainVal: number,
    bright: boolean,
  ) => {
    const osc = offline.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const filter = offline.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(bright ? 820 : 340, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + dur);
    const g = offline.createGain();
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  };

  const triggerLeadNote = (
    time: number,
    dur: number,
    freq: number,
    gainVal: number,
  ) => {
    const osc = offline.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const g = offline.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainVal, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  };

  for (let bar = 0; bar < totalBars; bar++) {
    const barStart = bar * barDur;
    const chord = chords[bar % 4];
    const root = bassRoots[bar % 4];

    const isIntro = bar < 4;
    const isVerse = bar >= 4 && bar < 8;
    const isChorus = (bar >= 8 && bar < 12) || (bar >= 16 && bar < 20);
    const isBridge = bar >= 12 && bar < 16;
    const isOutro = bar >= 20;

    if (isIntro) {
      const fade = 0.4 + (bar / 4) * 0.6;
      triggerPadChord(barStart, barDur, chord, 0.075 * fade, 750 + bar * 180);
      if (bar >= 2) {
        for (let b = 0; b < 4; b++) {
          triggerHat(barStart + b * beatDur + beatDur * 0.5, 0.05 * fade);
        }
      }
      if (bar === 3) {
        triggerKick(barStart, 0.35);
        triggerKick(barStart + beatDur * 2, 0.42);
      }
    } else if (isVerse) {
      triggerPadChord(barStart, barDur, chord, 0.08, 1250);
      for (let b = 0; b < 4; b++) {
        const bt = barStart + b * beatDur;
        if (b === 0 || b === 2) triggerKick(bt, 0.62);
        if (b === 1 || b === 3) triggerClap(bt, 0.16);
        triggerHat(bt + beatDur * 0.5, 0.08);
        triggerBass(bt, beatDur * 0.85, root, 0.18, false);
      }
    } else if (isChorus) {
      triggerPadChord(barStart, barDur, chord, 0.115, 3400);
      const arpNotes = [...chord, chord[1] * 2, chord[2] * 2];
      for (let b = 0; b < 4; b++) {
        const bt = barStart + b * beatDur;
        triggerKick(bt, 0.88);
        if (b === 1 || b === 3) triggerClap(bt, 0.28);
        triggerHat(bt, 0.06);
        triggerHat(bt + beatDur * 0.5, 0.14, true);
        // Driving 8th bass
        triggerBass(bt, beatDur * 0.45, root * 2, 0.24, true);
        triggerBass(bt + beatDur * 0.5, beatDur * 0.45, root * 2, 0.21, true);
        // Bright synth lead
        triggerLeadNote(
          bt,
          beatDur * 0.42,
          arpNotes[(b * 2) % arpNotes.length] * 2,
          0.11,
        );
        triggerLeadNote(
          bt + beatDur * 0.5,
          beatDur * 0.42,
          arpNotes[(b * 2 + 1) % arpNotes.length] * 2,
          0.09,
        );
      }
    } else if (isBridge) {
      // Sparse atmospheric breakdown with higher octave shimmer
      triggerPadChord(
        barStart,
        barDur,
        chord.map((n) => n * 1.5),
        0.055,
        620,
      );
      for (let b = 0; b < 4; b++) {
        const bt = barStart + b * beatDur;
        triggerLeadNote(bt, beatDur * 0.7, chord[b % 3] * 2, 0.065);
        if (bar === 15 && b >= 2) {
          triggerKick(bt, 0.45);
          triggerClap(bt + beatDur * 0.5, 0.14);
        }
      }
    } else if (isOutro) {
      const fade = Math.max(0.18, 1 - (bar - 20) / 4);
      triggerPadChord(
        barStart,
        barDur,
        chord,
        0.07 * fade,
        Math.max(420, 1400 * fade),
      );
      if (bar <= 21) {
        triggerKick(barStart, 0.42 * fade);
        triggerKick(barStart + beatDur * 2, 0.36 * fade);
      }
    }
  }

  const rendered = await offline.startRendering();
  const wavBlob = audioBufferToWavBlob(rendered);
  return new File([wavBlob], "BeatSense_Demo_MidnightPulse_122BPM.wav", {
    type: "audio/wav",
  });
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true,
      );
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}
