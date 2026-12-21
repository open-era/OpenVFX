import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { snowMound, thawGround } from '../../shapes/melting-snow-grass.ts';

type Params =
  | 'radius' | 'snowHeight' | 'meltTime' | 'blades' | 'bladeHeight'
  | 'bladeWidth' | 'bend' | 'spread' | 'drops' | 'mist';

const smooth = (x: number) => ease.smooth(clamp01(x));
const bladePaint: readonly Role[] = ['secondary', 'secondary', 'accent'];

function thaw(fx: Fx<Params>, calm: boolean) {
  const { radius, snowHeight, meltTime, blades, bladeHeight, bladeWidth, bend, spread, drops, mist } = fx.p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const meltStart = 0.07;
  const meltEnd = meltStart + meltTime;
  const melt = (u: number) => clamp01((u - meltStart) / meltTime);
  const groundEnv = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.86) / 0.13));
  const snowEnv = (u: number) => smooth(u / 0.06) * (1 - smooth((u - (meltEnd - 0.05)) / 0.05));

  fx.shape(thawGround, {
    name: 'ground', dur, size: u => R * groundEnv(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04,
    p: { wet: u => melt(u) },
  });
  fx.shape(snowMound, {
    name: 'snow', dur, size: u => R * snowEnv(u),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.06,
    p: { melt: u => melt(u), height: snowHeight },
  });

  // Blades root across the patch. The outer blades are uncovered first as the drift shrinks inward.
  const count = Math.max(1, Math.round(blades * fx.intensity));
  const growDur = 0.24;
  const tuft: { x0: number; y0: number; len: number; lean: number; turn: number; weight: number;
    phase: number; delay: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const r1 = fx.rand.range(0, 1);
    const r2 = fx.rand.range(0, 1);
    const r3 = fx.rand.range(0, 1);
    const x0 = (t * 0.44 + fx.rand.range(-0.05, 0.05)) * R;
    const y0 = (-0.38 + 0.2 * fx.rand.range(0, 1)) * R;
    const len = bladeHeight * k * (0.56 + 0.44 * r1) * (0.84 + 0.16 * (1 - Math.abs(t)));
    const lean = t * spread * 0.8 + fx.rand.range(-0.14, 0.14);
    const side = Math.abs(t) < 0.12 ? (i % 2 === 0 ? 1 : -1) : (t > 0 ? 1 : -1);
    const turn = bend * side * (0.8 + 0.5 * r2);
    const weight = 0.72 + 0.28 * r3;
    const phase = fx.rand.angle();
    const delay = 0.12 + 0.2 * (1 - Math.abs(t)) + fx.rand.range(0, 0.04);
    tuft.push({ x0, y0, len, lean, turn, weight, phase, delay });
  }
  // Draw the back blades first so the front ones overlap them.
  tuft.sort((a, b) => b.y0 - a.y0);
  for (const blade of tuft) {
    const { x0, y0, len, lean, turn, weight, phase, delay } = blade;
    const up = (u: number) => ease.outCubic(clamp01((u - delay) / growDur));
    const down = (u: number) => 1 - smooth((u - 0.82) / 0.15);
    const g = (u: number) => up(u) * down(u);
    const path = (s: number, u: number): Vec2 => {
      const L = len * g(u);
      const a1 = lean + turn * s;
      let dx: number;
      let dy: number;
      if (Math.abs(turn) < 1e-4) {
        dx = L * s * Math.sin(lean);
        dy = L * s * Math.cos(lean);
      } else {
        dx = (L / turn) * (Math.cos(lean) - Math.cos(a1));
        dy = (L / turn) * (Math.sin(a1) - Math.sin(lean));
      }
      const sway = (calm ? 0.012 : 0.085) * L * Math.sin(TAU * 1.5 * u + phase) * s * s;
      return [x0 + dx + sway, y0 + dy];
    };
    fx.ribbon({
      name: 'grass', dur, path, head: 1, tail: 0, segments: 14,
      width: u => bladeWidth * k * weight * g(u),
      alpha: u => ease.smooth(clamp01(g(u) * 2.5)),
      taper: s => (s < 0.5 ? 1 : Math.pow((1 - s) / 0.5, 0.8)),
      color: bladePaint, glow: 0.12,
    });
  }

  const dropCount = Math.max(1, Math.round(drops * fx.intensity));
  fx.sprites({
    name: 'drops', sprite: 'drop', count: dropCount, at: 0.05 * dur, emit: meltTime * dur * 0.82,
    from: { shape: 'arc', r: 0.6 * R, a0: 0.06, a1: Math.PI - 0.06, at: [0, -0.15 * R] },
    dir: Math.PI / 2, spread: 1.5,
    speed: [0.15 * k, 0.55 * k], gravity: 7.5 * k, drag: 0.15,
    life: [0.42, 0.68],
    size: [0.048 * k, 0.078 * k], aspect: 1.2, rot: -Math.PI / 2,
    sizeOver: keys([0, 0.25], [0.14, 1], [0.7, 0.92], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.16,
  });

  const mistCount = Math.max(1, Math.round(mist * fx.intensity));
  fx.sprites({
    name: 'vapour', sprite: 'puff', count: mistCount, at: 0.1 * dur, emit: meltTime * dur * 0.7,
    from: { shape: 'arc', r: 0.44 * R, a0: 0.3, a1: Math.PI - 0.3, at: [0, -0.12 * R] },
    dir: Math.PI / 2, spread: 0.8,
    speed: [0.25 * k, 0.65 * k], gravity: -0.6 * k, drag: 0.75,
    life: [0.5, 0.8],
    size: [0.18 * k, 0.33 * k],
    sizeOver: keys([0, 0.35], [0.3, 1], [1, 0]),
    alphaOver: keys([0, 0.1], [0.3, 0.58], [1, 0]),
    color: ['primary', 'accent', 'core'], glow: 0.36,
  });

  fx.sound('drip', { at: 0.22 * dur, volume: 0.24, pitch: 1.05 });
  fx.sound('rise', { at: 0.3 * dur, volume: 0.22, pitch: 0.92 });
  fx.sound('shimmer', { at: 0.58 * dur, volume: 0.18, pitch: 1.1 });
}

export default defineEffect({
  id: 'nature.melting-snow-grass',
  title: 'Grass regrowing under melting snow',
  category: 'nature',
  use: 'Place on a snowy patch of ground when the spring thaw opens wet soil and fresh grass pushes up through the last of the snow.',
  find: {
    en: ['grass regrowing under melting snow', 'snow thaw reveals grass', 'green shoots through melting snow', 'spring snowmelt grass regrowth', 'turf recovering from snow'],
    zh: ['融雪下草重新长出', '积雪融化露出青草', '春天雪化草发芽', '雪地返青'],
  },
  events: ['achievement', 'pickup.item'],
  timing: 'once',
  duration: 3.2,
  extent: 1.5,
  extentMax: 2.55,
  center: [0, -0.25],
  kind: 'growth',
  objects: ['ground'],
  params: {
    radius: { default: 1.55, min: 1.15, max: 2.05, about: 'Half-width of the snow mound and the wet turf patch.' },
    snowHeight: { default: 0.44, min: 0.32, max: 0.54, about: 'Height of the snow drift in patch units.' },
    meltTime: { default: 0.62, min: 0.42, max: 0.78, about: 'Fraction of the play spent melting the snow.' },
    blades: { default: 13, min: 5, max: 18, about: 'Number of grass blades that shoot up.' },
    bladeHeight: { default: 1.15, min: 0.75, max: 1.45, about: 'Length of the tallest grass blade.' },
    bladeWidth: { default: 0.14, min: 0.09, max: 0.19, about: 'Width of a grass blade at its base.' },
    bend: { default: 0.55, min: 0.16, max: 0.85, about: 'How far each blade curls over toward its tip in radians.' },
    spread: { default: 0.34, min: 0.18, max: 0.7, about: 'How far the outer blades fan away from upright in radians.' },
    drops: { default: 15, min: 6, max: 24, about: 'Meltwater drops that drip off the drift.' },
    mist: { default: 9, min: 3, max: 12, about: 'Puffs of vapour lifting off the thawing snow.' },
  },
  variants: {
    earlyThaw: {
      about: 'A thin low drift melts away quickly around a few short pale green blades for the first mild days of spring.',
      colors: ['#7fd36a', '#2f7a4c', '#cdf2a0', '#e9fbff'],
      speed: 1.18,
      params: { snowHeight: 0.34, meltTime: 0.44, blades: 6, bladeHeight: 0.84, bladeWidth: 0.1, bend: 0.3, spread: 0.28, drops: 9, mist: 4 },
    },
    lushSpring: {
      about: 'Thick tall grass bursts up through a fast-melting snow bed in vivid spring green.',
      colors: ['#43d166', '#166b3e', '#b4f25a', '#f0fff2'],
      params: { blades: 15, bladeHeight: 1.4, bladeWidth: 0.15, bend: 0.62, spread: 0.6, meltTime: 0.48, drops: 16, mist: 8 },
    },
    lateThaw: {
      about: 'A deep lingering blue-white drift slowly thaws around a few tall sparse blades, dripping heavily.',
      colors: ['#7cb6e6', '#2c4a80', '#cfe8ff', '#ffffff'],
      speed: 0.84,
      params: { snowHeight: 0.52, meltTime: 0.75, blades: 5, bladeHeight: 1.3, bladeWidth: 0.1, bend: 0.26, spread: 0.24, drops: 22, mist: 11 },
    },
    sunlitMist: {
      about: 'Warm golden grass rises from a steaming drift with plenty of mist and glinting meltwater.',
      colors: ['#f0b13c', '#a8571f', '#ffe58a', '#fff8e6'],
      glow: 1.25,
      params: { mist: 12, drops: 19, blades: 11, bladeHeight: 1.22, meltTime: 0.66, bend: 0.5, spread: 0.48 },
    },
  },
  build(fx) { thaw(fx, false); },
  reduced(fx) { thaw(fx, true); },
});
