import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { breathFill } from '../../shapes/ambient-calm.ts';

type Params = 'size' | 'width' | 'hold' | 'rest' | 'fill' | 'glow' | 'ticks' | 'wave';

/** One whole breath, in seconds: a multiple of 1/3 s, so the stepped themes close the loop exactly. */
const PERIOD = 12;
/** How big the quad is round the ring, so its soft light is never clipped to a square. */
const ROOM = 1.4;

/** Both versions share this builder; `calm` is reduced motion: the surface holds still. */
function breathe(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const R = p.size;
  const quad = R * ROOM;
  const held = p.hold;
  // In and out take the same time, the rest of the breath: 4 s each at the defaults.
  const inhale = (PERIOD - held - p.rest) / 2;
  const exhaleAt = inhale + held;
  const dot = Math.max(p.width * 0.5, 0.05);

  /** How far the breath has opened, 0 at the dot and 1 at full size, at layer time u. */
  const open = (u: number): number => {
    const t = u * PERIOD;
    if (t < inhale) return ease.inOut(t / inhale);
    if (t < exhaleAt) return 1;
    if (t < exhaleAt + inhale) return 1 - ease.inOut((t - exhaleAt) / inhale);
    return 0;
  };
  const radius = (u: number): number => dot + (R - dot) * open(u);
  /** 0 outside the hold, 1 through it, easing at either side. */
  const holding = (u: number): number => ease.smooth(clamp01((open(u) - 0.8) / 0.2));
  const shut = { size: keys([0, 1], [0.8, 0]) };

  // The filling: pale colour rising inside the ring over the in-breath, draining on the out-breath.
  fx.shape(breathFill, {
    name: 'fill', size: quad, color: 'secondary', color2: 'accent', glow: 0.4, close: shut,
    facing: 'upright',
    pos: (u) => [0, 0, -0.1 * R * open(u)],
    p: {
      radius: (u) => Math.max(0, radius(u) * (flat ? 0.84 : 1) - p.width * 0.5) / quad,
      level: (u) => p.fill * open(u) ** 1.6,
      wave: calm ? 0 : 0.035 * p.wave, turns: 12, tint: 1,
    },
  });

  // The ring itself, growing from a dot.
  fx.shape(ring, {
    name: 'ring', size: quad, color: 'primary', color2: 'accent', glow: 0.8, close: shut,
    facing: 'upright',
    pos: (u) => [0, 0, 0.14 * R * open(u)],
    p: { radius: (u) => radius(u) / quad, width: p.width / quad, bloom: 1 },
  });

  // The dot at the centre, where every breath starts and ends: it dims as the ring opens.
  fx.shape(disc, {
    name: 'dot', size: (u) => dot * 2.6 * (1 - 0.55 * open(u)), color: 'core', color2: 'core', glow: 0.8, close: shut,
    pos: (u) => [0, 0, 0.36 * R * open(u)],
    p: { radius: 0.55, bloom: 1 },
  });

  // Four marks on the ring, one lit at each beat of the in-breath, and put out again as it shrinks.
  for (let k = 1; k <= 4; k++) {
    const angle = Math.PI / 2 - ((k - 1) * Math.PI) / 2;
    const on = (k / 4) * inhale * 0.9;
    const off = exhaleAt + ((4 - k) / 4) * inhale * 0.8 + 0.2 * inhale;
    fx.shape(disc, {
      name: 'ticks', color: 'accent', color2: 'core', glow: 0.9, close: shut,
      pos: (u) => [Math.cos(angle) * radius(u), Math.sin(angle) * radius(u), 0.14 * R * open(u) + 0.03],
      size: (u) => {
        const t = u * PERIOD;
        return 0.16 * p.ticks * (flat ? 1.2 : 1) * clamp01((t - on) / 0.3) * clamp01((off - t) / 0.3);
      },
      p: { radius: 0.55, bloom: 1 },
    });
  }

  // The glow it gives off while it holds: a soft light in soft themes, a thin second ring in flat ones.
  if (flat) {
    fx.shape(ring, {
      name: 'glow', size: quad, color: 'accent', color2: 'primary', glow: 0, close: shut,
      facing: 'upright',
      pos: (u) => [0, 0, -0.34 * R * open(u)],
      p: { radius: (R * 1.14 + p.width) / quad, width: (u) => (p.width * 0.5 * p.glow) / quad * holding(u), bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', size: R * 1.7, color: 'accent', color2: 'primary', glow: 1, close: { alpha: keys([0, 1], [0.8, 0]) },
      facing: 'upright',
      pos: (u) => [0, 0, -0.34 * R * open(u)],
      alpha: (u) => Math.min(1, 0.45 * p.glow * holding(u)), p: { power: 1.6 },
    });
  }
  fx.light({ name: 'glow', color: 'primary', intensity: (u) => 0.9 * p.glow * (0.25 + 0.75 * open(u)), radius: R * 2.2, close: { alpha: keys([0, 1], [0.8, 0]) } });

  fx.sound('rise', { volume: 0.25, pitch: 0.6 });
  fx.sound('sweep', { at: exhaleAt, volume: 0.2, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.calm',
  title: 'Breathing ring',
  category: 'ambient',
  source: 'calm/four-count-ring',
  use: 'A guided-breathing or meditation moment: play it at the middle of a calm screen and stop it when the exercise ends. A ring grows from a dot over four beats, fills with colour, holds, and shrinks back.',
  find: {
    en: ['breathing', 'breathe', 'meditation', 'calm', 'mindfulness', 'breath ring', 'relax', 'box breathing', 'inhale exhale', 'zen'],
    zh: ['呼吸', '冥想', '正念', '放松', '平静', '深呼吸', '呼吸圈'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: 1.2,
  extent: 2.6,
  extentMax: 5.2,
  params: {
    size: { default: 1.6, min: 0.8, max: 3, about: 'Radius of the ring at full breath, in units.' },
    width: { default: 0.08, min: 0.03, max: 0.2, about: 'Thickness of the ring line in units; it is also the size of the dot it grows from.' },
    hold: { default: 3, min: 0, max: 6, about: 'Seconds the ring stays at full size before it shrinks; 0 for none. The in and out breaths share the rest of the 12 seconds.' },
    rest: { default: 1, min: 0, max: 3, about: 'Seconds it rests as a dot between breaths; 0 for none.' },
    fill: { default: 1, min: 0, max: 1, about: 'How full of colour the ring gets at the top of the breath: 1 to the brim, 0 for an empty ring.' },
    glow: { default: 1, min: 0, max: 2, about: 'How brightly the ring glows while it holds; 0 for none.' },
    ticks: { default: 1, min: 0.5, max: 2, about: 'Size of the four beat marks that light round the ring during the in-breath.' },
    wave: { default: 1, min: 0, max: 2, about: 'Height of the slow swell on the surface of the filling; 0 holds it flat.' },
  },
  variants: {
    box: {
      about: 'Box breathing: four seconds in, four held, four out, with no rest.',
      params: { hold: 4, rest: 0 },
    },
    sunrise: {
      about: 'A warm amber ring with a bright glow, for a morning or a gentle wake-up.',
      colors: ['#ffb347', '#e0663a', '#fff0c8'], params: { glow: 1.7, fill: 0.8 },
    },
    tide: {
      about: 'A deep sea-blue ring that fills with a heaving swell, slow and wide.',
      colors: ['#4fb4ff', '#1d5fa8', '#d6f0ff'], params: { size: 2.2, wave: 1.8, hold: 2, rest: 2 }, volume: 0.8,
    },
    still: {
      about: 'A plain thin ring with no filling, glow or beat marks, for a quiet corner of the screen.',
      params: { width: 0.1, glow: 0, size: 1.5 }, parts: { fill: { off: true }, ticks: { off: true } }, volume: 0.5,
    },
  },
  build(fx) {
    breathe(fx, false);
  },
  reduced(fx) {
    breathe(fx, true);
  },
});
