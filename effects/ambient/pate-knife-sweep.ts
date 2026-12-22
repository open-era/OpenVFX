import { defineEffect, type Vec3 } from '../../core/index.ts';
import { pate, spreader, terrine } from '../../shapes/pate-knife-sweep.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function roundedDish(depth: number, rim: number, height: number) {
  const hx = Math.max(0.05, 0.58);
  const hy = Math.max(0.05, depth - 0.21);
  const rad = 0.205 + rim;
  const cy = -0.16;
  const perCorner = 7;
  const ring: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hx, hy, 0],
    [-hx, hy, Math.PI * 0.5],
    [-hx, -hy, Math.PI],
    [hx, -hy, Math.PI * 1.5],
  ];
  for (const [cx, oy, a0] of corners) {
    for (let i = 0; i < perCorner; i++) {
      const a = a0 + (i / perCorner) * Math.PI * 0.5;
      ring.push([cx + Math.cos(a) * rad, cy + oy + Math.sin(a) * rad]);
    }
  }
  const n = ring.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const bCenter = push(0, cy, 0);
  const tCenter = push(0, cy, height);
  const bOuter: number[] = [];
  const tOuter: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = ring[i]!;
    const flute = 1 + 0.011 * Math.sin(x * 64);
    bOuter.push(push(x * 0.94, cy + (y - cy) * 0.94 * flute, 0));
    tOuter.push(push(x, cy + (y - cy) * flute, height));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(bCenter, bOuter[j]!, bOuter[i]!);
    indices.push(tCenter, tOuter[i]!, tOuter[j]!);
    indices.push(bOuter[i]!, bOuter[j]!, tOuter[j]!);
    indices.push(bOuter[i]!, tOuter[j]!, tOuter[i]!);
  }
  return { kind: 'custom' as const, positions, indices };
}

function stroke(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { depth, rim, count, curl, relief, coverage, blade, tilt, travel } = fx.p as Record<
      'depth' | 'rim' | 'count' | 'curl' | 'relief' | 'coverage' | 'blade' | 'tilt' | 'travel', number>;
    const seed = fx.rand.range(0, 2 * Math.PI);
    const sc = Math.sqrt(fx.intensity);
    const swath = depth * coverage;
    const dishH = 0.145;
    const size = (u: number) => 2.1 * sc * smooth(u / 0.12) * smooth((0.99 - u) / 0.18);
    const half = (u: number) => 0.5 * size(u);
    const pass = (u: number) => smooth((u - 0.14) / travel);
    const start = calm ? -0.25 : Math.max(-0.73, tilt - 0.86);
    const end = calm ? 0.31 : 0.8;
    const head = (u: number) => start + (end - start) * pass(u);
    const presence = (u: number) => smooth((u - 0.055) / 0.105) * smooth((0.29 + travel - u) / 0.14);
    const lift = (u: number) => (calm ? 0.015 : 0.11) * (1 - presence(u));
    const dishSolid = roundedDish(depth, rim, dishH);

    fx.mesh({
      name: 'dish',
      geometry: dishSolid,
      count: 1, variation: 0, rot: 0, tilt: 0,
      size: half,
      color: 'secondary', color2: 'accent', color3: 'core',
      alpha: 1, rim: 0.42, fallback: 'none',
    });
    fx.shape(terrine, {
      name: 'dish', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      space: 'ground', pos: [0, 0, (dishH + 0.008) * sc],
      p: { depth, rim },
    });
    fx.shape(pate, {
      name: 'spread', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      space: 'ground', pos: [0, 0, (dishH + 0.032) * sc],
      p: { depth, head, tilt, swath, count, curl, relief, seed },
    });
    fx.ribbon({
      name: 'spread', space: 'ground', segments: 19,
      color: ['core', 'primary'], glow: 0.1,
      width: (u) => (0.065 + 0.035 * relief) * sc * presence(u) * smooth(u / 0.12) * smooth((0.96 - u) / 0.14),
      alpha: (u) => 0.82 * presence(u) * smooth((0.92 - u) / 0.14),
      path: (s, u): Vec3 => {
        const qy = (s * 2 - 1) * swath * 0.94;
        const h = half(u);
        const qx = head(u) - tilt * qy + 0.044;
        const arch = Math.sin(s * Math.PI);
        return [qx * h, (qy - 0.16) * h, (dishH + 0.046 + 0.055 * arch * presence(u)) * sc];
      },
    });
    fx.shape(spreader, {
      name: 'knife', size, color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
      space: 'ground', pos: (u): Vec3 => [0, 0, (dishH + 0.072 + 0.08 * (1 - presence(u))) * sc],
      p: { head, tilt, swath, blade, lift, presence },
    });
    fx.sound('hit', { at: 0.28, volume: 0.16, pitch: 1.45 });
  };
}

export default defineEffect({
  id: 'ambient.pate-knife-sweep',
  title: 'Knife smoothing pâté',
  category: 'ambient',
  use: 'Play over the centre of a terrine when a spreading knife presses the ripples flat and leaves a glossy swath.',
  find: {
    en: ['knife smoothing ripples in pate', 'spread pâté', 'butter knife flattening ridges', 'smooth a terrine', 'level a creamy spread'],
    zh: ['餐刀抹平肉酱波纹', '涂抹肝酱', '黄油刀刮平酱面', '抹平肉泥'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2, extent: 2.1,
  kind: 'deform', objects: ['dish', 'knife'],
  params: {
    depth: { default: 0.41, min: 0.31, max: 0.5, about: 'Front to back half depth of the spread.' },
    rim: { default: 0.09, min: 0.055, max: 0.14, about: 'Thickness of the rolled ceramic lip.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of soft folds across the terrine.' },
    curl: { default: 0.12, min: 0.025, max: 0.2, about: 'Bend of the crests before the knife reaches them.' },
    relief: { default: 1, min: 0.5, max: 1.35, about: 'Depth of the valleys and height of the highlights.' },
    coverage: { default: 0.81, min: 0.54, max: 0.97, about: 'Share of the surface spanned by the blade.' },
    blade: { default: 0.09, min: 0.06, max: 0.125, about: 'Half width of the spreading knife.' },
    tilt: { default: 0.2, min: 0.055, max: 0.33, about: 'How far the handle leans back from the rounded tip.' },
    travel: { default: 0.55, min: 0.36, max: 0.63, about: 'Fraction of the play spent pushing the knife across.' },
  },
  variants: {
    liverPate: { about: 'A slow broad pass through rosy country pâté in a blue dish.', colors: ['#d89177', '#80443e', '#4986a6', '#ffeed3'], params: { count: 5, blade: 0.12, travel: 0.63, coverage: 0.94 } },
    butter: { about: 'A quick narrow swipe through tightly curled golden butter.', colors: ['#ffcd55', '#cf7835', '#388d83', '#fff9d6'], params: { depth: 0.33, count: 10, coverage: 0.62, travel: 0.39 } },
    mousse: { about: 'A soft chocolate mousse levelled with a steeply angled knife.', colors: ['#ad6651', '#522534', '#df946d', '#ffe8be'], params: { depth: 0.49, curl: 0.19, relief: 0.7, tilt: 0.32 } },
  },
  build: stroke(false),
  reduced: stroke(true),
});
