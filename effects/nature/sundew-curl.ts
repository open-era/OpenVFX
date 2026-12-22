import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Controls = 'width' | 'curl' | 'hairs' | 'reach' | 'wave' | 'vein' | 'foldTime';

function smooth(t: number) {
  const a = clamp01(t);
  return a * a * (3 - 2 * a);
}

function leaf(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const size = Math.pow(fx.intensity, 0.26);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, TAU);
  const angle = fx.rand.range(0.51, 0.62);
  const expand = (u: number) => size * (0.68 + 0.32 * smooth(u / 0.2)) *
    (1 - smooth((u - (flat ? 0.66 : 0.72)) / (flat ? 0.25 : 0.19)));
  const alpha = (u: number) => 1 - smooth((u - (flat ? 0.89 : 0.62)) / (flat ? 0.02 : 0.29));
  const fold = (u: number) => smooth((u - 0.13) / p.foldTime);
  const breadth = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.88) * (1.34 - 0.82 * s);

  // The leaf bends on a circular arc in X/Y while cupping, twisting, and curling forward in Z for 3D hosts.
  // 2D hosts ignore the third coordinate and render the exact original silhouette.
  function point(s: number, u: number, normal = 0, along = 0, zAdd = 0): [number, number, number] {
    const f = fold(u);
    const root = angle + (calm ? 0 : 0.085 * Math.sin(TAU * u));
    const start = 0.73 - f * 0.42;
    const curve = (0.36 + f * p.curl * (calm ? 0.32 : 1)) / (1 - start);
    const a = root + curve * Math.max(s - start, 0);
    const straight = Math.min(start, s);
    const x = straight * Math.cos(root) + (Math.sin(a) - Math.sin(root)) / curve;
    const y = straight * Math.sin(root) + (Math.cos(root) - Math.cos(a)) / curve;
    const scale = expand(u);
    const curlZ = (0.18 + 0.85 * f) * Math.pow(Math.max(0, s - 0.14), 1.35) * (calm ? 0.55 : 1);
    const cupZ = Math.abs(normal) * (0.42 + 0.35 * f) + normal * (0.36 + 0.25 * f) * (0.35 + 0.65 * Math.max(0, s));
    return [
      scale * (-1.05 + 3.06 * x - normal * Math.sin(a) + along * Math.cos(a)),
      scale * (-1.03 + 3.06 * y + normal * Math.cos(a) + along * Math.sin(a)),
      scale * (curlZ + cupZ + zAdd),
    ];
  }

  const red = (part: string): Role => fx.recoloured(part) ? 'primary' : 'bad';
  const rim: Role = fx.recoloured('blade') ? 'secondary' : 'gold';
  const n = Math.round(p.hairs);
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const at = 0.12 + (i + fx.rand.range(-0.18, 0.18)) * 0.83 / (n - 1);
      const length = p.reach * fx.rand.range(0.82, 1.1) * (side > 0 ? 0.85 : 1);
      const base = 0.44 * p.width * breadth(at);
      const hairFan = ((i % 2 === 0 ? 1 : -1) * 0.42 + fx.rand.range(-0.14, 0.14));
      const path = (s: number, u: number): [number, number, number] => {
        const wave = Math.sin(phase + TAU * (at * 1.5 - u * p.wave) + s * 1.8);
        const lean = (calm ? 0.1 : 0.55) * wave + 0.42 * fold(u);
        // Inside the roll, the sticky filaments fold against the blade.
        const tuck = side > 0 ? 1 - 0.7 * fold(u) * smooth((at - 0.22) / 0.32) : 1;
        const h = length * s * tuck * (0.55 + 0.45 * smooth((u - 0.12 * at) / 0.19));
        return point(at, u, side * (base + h * Math.cos(lean)), h * (0.11 + lean * s), 0.015 + h * hairFan * 0.65);
      };
      fx.ribbon({
        name: 'hairs', path, width: u => 0.086 * expand(u), taper: s => 1.25 - 0.58 * s,
        segments: 5, alpha, glow: 0, color: [red('hairs'), red('hairs'), 'accent'],
      });
      fx.ribbon({
        name: 'dew', path: (s, u) => path(0.91 + 0.21 * s, u), segments: 4,
        width: u => 0.145 * expand(u), taper: s => Math.sqrt(4 * s * (1 - s)),
        color: ['accent', 'core'], glow: 0.35, alpha,
      });
    }
  }
  const blade = red('blade');
  fx.ribbon({
    name: 'blade', path: point, width: u => p.width * expand(u), taper: breadth,
    segments: 36, color: [rim, blade, blade, blade, rim], alpha, glow: 0,
  });
  fx.ribbon({
    name: 'stem', path: (s, u) => point(1.08 * s - 0.12, u, 0, 0, 0.025),
    width: u => p.vein * expand(u), taper: s => 1.45 - 1.35 * s, segments: 32,
    color: ['secondary', 'accent', 'core'], glow: 0, alpha,
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const at = 0.09 + i * 0.121;
      fx.ribbon({
        name: 'veins', path: (s, u) => {
          const t = at + 0.145 * s;
          return point(t, u, side * 0.46 * p.width * breadth(t) * s * (1.4 - 0.4 * s), 0, 0.02);
        },
        width: u => 0.84 * p.vein * expand(u), taper: s => 1 - s * 0.67, segments: 4,
        color: ['accent', red('veins')], glow: 0, alpha,
      });
    }
  }
  fx.sound('rise', { volume: 0.18, pitch: 1.3 });
  fx.sound('whoosh', { at: fx.duration * (0.1 + 0.5 * p.foldTime), volume: 0.23, pitch: 1.6 });
}

