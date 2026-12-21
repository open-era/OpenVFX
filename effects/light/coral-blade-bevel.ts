import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { bladeBevel } from '../../shapes/blade-bevel.ts';

function smooth01(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds a sculpted single-edged 3D wedge blade in mesh local `[right, away, up]` units
 * matching `bladeBevel`'s spine/edge silhouette, with a thick flat spine, angled cheek and razor cutting edge.
 */
function buildBladeSolid(
  length: number,
  breadth: number,
  bevel: number,
  sweep: number,
): { readonly kind: 'custom'; readonly positions: number[]; readonly indices: number[] } {
  const segs = 12;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const x = t * length;
    const tip = Math.max(0, (t - 1 + sweep) / sweep);
    const spineRaw = (0.36 - 0.07 * t - 0.13 * tip) * breadth;
    const edgeY = (-0.35 - 0.09 * Math.sin(Math.PI * t) + 0.51 * tip * tip) * breadth;
    const depth = Math.max(0.03 * breadth, spineRaw - edgeY);
    const spineY = edgeY + depth;
    const bevelRaw = Math.min(bevel * smooth01(0.025, 0.11, t), (depth / breadth) * 0.65) * breadth;
    const bevelW = Math.max(depth * 0.12, bevelRaw);
    const taper = Math.max(0.14, Math.sqrt(Math.max(0, 1 - 0.88 * tip * tip)));
    const spineHalf = 0.075 * breadth * taper;
    const bevelHalf = 0.05 * breadth * taper;
    const cheekHalf = 0.11 * breadth * taper;
    const cheekY = edgeY + Math.max(bevelW + 0.12 * depth, depth * 0.72);
    const topY = Math.max(cheekY + 0.1 * depth, spineY);

    const ring: readonly Vec3[] = [
      [x, 0, edgeY],                      // 0: razor cutting edge
      [x, -bevelHalf, edgeY + bevelW],    // 1: front bevel ridge
      [x, -cheekHalf, cheekY],            // 2: front fuller/cheek shoulder
      [x, -spineHalf, topY],              // 3: front spine edge
      [x, spineHalf, topY],               // 4: back spine edge
      [x, cheekHalf, cheekY],             // 5: back fuller/cheek shoulder
      [x, bevelHalf, edgeY + bevelW],     // 6: back bevel ridge
    ];
    for (const v of ring) positions.push(v[0], v[1], v[2]);
  }
  const stride = 7;

  for (let i = 0; i < segs; i += 1) {
    const a0 = i * stride;
    const b0 = (i + 1) * stride;
    for (let j = 0; j < stride; j += 1) {
      const k = (j + 1) % stride;
      indices.push(a0 + j, b0 + j, b0 + k, a0 + j, b0 + k, a0 + k);
    }
  }

  // Heel cap (t = 0, outward normal -x).
  const heelCenterIdx = positions.length / 3;
  const hEdge = -0.35 * breadth;
  const hSpine = 0.36 * breadth;
  positions.push(0, 0, (hEdge + hSpine) * 0.5);
  for (let j = 0; j < stride; j += 1) {
    const k = (j + 1) % stride;
    indices.push(heelCenterIdx, j, k);
  }

  // Tip cap (t = 1, outward normal +x), centred strictly inside the clamped tip ring.
  const tipCenterIdx = positions.length / 3;
  const t0 = segs * stride;
  const tEdge = positions[t0 * 3 + 2]!;
  const tTop = positions[(t0 + 3) * 3 + 2]!;
  positions.push(length, 0, (tEdge + tTop) * 0.5);
  for (let j = 0; j < stride; j += 1) {
    const k = (j + 1) % stride;
    indices.push(tipCenterIdx, t0 + k, t0 + j);
  }

  return { kind: 'custom', positions, indices };
}

