// Tiny WebAudio synth: page turns, splashes and thuds, no audio files.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, freq = 900, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise(0.09, 0.05, 2400); },
  play() { noise(0.12, 0.09, 1600); tone(520, 0.1, "triangle", 0.06, 760); },
  hit() { noise(0.14, 0.14, 500); tone(150, 0.16, "square", 0.07, 70); },
  block() { tone(300, 0.12, "triangle", 0.09, 210); noise(0.06, 0.04, 900); },
  hurt() { tone(220, 0.2, "sawtooth", 0.07, 110); },
  splash() { noise(0.3, 0.1, 700); noise(0.22, 0.07, 1200, 0.05); },
  coin() { tone(1180, 0.09, "square", 0.05); tone(1560, 0.14, "square", 0.05, null, 0.07); },
  heal() { tone(440, 0.25, "sine", 0.08, 660); tone(660, 0.3, "sine", 0.06, 880, 0.12); },
  power() { tone(392, 0.2, "triangle", 0.09); tone(523, 0.2, "triangle", 0.09, null, 0.1); tone(784, 0.3, "triangle", 0.09, null, 0.2); },
  die() { tone(330, 0.4, "triangle", 0.1, 82); noise(0.35, 0.08, 400); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.09, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.09, null, i * 0.18)); },
  turn() { tone(660, 0.08, "sine", 0.05, 880); },
};
