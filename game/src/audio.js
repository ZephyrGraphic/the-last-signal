// Procedural WebAudio synthesizer for The Last Signal (no external audio assets).

export function createAudio() {
  let ctx = null;
  let muted = false;
  let padStarted = false;
  let padGain = null;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!padStarted && ctx) startAmbientPad();
    return ctx;
  }

  function startAmbientPad() {
    if (!ctx || padStarted) return;
    padStarted = true;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(muted ? 0 : 0.045, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(55, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(82.41, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(90, now);
    lfo.connect(lfoGain).connect(filter.frequency);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(master);
    master.connect(ctx.destination);

    oscA.start(now);
    oscB.start(now);
    lfo.start(now);
    padGain = master;
  }

  function tone(freq, duration, type = 'sine', volume = 0.08, endFreq = null, delay = 0) {
    const audio = ensureContext();
    if (!audio || muted) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (padGain && ctx) {
        padGain.gain.setTargetAtTime(muted ? 0 : 0.045, ctx.currentTime, 0.08);
      }
      return muted;
    },
    unlock() {
      ensureContext();
    },
    playClick() {
      tone(520, 0.06, 'triangle', 0.05, 680);
    },
    playTravel() {
      tone(140, 0.42, 'sawtooth', 0.045, 310);
      tone(220, 0.36, 'sine', 0.05, 110, 0.08);
    },
    playScan() {
      tone(340, 0.28, 'sine', 0.06, 920);
      tone(680, 0.18, 'triangle', 0.04, 1240, 0.14);
    },
    playScoop() {
      tone(180, 0.32, 'sine', 0.06, 420);
      tone(260, 0.25, 'triangle', 0.04, 520, 0.1);
    },
    playExcavate() {
      tone(392, 0.12, 'triangle', 0.06, 440);
      tone(523.25, 0.18, 'sine', 0.06, 587.33, 0.1);
    },
    playFragment() {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => {
        tone(n, 0.28, 'triangle', 0.08, n * 1.01, idx * 0.11);
      });
    },
    playHaven() {
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
      chord.forEach((n, idx) => {
        tone(n, 0.75, 'sine', 0.065, null, idx * 0.08);
      });
    },
    playError() {
      tone(180, 0.16, 'sawtooth', 0.045, 115);
    },
  };
}
