import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Params = 'count' | 'radius' | 'depth' | 'height' | 'thickness' | 'leafSize' | 'stagger' | 'growth';
const smooth = (t: number) => ease.smooth(clamp01(t));
const tau = Math.PI * 2;

function garden(fx: Fx<Params>, calm: boolean) {
  const { radius, depth, height, thickness, leafSize, stagger, growth } = fx.p;
  const n = Math.round(fx.p.count);
  const step = tau / n;
  const start = fx.rand.range(-0.22, 0.22) * step;
  const weight = Math.pow(fx.intensity, 0.3);
  const dur = fx.duration;
  const bed = (u: number, delay: number) => ease.outCubic(clamp01(u * 7)) * (1 - smooth((u - 0.75 - delay * 0.18) / 0.17));
  // Preserve exact 2D [x, y] projection while placing the ring in 3D depth (far side -z, near side +z).
  const ground = (angle: number): Vec3 => [
    radius * Math.sin(angle),
    radius * depth * Math.cos(angle),
    -radius * depth * Math.cos(angle),
  ];
  // Plant in two waves from the far side, but paint back to front for overlapping leaves.
  const seeds = Array.from({ length: n }, (_, i) => {
    const angle = i * step + start;
    const [x, y, z] = ground(angle);
    return { angle, x, y, z, delay: (calm ? 0 : stagger) * Math.min(i, n - i) * 2 / n,
      length: height * fx.rand.range(0.88, 1.08), lean: fx.rand.range(-0.09, 0.09),
      side: fx.rand.sign(), tilt: fx.rand.range(-0.12, 0.12) };
  }).sort((a, b) => b.y - a.y);

  for (const seed of seeds) {
    fx.ribbon({
      name: 'seedBeds', dur, segments: 9, head: 1, tail: 0,
      alpha: u => smooth(2 * bed(u, seed.delay)),
      path: s => ground(seed.angle + (s - 0.5) * step * 0.96),
      width: u => thickness * 1.45 * weight * bed(u, seed.delay),
      taper: s => 0.34 + 0.66 * Math.pow(Math.sin(Math.PI * s), 5),
      color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'], glow: 0.08,
    });
  }

  for (const { angle, x, y, z, delay, length, lean, side, tilt } of seeds) {
    const reach = (u: number) => smooth((u - 0.035 - delay) / growth);
    const vanish = (u: number) => 1 - smooth((u - 0.72 - delay * 0.18) / 0.19);
    const emerge = (u: number) => smooth((u - delay) * 9) * vanish(u);
    const alpha = (u: number) => smooth(2 * emerge(u));
    const stem = (s: number, u: number): Vec3 => {
      const rise = reach(u);
      const h = length * emerge(u) * ((calm ? 0.62 : 0.16) * (1 - rise) + rise);
      const bow = lean + Math.sin(angle) * (0.19 - 0.28 * Math.cos(angle) ** 2) + (calm ? 0 : side * 0.19 * (1 - rise));
      const bowZ = -Math.cos(angle) * 0.2 * s + (calm ? 0 : side * 0.1 * (1 - rise)) * (1 - s);
      return [x + h * s * (bow * s + side * 0.22 * (1 - s)), y + h * s, z + h * s * bowZ];
    };
    fx.ribbon({
      name: 'stems', dur, alpha, segments: 6, path: stem, head: 1, tail: 0,
      width: u => weight * thickness * emerge(u), taper: s => 1.12 - 0.48 * s,
      color: ['secondary', 'primary', 'primary'], glow: 0.08,
    });

    for (const sign of [-1, 1]) {
      const tall = sign === side;
      const open = (u: number) => smooth((u - delay - (tall ? 0.05 : 0.1)) / (growth * 0.8));
      // Leave space for the back arc behind the two inward-facing side leaves.
      const inward = Math.max(0, -sign * Math.sin(angle)) ** 6;
      const scale = leafSize * (tall ? 1 : 0.86) * (1 - 0.26 * inward) * Math.min(1, 3.9 * radius / n);
      const blade = (u: number) => scale * emerge(u) * (0.27 + 0.73 * open(u));
      const midrib = (s: number, u: number): Vec3 => {
        const [tipX, tipY, tipZ] = stem(0.98, u);
        const spread = (calm ? 0.8 : 0.36) + (calm ? 0.2 : 0.64) * open(u);
        const a = spread * (tall ? 0.88 : 1.22) + tilt * sign;
        const d = blade(u) * s;
        const arch = 0.52 * d * (1 - s);
        const dz = sign * d * (0.28 * Math.sin(angle) + 0.34 * Math.cos(angle)) - arch * Math.cos(angle) * 0.35;
        return [tipX + sign * (d * Math.sin(a) - arch * Math.cos(a)),
          tipY + d * Math.cos(a) + arch * Math.sin(a),
          tipZ + dz];
      };
      fx.ribbon({
        name: 'leaves', dur, alpha, path: midrib, segments: 9, head: 1, tail: 0,
        width: u => blade(u) * 0.51 * weight,
        taper: s => Math.sin(Math.PI * s) * (0.7 + 0.6 * s),
        color: tall ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', 'accent'], glow: 0.06,
      });
      fx.ribbon({
        name: 'veins', dur, alpha, path: midrib, segments: 4, head: 0.8, tail: 0,
        width: u => blade(u) * 0.075 * weight, taper: s => 1 - s,
        color: 'core', glow: 0.14,
      });
    }
  }
  fx.sound('rise', { at: 0.05 * dur, volume: 0.26 });
  fx.sound('pop', { at: dur * (growth + stagger * 0.5), volume: 0.19, pitch: 1.45 });
}

