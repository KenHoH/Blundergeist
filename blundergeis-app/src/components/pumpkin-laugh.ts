// The jack-o'-lantern's laugh for the intro, synthesized with the Web Audio
// API (no audio file): a low whoosh as the pumpkin ignites, then a deep,
// descending "ha-ha-ha-haaa" in a cavernous reverb.
//
// The voice is a simple formant synth: a buzzy source (sawtooth plus a
// sub-octave for a demonic depth), roughened a little, shaped into an "ah"
// vowel by three band-pass filters, with a breathy "h" of noise at the start
// of each syllable.

/** Total length of the sound, reverb tail included (seconds). */
export const LAUGH_DURATION = 3.2;

// Syllables: start time (s), length (s), starting pitch (Hz), loudness.
const SYLLABLES: [number, number, number, number][] = [
  [0.32, 0.2, 150, 0.85],
  [0.56, 0.18, 142, 0.9],
  [0.78, 0.18, 132, 0.95],
  [1.0, 0.18, 122, 1],
  [1.22, 0.2, 112, 1],
  [1.48, 0.95, 106, 1],
];

// "ah" formants: frequency, Q, gain.
const FORMANTS: [number, number, number][] = [
  [620, 5, 1],
  [1080, 7, 0.55],
  [2450, 9, 0.18],
];

function noiseBuffer(ctx: BaseAudioContext, seconds: number) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** A dark, two-second hall: decaying noise, low-passed by how fast it fades. */
function reverbImpulse(ctx: BaseAudioContext, seconds = 2.4) {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * t); // darker as it decays
      data[i] = lp * (1 - t) ** 2.6;
    }
  }
  return buf;
}

function gritCurve() {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(2.2 * x);
  }
  return curve;
}

/**
 * Schedules the whole laugh on `ctx`, starting at `t0`, into `out`.
 * Works on a live AudioContext or an OfflineAudioContext.
 */
export function scheduleLaugh(ctx: BaseAudioContext, out: AudioNode, t0 = ctx.currentTime) {
  const master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  master.connect(comp).connect(out);

  const reverb = ctx.createConvolver();
  reverb.buffer = reverbImpulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.42;
  reverb.connect(wet).connect(master);

  const noise = noiseBuffer(ctx, LAUGH_DURATION);

  // Ignition whoosh: band-passed noise sweeping up, over a low rumble.
  {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(180, t0);
    bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.7);
    bp.frequency.exponentialRampToValueAtTime(300, t0 + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
    src.connect(bp).connect(g);
    g.connect(master);
    g.connect(reverb);
    src.start(t0);
    src.stop(t0 + 1.9);

    const rumble = ctx.createOscillator();
    rumble.type = "sine";
    rumble.frequency.setValueAtTime(48, t0);
    rumble.frequency.exponentialRampToValueAtTime(38, t0 + 2.6);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t0);
    rg.gain.exponentialRampToValueAtTime(0.4, t0 + 0.4);
    rg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
    rumble.connect(rg).connect(master);
    rumble.start(t0);
    rumble.stop(t0 + 2.9);
  }

  // Voice chain shared by every syllable: grit → formants → dry + reverb.
  const grit = ctx.createWaveShaper();
  grit.curve = gritCurve();
  const voice = ctx.createGain();
  voice.gain.value = 0.9;
  for (const [f, q, gain] of FORMANTS) {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain * 2.4;
    grit.connect(bp).connect(g).connect(voice);
  }
  voice.connect(master);
  voice.connect(reverb);

  for (const [start, len, pitch, loud] of SYLLABLES) {
    const t = t0 + start;
    const end = t + len;
    const last = len > 0.5;

    // Glottal buzz, falling in pitch through the syllable (a lot on the last).
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5 * loud, t + 0.03);
    env.gain.setValueAtTime(0.5 * loud, end - (last ? 0.5 : 0.06));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(grit);

    const oscs = [
      { type: "sawtooth" as const, mul: 1, gain: 0.7 },
      { type: "sawtooth" as const, mul: 1.006, gain: 0.35 },
      { type: "square" as const, mul: 0.5, gain: 0.3 },
    ];
    for (const o of oscs) {
      const osc = ctx.createOscillator();
      osc.type = o.type;
      osc.frequency.setValueAtTime(pitch * o.mul, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * o.mul * (last ? 0.62 : 0.86), end);
      if (last) {
        // A slow, wavering tremble on the final "haaa".
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 5.5;
        const depth = ctx.createGain();
        depth.gain.value = pitch * o.mul * 0.035;
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(t);
        lfo.stop(end);
      }
      const g = ctx.createGain();
      g.gain.value = o.gain;
      osc.connect(g).connect(env);
      osc.start(t);
      osc.stop(end + 0.02);
    }

    // The breathy "h" before the vowel.
    const h = ctx.createBufferSource();
    h.buffer = noise;
    const hf = ctx.createBiquadFilter();
    hf.type = "bandpass";
    hf.frequency.value = 1300;
    hf.Q.value = 1.2;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.0001, t - 0.05);
    hg.gain.exponentialRampToValueAtTime(0.22 * loud, t - 0.01);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    h.connect(hf).connect(hg);
    hg.connect(master);
    hg.connect(reverb);
    h.start(t - 0.05, start);
    h.stop(t + 0.08);
  }
}

let shared: AudioContext | null = null;

/**
 * Plays the laugh now if the browser allows sound. Resolves false when audio
 * is blocked (no interaction with the site yet) or unsupported; call it again
 * from a click or key press to play it then.
 */
export async function playPumpkinLaugh(): Promise<boolean> {
  const Ctor = typeof window !== "undefined" ? window.AudioContext : undefined;
  if (!Ctor) return false;
  try {
    shared ??= new Ctor();
  } catch {
    return false;
  }
  const ctx = shared;
  if (ctx.state !== "running") {
    // Without a user gesture the resume never settles: give up after a moment.
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 150))]);
  }
  if (ctx.state !== "running") return false;
  scheduleLaugh(ctx, ctx.destination, ctx.currentTime + 0.05);
  return true;
}
