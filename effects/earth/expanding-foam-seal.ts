import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foamSeal, rockFissure } from '../../shapes/expanding-foam-seal.ts';

type Params = 'length' | 'width' | 'swell' | 'spill' | 'puffs' | 'bubbles' | 'chips' | 'dust' | 'expand';

// The ground cracks open along a jagged rock scar; pale pressurised foam wells up from the split,
// billows out in puffs along the fault and spills over the lips until the crack is filled and sealed.
const D = 2.5;

function make(fx: Fx<Params>, calm: boolean): void {
  const { length, width, swell, spill, puffs, bubbles, chips, dust, expand } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const Lx = length * k;
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const tOf = (u: number): number => u * D;
  const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));

  const foamStart = 0.34;
  const expandEnd = foamStart + expand;
  const sealAt = foamStart + expand * 0.85;
  const settleStart = expandEnd + 0.04;
  const settleEnd = settleStart + 0.62;
  const calmN = calm ? 0.65 : 1;

  // The crack rips open quickly, then closes under the swelling foam.
  const openAt = (t: number): number =>
    ease.outCubic(seg(t, 0, 0.28)) * (1 - ease.smooth(seg(t, foamStart + 0.2, sealAt)));
  // Foam mass spreads along the fault from the middle out to the tips, then cures a touch smaller.
  const growAt = (t: number): number =>
    (0.16 + 0.84 * ease.outCubic(seg(t, foamStart, expandEnd))) * (1 - 0.045 * ease.smooth(seg(t, expandEnd, expandEnd + 0.5)));
  const settleAt = (t: number): number => ease.smooth(seg(t, settleStart, settleEnd));
  const fillAt = (t: number): number => clamp01(0.62 + 0.38 * ease.out(seg(t, foamStart, sealAt)) - 0.12 * settleAt(t));
  const spillAt = (t: number): number => ease.outCubic(seg(t, foamStart + 0.12, foamStart + expand + 0.28));
  const bubAt = (t: number): number => 0.9 + 0.3 * Math.sin(Math.PI * seg(t, foamStart, settleEnd));

  // ---- the rock scar and the opening fissure (object), lying on the ground.
  fx.shape(rockFissure, {
    name: 'fissure', space: 'ground', dur: D,
    size: [u => Lx * (0.84 + 0.16 * ease.outCubic(seg(tOf(u), 0, 0.16))),
      u => Lx * 0.5 * (0.84 + 0.16 * ease.outCubic(seg(tOf(u), 0, 0.16)))],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0.2], [0.035, 1], [0.86, 1], [0.965, 0], [1, 0]),
    glow: 0.02,
    p: { phase, jag: 1, open: u => openAt(tOf(u)), width },
  });

  // ---- the foam ridge swelling along the crack and spilling in rounded lobes over the rock.
  fx.shape(foamSeal, {
    name: 'foam', space: 'ground', dur: D,
    size: [u => Lx * growAt(tOf(u)), u => Lx * 0.5 * growAt(tOf(u))],
    color: 'core', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [foamStart / D, 0], [(foamStart + 0.06) / D, 1], [0.86, 1], [0.965, 0], [1, 0]),
    glow: soft ? 0.05 : 0.02,
    p: {
      phase, jag: 1,
      fill: u => fillAt(tOf(u)) * swell * 0.92,
      spill: u => spillAt(tOf(u)) * spill,
      bubbles: u => bubAt(tOf(u)),
      settle: u => settleAt(tOf(u)),
    },
  });

  // ---- thick foam puffs billowing up out of the crack in 3D, rising and settling as they cure.
  fx.field({
    name: 'foam', sprite: 'puff',
    count: Math.max(3, Math.round(puffs * fx.intensity * calmN)),
    at: foamStart + 0.04, emit: expand * 0.86, life: [0.6, 1.1],
    from3d: { shape: 'box', at: [0, 0.08 * k, 0], w: 2 * Lx * 0.82, h: 0.14 * k, d: 0.5 * k },
    speed: [0.2 * k, 0.85 * k], gravity: -1.0, drag: 2.4,
    size: [0.13 * k, 0.28 * k],
    sizeOver: keys([0, 0.32], [0.15, 0.94], [0.42, 1], [0.78, 1.08], [0.92, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.94], [0.86, 0.55], [1, 0]),
    color: ['core', 'primary'],
    glow: soft ? 0.1 : 0.02,
  });

  // ---- bright foam bubbles welling up and popping on top of the swelling seal.
  fx.field({
    name: 'bubbles', sprite: 'mote',
    count: Math.max(2, Math.round(bubbles * fx.intensity * calmN)),
    at: foamStart + expand * 0.32, emit: expand * 0.72 + 0.2, life: [0.26, 0.62],
    from3d: { shape: 'box', at: [0, 0.18 * k, 0], w: 2 * Lx * 0.72, h: 0.14 * k, d: 0.32 * k },
    speed: [0.08 * k, 0.4 * k], gravity: -0.2, drag: 2.1,
    size: [0.04 * k, 0.095 * k],
    sizeOver: keys([0, 0.5], [0.18, 1], [0.72, 1.05], [0.88, 0.32], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.9], [0.86, 0], [1, 0]),
    color: ['core', 'accent'],
    glow: soft ? 0.25 : 0.02,
  });

  // ---- rock dust kicked out of the crack as it tears open.
  fx.field({
    name: 'dust', sprite: 'puff',
    count: Math.max(2, Math.round(dust * fx.intensity * calmN)),
    at: 0.01, emit: 0.28, life: [0.4, 0.86],
    from3d: { shape: 'box', at: [0, 0.05 * k, 0], w: 2 * Lx * 0.86, h: 0.1 * k, d: 0.38 * k },
    speed: [0.4 * k, 1.3 * k], gravity: 0.8, drag: 2.2,
    size: [0.06 * k, 0.15 * k],
    sizeOver: keys([0, 0.35], [0.18, 0.95], [0.55, 1.05], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.5, 0.78], [1, 0]),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.05 : 0.02,
  });

  // ---- tumbling chunks of rock thrown up around the opening crack.
  fx.mesh({
    name: 'chunks', geometry: 'chunks', at: 0.03, dur: 1.05,
    count: Math.max(2, Math.round(chips * fx.intensity * calmN)),
    size: u => 0.15 * k * (1 - 0.82 * u * u),
    pos: [0, 0, 0.07 * k], radius: Lx * 0.34,
    speed: 1.4 * k, lift: 2.3 * k, gravity: 8.5, drag: 0.5, spin: 6.5, variation: 0.55,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.05,
    alpha: keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]),
    fallback: {
      shape: disc, spec: {
        name: 'chunks', dur: 0.95,
        size: u => 0.13 * k * (1 - 0.8 * u * u),
        color: 'secondary', color2: 'primary',
        alpha: keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]),
        glow: soft ? 0.08 : 0.02,
        p: { radius: 0.85, hole: -0.1, bloom: 0 },
      },
    },
  });

  // ---- sharp rock grit and splinters flung out along the length of the fissure in 3D.
  fx.sprites({
    name: 'chunks', sprite: 'shard', at: 0.02, emit: 0.32,
    count: Math.max(3, Math.round((chips + 6) * fx.intensity * calmN)),
    from: { shape: 'line', from: [-Lx * 0.82, 0], to: [Lx * 0.82, 0] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.06 * k, 0], r: 0.5 * Lx }, tilt: 0.35, dragZ: 1.1 },
    speed: [0.8 * k, 1.95 * k], gravity: 8.2, drag: 0.95,
    life: [0.35, 0.62], size: [0.045 * k, 0.095 * k], aspect: [1.2, 2.1],
    rot: [0, 6.28], spin: [-8, 8],
    sizeOver: keys([0, 0.6], [0.14, 1], [0.7, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.66, 1], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.06 : 0.02,
  });

  fx.sound('boom', { at: 0.02, volume: 0.3, pitch: 0.74 });
  fx.sound('hiss', { at: foamStart, volume: 0.55, pitch: 1.05 });
  fx.sound('bubble', { at: foamStart + expand * 0.45, volume: 0.42, pitch: 0.92 });
  fx.sound('pop', { at: sealAt, volume: 0.34, pitch: 0.82 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.09 });
    fx.feel({ at: sealAt, shake: 0.05 });
  }
}

