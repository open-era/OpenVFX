import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { goalpostShadow, goalpostTurf } from '../../shapes/goalpost-shadow-lengthening.ts';

type Knob = 'span' | 'height' | 'reach' | 'slant' | 'sunset' | 'weight' | 'depth' | 'stripes' | 'flecks';

function lengthen(calm: boolean) {
  return function draw(fx: Fx<Knob>) {
    const p = fx.p;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const S = p.span * k;
    const H = p.height * k;
    const sl = p.slant + fx.rand.range(-0.03, 0.03);
    const dx = Math.cos(sl);
    const dy = -Math.sin(sl);
    const seedA = fx.rand.range(0.5, 9.5);
    const seedB = fx.rand.range(0.5, 9.5);

    // Whole-scene entry and exit: turf, goal frame and shadow scale together around the goal base.
    const env = (u: number): number => ease.out(clamp01(u / 0.10)) * ease.smooth(clamp01((0.95 - u) / 0.17));
    const dusk = (u: number): number => ease.smooth(clamp01((u - 0.06) / p.sunset));
    const grow = (u: number): number => (calm ? 0.62 + 0.18 * dusk(u) : 0.30 + 0.70 * dusk(u));
    const len = (u: number): number => H * p.reach * grow(u) * env(u);
    const halfSpan = (u: number): number => S * env(u);
    const pipe = (u: number): number => H * p.weight * env(u);

    // Turf patch: a mown ground mat around the goal base that reaches past the longest shadow.
    const Lmax = H * p.reach;
    const tipX = S + Lmax * dx;
    const tipY = Lmax * dy;
    const left = -S - 0.92;
    const right = tipX + 0.62;
    const top = 0.96;
    const bottom = tipY - 0.62;
    const tcx = (left + right) * 0.5;
    const tcy = (bottom + top) * 0.5;
    const thx = (right - left) * 0.5;
    const thy = (top - bottom) * 0.5;
    fx.shape(goalpostTurf, {
      name: 'turf', space: 'ground', dur: D, glow: 0,
      pos: (u: number): [number, number] => [tcx * env(u), tcy * env(u)],
      size: [u => thx * env(u), u => thy * env(u)],
      color: fx.recoloured('turf') ? 'primary' : 'good', color2: 'secondary', color3: 'accent',
      p: { stripes: Math.round(p.stripes), seed: seedA, worn: 1, ox: u => tcx * env(u), oy: u => tcy * env(u) },
    });

    // The cast shadow on the turf, the crossbar band sliding out along the ground as the sun drops.
    const shadowOwn = fx.recoloured('shadow', true);
    const scx = (u: number): number => 0.5 * len(u) * dx;
    const scy = (u: number): number => 0.5 * len(u) * dy;
    fx.shape(goalpostShadow, {
      name: 'shadow', space: 'ground', dur: D, glow: 0,
      pos: u => [scx(u), scy(u)],
      size: [
        u => halfSpan(u) + 0.5 * len(u) * dx + 0.40 * env(u),
        u => 0.5 * Math.abs(len(u) * dy) + 0.40 * env(u),
      ],
      color: shadowOwn ? 'primary' : 'dark', color2: shadowOwn ? 'secondary' : 'dark',
      p: { halfSpan, reach: len, slant: sl, width: pipe, cx: scx, cy: scy, depth: p.depth, soft: u => 0.05 * env(u), seed: seedB },
    });

    // The goal frame stands upright in space: two round posts and a solid crossbar. All three parts share the name 'goal'.
    const halfP = p.weight * 0.5;
    const postGeo = {
      kind: 'lathe' as const, segments: 10,
      profile: [[halfP, 0], [halfP, 0.962], [halfP * 0.86, 1]] as const,
    };
    for (const side of [-1, 1] as const) {
      fx.mesh({
        name: 'goal', dur: D, geometry: postGeo, size: u => H * env(u),
        pos: (u: number): [number, number, number] => [side * S * env(u), 0, 0], variation: 0,
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.1, fallback: 'none',
      });
    }
    const barGeo = {
      kind: 'extrude' as const,
      outline: [[-S / H, -halfP], [S / H, -halfP], [S / H, halfP], [-S / H, halfP]] as const,
      depth: p.weight, bevel: p.weight * 0.12,
    };
    fx.mesh({
      name: 'goal', dur: D, geometry: barGeo, size: u => H * env(u),
      pos: (u: number): [number, number, number] => [0, 0, H * (1 - p.weight * 0.5) * env(u)], variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.1, fallback: 'none',
    });

    // Loose flecks of grass and pollen drift low over the turf in the slanting light.
    const drift = calm ? 0.35 : 1;
    fx.field({
      name: 'flecks', sprite: 'mote', at: 0.16, emit: 1.72,
      count: Math.max(2, Math.round(p.flecks * fx.intensity)),
      life: [1.0, 1.5],
      size: [0.036 * k, 0.078 * k],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.78, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.70, 0.85], [1, 0]),
      from3d: { shape: 'box', at: [tcx, 0.68 * k, -tcy], w: thx * 1.3, h: 0.82 * k, d: thy * 1.25 },
      dir: 0.06, spread: 0.75, speed: [0.08 * drift, 0.40 * drift],
      gravity: -0.30, drag: 0.35,
      flow: { strength: 0.1 * drift, scale: 0.75, scroll: 0.5, z: 0.05 },
      spin: [-1.6 * drift, 1.6 * drift],
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });

    fx.sound('whoosh', { at: D * p.sunset * 0.45, pitch: 0.56, volume: 0.1 });
  };
}

