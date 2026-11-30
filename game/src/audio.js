// All of Emberwood's sound is synthesised with WebAudio: short oscillator blips shaped
// by a gain envelope, so the game ships no audio files at all. The context is created
// lazily on the first player gesture (browsers block audio before one) and every call
// is guarded, so a headless screenshot run stays silent and error-free.

export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Resume (or create) the context from a user gesture. Safe to call any time. */
  function unlock() {
    const ctx = ensureContext();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null || master === null) return;
    try {
      const now = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // A closed or busy context must never break the game loop.
    }
  }

  function noiseBurst(duration, volume, lowFrequency) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null || master === null) return;
    try {
      const now = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowFrequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
    } catch {
      // Silence on failure, as above.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() { noiseBurst(0.09, 0.5, 900); blip(190, 0.08, 'triangle', 0.25, 90); },
    pickup() { blip(660, 0.09, 'sine', 0.3, 990); },
    eat() { blip(420, 0.12, 'sine', 0.3, 300); blip(560, 0.1, 'sine', 0.2, 700); },
    craft() { blip(330, 0.1, 'square', 0.16, 330); blip(495, 0.14, 'square', 0.16, 495); blip(660, 0.18, 'square', 0.14, 660); },
    denied() { blip(160, 0.16, 'square', 0.2, 120); },
    hurt() { blip(220, 0.2, 'sawtooth', 0.3, 70); noiseBurst(0.12, 0.3, 500); },
    swing() { noiseBurst(0.08, 0.25, 2400); },
    wolfHit() { blip(300, 0.12, 'sawtooth', 0.25, 140); },
    howl() { blip(520, 0.9, 'sine', 0.16, 760); blip(780, 0.7, 'sine', 0.08, 620); },
    fire() { noiseBurst(0.5, 0.12, 420); },
    dawn() { blip(392, 0.25, 'sine', 0.2, 392); blip(523, 0.3, 'sine', 0.2, 523); blip(659, 0.4, 'sine', 0.18, 659); },
    win() { [523, 659, 784, 1047].forEach((note, i) => setTimeout(() => blip(note, 0.35, 'triangle', 0.22), i * 160)); },
    lose() { [392, 330, 262, 196].forEach((note, i) => setTimeout(() => blip(note, 0.4, 'triangle', 0.2), i * 200)); },
  };
}
