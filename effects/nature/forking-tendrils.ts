import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

// A scroll starts upright and winds towards its own centre. The radius decays
// with angle so the growing end never crosses the previous turn.
function scroll(x: number, y: number, z: number, sign: number, radius: number, turns: number, t: number, zDir = 1): Vec3 {
  const a = t * turns * TAU;
  const r = radius * Math.exp(-0.2 * a);
  return [x + sign * (radius - r * Math.cos(a)), y + r * Math.sin(a), z + zDir * radius * 0.32 * Math.sin(a * 0.7)];
}

export default defineEffect({
  id: 'nature.forking-tendrils', title: 'Forking plant tendrils', category: 'nature',
  use: 'Place at the sprouting point as a seed wakes and slowly divides into curling shoots.',
  find: {
    en: ['slowly forking plant tendrils', 'branching vine growth', 'unfurling shoots', 'sprouting creeper', 'curling plant stems'],
    zh: ['植物卷须缓慢分叉', '藤蔓分枝生长', '嫩芽舒展', '卷曲藤须', '新叶萌发'],
  },
  events: ['spawn'], timing: 'once', duration: 5.2, kind: 'growth', objects: [], elemental: true,
  extent: 1.87, center: [0, 1.6], extentMax: 2.44,
  params: {
    forks: { default: 5, min: 3, max: 7, about: 'Number of alternating shoots off the main stem.' },
    height: { default: 2.94, min: 2.4, max: 3.55, about: 'Height of the leader before its final curl.' },
    spread: { default: 1.24, min: 0.84, max: 1.65, about: 'Sideways reach of the longest shoot.' },
    width: { default: 0.125, min: 0.085, max: 0.17, about: 'Width of the stem at the root.' },
    turns: { default: 1.06, min: 0.56, max: 1.34, about: 'Turns in the spiral at each growing tip.' },
    leafSize: { default: 0.41, min: 0.25, max: 0.56, about: 'Length of a full leaf blade.' },
    growth: { default: 3.82, min: 2.8, max: 4.24, about: 'Seconds for the plant to unfurl before it rests.' },
  },
  variants: {
    peaShoot: { about: 'A tender green shoot with three long runners and broad new leaves.', colors: ['#79d558', '#237855', '#d3f270'], params: { forks: 3, leafSize: 0.55, turns: 0.73, width: 0.1 } },
    bramble: { about: 'A dense burgundy thicket of short, tightly coiled shoots.', colors: ['#bf406d', '#652b5b', '#fc9853'], params: { forks: 7, height: 2.6, turns: 1.3, width: 0.16, leafSize: 0.28 } },
    moonFern: { about: 'A tall silver-blue fern opens slowly in a narrow space.', colors: ['#86d9fd', '#5653b7', '#f4efff'], params: { height: 3.48, spread: 0.88, width: 0.09, growth: 4.2 } },
    slowTrails: { about: 'Bare glowing tendrils fork and creep out slowly like branching particle tracks.', colors: ['#7df7ff', '#3552d8', '#eaffff'], glow: 1.7, speed: 0.72, params: { forks: 7, growth: 4.24, width: 0.105, turns: 1.28, spread: 1.48 }, parts: { leaves: { off: true }, veins: { off: true } } },
  },
  build(fx) {
    const { forks, height, spread, width, turns, leafSize, growth } = fx.p as Record<
      'forks' | 'height' | 'spread' | 'width' | 'turns' | 'leafSize' | 'growth', number>;
    const n = Math.round(forks);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const bend = fx.rand.range(0.12, 0.24) * side;
    const weight = width * (1.07 + 0.26 * Math.sqrt(fx.intensity)) * (fx.look.theme.pixel > 0 ? 1.17 : 1);
    const dur = fx.duration - 0.18;
    const close = (u: number, start: number) => 1 - ease.inOut(clamp01((u - start) / (0.98 - start)));
    const time = (u: number) => Math.min(u * dur / growth, fx.reduced ? 1 : close(u, 0.82));
    const trunk = (s: number): Vec3 => {
      const f = Math.min(1, s / 0.76);
      const x = bend * Math.sin(f * TAU) + 0.08 * side * f;
      const z = bend * 0.9 * (Math.cos(f * TAU) - 1);
      return s <= 0.76 ? [x, height * f, z] : scroll(x, height, z, -side, 0.27, turns, (s - 0.76) / 0.24, side);
    };

    // Every offshoot has a start on its parent's growth clock, not a free
    // animation delay. Its bud opens only once the parent reaches the node.
    const shoot = (path: (s: number) => Vec3, start: number, span: number, w: number, main: boolean) => {
      const head = (u: number) => clamp01((time(u) - start) / span);
      const thick = (u: number) => w * ease.outCubic(clamp01(head(u) * 6)) * close(u, fx.reduced ? 0.82 : 0.91);
      const taper = (s: number) => (1 - 0.48 * s) * (1 - 0.66 * s ** 12);
      // Spend half the samples on the tight scroll rather than on the long stalk.
      const neck = main ? 0.76 : 0.61;
      const split = main ? 0.52 : 0.4;
      const sample = (s: number) => path(s < split ? s * neck / split : neck + (s - split) * (1 - neck) / (1 - split));
      const progress = (u: number) => {
        const p = head(u);
        return p < neck ? p * split / neck : split + (p - neck) * (1 - split) / (1 - neck);
      };
      const segments = main ? 28 : 20;
      fx.ribbon({ name: 'stems', dur, path: sample, head: progress, tail: 0, segments,
        width: thick, taper, color: ['secondary', 'primary', 'primary', 'accent'], glow: 0.12 });
      if (main) fx.ribbon({ name: 'sap', dur, path: sample, head: progress, tail: 0, segments,
        width: u => 0.29 * thick(u), taper, color: ['primary', 'accent', 'core'], glow: 0.36 });
    };
    const leaf = (x: number, y: number, z: number, sign: number, start: number, length: number, angle: number, zDir = 1) => {
      const open = (u: number) => ease.outCubic(clamp01((time(u) - start) / 0.19)) * close(u, 0.81);
      const path = (s: number, u: number): Vec3 => {
        const f = open(u);
        const a = angle + (fx.reduced ? 0 : 0.56 * (1 - f)) + 0.32 * (1 - s);
        return [x + sign * length * f * s * Math.cos(a), y + length * f * s * Math.sin(a), z + zDir * length * 0.42 * f * s];
      };
      fx.ribbon({ name: 'leaves', dur, segments: 6, path, head: 1, tail: 0,
        width: u => length * 0.47 * open(u), taper: s => Math.sin(Math.PI * s) ** 0.8,
        color: ['secondary', 'primary', 'accent'], glow: 0.08 });
      if (length >= leafSize * 0.8) fx.ribbon({ name: 'veins', dur, segments: 3, path: (s, u) => { const p = path(s, u); return [p[0], p[1], p[2] + 0.012]; }, head: 0.87, tail: 0,
        width: u => length * 0.072 * open(u), taper: s => 1 - s, color: ['accent', 'core'], glow: 0.22 });
    };

    shoot(trunk, 0, 0.94, weight, true);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const sign = i % 2 === 0 ? side : -side;
      const node = 0.115 + 0.45 * f + fx.rand.range(-0.018, 0.018);
      const [x, y, z] = trunk(node);
      const reach = spread * (1 - 0.4 * f) * fx.rand.range(0.9, 1.07);
      const rise = height * (0.29 - f * 0.105) * fx.rand.range(0.86, 1.11);
      const radius = fx.rand.range(0.165, 0.235) * (1 - f * 0.22);
      const zReach = Math.sin(i * 1.9 + 0.6) * spread * 0.52 * (1 - 0.35 * f);
      const zDir = zReach >= 0 ? 1 : -1;
      const start = 0.94 * node;
      const span = 0.57 - 0.17 * f;
      const runner = (s: number): Vec3 => {
        if (s > 0.63) return scroll(x + sign * reach, y + rise, z + zReach, -sign, radius, turns, (s - 0.63) / 0.37, zDir);
        const t = s / 0.63;
        return [x + sign * reach * t * (1 + t - t * t), y + rise * (t + 0.07 * Math.sin(TAU * t)), z + zReach * t * (1.25 - 0.25 * t)];
      };
      shoot(runner, start, span, weight * (0.74 - 0.15 * f), false);
      const [bx, by, bz] = runner(0.29);
      const twigZ = -zDir * 0.26 * rise;
      const twig = (s: number): Vec3 => {
        const dx = sign * reach * 0.09, dy = 0.75 * rise;
        if (s > 0.58) return scroll(bx + dx, by + dy, bz + twigZ, -sign, radius * 0.61, turns * 0.82, (s - 0.58) / 0.42, -zDir);
        const t = s / 0.58;
        return [bx + dx * t * (2 - t), by + dy * t, bz + twigZ * t];
      };
      shoot(twig, start + 0.29 * span, span * 0.71, weight * 0.44, false);
      const [lx, ly, lz] = runner(0.47);
      leaf(lx, ly, lz, sign, start + 0.47 * span, leafSize * fx.rand.range(0.82, 1.13), fx.rand.range(-0.38, 0.07), zDir);
      const [tx, ty, tz] = twig(0.18);
      leaf(tx, ty, tz, -sign, start + (0.29 + 0.18 * 0.71) * span, Math.min(leafSize * 0.74, rise * 0.48), fx.rand.range(0.34, 0.71), -zDir);
    }
    for (const sign of [-1, 1]) {
      const node = sign === side ? 0.036 : 0.072;
      const [x, y, z] = trunk(node);
      leaf(x, y, z, sign, node * 0.94, leafSize * 1.18, 0.38, sign);
    }
    fx.sound('rise', { volume: 0.36, pitch: 0.76 });
    fx.sound('pop', { at: growth * 0.45, volume: 0.16, pitch: 1.12 });
  },
});
