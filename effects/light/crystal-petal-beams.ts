import { defineEffect, ease } from '../../core/index.ts';
import { crystalPetals } from '../../shapes/crystal-petals.ts';

function progress(t: number, start: number, length: number) {
  const u = Math.max(0, Math.min(1, (t - start) / length));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'light.crystal-petal-beams',
  title: 'Crystal petal beams',
  category: 'light',
  use: 'Place at a spell focus to open a crystal flower and send a colored beam out of each petal tip.',
  find: {
    en: ['crystal petals cast colored beams', 'prism flower', 'gem blossom rays', 'radial light shafts', 'faceted lotus spell'],
    zh: ['水晶花瓣射出彩色光束', '棱镜花', '宝石莲花', '放射光线', '水晶绽放'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.6,
  extent: 2.75,
  extentMax: 3.7,
  elemental: true,
  kind: 'lightcast',
  objects: ['petals'],
  params: {
    petals: { default: 6, min: 4, max: 9, about: 'Number of cut petals, each with its own beam.' },
    radius: { default: 1.24, min: 0.88, max: 1.65, about: 'Size of the open crystal flower.' },
    breadth: { default: 0.88, min: 0.57, max: 0.99, about: 'How much of its sector each petal fills.' },
    heart: { default: 0.2, min: 0.11, max: 0.34, about: 'Width of the central jewel relative to the petals.' },
    length: { default: 1.44, min: 0.84, max: 2.03, about: 'Distance the beams travel beyond the flower.' },
    width: { default: 0.21, min: 0.1, max: 0.34, about: 'Width of the colored shafts.' },
    opening: { default: 0.35, min: 0.22, max: 0.56, about: 'Seconds until the petals fully unfold and cast light.' },
    sparkles: { default: 14, min: 5, max: 28, about: 'Number of tiny glints shed as the beams light up.' },
  },
  variants: {
    sunstone: {
      about: 'A broad four-pointed amber gem for a solar blessing.',
      colors: ['#ffb325', '#e74329', '#fff388'],
      params: { petals: 4, heart: 0.31, width: 0.32, breadth: 0.96 },
    },
    frostLily: {
      about: 'A slow pale blue lily with nine fine rays for a frost spell.',
      colors: ['#58bbff', '#4457ec', '#84ffed'],
      params: { petals: 9, breadth: 0.69, opening: 0.54, length: 1.9, width: 0.12 },
    },
    bud: {
      about: 'A small pink five-petal bloom for a quick pickup.',
      colors: ['#ff599b', '#ab3ae2', '#ffdc76'], scale: 0.72, speed: 1.25,
      params: { petals: 5, opening: 0.24, length: 0.92, sparkles: 7 },
    },
    reefBloom: {
      about: 'A wide rainbow crystal flower that spreads its petals slowly and drifts through cool underwater light.',
      colors: ['#ff6b7d', '#ffd45e', '#4fd9ff', '#e8fbff'],
      speed: 0.68, wind: 8, glow: 1.15,
      parts: { glints: { size: 1.8 } },
      params: { petals: 8, radius: 1.45, breadth: 0.99, width: 0.27, length: 1.75, opening: 0.54, sparkles: 24 },
    },
  },
  build(fx) {
    const { radius, breadth, heart, length, width, opening, sparkles } = fx.p;
    const n = Math.round(fx.p.petals);
    const k = Math.sqrt(fx.intensity);
    const turn = Math.PI / 2;
    const size = (u: number) => k * radius * ease.outCubic(Math.min(1, u * 1.6 / opening))
      * (1 - progress(u, 0.67, 0.29));
    const tones = ['primary', 'accent', 'secondary'] as const;
    for (let i = 0; i < n; i++) {
      const angle = turn + i * Math.PI * 2 / n;
      const x = Math.cos(angle), y = Math.sin(angle);
      const reach = length * k * (i % 2 ? 0.85 : 1);
      const launch = opening + (i % 3) * 0.035;
      const power = (u: number) => progress(u * 1.6, launch - 0.09, 0.21) * (1 - progress(u, 0.52, 0.26));
      const path = (s: number, u: number): [number, number] => {
        const d = 0.86 * size(u) + s * reach;
        return [x * d, y * d];
      };
      const head = (u: number) => ease.outCubic(progress(u * 1.6, launch - 0.08, 0.38));
      const tail = (u: number) => progress(u, 0.55, 0.25);
      const tone = tones[i % 3]!;
      const soft = fx.look.edge > 0.2;
      fx.ribbon({
        name: 'radiance', dur: 1.6, path, head, tail,
        width: u => width * k * (soft ? 2.7 : 1.2) * power(u),
        taper: s => soft ? (0.42 + s) * (1 - progress(s, 0.46, 0.54)) : 1 - s,
        color: soft ? tone : 'accent', glow: 1, alpha: soft ? 0.19 : 1,
      });
      fx.ribbon({
        name: 'beams', dur: 1.6, path, head, tail,
        width: u => width * k * power(u), taper: s => (0.64 + s * 1.1) * (1 - progress(s, 0.65, 0.35)),
        color: ['core', tone, tone], glow: 0.52,
      });
    }
    fx.shape(crystalPetals, {
      name: 'petals', dur: 1.6, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { petals: n, breadth, heart, turn, gleam: u => 1.15 * progress(u * 1.6, opening * 0.55, 0.42) },
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', at: opening, emit: 0.28, count: sparkles * fx.intensity,
      dir: 0, spread: Math.PI * 2, speed: [4.2 * radius * k, 5.4 * radius * k], drag: 3.6,
      size: [0.095 * k, 0.17 * k], sizeOver: u => progress(u, 0, 0.32) * (1 - progress(u, 0.5, 0.5)), life: [0.42, 0.66],
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    fx.sound('rise');
    fx.sound('sparkle', { at: opening });
  },
});
