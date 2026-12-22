import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { pollenVeil } from '../../shapes/breathing-pollen.ts';

export default defineEffect({
  id: 'nature.breathing-pollen',
  title: 'Breathing pollen',
  category: 'nature',
  use: 'Anchor the cloud at a creature’s chest and set breath from 0 to 1 with its expansion, or let it breathe every three seconds.',
  find: {
    en: ['pollen expands with creature breathing', 'breathing pollen cloud', 'spores swell and contract', 'pulsing flower dust', 'inhale and exhale pollen aura'],
    zh: ['随生物呼吸扩张的花粉云', '呼吸花粉', '孢子随呼吸收缩', '花粉光环', '呼吸起伏的花尘'],
  },
  events: ['buff.regen'],
  timing: 'reactive', duration: 3, release: 0.55, elemental: true,
  extent: 1.85, extentMax: 2.35, kind: 'motes', objects: [],
  params: {
    radius: { default: 1.78, min: 1.15, max: 2.25, about: 'Half-width of the air pocket at full expansion.' },
    depth: { default: 0.51, min: 0.24, max: 0.62, about: 'Fraction of the radius drawn back on each breath.' },
    exhale: { default: 0.39, min: 0.26, max: 0.68, about: 'Fraction of a cycle spent swelling before the pollen returns.' },
    height: { default: 0.81, min: 0.55, max: 1, about: 'Height of the pollen cloud relative to its width.' },
    count: { default: 6, min: 4, max: 8, about: 'Grain spacing measured in clusters per radius.' },
    size: { default: 0.19, min: 0.14, max: 0.24, about: 'Size of a grain relative to the space around it.' },
    curl: { default: 0.58, min: 0.1, max: 1.1, about: 'Twist in radians between the inner and outer pollen.' },
  },
  variants: {
    sleepy: {
      about: 'Violet grains hover in long, shallow breaths around a sleeping creature.',
      colors: ['#8950ce', '#532b95', '#338eba'], speed: 0.65, params: { depth: 0.26, radius: 1.8, curl: 0.15, size: 0.22, count: 5 },
    },
    hayFever: {
      about: 'A quick breath sends a dense, wide yellow cloud out over the grass.',
      colors: ['#ffcd49', '#cd781a', '#f4ff90'], speed: 1.4, params: { count: 8, height: 0.57, exhale: 0.26, radius: 2.15 },
    },
    nightBloom: {
      about: 'Large mint and violet spores twist in a deep round breath.',
      colors: ['#64ffbd', '#ac57ed', '#e6ffaa'], params: { count: 4, height: 1, size: 0.24, depth: 0.6, curl: 1.08 },
    },
  },
  build(fx) {
    const { radius, depth, exhale, height, count, size, curl } = fx.p as Record<
      'radius' | 'depth' | 'exhale' | 'height' | 'count' | 'size' | 'curl', number>;
    const calm = fx.reduced ? 0.2 : 1;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * TAU;
    const close = { size: keys([0, 1], [0.25, 0.8], [0.72, 0]) };

    // The air nearest the chest turns first; the loose outer dust follows a fraction later.
    const breath = (u: number, lag: number) => {
      const t = (u + 1 - lag) % 1;
      const stroke = t < exhale ? t / exhale : (1 - t) / (1 - exhale);
      const live = fx.input('breath', 0.5 - 0.5 * Math.cos(Math.PI * stroke));
      return 0.55 + calm * (Math.max(0, Math.min(1, live)) - 0.55);
    };
    for (const [name, span, lag, rows, weight, turn, color, color2, zDepth, facing] of [
      ['dust', 1, 0.055, 1.38, 0.94, 1, 'secondary', 'primary', -0.26, [0, 0.24, 0.971]],
      ['pollen', 0.96, 0.025, 0.83, 1.23, -0.7, 'primary', 'accent', 0.02, [0.28, -0.08, 0.957]],
      ['clusters', 0.8, 0, 0.54, 1.22, 0.85, 'accent', 'secondary', 0.28, [0.16, 0.58, 0.799]],
    ] as const) {
      const salt = fx.rand.next() * 15;
      const width = (u: number) => r * span * (1 - depth * (1 - breath(u, lag)));
      fx.shape(pollenVeil, {
        name, size: [width, u => height * width(u)], close, facing,
        pos: u => [
          0.035 * r * Math.sin(salt) * breath(u, lag),
          r * 0.085 * (breath(u, lag) - 0.5),
          r * zDepth * (0.45 + 0.55 * breath(u, lag)),
        ],
        color, color2, color3: 'core', glow: name === 'dust' ? 0.24 : 0.5,
        p: {
          rows: rows * count, salt, detail: name === 'dust' ? 0 : 1,
          grain: u => size * weight * (1.15 - 0.15 * breath(u, lag)),
          swirl: u => turn * curl * (breath(u, lag) - 0.4),
          sway: u => calm * Math.sin(TAU * u + phase + salt),
        },
      });
    }
    fx.sprites({
      name: 'floaters', sprite: 'mote', rate: count * 2.6 * fx.intensity, life: [0.52, 1],
      from: { shape: 'disc', r: r * 0.23 },
      depthOffset: p => (p.r[3]! - 0.5) * 1.45 * r * (0.45 + 0.55 * p.u),
      speed: [0.08 * r * calm, 0.33 * r * calm],
      gravity: -0.18 * r * calm, drag: 1.25, size: [0.1 * r * size, 0.19 * r * size],
      alphaOver: fade(0.28, 0.48), color: ['secondary', 'primary', 'accent'], glow: 0.5,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
    fx.sound('heal', { loop: true, volume: 0.12, pitch: 0.78 });
  },
});