export default defineEffect({
  id: 'nature.sprout-circle',
  title: 'Circle of sprouts growing taller',
  category: 'nature',
  use: 'Place at the centre of a garden plot or healing zone to grow a ring of seedlings that unfold paired leaves.',
  find: {
    en: ['circle of sprouts growing taller', 'ring of seedlings', 'plants growing in a circle', 'sprouting healing circle', 'garden shoots unfurl'],
    zh: ['一圈嫩芽逐渐长高', '环形幼苗', '植物围成一圈生长', '新芽展叶', '治愈草环'],
  },
  events: ['pickup.health'],
  timing: 'once', duration: 2.8, extent: 2.75, center: [0, 0.74], extentMax: 3.85,
  kind: 'growth', objects: ['seedBeds'], elemental: true,
  params: {
    count: { default: 8, min: 5, max: 10, about: 'Number of seedlings around the circle, rounded to a whole plant.' },
    radius: { default: 2, min: 1.55, max: 2.55, about: 'Distance from the centre to the outermost stems in units.' },
    depth: { default: 0.61, min: 0.43, max: 0.78, about: 'Front-to-back depth as a fraction of the full circle diameter.' },
    height: { default: 1.13, min: 0.72, max: 1.55, about: 'Height in units that each stem grows before its leaves.' },
    thickness: { default: 0.15, min: 0.1, max: 0.21, about: 'Width of the stems and their planting furrow in units.' },
    leafSize: { default: 0.68, min: 0.47, max: 0.88, about: 'Length in units of the larger leaf in each pair before spacing adjustments.' },
    stagger: { default: 0.16, min: 0, max: 0.24, about: 'Fraction of the play between the back and front shoots, 0 for simultaneous growth.' },
    growth: { default: 0.41, min: 0.25, max: 0.48, about: 'Fraction of the play each sprout spends growing to full height.' },
  },
  variants: {
    spring: {
      about: 'A quick flush of fresh green leaves pops up together for a group heal.',
      colors: ['#65d968', '#16835d', '#d6f75a'], speed: 1.25, params: { stagger: 0, growth: 0.28, leafSize: 0.82 },
    },
    saplings: {
      about: 'Five tall, broad-leaved saplings grow in succession around a woodland shrine.',
      colors: ['#26bf93', '#306978', '#a2f3ba'], params: { count: 5, height: 1.55, leafSize: 0.88, stagger: 0.24, thickness: 0.16 },
    },
    crystalPipes: {
      about: 'A ring of icy crystal tubes rises in two waves to mark a frost ward.',
      colors: ['#9affff', '#5324c9', '#70baff'], glow: 1.45,
      params: { count: 9, radius: 2.15, depth: 0.66, height: 1.24, thickness: 0.21, stagger: 0.2, growth: 0.35 },
      parts: { leaves: { off: true }, veins: { off: true }, seedBeds: { size: 0.55 }, stems: { size: 2.5 } },
    },
    marigold: {
      about: 'A wide border of short golden sprouts marks the edge of a harvest patch.',
      colors: ['#ffb73b', '#b94d26', '#fff08d'], params: { count: 10, radius: 2.48, height: 0.75, depth: 0.48 },
    },
    frostBloom: {
      about: 'A frosted pale-blue bud unfurls slowly into wide icy petals as spring breaks.',
      colors: ['#eafbff', '#4f9d86', '#c6efff'], glow: 1.2, speed: 0.95,
      params: { count: 7, leafSize: 0.88, growth: 0.46, stagger: 0.06, height: 1.12, thickness: 0.18 },
    },
  },
  build(fx) { garden(fx, false); },
  reduced(fx) { garden(fx, true); },
});
