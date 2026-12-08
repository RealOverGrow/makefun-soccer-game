// Emberfield Cup — sound, synthesized live with WebAudio. One job: bleeps,
// whistles and a crowd swell, with no audio files and no network. Audio
// starts only after the first user gesture (browser rule); the game plays
// fine silent until then.

export function createAudio() {
  let ctx = null;
  let crowdGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // A quiet looped crowd bed: filtered noise, swells on a goal.
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.018;
      noise.connect(filter).connect(crowdGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    kick() { if (ensure()) tone(140, 0.09, 'triangle', 0.25); },
    pass() { if (ensure()) tone(320, 0.07, 'sine', 0.16); },
    whistle(times = 1) {
      if (!ensure()) return;
      for (let i = 0; i < times; i++) tone(2350, 0.28, 'square', 0.06, i * 0.36);
    },
    goalCheer() {
      if (!ensure()) return;
      tone(523, 0.5, 'sine', 0.2);
      tone(659, 0.5, 'sine', 0.2, 0.08);
      tone(784, 0.7, 'sine', 0.22, 0.16);
      if (crowdGain) {
        crowdGain.gain.setValueAtTime(0.09, ctx.currentTime);
        crowdGain.gain.exponentialRampToValueAtTime(0.018, ctx.currentTime + 2.4);
      }
    },
  };
}