export default defineEffect({
  id: 'nature.sundew-curl',
  title: 'Curling sundew leaf',
  category: 'nature',
  use: 'Centre on a plant trap as one red leaf rolls inward and its dew-tipped hairs wave in succession.',
  find: {
    en: ['curling red leaf hairs wave', 'sundew trap', 'carnivorous plant', 'waving leaf tendrils', 'leaf rolls up'],
    zh: ['红叶卷曲', '茅膏菜', '捕虫植物', '叶毛摆动'],
  },
  events: ['attack.melee'],
  timing: 'once',
  duration: 2.1,
  extent: 2.05,
  extentMax: 2.35,
  kind: 'deform',
  objects: [],
  params: {
    width: { default: 0.92, min: 0.52, max: 1.22, about: 'Full width of the open leaf blade.' },
    curl: { default: 3.24, min: 1.5, max: 4.22, about: 'Extra radians the tip rolls inward.' },
    hairs: { default: 12, min: 6, max: 17, about: 'Number of sticky hairs along each edge.' },
    reach: { default: 0.44, min: 0.24, max: 0.68, about: 'Length of each waving hair.' },
    wave: { default: 2.3, min: 1, max: 4, about: 'Waves running up the leaf during the curl.' },
    vein: { default: 0.115, min: 0.06, max: 0.17, about: 'Thickness of the stem and branching ribs.' },
    foldTime: { default: 0.55, min: 0.32, max: 0.75, about: 'Share of the play spent folding the leaf.' },
  },
  variants: {
    greenFade: {
      about: 'A single smooth green leaf curls slowly and fades away.',
      colors: ['#49bc49', '#185227', '#b3ee69', '#f5ffc5'],
      parts: { hairs: { off: true }, dew: { off: true } }, params: { width: 1.16, foldTime: 0.63 },
    },
    frost: {
      about: 'A slender blue leaf bristles with long ice crystals.',
      colors: ['#4097f2', '#27328b', '#67f7ff', '#edfffb'],
      params: { width: 0.55, reach: 0.65, hairs: 16, wave: 1.2, curl: 1.9 },
    },
    snap: {
      about: 'A broad violet trap snaps shut in a tight coil.',
      colors: ['#ae38df', '#562387', '#ffb240', '#ffe9ba'], speed: 1.55,
      params: { width: 1.1, curl: 4.15, hairs: 8, foldTime: 0.33, vein: 0.14 },
    },
  },
  build(fx) { leaf(fx, false); },
  reduced(fx) { leaf(fx, true); },
});
