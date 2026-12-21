import { defineEffect, keys, type Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const tau = 2 * Math.PI;

export default defineEffect({
  id: 'water.rippling-droplet-row',
  title: 'Row of rippling water droplets',
  category: 'water',
  use: 'Center on a wet ledge to show a vibration passing from one bead of water to the next.',
  find: {
    en: ['row of rippling water droplets', 'water beads shiver in sequence', 'wave along a line of drops', 'wobbling dew drops'],
    zh: ['一排涟漪水滴', '依次颤动的水珠', '成排露珠', '水滴波浪'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2.66,
  extentMax: 3.75,
  kind: 'drops',
  objects: [],
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of separate beads across the row.' },
    radius: { default: 0.4, min: 0.29, max: 0.46, about: 'Resting half width of a bead in units.' },
    spacing: { default: 2.55, min: 2.35, max: 2.9, about: 'Distance between bead centers in radii.' },
    lift: { default: 1.35, min: 0.35, max: 2.3, about: 'Height of the traveling crest in bead radii.' },
    delay: { default: 0.72, min: 0.39, max: 0.96, about: 'Fraction of a cycle from the first crest to the last.' },
    tip: { default: 0.34, min: 0.1, max: 0.48, about: 'How far the upper surface pulls into a point.' },
    glint: { default: 1, min: 0.6, max: 1.45, about: 'Width of the curved reflections on each drop.' },
    spread: { default: 1.43, min: 1.05, max: 1.85, about: 'Outer reach of each landing ripple in bead radii.' },
  },
  variants: {
    dew: { about: 'Small close-set beads barely stir on a quiet morning.', speed: 0.65, params: { count: 5, radius: 0.29, spacing: 2.35, lift: 0.45, tip: 0.14, glint: 1.3 } },
    skipping: { about: 'Three tall drops leap across a wide gap in quick succession.', speed: 1.36, params: { count: 3, radius: 0.46, spacing: 2.9, lift: 2.3, tip: 0.47 } },
    backwash: { about: 'A rolling swell runs back from the right with broad rings and round beads.', reverse: true, params: { count: 4, delay: 0.45, spread: 1.85, tip: 0.12 } },
  },
  build(fx) {
    const { count, radius, spacing, lift, delay, tip, glint, spread } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'lift' | 'delay' | 'tip' | 'glint' | 'spread', number>;
    const n = Math.round(count);
    const motion = fx.reduced ? 0.14 : Math.min(1.2, Math.sqrt(fx.intensity));
    const close = { size: keys([0, 1], [0.15, 0.96], [0.64, 0.21], [0.82, 0]) };
    const settle = { size: keys([0, 1], [0.48, 0.9], [0.76, 0.42], [0.94, 0]) };
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * radius * spacing;
      const floor = radius * (-0.95 + 0.32 * Math.cos(i * 2.4));
      const r = radius * (0.91 + 0.14 * fx.rand.next());
      const phase = delay * i / (n - 1) + 0.024 * fx.rand.next();
      const wave = (u: number) => tau * (u - phase);
      const crest = (u: number) => (0.5 + 0.5 * Math.cos(wave(u))) ** 5;
      const shiver = (u: number) => motion * Math.sin(3 * wave(u)) * (0.3 + 0.7 * crest(u - 0.16));
      const pull = (u: number) => motion * (0.8 * crest(u + 0.04) - 0.46 * crest(u - 0.21) + 0.26 * shiver(u));
      // A ring opens at contact; its thin outer lip recedes before the next lift.
      const wake = (u: number) => 0.5 + (fx.reduced ? 0.08 : 0.5) * Math.cos(wave(u - 0.35));
      const reach = (u: number) => r * spread * (0.36 + 0.64 * wake(u)) * (1 - 0.54 * motion * crest(u));
      fx.shape(ring, {
        name: 'ripples', space: 'ground', pos: [x, floor], size: [u => 1.38 * reach(u), u => 0.88 * reach(u)], close,
        color: 'accent', color2: 'core', glow: 0.26,
        p: { radius: 0.62, width: u => 0.16 + 0.1 * wake(u + 0.1), bloom: 0.24 },
      });

      // The ledge runs along X. Ground Y points away, while flight Z points toward the viewer.
      // Surface tension resists drift; the engine applies wind and gravity to the whole bead.
      const lens = (name: 'beads' | 'reflections', color: Role, dx: number, dy: number,
        width: number, height: number, angle = 0, sprite: 'disc' | 'ring' | 'drop' = 'disc') => {
        const pointed = sprite === 'drop';
        fx.sprites({
          name, sprite, color, count: 1, life: fx.duration, close: settle, drag: 32,
          from: { shape: 'point', at: [x, floor] }, flight: { from3d: { shape: 'sphere', r: 0, at: [x, 0, -floor] } },
          size: r, alpha: sprite === 'ring' ? 0.48 : 1, alphaOver: 1, glow: name === 'reflections' ? 0.32 : 0.18,
          each(p) {
            const u = p.u, stretch = pull(u), wobble = shiver(u);
            const jump = motion * lift * crest(u);
            const w = r * (1 - 0.17 * stretch), h = r * (0.78 + 0.17 * stretch);
            const peak = tip * (0.62 + 0.86 * Math.max(0, stretch));
            p.x += w * (dx + 0.1 * wobble * dy);
            p.y += h * (1 + dy + (pointed ? 0.52 * peak : 0)) + r * jump;
            p.z *= 1 + jump * (0.32 * Math.sin(wave(u)) + 0.16 * Math.cos(i * 2.4));
            p.rot = angle - 0.1 * wobble;
            p.size = pointed ? w * width : h * height / 0.86;
            p.aspect = pointed ? h * (1 + peak) / (0.86 * p.size) : w * width / (0.86 * p.size);
          },
        });
      };
      if (!fx.reduced) lens('beads', 'primary', 0, 0, 1.08, 1.08, 0, 'ring');
      lens('beads', 'primary', 0, 0, 1.1, 1.08);
      lens('beads', 'secondary', 0, 0.14, 0.97, 0.86);
      if (!fx.reduced) lens('beads', 'secondary', 0, 0.12, 1.4, 1, -tau / 4, 'drop');
      lens('beads', 'accent', 0.05, -0.44, 0.62, 0.34);
      lens('reflections', fx.recoloured('reflections', true) ? 'primary' : 'core', -0.34, 0.36, 0.24 * glint, 0.14 * glint, 0.97);
      if (!fx.reduced) lens('reflections', 'primary', 0.38, -0.39, 0.27 * glint, 0.11 * glint, 0.58);
    }
    fx.sound('pop', { volume: 0.23, pitch: 1.24 });
  },
});
