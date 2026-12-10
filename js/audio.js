export function createAudio() {
  let ctx = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;
  let heartT = 0.4;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);

      humOsc = ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = 70;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      humOsc.connect(humGain);
      humGain.connect(master);
      humOsc.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, type, peak, attack, hold, release, delay = 0) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + delay;
    const top = Math.max(0.0002, peak);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(top, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + attack + hold + release + 0.03);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    isMuted() { return muted; },
    setProximity(amount) {
      if (!ctx || !humGain) return;
      const a = Math.max(0, Math.min(1, amount));
      humGain.gain.setTargetAtTime(a * 0.09, ctx.currentTime, 0.06);
      humOsc.frequency.setTargetAtTime(62 + a * 90, ctx.currentTime, 0.06);
    },
    update(dt, proximity) {
      if (!ctx) return;
      if (proximity > 0.4) {
        heartT -= dt;
        if (heartT <= 0) {
          heartT = 0.9 - proximity * 0.4;
          tone(58, 'sine', 0.18, 0.01, 0.02, 0.12);
        }
      } else {
        heartT = 0.35;
      }
    },
    buzz() {
      if (!ensure()) return;
      tone(128, 'sawtooth', 0.28, 0.01, 0.18, 0.22);
      tone(86, 'square', 0.22, 0.01, 0.16, 0.26);
      tone(190, 'sawtooth', 0.08, 0.01, 0.1, 0.2);
    },
    nick() {
      if (!ensure()) return;
      tone(210, 'sine', 0.12, 0.005, 0.02, 0.07);
      tone(130, 'triangle', 0.08, 0.005, 0.03, 0.09);
    },
    snip() {
      if (!ensure()) return;
      tone(1460, 'triangle', 0.07, 0.004, 0.015, 0.05);
      tone(880, 'sine', 0.05, 0.004, 0.02, 0.06);
    },
    tick() {
      if (!ensure()) return;
      tone(720, 'triangle', 0.05, 0.004, 0.01, 0.03);
    },
    grab() {
      if (!ensure()) return;
      tone(1800, 'square', 0.08, 0.005, 0.01, 0.04);
      tone(920, 'triangle', 0.06, 0.005, 0.015, 0.05);
    },
    clunk() {
      if (!ensure()) return;
      tone(180, 'square', 0.1, 0.005, 0.02, 0.08);
    },
    chime() {
      if (!ensure()) return;
      tone(880, 'sine', 0.18, 0.01, 0.02, 0.28);
      tone(1320, 'sine', 0.14, 0.01, 0.02, 0.34, 0.08);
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
