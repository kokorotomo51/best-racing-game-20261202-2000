// Procedural sound, no audio files: an engine tone that follows speed, a
// filtered-noise wash while drifting, beeps for the countdown and a short
// fanfare at the finish. Everything stays silent until the first key press
// or click, and M mutes it all.
export function createAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    drift: null,
    driftGain: null,
    muted: false,
    started: false,
  };
}

/** Open the audio graph on the first user gesture; safe to call any time. */
export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    engine.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 900;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    noise.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(ctx.destination);
    noise.start();
    audio.engine = engine;
    audio.engineGain = engineGain;
    audio.driftGain = driftGain;
    audio.started = true;
    // Autoplay policies may leave the graph suspended until a gesture
    // lands; resume eagerly so the first rev is heard, not swallowed.
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } catch {
    // No audio device or autoplay policy: the game plays on silently.
  }
}

/** The engine follows speed; the drift wash follows sliding. */
export function updateEngineSound(audio, speedNorm, drifting) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  audio.engine.frequency.setTargetAtTime(55 + speedNorm * 190, t, 0.08);
  audio.engineGain.gain.setTargetAtTime(0.03 + speedNorm * 0.05, t, 0.1);
  audio.driftGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.06);
}

/** A short tone: countdown ticks, the go beep and the finish fanfare. */
export function playTone(audio, freq, seconds, when = 0, volume = 0.12) {
  if (!audio.started || audio.muted) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch {
    // A tone that cannot play is never worth stopping the game over.
  }
}

export function playCountdown(audio, step) {
  playTone(audio, step === 0 ? 880 : 440, step === 0 ? 0.35 : 0.14, 0, 0.1);
}

export function playFanfare(audio) {
  playTone(audio, 523, 0.16, 0, 0.12);
  playTone(audio, 659, 0.16, 0.16, 0.12);
  playTone(audio, 784, 0.3, 0.32, 0.12);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.started) {
    const t = audio.ctx.currentTime;
    audio.engineGain.gain.setTargetAtTime(0, t, 0.05);
    audio.driftGain.gain.setTargetAtTime(0, t, 0.05);
  }
}
