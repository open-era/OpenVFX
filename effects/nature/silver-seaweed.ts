import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { kelpBlade } from '../../shapes/silver-seaweed.ts';

type Params = 'count' | 'height' | 'spread' | 'width' | 'sway' | 'curl' | 'rim' | 'bubbles';

export default defineEffect({
  id: 'nature.silver-seaweed',
  title: 'Silver-edged seaweed',
  category: 'nature',
  use: 'Place the root on a reef or aquarium floor for dark waving kelp edged in silver and releasing tiny bubbles.',
  find: {
    en: ['silver outlined dark seaweed', 'silver-edged kelp', 'underwater plant', 'swaying seaweed', 'dark rippling fronds', 'aquarium vegetation'],
    zh: ['银边深色海藻', '银色轮廓海草', '水下植物', '摇曳的海带', '水族箱水草'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.8,
  center: [0, 1.5], extent: 1.92, extentMax: 2.62,
  kind: 'strips', objects: ['tallBlades', 'sideBlades', 'youngBlades'],
  params: {
    count: { default: 7, min: 5, max: 10, about: 'How many individual kelp blades rise from the holdfast.' },
    height: { default: 3, min: 2.3, max: 3.6, about: 'Height of the tallest blade above the seabed.' },
    spread: { default: 1.12, min: 0.75, max: 1.46, about: 'How far the outside blades fan out to each side.' },
    width: { default: 0.19, min: 0.13, max: 0.26, about: 'Half-width of the broad folded part of a blade.' },
    sway: { default: 0.32, min: 0.12, max: 0.49, about: 'Distance the current sweeps the tips from side to side.' },
    curl: { default: 0.14, min: 0.06, max: 0.22, about: 'Depth of the smaller bends travelling up each blade.' },
    rim: { default: 0.026, min: 0.016, max: 0.043, about: 'Thickness of the silver edging along both sides of each blade.' },
    bubbles: { default: 4, min: 1, max: 9, about: 'Number of bubbles released per second from between the blades.' },
  },
  variants: {
    eelgrass: { about: 'A dense fan of slender green ribbons for a shallow lagoon.', colors: ['#297663', '#113936', '#60ae83', '#d4f7bf'], params: { count: 10, width: 0.13, curl: 0.065, spread: 1.38, rim: 0.016 } },
    blackTide: { about: 'Broad black blades with a forceful sweep for a strong current.', params: { count: 5, width: 0.26, sway: 0.49, curl: 0.21, bubbles: 8 }, speed: 1.45 },
    coralGarden: { about: 'A low rose and plum tuft for the sheltered side of a reef.', colors: ['#a04266', '#32143e', '#d87377', '#ffdaac'], params: { height: 2.3, spread: 1.4, sway: 0.13, bubbles: 2 }, speed: 0.7 },
  },
  build: blades(1),
  reduced: blades(0.12),
});

function blades(motion: number) {
  return function build(fx: Fx<Params>) {
    const { count, height, spread, width, sway, curl, rim, bubbles } = fx.p as Record<Params, number>;
    const n = Math.max(5, Math.round(count + 2 * (Math.sqrt(fx.intensity) - 1)));
    const phase = fx.rand.next() * TAU;
    const span = spread + sway + curl + 1.45 * width;
    const close = { size: keys([0, 1], [0.76, 1], [0.88, 0]), p: { open: keys([0, 1], [0.18, 0.91], [0.54, 0.24], [0.75, 0]) } };
    // Fan blades radially in yaw and Z around the holdfast so the kelp tuft reads volumetric from every angle.
    for (let i = 0; i < n; i++) {
      const young = i >= n - 2;
      const side = young ? (i === n - 2 ? -0.31 : 0.38) : 2 * i / (n - 3) - 1;
      const name = young ? 'youngBlades' : Math.abs(side) > 0.68 ? 'sideBlades' : 'tallBlades';
      const length = young ? 0.36 + 0.19 * fx.rand.next() : 1 - 0.32 * Math.abs(side) - 0.1 * fx.rand.next();
      const tint = fx.recoloured(name);
      const yaw = young ? (i === n - 2 ? -0.58 : 0.62) : side * 1.05;
      const z = young ? (i === n - 2 ? 0.14 : 0.2) : -0.18 + 0.16 * Math.abs(side) + (i % 2 ? 0.08 : -0.08);
      fx.shape(kelpBlade, {
        name, size: [span, 0.56 * height], pos: [0, 0.5 * height, z],
        facing: [Math.sin(yaw), 0, Math.cos(yaw)], glow: 0, close,
        color: young ? 'accent' : 'primary', color2: name === 'sideBlades' ? 'accent' : 'secondary',
        color3: fx.recoloured(name, true) ? 'primary' : 'core',
        p: {
          height, span, length, rim, natural: tint ? 0 : 1, root: side * spread * 0.19,
          lean: side * spread * 0.81, width: width * (0.83 + 0.22 * fx.rand.next()),
          bend: sway * length, curl: curl * (0.68 + 0.32 * length),
          phase: phase + side * 2.8 + fx.rand.next() * 1.7, fold: TAU * fx.rand.next(),
          tide: u => motion === 1 ? TAU * u : motion * Math.sin(TAU * u),
        },
      });
    }
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate: bubbles * fx.intensity, life: [1.4, 2],
      from: { shape: 'line', from: [-0.62 * spread, 0.18], to: [0.62 * spread, 0.18] },
      gravity: -0.46 * height, speed: 0, size: [0.028, 0.062], sizeOver: keys([0, 0], [0.2, 0.78], [0.8, 1], [1, 0]),
      color: ['secondary', 'primary', 'core'], glow: 0.22,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.95 * spread + 0.35 * p.u),
      close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.sound('water', { loop: true, volume: 0.12 });
  };
}
