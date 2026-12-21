import { defineEffect, ease, fade, fall, keys, materialShape, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { splash } from '../../shapes/matter.ts';
import { bouncingBead, rippleCrest } from '../../shapes/water-rhythmic-droplet-bounce.ts';

type Param = 'beats' | 'reach' | 'bounce' | 'beadSize' | 'drops' | 'spray' | 'echoes' | 'crestWidth';

function bounceBody(fx: Fx<Param>, calm: boolean) {
  const { beats, reach, bounce, beadSize, drops, spray, echoes, crestWidth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const interval = fx.duration / Math.max(1, Math.round(beats));
  const lift = bounce * k * (calm ? 0.32 : 1);
  const span = reach * k;
  const crestBox = span * 1.02;
  const calmer = calm ? 0.6 : 1;
  // Seed picks the impact spot, the ripple glints and the splash lean so two plays never look alike.
  const drift = fx.rand.range(-0.16, 0.16);
  const phase = fx.rand.range(0, Math.PI * 2);
  const lean = fx.rand.range(-0.22, 0.22);
  const glint = fx.rand.range(0.2, 0.9);
  const bx = drift * k;
  // Start the first beat just after the loop point so the landing lands inside the period, not on its seam.
  const beatAt = 0.01;
  const close = { size: (v: number) => Math.max(0, 1 - v / 0.82) ** 2 };

  // The bead rides a periodic bounce: squashed at the waterline on each landing, stretched at the top.
  const bob = (u: number) => Math.sin(Math.PI * u);
  const arc = (u: number) => Math.sin(Math.PI * u) ** 1.45;
  const halfW = (u: number) => beadSize * k * (1.08 - 0.2 * bob(u));
  const halfH = (u: number) => beadSize * k * (0.8 + 0.34 * bob(u));
  const yOf = (u: number) => lift * arc(u) + halfH(u);
  const swell = (u: number) => 1 - (1 - u) ** 2.4;

  // 1. The bead itself: a shape on a timed path, so wind and lift cannot blow it off its beat.
  fx.shape(bouncingBead, {
    name: 'bead', at: beatAt, dur: interval, loop: true,
    pos: (u) => [bx + drift * 0.14 * Math.sin(Math.PI * u), yOf(u)],
    size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.28, close,
  });

  // 2. The raised ripple ridge: a real 3D torus on the ground that erodes into foam as it spreads.
  fx.mesh({
    name: 'ripples', geometry: 'ring3', at: beatAt, dur: interval, loop: true,
    count: 1, pos: [bx, 0, 0.03],
    size: (u) => span * (0.16 + 0.62 * swell(u)),
    erode: keys([0, 0], [0.32, 0], [0.72, 1], [1, 1]),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.5, close,
    fallback: {
      shape: ring,
      spec: {
        name: 'ripples', at: beatAt, dur: interval, loop: true, space: 'ground', pos: [bx, 0], size: span,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35, close,
        alpha: keys([0, 0.96], [0.4, 0.8], [0.72, 0], [1, 0]),
        p: {
          radius: (u) => 0.16 + 0.62 * swell(u),
          width: keys([0, 0.16], [0.35, 0.13], [0.7, 0.06], [1, 0.03]),
        },
      },
    },
  });

  // 3. Thin ripple crests brushed across the water surface, with glints running along the leading line.
  fx.shape(rippleCrest, {
    name: 'crests', space: 'ground', at: beatAt, dur: interval, loop: true,
    pos: [bx, 0.01], size: crestBox,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.34, close,
    alpha: keys([0, 1], [0.5, 0.85], [0.82, 0.16], [0.95, 0], [1, 0]),
    p: {
      radius: (u) => 0.14 + 0.78 * swell(u),
      width: crestWidth * k / crestBox,
      echoes: Math.round(echoes),
      bend: 0.022,
      glint,
      phase,
    },
  });

  // 4. The crown of water kicked up at the instant of each landing, upright on the surface.
  const crownSize = (0.36 + 0.26 * bounce) * k * calmer;
  fx.shape(splash, {
    name: 'crown', at: beatAt, dur: interval, loop: true, pos: [bx, crownSize * 0.66], rot: lean * 0.5,
    size: crownSize, ...materialShape('water'), glow: 0.2, close,
    alpha: keys([0, 1], [0.55, 0.95], [0.88, 0], [1, 0]),
    p: { age: keys([0, 0], [0.55, 0.6], [1, 1]), lift: 1, spread: 1 },
  });

  // 5. Loose droplets thrown up and out in 3D by the impact, falling back with real gravity.
  const S = spray * k * (calm ? 0.55 : 1);
  fx.sprites({
    name: 'splash', sprite: 'drop', at: beatAt, dur: interval, loop: true,
    count: Math.max(1, Math.round(drops * fx.intensity * (calm ? 0.4 : 1))), emit: 0,
    life: [interval * 0.5, interval * 0.92],
    from: { shape: 'disc', r: beadSize * k * 0.3, at: [bx, 0.03] },
    flight: { from3d: { shape: 'sphere', at: [bx, 0.05, 0], r: beadSize * k * 0.36 }, tilt: lean, dragZ: 1.5 },
    dir: Math.PI / 2, spread: 0.9,
    speed: [1.5 * S, 3.2 * S], gravity: 7.2 * S, drag: 0.6,
    size: [beadSize * k * 0.28, beadSize * k * 0.6],
    sizeOver: fall(0.5), aspect: [1, 1.35], rot: 'velocity', velocityStretch: 0.14,
    color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fade(0.06, 0.45), glow: 0.42, close,
  });

  fx.sound('water', { loop: true, volume: calm ? 0.14 : 0.22, pitch: 0.92 });
  fx.sound('drip', { at: 0.03, volume: 0.3, pitch: 1.06 });
}

export default defineEffect({
  id: 'water.rhythmic-droplet-bounce',
  title: 'Rhythmic droplet bounce',
  category: 'water',
  use: 'Place at a pond or puddle where one droplet keeps bouncing in place, sending a ring outward in step with every landing.',
  find: {
    en: ['bouncing droplet makes rhythmic ripples', 'bouncing water drop rhythm', 'single drop bouncing ripples', 'repeating droplet bounce rings', 'rhythmic water ripples'],
    zh: ['弹跳的水珠荡起节拍波纹', '水珠反复弹跳涟漪', '水滴弹跳节奏波纹', '单颗水珠弹跳水波'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 2, attack: 0, release: 0.5,
  extent: 2.1, extentMax: 2.85, center: [0, 0.5],
  kind: 'rings', objects: [], elemental: true,
  params: {
    beats: { default: 5, min: 2, max: 6, about: 'Rebounds and ripple rings sent out in each loop.' },
    reach: { default: 1.85, min: 1.2, max: 2.5, about: 'Farthest radius the ripple rings spread to in world units.' },
    bounce: { default: 1.55, min: 0.7, max: 2.2, about: 'Height the bead rebounds above the water in world units.' },
    beadSize: { default: 0.34, min: 0.2, max: 0.46, about: 'Radius of the bouncing droplet in world units.' },
    drops: { default: 12, min: 5, max: 18, about: 'Droplets thrown up by each landing.' },
    spray: { default: 1, min: 0.55, max: 1.5, about: 'Strength and height of the splash droplets.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Concentric ripple crests drawn on the water at each landing.' },
    crestWidth: { default: 0.085, min: 0.045, max: 0.14, about: 'Thickness of the thin ripples brushed across the water surface.' },
  },
  variants: {
    heavy: {
      about: 'A bigger, heavier drop makes a low broad slap and wide rings.',
      speed: 0.85,
      params: { bounce: 1.15, beadSize: 0.44, reach: 2.25, drops: 16, spray: 1.25, crestWidth: 0.12 },
    },
    pebble: {
      about: 'A tiny quick bead skips in fast, tight ripples with almost no splash.',
      params: { beats: 6, reach: 1.35, bounce: 0.85, beadSize: 0.2, drops: 5, spray: 0.55, echoes: 1, crestWidth: 0.055 },
    },
    slowSwell: {
      about: 'Three slow moonlit rebounds send wide blue rings across still water.',
      colors: ['#3d8bd9', '#1b3a78', '#9fe8ff', '#f2fcff'],
      speed: 0.78,
      params: { beats: 3, reach: 2.45, bounce: 1.1, beadSize: 0.38, drops: 9, spray: 0.8, echoes: 3, crestWidth: 0.105 },
    },
    fountain: {
      about: 'A tall hard rebound throws a fountain of droplets above bright narrow rings.',
      params: { bounce: 2.1, beadSize: 0.34, reach: 1.7, drops: 18, spray: 1.5, beats: 5, echoes: 1, crestWidth: 0.06 },
      parts: { crown: { off: true } },
    },
  },
  build(fx) { bounceBody(fx, false); },
  reduced(fx) { bounceBody(fx, true); },
});
