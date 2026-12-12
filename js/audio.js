export function createAudio() {
  let ctx = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let cutGain = null;
  let cutFilter = null;
  let stitchGain = null;
  let stitchFilter = null;
  let bedGain = null;
  let noiseBuf = null;
  let muted = false;
  let volume = 0.8;
  let heartT = 0.45;
  let ecgT = 0.85;

  function makeNoiseBuffer(ac) {
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.65 + last * 0.8;
    }
    return buf;
  }

  function applyMasterGain() {
    if (!master || !ctx) return;
    master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.03);
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);

      noiseBuf = makeNoiseBuffer(ctx);

      // Proximity danger hum
      humOsc = ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = 70;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      humOsc.connect(humGain);
      humGain.connect(master);
      humOsc.start();

      // Continuous cutting whisper (filtered noise)
      const cutSrc = ctx.createBufferSource();
      cutSrc.buffer = noiseBuf;
      cutSrc.loop = true;
      cutFilter = ctx.createBiquadFilter();
      cutFilter.type = 'bandpass';
      cutFilter.frequency.value = 2100;
      cutFilter.Q.value = 2.4;
      cutGain = ctx.createGain();
      cutGain.gain.value = 0;
      cutSrc.connect(cutFilter);
      cutFilter.connect(cutGain);
      cutGain.connect(master);
      cutSrc.start();

      // Continuous stitching swish
      const stitchSrc = ctx.createBufferSource();
      stitchSrc.buffer = noiseBuf;
      stitchSrc.loop = true;
      stitchFilter = ctx.createBiquadFilter();
      stitchFilter.type = 'highpass';
      stitchFilter.frequency.value = 3400;
      stitchGain = ctx.createGain();
      stitchGain.gain.value = 0;
      stitchSrc.connect(stitchFilter);
      stitchFilter.connect(stitchGain);
      stitchGain.connect(master);
      stitchSrc.start();

      // Subtle quiet operating room ambient bed
      const bedSrc = ctx.createBufferSource();
      bedSrc.buffer = noiseBuf;
      bedSrc.loop = true;
      const bedLp = ctx.createBiquadFilter();
      bedLp.type = 'lowpass';
      bedLp.frequency.value = 260;
      bedGain = ctx.createGain();
      bedGain.gain.value = 0.022;
      bedSrc.connect(bedLp);
      bedLp.connect(bedGain);
      bedGain.connect(master);
      bedSrc.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, type, peak, attack, hold, release, delay = 0, freqEnd = null) {
    const osc = ctx.createOscillator();
    osc.type = type;
    const t = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + attack + hold + release);
    }
    const gain = ctx.createGain();
    const top = Math.max(0.0002, peak);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(top, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + attack + hold + release + 0.03);
  }

  function noiseBurst(duration, peak, filterType, freq, q = 1.5, delay = 0) {
    if (!ctx || !noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const t = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t, Math.random() * 0.8, duration + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      applyMasterGain();
      return muted;
    },
    isMuted() { return muted; },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      applyMasterGain();
    },
    getVolume() { return volume; },
    setProximity(amount) {
      if (!ctx || !humGain) return;
      const a = Math.max(0, Math.min(1, amount));
      humGain.gain.setTargetAtTime(a * 0.095, ctx.currentTime, 0.05);
      humOsc.frequency.setTargetAtTime(64 + a * 96, ctx.currentTime, 0.05);
    },
    setCutSpeed(speed) {
      if (!ctx || !cutGain) return;
      const s = Math.max(0, Math.min(1, speed));
      cutGain.gain.setTargetAtTime(s * 0.14, ctx.currentTime, 0.03);
      cutFilter.frequency.setTargetAtTime(1600 + s * 1700, ctx.currentTime, 0.03);
    },
    setStitchSpeed(speed) {
      if (!ctx || !stitchGain) return;
      const s = Math.max(0, Math.min(1, speed));
      stitchGain.gain.setTargetAtTime(s * 0.09, ctx.currentTime, 0.03);
      stitchFilter.frequency.setTargetAtTime(2800 + s * 1800, ctx.currentTime, 0.03);
    },
    update(dt, proximity, bloodPct = 0, running = false) {
      if (!ctx) return;
      if (proximity > 0.4) {
        heartT -= dt;
        if (heartT <= 0) {
          heartT = 0.88 - proximity * 0.4;
          tone(58, 'sine', 0.17, 0.008, 0.02, 0.11);
        }
      } else {
        heartT = 0.35;
      }

      if (running) {
        const stress = Math.max(0, Math.min(1, bloodPct / 100));
        const bpm = 62 + stress * 84;
        ecgT -= dt;
        if (ecgT <= 0) {
          ecgT = 60 / bpm;
          tone(1040 + stress * 140, 'sine', 0.026 + stress * 0.025, 0.004, 0.032, 0.035);
        }
      } else {
        ecgT = 0.9;
      }
    },
    buzz() {
      if (!ensure()) return;
      tone(128, 'sawtooth', 0.28, 0.008, 0.19, 0.22);
      tone(84, 'square', 0.22, 0.008, 0.17, 0.26);
      tone(192, 'sawtooth', 0.09, 0.008, 0.1, 0.2);
      noiseBurst(0.24, 0.16, 'bandpass', 1800, 1.8);
    },
    yelp() {
      if (!ensure()) return;
      tone(340, 'triangle', 0.18, 0.01, 0.06, 0.15, 0.02, 620);
      tone(680, 'sine', 0.1, 0.012, 0.04, 0.13, 0.02, 410);
    },
    nick() {
      if (!ensure()) return;
      tone(220, 'sine', 0.13, 0.005, 0.02, 0.08, 0, 150);
      tone(135, 'triangle', 0.08, 0.005, 0.03, 0.09);
      noiseBurst(0.08, 0.09, 'highpass', 1900, 1.2);
    },
    snip() {
      if (!ensure()) return;
      tone(1520, 'triangle', 0.08, 0.004, 0.015, 0.05);
      tone(920, 'sine', 0.06, 0.004, 0.02, 0.06);
      noiseBurst(0.06, 0.07, 'bandpass', 3200, 2.0);
    },
    tick() {
      if (!ensure()) return;
      tone(760, 'triangle', 0.065, 0.004, 0.012, 0.035, 0, 920);
      noiseBurst(0.045, 0.05, 'highpass', 3500, 1.4);
    },
    grab() {
      if (!ensure()) return;
      tone(1820, 'square', 0.075, 0.004, 0.01, 0.04);
      tone(940, 'triangle', 0.06, 0.004, 0.015, 0.05);
    },
    clink() {
      if (!ensure()) return;
      tone(2450, 'sine', 0.09, 0.003, 0.018, 0.18);
      tone(3680, 'triangle', 0.05, 0.003, 0.01, 0.12, 0.005);
    },
    clunk() {
      if (!ensure()) return;
      tone(175, 'square', 0.09, 0.004, 0.02, 0.07, 0, 120);
    },
    boing() {
      if (!ensure()) return;
      // A plucked rise, then two smaller rebounds.
      tone(175, 'triangle', 0.12, 0.006, 0.02, 0.16, 0, 640);
      tone(440, 'sine', 0.078, 0.008, 0.02, 0.16, 0.09, 225);
      tone(295, 'sine', 0.046, 0.008, 0.02, 0.18, 0.23, 390);
    },
    stamp() {
      if (!ensure()) return;
      noiseBurst(0.095, 0.15, 'bandpass', 1150, 0.75);
      tone(205, 'triangle', 0.13, 0.003, 0.012, 0.095, 0, 96);
      noiseBurst(0.055, 0.055, 'highpass', 2600, 0.8, 0.07);
    },
    warning() {
      if (!ensure()) return;
      tone(587, 'sine', 0.075, 0.009, 0.025, 0.125);
      tone(494, 'sine', 0.065, 0.009, 0.025, 0.14, 0.13);
    },
    thud() {
      if (!ensure()) return;
      tone(142, 'sine', 0.17, 0.004, 0.03, 0.21, 0, 48);
      noiseBurst(0.105, 0.13, 'lowpass', 760, 0.9);
      tone(385, 'triangle', 0.055, 0.004, 0.018, 0.19, 0.012, 280);
    },
    kickWarn() {
      if (!ensure()) return;
      tone(260, 'triangle', 0.08, 0.005, 0.03, 0.07, 0, 390);
    },
    kickThump() {
      if (!ensure()) return;
      tone(92, 'sine', 0.22, 0.004, 0.04, 0.14, 0, 42);
      noiseBurst(0.09, 0.08, 'lowpass', 420, 1.0);
    },
    chime() {
      if (!ensure()) return;
      tone(880, 'sine', 0.18, 0.01, 0.02, 0.28);
      tone(1320, 'sine', 0.15, 0.01, 0.02, 0.34, 0.08);
      tone(1760, 'triangle', 0.08, 0.01, 0.02, 0.3, 0.15);
    },
    unlockChord() {
      if (!ensure()) return;
      const notes = [130.81, 164.81, 196, 261.63, 392];
      notes.forEach((freq, i) => {
        tone(freq, 'triangle', 0.12, 0.03, 0.18, 0.7, i * 0.14);
      });
    },
    fanfare() {
      if (!ensure()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        tone(freq, 'triangle', 0.16, 0.01, 0.08, 0.22, i * 0.12);
      });
      tone(523.25, 'sine', 0.1, 0.02, 0.2, 0.45, 0.5);
      tone(659.25, 'sine', 0.08, 0.02, 0.2, 0.45, 0.5);
      tone(783.99, 'sine', 0.08, 0.02, 0.2, 0.5, 0.5);
    },
  };
}
