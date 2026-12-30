/**
 * Brass Alchemist — Musical Pentatonic WebAudio Synthesizer
 * Pure WebAudio synthesis (0 external files), safe first-gesture unlock, mute guard,
 * and capped voice volume to avoid harsh clipping during multiball avalanches.
 */

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
let activeVoices = 0;

// C-major pentatonic bell ladder (2+ octaves) — warm Peggle/Balatro dopamine progression
const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0, // A6
  2093.0, // C7
];

function ensureAudio(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.48;
    masterGain.connect(ctx.destination);
    noiseBuf = makeNoise(ctx, 0.5);
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function makeNoise(ac: AudioContext, sec: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * sec);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  return buf;
}

function jitter(): number {
  return 0.96 + Math.random() * 0.08;
}

function trackVoice(sec: number): boolean {
  if (activeVoices >= 10) return false;
  activeVoices += 1;
  window.setTimeout(() => {
    activeVoices = Math.max(0, activeVoices - 1);
  }, Math.ceil(sec * 1000) + 20);
  return true;
}

export function unlockAudioOnGesture(): void {
  ensureAudio();
}

export function setAudioMuted(next: boolean): void {
  muted = next;
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, ctx.currentTime, 0.015);
  }
}

export function isAudioMuted(): boolean {
  return muted;
}

export function getAudioContextState(): string {
  return ctx ? ctx.state : 'uninitialized';
}

export function playFire(): void {
  const c = ensureAudio();
  if (!c || !masterGain || !trackVoice(0.16)) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(195 * jitter(), now);
  osc.frequency.exponentialRampToValueAtTime(72, now + 0.12);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.32, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function playPegHit(comboStep: number, isCore: boolean): void {
  const c = ensureAudio();
  if (!c || !masterGain || !trackVoice(0.26)) return;
  const now = c.currentTime;
  const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, comboStep));
  const freq = PENTATONIC_HZ[idx] * jitter();

  const osc1 = c.createOscillator();
  const gain1 = c.createGain();
  osc1.type = isCore ? 'triangle' : 'sine';
  osc1.frequency.setValueAtTime(freq, now);
  gain1.gain.setValueAtTime(0.001, now);
  gain1.gain.linearRampToValueAtTime(isCore ? 0.28 : 0.19, now + 0.008);
  gain1.gain.exponentialRampToValueAtTime(0.001, now + (isCore ? 0.24 : 0.17));
  osc1.connect(gain1);
  gain1.connect(masterGain);
  osc1.start(now);
  osc1.stop(now + 0.25);

  if (isCore) {
    // Octave crystalline shimmer on Crimson Philosopher Cores
    const osc2 = c.createOscillator();
    const gain2 = c.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.5, now + 0.012);
    gain2.gain.setValueAtTime(0.001, now + 0.012);
    gain2.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc2.connect(gain2);
    gain2.connect(masterGain);
    osc2.start(now + 0.012);
    osc2.stop(now + 0.24);
  }
}

export function playBumper(): void {
  const c = ensureAudio();
  if (!c || !masterGain || !trackVoice(0.24)) return;
  const now = c.currentTime;
  const base = 310 * jitter();
  [1, 1.41, 2.02].forEach((mult, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(base * mult, now);
    osc.frequency.exponentialRampToValueAtTime(base * mult * 0.92, now + 0.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2 / (i + 1), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(gain);
    gain.connect(masterGain!);
    osc.start(now);
    osc.stop(now + 0.22);
  });
}

export function playBomb(): void {
  const c = ensureAudio();
  if (!c || !masterGain || !noiseBuf || !trackVoice(0.34)) return;
  const now = c.currentTime;
  const j = jitter();

  // Layer 1: Highpass transient crack
  const crack = c.createBufferSource();
  crack.buffer = noiseBuf;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2800;
  const cg = c.createGain();
  cg.gain.setValueAtTime(0.28, now);
  cg.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
  crack.connect(hp);
  hp.connect(cg);
  cg.connect(masterGain);
  crack.start(now);
  crack.stop(now + 0.025);

  // Layer 2: Deep alchemical boom
  const body = c.createOscillator();
  const bg = c.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(170 * j, now);
  body.frequency.exponentialRampToValueAtTime(42 * j, now + 0.22);
  bg.gain.setValueAtTime(0.38, now);
  bg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  body.connect(bg);
  bg.connect(masterGain);
  body.start(now);
  body.stop(now + 0.27);

  // Layer 3: Bandpass air burst
  const air = c.createBufferSource();
  air.buffer = noiseBuf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 820 * j;
  bp.Q.value = 1.2;
  const ag = c.createGain();
  ag.gain.setValueAtTime(0.22, now);
  ag.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  air.connect(bp);
  bp.connect(ag);
  ag.connect(masterGain);
  air.start(now);
  air.stop(now + 0.3);
}

export function playSplit(): void {
  const c = ensureAudio();
  if (!c || !masterGain || !trackVoice(0.28)) return;
  const now = c.currentTime;
  [659.25, 880, 1318.5].forEach((freq, i) => {
    const t = now + i * 0.04;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * jitter(), t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(masterGain!);
    osc.start(t);
    osc.stop(t + 0.18);
  });
}

export function playNudge(): void {
  const c = ensureAudio();
  if (!c || !masterGain || !trackVoice(0.18)) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.24, now + 0.014);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playCrucibleCatch(): void {
  const c = ensureAudio();
  if (!c || !masterGain) return;
  const now = c.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const t = now + i * 0.055;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(masterGain!);
    osc.start(t);
    osc.stop(t + 0.24);
  });
}

export function playTableClear(): void {
  const c = ensureAudio();
  if (!c || !masterGain) return;
  const now = c.currentTime;
  [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((freq, i) => {
    const t = now + i * 0.075;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(g);
    g.connect(masterGain!);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

export function playFail(): void {
  const c = ensureAudio();
  if (!c || !masterGain) return;
  const now = c.currentTime;
  [392.0, 349.23, 311.13, 261.63].forEach((freq, i) => {
    const t = now + i * 0.11;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(masterGain!);
    osc.start(t);
    osc.stop(t + 0.22);
  });
}