export default defineEffect({
  id: 'light.coral-blade-bevel',
  title: 'Coral blade bevel glow',
  category: 'light',
  use: 'Centre on a blade pointing right to light just its cutting bevel while charged; hide the steel for an overlay on existing art.',
  find: {
    en: ['coral glow along blade bevel', 'salmon pink cutting edge', 'glowing sword grind', 'luminous knife edge', 'charged blade rim'],
    zh: ['刀刃斜面珊瑚色辉光', '剑刃发光', '粉橙色刀锋', '刀刃充能'],
  },
  events: ['charge.gather'],
  timing: 'sustained', duration: 2, attack: 0.14, release: 0.5,
  extent: 2.35, extentMax: 3.15,
  kind: 'glow', objects: ['steel'],
  params: {
    length: { default: 4, min: 2.6, max: 5.4, about: 'Blade length from heel to point in units.' },
    breadth: { default: 0.9, min: 0.62, max: 1.18, about: 'Height of the blade profile in units before tapering.' },
    bevel: { default: 0.21, min: 0.12, max: 0.32, about: 'Width of the polished cutting facet relative to blade breadth.' },
    sweep: { default: 0.26, min: 0.14, max: 0.46, about: 'Fraction of the blade that curves up to meet the spine.' },
    bloom: { default: 0.28, min: 0.14, max: 0.39, about: 'Reach of the light spilling below the cutting edge.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of reflection bands crossing the grind.' },
    passes: { default: 1, min: 1, max: 3, about: 'Whole passes of the brightest edge reflection per cycle.' },
  },
  variants: {
    coral: {
      about: 'A broad salmon bevel with a peach hot line on deep plum steel.',
      colors: ['#ff685e', '#502644', '#ffa285', '#fff1cc'], params: { bevel: 0.27, bloom: 0.33, count: 2 },
    },
    scalpel: {
      about: 'A short, needle-fine edge with a single cool reflection for delicate blades.',
      colors: ['#70eaff', '#284776', '#a9ffef'], params: { length: 2.9, breadth: 0.63, bevel: 0.13, sweep: 0.43, count: 1 },
    },
    cleaver: {
      about: 'A deep heavy blade with a short nose and fast gold reflections.',
      colors: ['#ff922d', '#602e36', '#ffde75'], params: { breadth: 1.17, sweep: 0.15, passes: 2, count: 4, bevel: 0.31 },
    },
  },
  build(fx) {
    const { length, breadth, bevel, sweep, bloom, count, passes } = fx.p as Record<
      'length' | 'breadth' | 'bevel' | 'sweep' | 'bloom' | 'count' | 'passes', number>;
    const offset = fx.rand.next();
    const phase = (u: number) => offset + (fx.reduced ? 0 : u * Math.round(passes));
    const size = [length / 1.76, breadth] as const;
    const power = Math.min(1.28, Math.sqrt(fx.intensity));
    const p = { bevel, sweep, bloom, phase, count: Math.round(count), power, reach: 1 };
    const close = { size: keys([0, 1], [0.76, 1], [0.84, 0]), p: { reach: keys([0, 1], [0.73, 0]) } };
    const soft = fx.look.edge > 0.2;
    const warm = (part: string) => fx.recoloured(part) ? 'primary' : 'bad';
    // Lift slightly above y = 0 so the cutting edge and spill clear the lit floor in 3D.
    const yLift = 0.48 * breadth;
    const bevelZ = 0.056 * breadth;

    fx.shape(bladeBevel, {
      name: 'spill', size, facing: 'upright', pos: [0, yLift, -0.01 * breadth], close, p: { ...p, layer: 1 },
      color: warm('spill'), color2: 'accent',
      alpha: soft ? 0.57 : 1, glow: soft ? 0.83 : 0,
    });
    fx.mesh({
      name: 'steel',
      pos: [-0.5 * length, 0, yLift],
      geometry: buildBladeSolid(length, breadth, bevel, sweep),
      size: 1,
      close: { size: keys([0, 1], [0.5, 0.32], [0.73, 0]) },
      color: 'secondary', color2: 'primary', color3: 'accent',
      emissive: soft ? 0.06 : 0.02,
      rim: soft ? 0.72 : 0.45,
      fallback: {
        shape: bladeBevel,
        spec: { size, pos: [0, yLift], close, p: { ...p, layer: 0 }, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0 },
      },
    });
    // Spine catchlight ribbon mirrors the original bladeBevel top ridge along the 3D spine edge (hidden with steel).
    fx.ribbon({
      name: 'steel',
      segments: 12,
      path: (s) => {
        const t = 0.01 + 0.98 * s;
        const x = (t - 0.5) * length;
        const tip = Math.max(0, (t - 1 + sweep) / sweep);
        const spineY = (0.36 - 0.07 * t - 0.13 * tip) * breadth;
        const z = 0.075 * breadth * Math.max(0.14, Math.sqrt(Math.max(0, 1 - 0.88 * tip * tip)));
        return [x, spineY + yLift - 0.03 * breadth, z];
      },
      width: 0.1 * breadth,
      taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, s * 1.15)),
      color: 'accent',
      alpha: soft ? 0.82 : 1,
      glow: soft ? 0.5 : 0.08,
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
    fx.shape(bladeBevel, {
      name: 'bevel', size, facing: 'upright', pos: [0, yLift, bevelZ], close, p: { ...p, layer: 2 },
      color: warm('bevel'),
      color2: fx.recoloured('bevel') ? 'accent' : 'gold', color3: 'secondary', glow: 0.26,
    });
    fx.shape(bladeBevel, {
      name: 'filament', size, facing: 'upright', pos: [0, yLift, bevelZ + 0.015 * breadth], close, p: { ...p, layer: 3 },
      color: fx.recoloured('filament', true) ? 'primary' : 'accent', color2: 'core', glow: 0.78,
    });
    fx.sound('charge', { loop: true, pitch: 1.28, volume: 0.12 });
  },
});