export default defineEffect({
  id: 'shadow.goalpost-shadow-lengthening',
  title: 'Goalpost shadow lengthening',
  category: 'shadow',
  use: 'Place at a goal mouth on grass as the sun lowers: the frame of two posts and a crossbar throws a shadow that stretches across the turf.',
  find: {
    en: ['goalpost shadow lengthening across turf', 'goal frame shadow stretching on grass', 'soccer goal shadow at sunset', 'long goalpost shadow on turf', 'evening match goal shadow'],
    zh: ['球门柱的影子在草地上拉长', '横梁立柱的投影', '夕阳下的球门影子', '球门阴影铺过草坪'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 3.6,
  center: [0.83, -0.02],
  extent: 2.68,
  extentMax: 4.0,
  kind: 'shadow',
  objects: ['turf', 'goal'],
  params: {
    span: { default: 0.82, min: 0.55, max: 1.02, about: 'Half the distance between the two goalposts.' },
    height: { default: 1.62, min: 1.10, max: 1.95, about: 'Height of the upright goalposts and crossbar.' },
    reach: { default: 1.30, min: 0.78, max: 1.62, about: 'Final length of the crossbar shadow relative to the post height.' },
    slant: { default: 0.42, min: 0.18, max: 0.86, about: 'Angle of the shadow below the horizontal, from right to front.' },
    sunset: { default: 0.66, min: 0.30, max: 0.88, about: 'Fraction of the play spent lowering the sun.' },
    weight: { default: 0.095, min: 0.052, max: 0.145, about: 'Thickness of the goal pipes and the legs of the shadow.' },
    depth: { default: 0.82, min: 0.50, max: 0.96, about: 'How much light the cast shadow cuts off.' },
    stripes: { default: 7, min: 3, max: 12, about: 'Number of mown stripes across the turf.' },
    flecks: { default: 24, min: 8, max: 48, about: 'Grass flecks drifting in the low sunlight.' },
  },
  variants: {
    longDusk: {
      about: 'A low amber sun drags the goalpost shadow right across the turf.',
      colors: ['#b7a94a', '#4c3464', '#ffe39a'],
      params: { reach: 1.6, sunset: 0.82, slant: 0.34, depth: 0.88 },
      parts: { goal: { colors: ['#f5f1e2', '#c8c2ae', '#ffffff'] } },
      speed: 0.86,
    },
    morningMatch: {
      about: 'A high fresh morning sun throws a short crisp shadow across pale striped turf.',
      colors: ['#a9cf6a', '#2f5f4e', '#ecf9c6'],
      params: { reach: 0.82, height: 1.32, slant: 0.72, sunset: 0.42, stripes: 9 },
      parts: { goal: { colors: ['#f5f1e2', '#c8c2ae', '#ffffff'] } },
      speed: 1.12,
    },
    floodlit: {
      about: 'Night floodlights hold a short, deep shadow on dark green turf with no flecks in the air.',
      colors: ['#2e8a60', '#0d2b3d', '#b6ffe4'],
      params: { reach: 0.80, depth: 0.95, stripes: 5, slant: 0.26, weight: 0.12 },
      parts: { goal: { colors: ['#f2f6ee', '#b9c6c2', '#ffffff'] }, flecks: { off: true } },
    },
    widePitch: {
      about: 'A broad, thick-set goal throws a long shallow shadow over thick striped grass.',
      params: { span: 1.0, height: 1.82, reach: 1.48, stripes: 4, weight: 0.135, flecks: 38 },
    },
  },
  build: lengthen(false),
  reduced: lengthen(true),
});
