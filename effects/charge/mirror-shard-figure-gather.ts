import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  titheLanternBowls,
  titheShardStreams,
  titheStoneGate,
} from '../../shapes/charge-mirror-shard-figure-gather.ts';

type Params =
  | 'titheCount'
  | 'trailLength'
  | 'lanternGlow'
  | 'gateHeight'
  | 'roadSpan'
  | 'shardCount'
  | 'shardSize'
  | 'saltDust';

const DURATION = 1.24;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bowls = Math.round(fx.p.titheCount);
  const trail = fx.p.trailLength;
  const glow = fx.p.lanternGlow;
  const gateH = fx.p.gateHeight;
  const span = fx.p.roadSpan;
  const shardSz = fx.p.shardSize;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Unified quad centred at [0, 0] with generous margin so lantern halos and gate mirror glow never clip a border.
  const quadW = span + 0.62;
  const quadH = gateH * 0.95 + 0.78;

  const shared = {
    hx: quadW,
    hy: quadH,
    gateH,
    span,
    bowls,
    trail,
    glow,
    shardSz,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
  };

  // ---- 1. Carved dark-stone ritual gate whose threshold fills with gathering silver glass into a standing silhouette.
  fx.shape(titheStoneGate, {
    name: 'stoneGate',
    at: 0,
    dur: 1.18,
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.45,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.74, 0.075 * Math.sqrt(chunk)], [0.95, 0]),
    },
  });

  // ---- 2. Robed lantern bearers along the salt road tipping shallow bowls of silver glass toward the stone gate.
  fx.shape(titheLanternBowls, {
    name: 'titheBowls',
    at: 0,
    dur: 1.06,
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: 0.62,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.68, 0.075 * Math.sqrt(chunk)], [0.93, 0]),
    },
  });

  // ---- 3. Thin silver-glass lines & diamond facets lifting from each tipped bowl and converging into the stone gate.
  fx.shape(titheShardStreams, {
    name: 'shardStreams',
    at: 0.02,
    dur: 1.02,
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.92,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.7, 0.07 * Math.sqrt(chunk)], [0.93, 0]),
    },
  });

  // ---- 4. Luminous glass-tithe ribbon arcing gracefully from left flank over the gate arch keystone to right flank.
  const ribbonW = (0.068 + 0.032 * Math.min(trail, 1.8)) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'glassTrail',
    at: 0.08,
    dur: 0.88,
    path: (s, u): Vec2 => {
      const pull = clamp01(u * 1.15);
      const halfSpan = span * (0.94 - 0.44 * pull) * clamp01(0.45 + 0.45 * trail);
      const x = (s - 0.5) * 2 * halfSpan;
      const arch = Math.sin(s * Math.PI);
      const yBase = -gateH * 0.46 + 0.22 * pull;
      const y = yBase + arch * (gateH * 0.92 + 0.16 * pull);
      return [x, y];
    },
    width: (u) => {
      const env = Math.sin(Math.min(1, u / 0.9) * Math.PI);
      const cut = flat && u > 0.85 ? 0 : 1;
      return ribbonW * env * cut * clamp01(0.5 + 0.4 * glow);
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: flat ? keys([0, 1], [0.84, 1], [0.88, 0]) : keys([0, 0], [0.18, 0.92], [0.72, 0.65], [0.92, 0]),
    glow: 0.94,
    segments: 22,
  });

  // ---- 5. Loose faceted mirror shards lifting off the salt-road bowls under buoyant upward pull toward the gate.
  const nShards = Math.round(fx.p.shardCount * k);
  if (nShards > 0) {
    fx.sprites({
      name: 'silverShards',
      at: 0.06,
      sprite: 'shard',
      count: nShards,
      emit: 0.36,
      life: [0.42, 0.68],
      from: { shape: 'line', from: [-span * 0.92, -gateH * 0.54], to: [span * 0.92, -gateH * 0.54] },
      dir: UP,
      spread: 0.85,
      speed: calm ? [0.28, 0.58] : [0.58, 1.28],
      gravity: calm ? -0.9 : -2.4,
      drag: 1.8,
      spin: calm ? undefined : [-3.5, 3.5],
      size: [0.065 * shardSz, 0.115 * shardSz],
      aspect: [1.3, 2.2],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.78, 0.78], [1, 0]) : keys([0, 0.35], [0.16, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // ---- 6. Warm lantern-lit salt-road grit and dust specks tumbling off the tipping bowls under gravity.
  const nDust = Math.round(fx.p.saltDust * k);
  if (nDust > 0) {
    fx.sprites({
      name: 'saltDust',
      at: 0.1,
      sprite: 'mote',
      count: nDust,
      emit: 0.34,
      life: [0.38, 0.64],
      from: { shape: 'line', from: [-span * 0.9, -gateH * 0.48], to: [span * 0.9, -gateH * 0.48] },
      dir: UP,
      spread: 1.5,
      speed: calm ? [0.2, 0.42] : [0.42, 0.88],
      gravity: calm ? 1.0 : 2.6,
      drag: 1.7,
      size: [0.055, 0.098],
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: ['accent', 'core', 'secondary'],
      glow: 0.76,
    });
  }

  // ---- 7. Warm lantern light rising into a bright silver-mirror lock glow at the stone gate threshold.
  fx.light({
    name: 'lanternLight',
    at: 0,
    dur: 1.12,
    pos: [0, gateH * 0.12],
    color: 'accent',
    intensity: (u) => {
      const climb = Math.sin(Math.min(1, u / 0.95) * Math.PI);
      const lock = Math.exp(-(((u - 0.68) / 0.15) ** 2)) * 0.95;
      return (0.55 * climb + lock) * Math.min(1.6, 0.55 + 0.55 * glow);
    },
    radius: Math.max(span, gateH) * 2.0 + 1.2,
  });

  // ---- Subtle crystalline lock-in beat & ritual glass chime audio.
  fx.feel({ at: 0.76, shake: 0.055, zoom: 0.025 });
  fx.sound('whoosh', { at: 0.06, volume: 0.3, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.42, volume: 0.42, pitch: 1.25 });
  fx.sound('coin', { at: 0.78, volume: 0.46, pitch: 0.78 });
}

export default defineEffect({
  id: 'charge.mirror-shard-figure-gather',
  title: 'Mirror Shard Figure Gather',
  category: 'charge',
  kind: 'spray',
  objects: ['stoneGate', 'titheBowls'],
  source: 'mirror-shard-figure-gather/lantern-bearers-glass-tithe',
  use: 'Lantern bearers tip bowls of silver glass along a salt road so shards arc into a dark-stone gate and lock into a mirrored silhouette. Place it on a ritual shrine, summon gate, or charging figure.',
  find: {
    en: [
      'mirror shards',
      'glass tithe',
      'shard gather',
      'lantern bearers',
      'stone gate',
      'silver glass',
      'silhouette gather',
      'ritual charge',
      'construct summon',
    ],
    zh: ['镜片汇聚', '玻璃供奉', '提灯仪仗', '石门聚形', '银镜碎片', '蓄力召唤'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  // At max params (roadSpan 2.7, gateHeight 2.6): quadW 3.32, quadH 3.25; damped shards & salt dust stay inside 4.2.
  extentMax: 4.2,
  elemental: true,
  params: {
    titheCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of lantern bearers and tipping glass bowls flanking the salt road (rounded to a whole number).',
    },
    trailLength: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Length and luminous reach of the silver-glass trails arcing from each tipped bowl into the gate.',
    },
    lanternGlow: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Warmth and halo brightness of the bearers lanterns and the stone gate threshold glow.',
    },
    gateHeight: {
      default: 2.15,
      min: 1.5,
      max: 2.6,
      about: 'Height of the carved dark-stone ritual gate and gathered mirror silhouette, in units.',
    },
    roadSpan: {
      default: 2.1,
      min: 1.4,
      max: 2.7,
      about: 'Half-width across the ascending salt-road procession of lantern bearers, in units.',
    },
    shardCount: {
      default: 24,
      min: 0,
      max: 48,
      about: 'Number of loose faceted silver shards lifting out of the tipping bowls toward the gate; 0 for none.',
    },
    shardSize: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Scale of the drifting mirror shards and diamond facet glints along the converging arcs.',
    },
    saltDust: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Warm lantern-lit salt grit and dust motes spilling off the tipping bowls onto the road; 0 for none.',
    },
  },
  variants: {
    saltRoadVigil: {
      about: 'Moonlit silver glass shards streaming from warm amber lanterns into a dark slate temple gate.',
      colors: ['#b8e3ff', '#3a4259', '#ffba5a'],
      params: { titheCount: 4, lanternGlow: 1.35, trailLength: 1.25 },
    },
    grandProcession: {
      about: 'Six flanking lantern bearers pouring dense blazing trails of silver shards into a towering stone gate.',
      colors: ['#d8f4ff', '#2e3854', '#ffd86b'],
      glow: 1.3,
      params: { titheCount: 6, roadSpan: 2.5, gateHeight: 2.25, trailLength: 1.7, shardCount: 44, saltDust: 30 },
    },
    amberReliquary: {
      about: 'Gilded mirror offering in warm gold glass, carved bronze stone, and glowing orange lantern halos.',
      colors: ['#ffe07d', '#5c3b28', '#ff7b38'],
      params: { lanternGlow: 1.65, shardSize: 1.45, titheCount: 4 },
    },
    quietShrine: {
      about: 'Two lone bearers at a narrow dusk gate with short dim trails and no loose salt dust.',
      speed: 0.78,
      params: { titheCount: 2, roadSpan: 1.45, trailLength: 0.55, lanternGlow: 0.55, saltDust: 0 },
      parts: { saltDust: { off: true } },
    },
    swiftGlassTithe: {
      about: 'Rapid narrow glass rite with oversized glittering shards snapping briskly into a compact stone archway.',
      speed: 1.35,
      params: { gateHeight: 1.55, roadSpan: 1.5, shardSize: 1.6, shardCount: 34, trailLength: 1.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
