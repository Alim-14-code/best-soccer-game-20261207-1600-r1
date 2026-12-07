// Sound, synthesised with WebAudio and nothing else: no audio files, no network. A kick
// thump, a bounce tick, the referee's whistle and a crowd swell for goals. Everything is
// guarded so a browser without audio (or a headless screenshot run) simply stays silent.

export function createSound() {
  let context = null;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  /** Call from a user gesture: browsers only let audio start after one. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function thump(frequency, seconds, gainValue) {
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.4), ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  function whistleBlast(start, seconds) {
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, ctx.currentTime + start);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 32;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + start + 0.03);
    gain.gain.setValueAtTime(0.08, ctx.currentTime + start + seconds - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + seconds + 0.05);
    lfo.start(ctx.currentTime + start);
    lfo.stop(ctx.currentTime + start + seconds + 0.05);
  }

  function crowdSwell(seconds) {
    const ctx = ensure();
    if (ctx === null) return;
    if (crowdSource !== null) {
      try {
        crowdSource.stop();
      } catch {
        // Already stopped: a fresh swell replaces it.
      }
      crowdSource = null;
    }
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const envelope = Math.min(1, i / (ctx.sampleRate * 0.15)) * (1 - i / length);
      data[i] = (Math.random() * 2 - 1) * envelope * 0.5;
    }
    crowdSource = ctx.createBufferSource();
    crowdSource.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.5;
    crowdSource.connect(filter).connect(crowdGain).connect(ctx.destination);
    crowdSource.start();
  }

  return {
    unlock,
    /** A boot or a pass: a soft low thump. */
    kick(power) {
      thump(140, 0.09, 0.12 + power * 0.25);
    },
    /** The ball hitting a post or the boards. */
    bounce() {
      thump(320, 0.05, 0.06);
    },
    /** A tackle landing. */
    tackle() {
      thump(90, 0.12, 0.2);
    },
    /** The crowd roaring after a goal. */
    cheer() {
      crowdSwell(2.4);
    },
    /** One blast, or three for full time. */
    whistle(times) {
      for (let i = 0; i < times; i += 1) whistleBlast(i * 0.45, 0.38);
    },
  };
}
