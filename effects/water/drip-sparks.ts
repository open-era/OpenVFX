import { bump, defineEffect, fall, keys } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.drip-sparks', title: 'Glowing sparks from a drip', category: 'water',
  use: 'Place the origin under a wet edge to let a bead swell and throw off glowing sparks as it breaks free.',
  find: {
    en: ['glowing sparks from drip', 'spark shedding droplet', 'dripping liquid sparks', 'magic drop breaks free', 'sparkling leak'],
    zh: ['水滴迸出发光火花', '滴水溅出星火', '发光液滴', '魔法水滴脱落'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.04, elemental: true,
  kind: 'drops', objects: [], center: [0, -0.88], extent: 1.83, extentMax: 2.75,
  params: {
    radius: { default: 0.28, min: 0.18, max: 0.38, about: 'Radius of the bead just before it comes loose.' },
    length: { default: 0.85, min: 0.48, max: 1.16, about: 'Length of the liquid thread at the break.' },
    gather: { default: 0.36, min: 0.24, max: 0.43, about: 'Seconds the bead takes to fill and stretch.' },
    count: { default: 21, min: 9, max: 36, about: 'Number of glowing streaks fanning from the drip.' },
    speed: { default: 6.5, min: 4.2, max: 8.6, about: 'Launch speed of the fastest sparks in units per second.' },
    spread: { default: 3.8, min: 1.8, max: 5.6, about: 'Opening of the fan around the neck in radians.' },
    weight: { default: 12, min: 6, max: 17, about: 'Downward acceleration of the free droplet in units per second squared.' },
    glint: { default: 0.115, min: 0.073, max: 0.16, about: 'Half-width of the last twinkling sparks.' },
  },
  variants: {
    molten: { about: 'A heavy copper drip spits a dense shower of hot sparks in all directions.',
      colors: ['#ff941e', '#cf3212', '#ffe358', '#fff7cc'], params: { radius: 0.36, weight: 16, count: 34, spread: 5.3, gather: 0.41 } },
    dew: { about: 'A cool bead hangs close to a leaf and releases a slow fan of broad glints.',
      colors: ['#20bca6', '#155aa8', '#76df63', '#cefff8'], params: { radius: 0.33, length: 0.59, count: 16, speed: 5.2, weight: 7, glint: 0.15, spread: 4.8 } },
    fountain: { about: 'A long violet thread snaps into a narrow upward jet of stars.',
      colors: ['#cc84ff', '#6542d2', '#ff9ed4'], params: { length: 1.14, spread: 1.85, speed: 8, glint: 0.15, gather: 0.26 } },
    browSparks: { about: 'A small gold bead hung at a brow sheds a narrow shower of warm sparks that falls downward.',
      colors: ['#ffd35c', '#d98a14', '#a8440c', '#fff3c4'],
      params: { radius: 0.24, length: 0.48, gather: 0.24, count: 36, speed: 4.2, spread: 1.8, weight: 8, glint: 0.073 },
      parts: { snap: { off: true }, glints: { off: true }, sparks: { rotation: Math.PI, offset: [0, -1.18], stretch: [0.8, 1.9], size: 0.8 } } },
    slicedDew: { about: 'A pale dewy bead is cut free at the neck and bursts into a wide fast fan of sparks instead of falling as a drop.',
      colors: ['#7fe0ff', '#3a8fe0', '#d4fbff', '#ffffff'],
      params: { radius: 0.33, length: 0.55, gather: 0.27, count: 32, speed: 8.2, spread: 5.4, weight: 7, glint: 0.12 },
      parts: { bead: { density: 0 }, snap: { size: 1.05, stretch: [1.8, 0.5], glow: 1.2 }, sparks: { size: 1.05 }, glints: { size: 1.1 } } },
    fingertipDew: { about: 'Small clear dewdrops bead up on a fingertip, then twinkle and shrink away into a few rising glints.',
      colors: ['#8ef2ff', '#3ba7e6', '#e6fbff', '#ffffff'], gravity: -0.6,
      params: { radius: 0.2, length: 0.48, gather: 0.24, count: 12, speed: 4.2, spread: 1.8, weight: 6, glint: 0.15 },
      parts: { thread: { off: true }, snap: { off: true }, sparks: { off: true },
        bead: { size: 1.2, sprite: 'disc' }, glints: { size: 1.45, glow: 1.1, delay: 0.06 } } },
  },
  build(fx) {
    const { radius, length, gather, count, speed, spread, weight, glint } = fx.p as Record<
      'radius' | 'length' | 'gather' | 'count' | 'speed' | 'spread' | 'weight' | 'glint', number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const reach = length * (fx.reduced ? 0.66 : 1);
    const lean = fx.rand.range(-0.14, 0.14) * reach;
    const tip = [lean, -reach] as const;
    const swell = keys([0, 0.25], [0.4, 0.75], [0.78, 1], [1, 0.91]);
    const depth = (u: number) => reach * (0.14 + 0.38 * u + 0.48 * u ** 3);
    const x = (u: number) => lean * u * u;
    const neck = keys([0, 0.6], [0.38, 1.1], [0.73, 0.65], [1, 0.11]);
    // The meniscus narrows halfway down while the lower end feeds the bulb.
    fx.ribbon({ name: 'thread', dur: gather, segments: 24,
      path: (s, u) => [x(u) * s * s, -depth(u) * s],
      width: u => r * neck(u), taper: s => 0.3 + 2.2 * (1 - s) ** 5 + 1.7 * s ** 3,
      color: ['secondary', 'primary', 'accent', 'primary'], glow: 0.34 });
    if (!flat) fx.shape(glow, { name: 'bead', dur: gather, pos: u => [x(u), -depth(u)],
      size: u => 2.7 * r * swell(u), color: 'secondary', color2: 'accent', alpha: 0.68, glow: 1 });
    fx.shape(disc, { name: 'bead', dur: gather, pos: u => [x(u), -depth(u)],
      size: [u => 1.78 * r * swell(u), u => (1.77 + 0.61 * u) * r * swell(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.55, hole: -0.2, bloom: 0 }, glow: 0.32 });
    fx.shape(disc, { name: 'bead', dur: gather, pos: u => [x(u) - 0.32 * r * swell(u), -depth(u) + 0.29 * r * swell(u)],
      size: [u => 0.35 * r * swell(u), u => 0.63 * r * swell(u)], rot: -0.42,
      color: 'accent', color2: 'core', p: { radius: 0.55, hole: -0.2, bloom: 0 }, glow: 0.8 });

    // Break at the same point for every palette. Only free particles catch the wind.
    const loose = { name: 'bead', at: gather, from: { shape: 'point', at: tip }, count: 1, life: 0.54,
      speed: 0, gravity: weight * (fx.reduced ? 0.4 : 1), rot: -Math.PI / 2,
      sizeOver: keys([0, 1], [0.26, 0.87], [0.66, 0.62], [0.96, 0]), alphaOver: 1 } as const;
    if (!flat) fx.sprites({ ...loose, sprite: 'glow', size: 2.7 * r, color: 'primary', alpha: 0.6, glow: 1 });
    fx.sprites({ ...loose, sprite: 'drop', size: r * (flat ? 0.85 : 1.56), aspect: 1.32,
      color: ['secondary', 'primary', 'accent', 'secondary'], glow: 0.34 });
    fx.sprites({ ...loose, sprite: 'disc', size: r * (flat ? 0.2 : 0.33), color: 'core', glow: 0.72 });
    const turn = fx.rand.angle();
    const open = bump(0.34);
    fx.shape(burst, { name: 'snap', pos: tip, at: gather - 0.04, dur: 0.22, rot: turn,
      size: u => r * (fx.reduced ? 1.5 : 2.7) * open(u), color: 'accent', color2: 'core',
      p: { spikes: 6, sharp: 2.6, inner: 0.12, jitter: 0.32 }, glow: 0.88 });
    const shine = glint * (flat ? 1.2 : 2.05) * k;
    const drift = speed * (fx.reduced ? 0.48 : 1);
    // Two lips peel away on either side of the neck, leaving the centre clear.
    const total = Math.round(count * fx.intensity);
    const first = Math.round(total * fx.rand.range(0.42, 0.58));
    for (const side of [-1, 1]) {
      const jet = drift * fx.rand.range(0.87, 1.04);
      fx.sprites({ name: 'sparks', sprite: 'spark', at: gather + (side > 0 ? 0.024 : 0),
        from: { shape: 'point', at: [lean + side * r * 0.34, -reach + r * 0.3] },
        count: side < 0 ? first : total - first, emit: 0.048, life: [0.23, 0.41],
        dir: Math.PI / 2 - side * spread * 0.29 + lean, spread: spread * 0.4,
        speed: [jet * 0.46, jet], gravity: weight * 0.55, drag: 2.6,
        size: [0.048 * k, 0.086 * k], aspect: fx.reduced ? 1.3 : 2.3, rot: 'velocity',
        velocityStretch: { amount: 0.42, max: 4.1 }, sizeOver: fall(0.24),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9 });
    }
    fx.sprites({ name: 'glints', at: gather + 0.015, from: { shape: 'point', at: tip },
      sprite: 'flare', count: Math.round(count * 0.54 * fx.intensity), emit: 0.065, life: [0.34, 0.52],
      dir: Math.PI / 2 - lean, spread: spread * 1.06, speed: [0.47 * drift, 0.95 * drift],
      gravity: 5, drag: 2.35, size: [0.7 * shine, 1.28 * shine], rot: [-0.4, 0.4], spin: [-2, 2],
      sizeOver: keys([0, 0.1], [0.35, 1], [0.55, 0.54], [0.69, 0.85], [0.98, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fall(0.74), glow: 0.93 });
    fx.light({ name: 'snap', pos: tip, at: gather, dur: 0.2, intensity: fall(0.1), radius: 4 * r, color: 'accent' });
    fx.sound('hit', { at: gather, pitch: 1.85, volume: 0.16 });
  },
});
