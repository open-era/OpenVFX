import { defineEffect, ease, fade, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crowdFigure, crowdMirrorFigure, wetRipples } from '../../shapes/crowd-reflection-warp.ts';

type Params = 'count' | 'span' | 'height' | 'stretch' | 'ripple' | 'waves' | 'swells' | 'glints' | 'cheer';

interface Person {
  x: number;
  h: number;
  pose: number;
  build: number;
  hair: number;
  lean: number;
  reach: number;
  lag: number;
  phase: number;
}

function floodedPlaza(fx: Fx<Params>, calm: boolean) {
  const { count, span, height, stretch, ripple, waves, swells, glints, cheer } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.4 : 1;
  const n = Math.round(count);
  const cycles = Math.round(swells);
  const phase0 = fx.rand.angle();
  const close = { size: ramp(1, 0, ease.inOut) };
  const fit = 0.8;
  const crowdFit = 0.5;
  const fill = 1.111;

  const people: Person[] = [];
  for (let i = 0; i < n; ++i) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const rReach = fx.rand.next();
    people.push({
      x: (t * 2 - 1) * span * 0.93 + fx.rand.range(-0.09, 0.09) * Math.min(1, span / 1.8),
      h: height * fx.rand.range(0.86, 1.06),
      pose: fx.rand.next(),
      build: fx.rand.next(),
      hair: fx.rand.next(),
      lean: fx.rand.range(-0.85, 0.85),
      reach: cheer * (0.35 + 0.53 * rReach * rReach),
      lag: fx.rand.range(-0.35, 0.35),
      phase: fx.rand.angle(),
    });
  }

  // One rising swell sweeps the whole row together; each figure lags a little across the group.
  const swellAt = (u: number, p: Person): number => {
    const w = 0.5 - 0.5 * Math.cos(TAU * cycles * u + p.x * 0.55 + p.lag);
    return w * Math.sqrt(w);
  };
  const liftAt = (u: number, p: Person): number => motion * stretch * swellAt(u, p);

  // The crowd itself, standing at the waterline.
  for (const p of people) {
    const H = p.h * 0.5;
    fx.shape(crowdFigure, {
      name: 'crowd',
      pos: [p.x * k, 0.9868 * H * k],
      size: [crowdFit * H * k, fill * H * k],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      close,
      p: { pose: p.pose, build: p.build, hair: p.hair, lean: p.lean, reach: p.reach, fit: crowdFit },
    });
  }

  // Mirrored silhouettes drawn over the crowd: the swell stretches and lifts them upward past the row.
  for (const p of people) {
    const H = p.h * 0.5;
    fx.shape(crowdMirrorFigure, {
      name: 'reflections',
      pos: (u: number) => [p.x * k, H * (1.9182 * liftAt(u, p) - 0.9868) * k] as const,
      size: [fit * H * k, (u: number) => fill * H * (1 + liftAt(u, p)) * k] as const,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.35, close,
      p: {
        pose: p.pose, build: p.build, hair: p.hair, lean: p.lean, reach: p.reach,
        ripple: (u: number) => motion * ripple * (0.5 + 0.5 * swellAt(u, p)),
        rippleFreq: waves,
        ripplePhase: (u: number) => p.phase + TAU * cycles * u + p.x * 0.85,
        fit,
      },
    });
  }

  // The wet floor: a wavy bright waterline with broken ripple lines drifting on its surface.
  fx.shape(wetRipples, {
    name: 'water',
    pos: [0, 0],
    size: [(span + 0.5) * k, 0.52 * k],
    color: 'accent', color2: 'core', glow: 0.25, close,
    p: { phase: phase0, wave: waves * 1.1, lines: 4, cycles, glow: 0.5 },
  });

  // Bright motes lifting off the waterline, the upward pull of the swell made visible.
  fx.sprites({
    name: 'glints', sprite: 'mote', rate: glints * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'line', from: [-span * 0.88 * k, 0.04], to: [span * 0.88 * k, 0.04] },
    dir: Math.PI / 2, spread: 0.85, speed: [0.12, 0.45],
    gravity: calm ? -0.28 : -0.55, drag: 0.35,
    size: [0.04, 0.085], sizeOver: (u: number) => 1 - 0.3 * u,
    alphaOver: fade(0.12, 0.55),
    color: ['core', 'accent', 'primary'], glow: 0.9,
    close: { size: ramp(1, 0, ease.in) },
  });

  fx.sound('rain', { loop: true, volume: 0.16, pitch: 0.7 });
}

export default defineEffect({
  id: 'water.crowd-reflection-warp',
  title: 'Crowd reflections warping upward',
  category: 'water',
  use: 'Place at the wet ground line of a crowd scene when the mirror images in the flooded floor should swell and stretch upward in a rising wave.',
  find: {
    en: [
      'crowd reflections warping upward',
      'mirrored crowd stretched tall in a puddle',
      'warped reflections rising off wet pavement',
      'silhouettes reflected in flooded plaza',
      'rippling crowd mirror images',
    ],
    zh: ['人群倒影向上扭曲', '人群倒影被拉长上升', '湿地面上的人群倒影', '水波把倒影向上拉长', '广场人群的镜像'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.55, attack: 0.25,
  extent: 2.7, extentMax: 3.5,
  kind: 'reflect', objects: ['crowd'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of people standing in the crowd and mirrored below.' },
    span: { default: 1.9, min: 1.3, max: 2.6, about: 'Half width of the crowd row along the waterline.' },
    height: { default: 1.45, min: 1.05, max: 2, about: 'Average height of the figures in units.' },
    stretch: { default: 0.95, min: 0.2, max: 1, about: 'How far the swell stretches the mirrored silhouettes upward past their mirror height.' },
    ripple: { default: 0.2, min: 0.03, max: 0.27, about: 'How far the water bends the reflections sideways.' },
    waves: { default: 2.8, min: 1.2, max: 5, about: 'Tightness of the ripples and waterline waves.' },
    swells: { default: 1, min: 1, max: 3, about: 'Whole rising swells in each three second loop, rounded to a whole number.' },
    glints: { default: 10, min: 3, max: 22, about: 'Rising sparkles per second lifting off the wet ground.' },
    cheer: { default: 0.75, min: 0, max: 1, about: 'How high the crowd lifts its arms; 0 leaves every arm down.' },
  },
  variants: {
    stillMirror: {
      about: 'A calm, cool mirror where the crowd reflects almost straight and only thin ripples move.',
      params: { stretch: 0.22, ripple: 0.05, waves: 1.4, swells: 1, glints: 3 },
      speed: 0.55,
      colors: ['#2f6fa8', '#123a5e', '#9fe8ff', '#f2ffff'],
    },
    deepSwell: {
      about: 'A big copper swell heaves tall stretched silhouettes high above the crowd in two heavy cycles.',
      params: { stretch: 0.95, ripple: 0.23, waves: 4.6, swells: 2, height: 1.95, span: 2.5, glints: 22 },
      speed: 1.15,
      colors: ['#ffb347', '#7b2d5e', '#ff6a4d', '#fff0c2'],
    },
    ghostTide: {
      about: 'Only the tall violet warped reflections rise from the water, with the crowd itself hidden behind the tide.',
      params: { count: 7, span: 2.4, stretch: 0.85, ripple: 0.2, waves: 3.4, swells: 2 },
      parts: { crowd: { off: true } },
      colors: ['#c77dff', '#4b1e8c', '#ffb3ec', '#f6e6ff'],
    },
  },
  build(fx) { floodedPlaza(fx, false); },
  reduced(fx) { floodedPlaza(fx, true); },
});