export default defineEffect({
  id: 'earth.expanding-foam-seal',
  title: 'Expanding foam seals rock fissure',
  category: 'earth',
  use: 'Place on the ground at the centre of a cracked rock face as the fissure splits open and expanding foam swells into it, fills it and seals it shut.',
  find: {
    en: ['expanding foam seals rock fissure', 'foam filling a crack in rock', 'spray foam sealing a fissure', 'foam plugs a split stone', 'pressurised foam closes a crack', 'crack sealed with foam'],
    zh: ['膨胀泡沫封住岩石裂缝', '发泡胶填补裂缝', '泡沫灌入岩缝密封', '裂缝被泡沫封堵', '岩石裂口发泡填补'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: D,
  extent: 2.35,
  center: [0, 0.1],
  extentMax: 3.05,
  elemental: true,
  kind: 'vapour',
  objects: ['fissure'],
  params: {
    length: { default: 1.65, min: 1.15, max: 2.25, about: 'Half-length of the cracked fissure along the ground; everything scales with it.' },
    width: { default: 0.18, min: 0.1, max: 0.26, about: 'How wide the split crack opens before the foam fills it.' },
    swell: { default: 1, min: 0.7, max: 1.3, about: 'Thickness of the foam ridge that swells along the crack.' },
    spill: { default: 1, min: 0.4, max: 1.4, about: 'How far the foam spills out in rounded lobes onto the rock.' },
    puffs: { default: 28, min: 12, max: 52, about: 'Number of thick foam puffs billowing up out of the crack.' },
    bubbles: { default: 18, min: 8, max: 48, about: 'Number of bright foam bubbles welling up and popping.' },
    chips: { default: 9, min: 3, max: 18, about: 'Number of rock chunks and grit pieces thrown loose.' },
    dust: { default: 20, min: 6, max: 40, about: 'Number of dust puffs kicked out as the rock splits.' },
    expand: { default: 0.85, min: 0.55, max: 1.15, about: 'Seconds the foam takes to swell along the crack and seal it.' },
  },
  variants: {
    quickSeal: {
      about: 'A small hairline crack sealed in a quick puff of foam with barely any debris.',
      colors: ['#e8d9bd', '#8a6a48', '#fff4dc', '#fffaf0'],
      params: { length: 1.15, width: 0.1, swell: 0.82, spill: 0.55, puffs: 14, bubbles: 10, chips: 3, dust: 8, expand: 0.55 },
      speed: 1.12, scale: 0.92,
    },
    deepBreach: {
      about: 'A long wide breach overflowing with a huge foamy spill and a heavy shower of rock chunks.',
      colors: ['#f2d9b0', '#7d5636', '#ffe7a8', '#fffbe8'],
      params: { length: 2.2, width: 0.23, swell: 1.28, spill: 1.38, puffs: 50, bubbles: 44, chips: 17, dust: 36, expand: 1.08 },
      speed: 0.94, shake: 1.4,
    },
    coldCure: {
      about: 'A fast-setting icy blue foam that seals the crack quickly with few bubbles and almost no spill.',
      colors: ['#cfe9ff', '#476b92', '#eaf8ff', '#5f9ad0'],
      params: { length: 1.55, width: 0.13, swell: 0.86, spill: 0.45, puffs: 20, bubbles: 8, chips: 5, dust: 12, expand: 0.62 },
      speed: 1.12,
    },
    messyOverflow: {
      about: 'A slow, gushing overfill that floods the rock in lumpy foam lobes and many popping bubbles.',
      colors: ['#f7e4a0', '#9a6b3d', '#fff6c2', '#fffdf0'],
      params: { length: 1.85, width: 0.2, swell: 1.3, spill: 1.4, puffs: 52, bubbles: 48, chips: 7, dust: 26, expand: 1.13 },
      speed: 0.86,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
