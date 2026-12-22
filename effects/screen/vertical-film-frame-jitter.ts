import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { filmFrame, filmLip, filmPerfs, filmScratches, filmSlip } from '../../shapes/vertical-film-frame-jitter.ts';

type Param = 'jumps' | 'amplitude' | 'weave' | 'aperture' | 'perfs' | 'smear' | 'rim' | 'wear';

const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// One shared builder: in reduced motion the gate holds the strip still and keeps only the fine frame lines,
// perforations and scratches at a gentle strength instead of the full opaque border and its slips.
function projector(fx: Fx<Param>) {
  const p = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const D = fx.duration;
  const jumps = Math.max(1, Math.round(p.jumps));
  // In reduced motion the gate holds the frame still: no slip or wobble, just the held film frame.
  const amp = calm ? 0 : p.amplitude;
  const weaveAmp = calm ? 0 : p.weave;
  const phase = fx.rand.angle();
  const lead = fx.rand.sign();

  // Slip schedule: alternating directions from the seed, with a little timing scatter inside the hold.
  // The default slips sit more than a second apart so no spot swings repeatedly inside one second.
  const events: { t: number; v: number }[] = [];
  const startT = 0.07 * D;
  const endT = 0.74 * D;
  for (let k = 0; k < jumps; k += 1) {
    const f = jumps === 1 ? 0.35 : k / (jumps - 1);
    const scatter = jumps > 2 && k > 0 && k < jumps - 1 ? fx.rand.range(-0.03, 0.03) * D : 0;
    const t = startT + (endT - startT) * f + scatter;
    const dir = (k % 2 === 0 ? 1 : -1) * lead;
    const mag = fx.rand.range(0.7, 1.18);
    events.push({ t, v: dir * mag * amp });
  }

  // Nothing stays visible at the end: the envelope clears before the last frame so no ghost is left.
  const hold = (u: number) => smooth(0, 0.05, u) * (1 - smooth(0.8, 0.94, u));
  // A single slip and a smooth settle back to register: fast attack, no ringing, so each jump makes one swing.
  const spring = (t: number) => {
    if (t <= 0) return 0;
    return 1.36 * (1 - Math.exp(-t * 80)) * Math.exp(-t * 7);
  };
  const offset = (u: number) => {
    if (u <= 0 || u >= 1) return 0;
    const t = u * D;
    let y = 0;
    for (const e of events) y += e.v * spring(t - e.t);
    const wobble = weaveAmp * (0.62 * Math.sin(TAU * (2.2 * u + phase)) + 0.38 * Math.sin(TAU * (3.6 * u + phase * 1.7)));
    return hold(u) * (y + wobble);
  };
  const lagU = (0.035 + 0.07 * p.smear) / D;
  const prev = (u: number) => (u > lagU ? offset(u - lagU) : 0);
  const opacity = (u: number) => Math.min(1, Math.sqrt(fx.intensity)) * hold(u);
  const k = Math.sqrt(fx.intensity);
  const calmAlpha = (u: number) => opacity(u) * 0.55;

  if (!calm) {
    fx.post(filmFrame, {
      name: 'frame', flash: true, color: 'primary', color2: 'secondary', color3: 'accent', alpha: opacity,
      p: { jump: u => offset(u), slide: u => offset(u) * 3, aperture: p.aperture },
    });
    fx.post(filmSlip, {
      name: 'slip', color: 'accent', color2: 'primary', color3: 'core', alpha: opacity,
      p: { jump: u => offset(u), prev: u => prev(u), aperture: p.aperture, smear: p.smear },
    });
  }
  fx.post(filmLip, {
    name: 'lip', color: 'core', color2: 'primary', color3: 'accent', alpha: calm ? calmAlpha : opacity,
    p: { jump: u => offset(u), aperture: p.aperture, rim: p.rim * k },
  });
  fx.post(filmPerfs, {
    name: 'perfs', color: 'core', color2: 'accent', color3: 'primary', alpha: calm ? calmAlpha : opacity,
    p: { jump: u => offset(u), prev: u => prev(u), aperture: p.aperture, perfs: Math.round(p.perfs), smear: p.smear },
  });
  fx.post(filmScratches, {
    name: 'scratches', color: 'core', color2: 'primary', color3: 'accent', alpha: calm ? calmAlpha : opacity,
    p: { jump: u => offset(u), wear: p.wear, width: 0.0075 * k },
  });

  fx.sound('sweep', { at: 0, volume: 0.22, pitch: 0.74 });
  events.forEach((e, i) => {
    fx.sound(i % 2 === 0 ? 'tick' : 'click', { at: e.t, volume: 0.3, pitch: 0.86 + 0.2 * (i % 3) });
  });
}

