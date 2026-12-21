import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { powderLip } from '../../shapes/wet-powder-lip.ts';

export default defineEffect({
  id: 'earth.wet-powder-ring',
  title: 'Wet powder ring splash',
  category: 'earth',
  use: 'Play at the impact point when a drop hits loose powder and throws out a ring of damp clumps and fine dust.',
  find: {
    en: ['wet powder ring splashes', 'damp powder splatter', 'wet chalk splash', 'slurry impact ring', 'soggy flour spray'],
    zh: ['湿粉环形飞溅', '粉浆溅起', '潮湿粉末飞散', '水滴打在粉末上'],
  },
  events: ['water.splash', 'hit.heavy'], elemental: true,
  timing: 'once', duration: 0.95, extent: 1.85, extentMax: 2.55,
  kind: 'spray', objects: [],
  params: {
    radius: { default: 1.1, min: 0.75, max: 1.46, about: 'Radius of the deposited powder ring in units.' },
    width: { default: 0.17, min: 0.1, max: 0.24, about: 'Thickness of the piled lip relative to its spread.' },
    roughness: { default: 1, min: 0.4, max: 1.45, about: 'How far the damp clods break up the circular edge.' },
    count: { default: 34, min: 16, max: 60, about: 'Number of wet clumps and the matching amount of fine spray.' },
    grain: { default: 0.078, min: 0.05, max: 0.11, about: 'Half-width of the largest airborne grains in units.' },
    speed: { default: 4.8, min: 3.3, max: 6.1, about: 'Launch speed of the spray in units per second.' },
    settle: { default: 0.82, min: 0.56, max: 0.93, about: 'Seconds for the ring to crumble away.' },
  },
  variants: {
    plaster: { about: 'Heavy plaster leaves a broad pale collar and a few fat drops.', colors: ['#eadbbf', '#967b63', '#fff6da'], params: { grain: 0.11, width: 0.24, speed: 3.5, count: 19, settle: 0.93 } },
    pigment: { about: 'A quick burst of finely ground pigment spatters far beyond the rim.', colors: ['#f53472', '#701657', '#ffad52'], params: { count: 60, grain: 0.054, speed: 6, width: 0.1, settle: 0.62 } },
    mud: { about: 'Dark mud breaks into lumpy islands around a tight impact.', colors: ['#ad6539', '#4e2830', '#f8bc74'], params: { radius: 0.78, roughness: 1.4, grain: 0.105, speed: 3.7 }, parts: { dust: { off: true } } },
  },
  build(fx) {
    const { radius, width, roughness, count, grain, speed, settle } = fx.p as Record<'radius' | 'width' | 'roughness' | 'count' | 'grain' | 'speed' | 'settle', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const phase = fx.rand.range(0, 14);
    const launch = speed * k * (fx.reduced ? 0.6 : 1);
    const n = count * fx.intensity;
    const g = grain * k * (1 + 0.5 * fx.look.edge);
    const rim = fx.reduced ? 0.46 : 0.12;

    // The damp face stays on the floor. Its thin trailing ridge dries before the main deposit.
    fx.shape(powderLip, {
      name: 'deposit', space: 'ground', dur: settle, size: r * 1.5,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { phase, roughness: u => roughness * (0.35 + 0.65 * Math.min(1, u * 5)), radius: u => rim + (0.66 - rim) * ease.outCubic(Math.min(1, u * 2.25)),
        width: keys([0, 0.6 * width], [0.21, width], [0.55, width * 0.74], [1, width * 0.24]),
        erosion: keys([0, 0], [0.5, 0], [0.82, 0.29], [1, 1]) },
    });
    fx.shape(powderLip, {
      name: 'wetEdge', space: 'ground', at: 0.035, dur: settle * 0.62, size: r * 1.12,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.08,
      p: { phase: phase + 3, roughness: roughness * 0.55, radius: ramp(rim, 0.68, ease.outCubic),
        width: ramp(width * 0.81, width * 0.22), erosion: keys([0, 0], [0.42, 0], [1, 1]) },
    });

    // The low skirt skids radially; the denser pellets launch up through it and fall back.
    fx.field({
      name: 'spatter', space: 'ground', sprite: 'mote', count: n * 2.4, emit: 0.065, life: [0.32, 0.67],
      from3d: { shape: 'sphere', r: r * 0.14, at: [0, 0, r * 0.14] }, speed: [launch * 1.06, launch * 1.74], drag: 4.2, dragZ: 14,
      size: [g * 0.32, g * 0.82], aspect: [1, 1.34], rot: 'radial', sizeOver: fall(0.4),
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.field({
      name: 'clumps', sprite: 'mote', count: n, emit: 0.055, life: [0.31, 0.55],
      from3d: { shape: 'cone', r: r * 0.32, h: r * 0.14 }, dir: Math.PI / 2, spread: 2.24,
      speed: [launch * 0.65, launch * 1.18], gravity: 13 * k, drag: 1.75,
      size: [g * 0.65, g], aspect: [1, 1.8], rot: 'velocity', sizeOver: fall(0.48),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.08,
    });
    fx.field({
      name: 'dust', sprite: 'puff', at: 0.065, count: n * 4, emit: 0.095, life: [0.26, 0.54],
      from3d: { shape: 'cone', r: r * 0.46, h: r * 0.1 }, dir: Math.PI / 2, spread: 2.9,
      speed: [launch * 0.45, launch * 1.27], gravity: 3.4 * k, drag: 4.2,
      size: [g * 0.3, g * 0.77], sizeOver: keys([0, 0.4], [0.24, 1], [0.59, 0.82], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alphaOver: fall(0.35), glow: 0,
    });
    fx.sound('splash', { volume: 0.68 });
    fx.feel({ shake: 0.06 });
  },
});
