// Procedural WebAudio: every sound is synthesised — engine hum,
// countdown beeps, pickup chime, snowball throw and splat, shield
// shimmer, drift-boost whoosh and a finish fanfare. No audio files.
// The context is created on the first user gesture, as browsers ask.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // A soft two-oscillator engine that follows the player's speed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.2, freq = 900, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    // Engine pitch and level from the player's speed each frame.
    engine(speed, racing) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const target = 52 + Math.abs(speed) * 0.42;
      engineOsc.frequency.setTargetAtTime(target, t, 0.06);
      engineGain.gain.setTargetAtTime(racing && !muted ? 0.045 : 0, t, 0.09);
    },
    play(event) {
      if (!ctx || muted) return;
      switch (event.type) {
        case 'count':
          tone(event.n === 0 ? 880 : 440, event.n === 0 ? 0.5 : 0.18, 'square', 0.16);
          break;
        case 'go':
          tone(880, 0.55, 'square', 0.18);
          tone(1320, 0.55, 'sine', 0.14, null, 0.02);
          break;
        case 'pickup':
          tone(784, 0.12, 'sine', 0.2);
          tone(1175, 0.18, 'sine', 0.2, null, 0.09);
          break;
        case 'boost':
        case 'driftBoost':
        case 'pad':
          noise(0.45, 0.22, 1400);
          tone(392, 0.4, 'sawtooth', 0.1, 1046);
          break;
        case 'throw':
          noise(0.28, 0.16, 2000);
          tone(900, 0.25, 'sine', 0.1, 320);
          break;
        case 'hit':
          noise(0.3, 0.3, 500);
          tone(220, 0.35, 'triangle', 0.22, 70);
          break;
        case 'shield':
          tone(1046, 0.3, 'sine', 0.16, 1568);
          break;
        case 'shieldBlock':
          tone(1568, 0.22, 'sine', 0.18, 2093);
          noise(0.15, 0.1, 3000);
          break;
        case 'bump':
          noise(0.12, 0.14, 350);
          break;
        case 'lap':
          tone(659, 0.14, 'square', 0.12);
          tone(988, 0.2, 'square', 0.12, null, 0.12);
          break;
        case 'finish':
          [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
            tone(f, 0.32, 'triangle', 0.22, null, i * 0.15));
          break;
        default:
          break;
      }
    },
  };
}
