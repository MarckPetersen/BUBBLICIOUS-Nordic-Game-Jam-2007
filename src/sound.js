// Simple sounds made with Web Audio. Nothing is downloaded.
// No sound can start before the player has pressed something: see unlock().

function tone(ctx, out, { type = 'sine', from, to = from, at = 0, length, volume }) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function noiseSource(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

function splash(ctx, out, { from, to, length, volume }) {
  const start = ctx.currentTime;
  const source = noiseSource(ctx, length);
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(start);
}

// Each sound has its own shape, so they can be told apart without looking.
export const SOUNDS = {
  // A rising "bloop". Large bubbles are deeper and give two.
  collect(ctx, out, { size } = {}) {
    if (size === 'large') {
      tone(ctx, out, { from: 260, to: 620, length: 0.16, volume: 0.3 });
      tone(ctx, out, { from: 390, to: 930, at: 0.1, length: 0.2, volume: 0.26 });
    } else {
      tone(ctx, out, { from: 480, to: 1050, length: 0.13, volume: 0.24 });
    }
  },
  // A falling, buzzing "ouch".
  hit(ctx, out) {
    tone(ctx, out, { type: 'triangle', from: 330, to: 90, length: 0.32, volume: 0.45 });
    tone(ctx, out, { type: 'square', from: 165, to: 60, length: 0.22, volume: 0.07 });
  },
  // A soft thud against rock.
  bump(ctx, out) {
    tone(ctx, out, { from: 130, to: 65, length: 0.12, volume: 0.22 });
  },
  // A pop and a splash, then a falling tone.
  burst(ctx, out) {
    splash(ctx, out, { from: 4000, to: 200, length: 0.35, volume: 0.35 });
    tone(ctx, out, { from: 700, to: 80, at: 0.05, length: 0.6, volume: 0.3 });
  },
  // A small, happy tune.
  win(ctx, out) {
    [392, 494, 587, 784].forEach((note, i) => {
      tone(ctx, out, { type: 'triangle', from: note, at: i * 0.13, length: i === 3 ? 0.7 : 0.25, volume: 0.28 });
    });
  },
};

export function createSound(muted = false) {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  let ctx = null;
  let master = null;
  let rush = null; // the steady sound of boosting
  let boosting = false;

  function start() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    const source = noiseSource(ctx, 2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.8;
    rush = ctx.createGain();
    rush.gain.value = 0;
    source.loop = true;
    source.connect(filter).connect(rush).connect(master);
    source.start();
  }

  return {
    // Call this from a key press, click or touch. Browsers do not allow sound before that.
    unlock() {
      if (!AudioContext) return;
      try {
        if (!ctx) start();
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch {
        ctx = null; // no sound on this device; the game works without it
      }
    },
    play(name, details) {
      if (ctx && !muted && SOUNDS[name]) SOUNDS[name](ctx, master, details);
    },
    boost(on) {
      if (!ctx || on === boosting) return;
      boosting = on;
      rush.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, on ? 0.05 : 0.12);
    },
    setMuted(value) {
      muted = value;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.01);
    },
  };
}
