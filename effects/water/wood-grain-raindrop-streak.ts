import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { rainBead, woodRain } from '../../shapes/rain-wood-grain.ts';

type Control = 'length' | 'depth' | 'grain' | 'knot' | 'reach' | 'wake' | 'glint' | 'ripple' | 'droplets' | 'travel' | 'fall';

function streak(fx: Fx<Control>, calm: boolean) {
  const p = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const fall = p.fall;
  const start = fall * 0.96;
  const s0 = start / D;
  const reach = Math.min(0.94, p.reach) * (calm ? 0.72 : 1);
  const travel = calm ? p.travel * 1.35 : p.travel;
  const wake = p.wake * (calm ? 1.2 : 1);
  const phase = fx.rand.range(0, 6.283);
  const kx = fx.rand.range(-0.42, 0.42);
  const eye = fx.rand.range(-0.28, 0.28);
  const aspect = p.length / p.depth;
  const rippleReach = p.ripple * (calm ? 0.72 : 1);
  const ringSpan = 0.95 * (calm ? 1.2 : 1);

  // The raindrop falls from above the impact point, speeding up, and vanishes as it lands.
  const fD = fall / D;
  const tau = (u: number) => clamp01(u / fD);
  const dropY = (u: number) => 1.22 * (1 - tau(u) * tau(u));
  const dropScale = (u: number) => {
    const t = tau(u);
    return ease.smooth(clamp01(t / 0.12)) * (1 - ease.smooth(clamp01((t - 0.9) / 0.1)));
  };

  // The reflection shoots outward along the grain from the impact, head bright, wake behind it, then evaporates.
  const fStart = s0;
  const fadeStart = Math.min(0.86, fStart + 0.01 + travel * 0.92);
  const head = (u: number) => reach * ease.outCubic(clamp01((u - fStart - 0.01) / travel));
  const shine = (u: number) => ease.smooth(clamp01((u - fStart) / 0.035))
    * (1 - ease.smooth(clamp01((u - fadeStart) / (0.96 - fadeStart))));

  // The impact ripple spreads across the wet wood and dies away.
  const ringProg = (u: number) => clamp01((u - s0) * D / ringSpan);
  const ringRad = (u: number) => 0.06 + 0.80 * rippleReach * ease.outCubic(ringProg(u));
  const ringFade = (u: number) => Math.pow(1 - ringProg(u), 1.35) * ease.smooth(clamp01((u - s0) / 0.035));

  const ground = {
    dur: D, space: 'ground' as const, size: [p.length * k, p.depth * k] as [number, number],
    alpha: keys([0, 0], [0.04, 1], [0.84, 1], [0.95, 0]),
  };
  fx.shape(woodRain, {
    ...ground, name: 'plank', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { pass: 0, aspect, grain: p.grain, knot: p.knot, kx, eye, phase },
  });
  fx.shape(woodRain, {
    ...ground, name: 'reflection', color: 'core', color2: 'primary', color3: 'accent', glow: 0.38,
    p: { pass: 1, aspect, grain: p.grain, knot: p.knot, kx, eye, phase, head, wake, shine, glint: p.glint, clock: u => u * D },
  });
  fx.shape(woodRain, {
    ...ground, name: 'ripple', color: 'accent', color2: 'primary', color3: 'core', glow: 0.24,
    p: { pass: 2, aspect, grain: p.grain, knot: p.knot, kx, eye, phase, rad: ringRad, fade: ringFade, glint: p.glint, clock: u => u * D },
  });

  fx.shape(rainBead, {
    name: 'raindrop', dur: D, pos: (u: number): Vec3 => [0, dropY(u), 0],
    size: [u => 0.27 * k * dropScale(u), u => 0.44 * k * dropScale(u) * (0.86 + 0.3 * tau(u))],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.45, p: { slim: 0.58 },
  });

  fx.sprites({
    name: 'droplets', sprite: 'mote', at: start, count: Math.max(1, Math.round(p.droplets * fx.intensity)),
    emit: 0.05, life: [0.28, 0.5],
    from: { shape: 'disc', at: [0, 0.03], r: 0.08 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.04, 0], r: 0.07 }, tilt: 0.55, dragZ: 0.45 },
    dir: Math.PI / 2, spread: 1.0, speed: [1.5, 2.9], gravity: 13, drag: 0.2,
    size: [0.032 * k, 0.062 * k], sizeOver: keys([0, 0.7], [0.18, 1.1], [0.8, 0.75], [1, 0]),
    color: ['core', 'primary', 'accent'], alpha: 1,
    alphaOver: keys([0, 0], [0.08, 1], [0.75, 0.9], [1, 0]), glow: 0.55,
  });

  fx.sound('splash', { at: start, volume: 0.32, pitch: 1.15 });
  fx.sound('shimmer', { at: start + travel * D * 0.4, volume: 0.1, pitch: 1.08 });
}

