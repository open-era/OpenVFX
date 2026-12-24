import { clamp01, defineEffect, lerp } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { buildNestCupSolid, liningLeaf, twigCup } from '../../shapes/nest-leaf-tuck.ts';

const duration = 2.4;
function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'nature.nest-leaf-tuck', title: 'Leaves tucking into a nest', category: 'nature',
  use: 'Play at the middle of a bird nest when fresh leaves are woven into its lining.',
  find: {
    en: ['leaves tucking into nest', 'line a bird nest with leaves', 'foliage slipping under twigs', 'nest building'],
    zh: ['树叶塞进鸟巢', '衔叶筑巢', '树叶编入巢边', '鸟窝铺叶'],
  },
  events: ['pickup.item'], timing: 'once', duration, extent: 2.12, extentMax: 2.85,
  kind: 'growth', objects: ['cup', 'weave', 'twigs'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Leaves placed along the front lip.' },
    radius: { default: 1.36, min: 1.05, max: 1.62, about: 'Half span of the woven cup.' },
    depth: { default: 1, min: 0.68, max: 1.18, about: 'Depth of the nest below the rim.' },
    leafSize: { default: 0.58, min: 0.41, max: 0.73, about: 'Length from the middle of a blade to its tip.' },
    reach: { default: 1.42, min: 0.78, max: 1.82, about: 'Distance the leaves travel above the weave.' },
    flutter: { default: 0.62, min: 0.14, max: 1.1, about: 'Swing of each twisting blade in radians.' },
    stagger: { default: 0.34, min: 0.16, max: 0.41, about: 'Share of the play between the first and last entry.' },
    thickness: { default: 0.084, min: 0.054, max: 0.118, about: 'Width of each woven strand.' },
  },
  variants: {
    autumn: { about: 'Broad copper leaves settle into a deep straw nest.', colors: ['#d37c27', '#783633', '#ffd562', '#fff3ab'], params: { leafSize: 0.71, count: 4, depth: 1.16 } },
    willow: { about: 'Small green leaves flit into a shallow willow cradle.', colors: ['#8cc263', '#634b36', '#e6c674', '#f5ffbc'], params: { count: 8, leafSize: 0.43, depth: 0.73, flutter: 1.04 } },
    snug: { about: 'Three leaves tuck closely together with very little sway.', params: { count: 3, radius: 1.06, reach: 0.85, flutter: 0.16, thickness: 0.11 }, speed: 0.82 },
    burrow: { about: 'Thin golden straw strands line a narrow, deep burrow as small blades tuck inside.', colors: ['#e9cd79', '#8a6a35', '#f7e9ab', '#fffbe2'], stretch: [0.64, 1.04], params: { count: 8, radius: 1.06, depth: 1.18, leafSize: 0.42, reach: 1.62, flutter: 0.44, thickness: 0.054 } },
  },
  build(fx) {
    const { count, radius, depth, leafSize, reach, flutter, stagger, thickness } = fx.p as Record<
      'count' | 'radius' | 'depth' | 'leafSize' | 'reach' | 'flutter' | 'stagger' | 'thickness', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const n = Math.max(3, Math.round(count * Math.sqrt(k)));
    const phase = fx.rand.range(0, 6.28);
    const close = (u: number) => 1 - smooth((u - 0.78) / 0.16);
    const scale = (u: number) => k * smooth(u / 0.105) * close(u);
    const rim = -0.38;
    const cupY = rim * k;
    const back = cupY * (2 - Math.sqrt(3));
    const midZ = -back;
    const ry = radius * 0.62;
    const cupSolid = buildNestCupSolid(radius, depth, thickness * 0.22, 16);

    // Solid hollow 3D nest bowl behind the painted rim, offset along away so its 2D silhouette matches.
    fx.mesh({
      name: 'cup', dur: duration, pos: [0, back, cupY], geometry: cupSolid, size: scale,
      variation: 0, spin: 0, speed: 0, drag: 0, gravity: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0.04, fallback: 'none',
    });
    fx.shape(twigCup, {
      name: 'cup', dur: duration, facing: 'upright', pos: [0, cupY, midZ + 0.03 * k],
      size: [u => 1.08 * radius * scale(u), u => depth * 1.14 * scale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { rough: thickness * 0.22 },
    });

    // Place alternating blades from the sides towards the middle across staggered Z depths, stalk first.
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = side * (1 - 2 * Math.floor(i / 2) / (n - 1));
      const x = lane * 0.61 + fx.rand.range(-0.035, 0.035);
      const start = 0.014 + stagger * i / (n - 1);
      const life = 0.35;
      const angle = 1.57 - x * 1.96 + fx.rand.range(-0.19, 0.19);
      const turn = fx.rand.range(-0.7, 0.7);
      const size = leafSize * fx.rand.range(0.92, 1.08) * Math.min(1, Math.sqrt(5 / n));
      const approach = i % 4 < 2 ? 0.34 : 0.09;
      const lift = reach * fx.rand.range(0.8, 1.05) * (calm ? 0.21 : 1);
      const swing = flutter * (calm ? 0.12 : 1);
      const rimArcZ = Math.sqrt(Math.max(0.08, 1 - x * x * 0.85)) * ry * (i % 3 === 0 ? -0.32 : i % 3 === 1 ? 0.22 : 0.42);
      const progress = (u: number) => clamp01((u - start) / life);
      const tuck = (t: number) => smooth((t - 0.65) / 0.29);
      const roll = (t: number) => Math.sin(t * 7 + turn) * (1 - smooth(t));
      const blade = (u: number) => size * k * close(u) * smooth(progress(u) / 0.18);
      fx.shape(liningLeaf, {
        name: i % 2 ? 'lining' : 'leaves', dur: duration, facing: 'camera',
        pos: (u): Vec3 => {
          const t = progress(u);
          const free = 1 - smooth(t / 0.82);
          const pull = tuck(t);
          const px = radius * x + side * (approach * lift * free + swing * 0.37 * roll(t) + 0.12 * (1 - pull));
          const py = (0.2 * x * x - 0.225) * depth + 0.24 * size + lift * free +
            size * (0.67 * (1 - pull) - 0.1 * Math.sin(Math.PI * smooth((t - 0.82) / 0.18)));
          const pz = rimArcZ + approach * lift * free * (i % 2 === 0 ? 0.48 : -0.45) + swing * 0.16 * roll(t);
          return [px * k * close(u), cupY + py * k * close(u), midZ + pz * k * close(u)];
        },
        size: [u => 1.12 * blade(u), u => 1.3 * blade(u) * (0.63 + 0.2 * roll(progress(u)) - 0.13 * tuck(progress(u)))],
        rot: u => angle + side * (swing * roll(progress(u)) + 0.36 * (1 - tuck(progress(u)))),
        color: i % 2 ? 'primary' : 'accent', color2: i % 2 ? 'secondary' : 'primary', color3: 'core',
        p: { curl: u => side * (0.11 + swing * 0.27 * roll(progress(u)) + 0.13 * tuck(progress(u))) }, glow: 0,
      });
      fx.sound('hit', { at: duration * (start + 0.88 * life), volume: 0.085, pitch: 1.45 + i * 0.05 });
    }

    // Reeds and loose twigs wrap in 3D curved arcs around the front outer shell of the nest bowl.
    for (let i = 0; i < 14; i++) {
      const loose = i >= 9;
      const row = loose ? fx.rand.range(0.18, 0.91) : i / 8;
      const sag = lerp(0.84, 0.24, row);
      const span = 0.72 + 0.26 * row;
      const tilt = fx.rand.range(-0.14, 0.14);
      const offset = fx.rand.range(-0.065, 0.065);
      const wave = fx.rand.range(0, 6.28);
      const from = loose ? fx.rand.range(-1.15, 0.22) : -span + offset;
      const to = loose ? from + fx.rand.range(0.61, 0.94) : span + offset;
      const width = thickness * fx.rand.range(0.78, 1.19) * (loose ? 0.66 : 1);
      const depthScale = loose ? fx.rand.range(0.96, 1.18) : 0.86 + 0.11 * row;
      fx.ribbon({
        name: loose ? 'twigs' : 'weave', dur: duration * 0.94, segments: 14,
        path: (s, age): Vec3 => {
          const u = age * 0.94;
          const sc = scale(u);
          const x = lerp(from, to, s);
          const y = -sag + (0.43 - 0.13 * row) * x * x + tilt * x + 0.048 * Math.sin(8 * x + wave);
          const flex = calm ? 0 : 0.032 * Math.sin(phase + 34 * u + x * 3) * smooth((u - 0.23) / 0.1) * (1 - smooth((u - 0.69) / 0.09));
          const uX = Math.min(1, Math.abs(x) / Math.max(0.55, span));
          const bowZ = Math.sqrt(Math.max(0, 1 - uX * uX * 0.9)) * ry * depthScale + (loose ? 0.06 * Math.sin(wave + s * 4) : 0);
          return [radius * x * sc, cupY + depth * (y + flex) * sc, midZ + bowZ * sc];
        },
        width: age => width * scale(age * 0.94), taper: s => 0.13 + 0.87 * Math.pow(Math.sin(Math.PI * s), 0.42),
        color: loose ? ['secondary', 'accent', 'primary'] : i % 2 ? ['primary', 'secondary', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0,
      });
    }
  },
});