export default defineEffect({
  id: 'screen.vertical-film-frame-jitter',
  title: 'Vertical film frame jitter',
  category: 'screen',
  kind: 'jolt',
  objects: [],
  use: 'Play over the frame when a heavy landing or a projector misfire jolts the whole film frame up and down in its gate.',
  find: {
    en: ['vertical film frame jitter', 'film frame jump', 'projector gate slip', 'frame bounce old film', 'vertical frame judder', 'celluloid frame jolt'],
    zh: ['胶片画幅纵向抖动', '电影画幅跳动', '片门滑移', '老电影上下抖动', '胶片跳格'],
  },
  events: ['land.heavy', 'scene.change'],
  timing: 'once',
  duration: 1.6,
  extent: 4,
  params: {
    jumps: { default: 3, min: 1, max: 8, about: 'Number of times the frame slips vertically during the play.' },
    amplitude: { default: 0.21, min: 0.07, max: 0.34, about: 'How far each slip throws the frame, in half screen heights.' },
    weave: { default: 0.012, min: 0, max: 0.04, about: 'Fine continuous gate wobble between the slips; 0 for a steady gate.' },
    aperture: { default: 0.62, min: 0.4, max: 0.8, about: 'Half-height of the film aperture; the rest of the screen is frame border.' },
    perfs: { default: 8, min: 4, max: 14, about: 'Perforations down each rail of the strip.' },
    smear: { default: 0.55, min: 0.1, max: 1, about: 'Length and strength of the vertical double exposure behind each slip.' },
    rim: { default: 0.014, min: 0.005, max: 0.028, about: 'Width of the bright aperture rim and the frame line.' },
    wear: { default: 0.55, min: 0, max: 1, about: 'Scratches and dust on the celluloid; 0 for a clean print.' },
  },
  variants: {
    projectorSlip: {
      about: 'A heavy, warm sepia frame drops and catches itself twice as the whole strip slides in the gate.',
      colors: ['#ffd27a', '#7a3f1c', '#fff0c2'],
      params: { amplitude: 0.27, jumps: 3, weave: 0.016, aperture: 0.55, perfs: 5, smear: 0.85, wear: 0.8 },
      speed: 0.85,
    },
    silentReel: {
      about: 'A fast, pale black-and-white reel chatters at the gate with dense perforations and heavy wear.',
      colors: ['#e8e4d8', '#4b4b52', '#fffbe8'],
      params: { jumps: 7, amplitude: 0.09, weave: 0.026, aperture: 0.6, perfs: 12, smear: 0.35, wear: 0.95, rim: 0.009 },
      speed: 0.85,
    },
    cleanGate: {
      about: 'A crisp modern print with a clean clear gate and just two precise icy slips.',
      colors: ['#7fd9ff', '#123a6b', '#d8f6ff'],
      params: { jumps: 2, amplitude: 0.14, weave: 0.005, perfs: 9, smear: 0.45, wear: 0, rim: 0.018 },
    },
    handCrank: {
      about: 'A loose hand-cranked strip with a wide rose frame, strong weave and long double exposures.',
      colors: ['#ffb3d1', '#5a1e4d', '#ffe7f1'],
      params: { jumps: 6, amplitude: 0.2, weave: 0.028, aperture: 0.72, perfs: 6, smear: 1, wear: 0.75, rim: 0.022 },
      speed: 1.15,
    },
  },
  build: projector,
  reduced: projector,
});