export default defineEffect({
  id: 'water.wood-grain-raindrop-streak',
  title: 'Raindrop streaking along wood grain',
  category: 'water',
  use: 'Play on a rain-wet wooden deck or table when a drop strikes and a glint of its reflection streaks along the grain.',
  find: {
    en: ['raindrop on wet wood', 'reflection streaking along wood grain', 'rain hitting wooden deck', 'glint running along wet plank', 'single drop on timber'],
    zh: ['雨滴落湿木板', '木纹上的雨滴反光', '湿木头反光流动', '水滴打在木板上'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2,
  extent: 2.25,
  extentMax: 2.8,
  kind: 'reflect',
  objects: ['plank'],
  params: {
    length: { default: 2.1, min: 1.5, max: 2.75, about: 'Half the length of the wet plank along its grain.' },
    depth: { default: 1.05, min: 0.68, max: 1.35, about: 'Half the depth of the plank across its grain.' },
    grain: { default: 5.5, min: 3, max: 8.5, about: 'Growth lines per half depth of the wood.' },
    knot: { default: 0.26, min: 0.12, max: 0.4, about: 'Radius of the knot that bends the grain around it.' },
    reach: { default: 0.88, min: 0.5, max: 0.95, about: 'How far the reflection runs along the grain, as a share of the half length.' },
    wake: { default: 0.55, min: 0.25, max: 0.85, about: 'Length of the lit wake behind the head of the reflection, as a share of the half length.' },
    glint: { default: 1, min: 0.55, max: 1.5, about: 'Brightness and spread of the reflection and ripple glints.' },
    ripple: { default: 0.85, min: 0.45, max: 1.15, about: 'Reach of the ripple that spreads from the impact.' },
    droplets: { default: 12, min: 4, max: 28, about: 'Droplets thrown off the wood by the impact.' },
    travel: { default: 0.36, min: 0.22, max: 0.58, about: 'Fraction of the play the reflection takes to run the plank.' },
    fall: { default: 0.3, min: 0.16, max: 0.48, about: 'Seconds the raindrop takes to fall before it lands.' },
  },
  variants: {
    cedar: {
      about: 'Warm honey cedar with broad grain and a soft slow reflection that lingers on the boards.',
      colors: ['#e0a563', '#6c3a1e', '#ffd28f', '#fff6e2'],
      params: { grain: 7.5, knot: 0.36, droplets: 16, glint: 0.9, wake: 0.72 },
    },
    oak: {
      about: 'Dark oiled oak where a quick narrow bright streak races to the far edge.',
      colors: ['#b07a45', '#2c180c', '#f0c078', '#fff2d0'],
      params: { reach: 0.94, wake: 0.34, travel: 0.28, glint: 1.35, grain: 6.5, droplets: 20 },
    },
    monsoon: {
      about: 'A heavy slow drop raises a wide slow ripple and a broad wet reflection in cool rainwater tones.',
      colors: ['#8fd7ff', '#234a6e', '#d6f3ff', '#ffffff'],
      speed: 0.72, params: { ripple: 1.12, glint: 0.85, droplets: 26, travel: 0.46, fall: 0.44 },
    },
    still: {
      about: 'Pale weathered driftwood where the reflection glides quietly along the grain with no spray.',
      colors: ['#c8d6dd', '#5c6f7c', '#f2fbff', '#ffffff'],
      parts: { droplets: { off: true } },
      params: { glint: 0.8, wake: 0.78, travel: 0.52, fall: 0.22 },
    },
  },
  build(fx) { streak(fx, false); },
  reduced(fx) { streak(fx, true); },
});
