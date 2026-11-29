// All sound is synthesised with WebAudio: no audio files, no network. A short thwack
// for a jab, a deep boom for a heavy, a metallic clink for a block, a zap for a special,
// a rising sting for a KO, and a quiet bass-and-hat loop under the fight. The context
// is created on the first user gesture; before that every call is a silent no-op, so
// the screenshot scenes (which never get a gesture) stay quiet and never throw.

let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let beat = 0;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from a user gesture (a key or a click) so the browser allows sound. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  startMusic();
}

export function setMuted(value) {
  muted = value;
  if (master && ctx) master.gain.setValueAtTime(muted ? 0 : 0.5, ctx.currentTime);
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, volume, slideTo) {
  if (!ctx || !master) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // A sound that fails to play is never worth breaking the game over.
  }
}

function noise(dur, volume, filterFreq) {
  if (!ctx || !master) return;
  try {
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  } catch {
    // See tone(): never break the game for a sound.
  }
}

function musicTone(freq, dur, type, volume) {
  if (!ctx || !musicGain) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // Music is decoration; a missed note is not an error.
  }
}

/** One step of the fight loop: a bass note, a hat tick, and every fourth beat a sparkle. */
function musicStep() {
  if (!ctx || muted) return;
  const bassLine = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];
  const note = bassLine[beat % bassLine.length];
  musicTone(note, 0.22, 'sawtooth', 0.5);
  musicTone(note * 2, 0.12, 'square', 0.12);
  if (beat % 2 === 1) musicTone(8000, 0.03, 'square', 0.05);
  if (beat % 8 === 6) musicTone(660, 0.18, 'triangle', 0.2);
  beat += 1;
}

function startMusic() {
  if (!ctx || musicTimer !== null) return;
  musicTimer = window.setInterval(musicStep, 240);
}

/** Play one named game event. Unknown names are ignored, so a new event never crashes audio. */
export function playEvent(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'hit':
      noise(0.09, 0.5, 1800);
      tone(180, 0.09, 'square', 0.35, 70);
      break;
    case 'swing':
      noise(0.06, 0.16, 3200);
      break;
    case 'block':
      tone(1200, 0.06, 'square', 0.2, 900);
      noise(0.05, 0.25, 5000);
      break;
    case 'jump':
      tone(300, 0.12, 'sine', 0.18, 620);
      break;
    case 'land':
      noise(0.07, 0.25, 500);
      break;
    case 'special':
      tone(900, 0.28, 'sawtooth', 0.3, 140);
      noise(0.2, 0.3, 3000);
      break;
    case 'clash':
      noise(0.16, 0.5, 4000);
      tone(220, 0.16, 'square', 0.3, 55);
      break;
    case 'ko':
      noise(0.5, 0.6, 900);
      tone(90, 0.5, 'sine', 0.55, 30);
      tone(440, 0.4, 'triangle', 0.2, 880);
      break;
    case 'fight':
      tone(440, 0.1, 'square', 0.3);
      tone(660, 0.18, 'square', 0.3);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => tone(freq, 0.22, 'triangle', 0.3), i * 110);
      });
      break;
    default:
      break;
  }
}
