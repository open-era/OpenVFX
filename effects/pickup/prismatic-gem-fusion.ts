import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Knob = 'shards' | 'spread' | 'gemSize' | 'gather' | 'swirl' | 'streaks' | 'sparkles' | 'glints' | 'flare';

const DURATION = 1.9;
/** Scale of the gem model at gemSize 1 and intensity 1: its outline is 0.96 tall. */
const GEM_BASE = 1.32;

// A brilliant-cut gem cut from a flat outline: flat table on top, sloped crown, wide girdle and pavilion point.
const GEM_BODY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.24, 1], [0.24, 1], [0.56, 0.44], [0, 0.04], [-0.56, 0.44]],
  depth: 0.62,
  bevel: 0.07,
};

// Raised inner table facet that pokes out of both faces of the gem and catches the light.
const GEM_TABLE: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.139, 0.798], [0.139, 0.798], [0.325, 0.474], [0, 0.242], [-0.325, 0.474]],
  depth: 0.74,
  bevel: 0.045,
};

function fuse(fx: Fx<Knob>, calm: boolean): void {
  const { shards, spread, gemSize, gather, swirl, streaks, sparkles, glints, flare } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const D = DURATION;
  const tMerge = gather;
  const tOf = (u: number): number => u * D;

  const R0 = spread * k;
  const gemS = GEM_BASE * gemSize * k;
  const gemHalf = 0.56 * gemS;
  const centerY = 0.52 * gemS;
  const fadeStart = D - 0.42;
  const fadeSpan = 0.38;
  const fadeK = (t: number): number => 1 - ease.inCubic(clamp01((t - fadeStart) / fadeSpan));

  const phase = fx.rand.angle();
  const tiltSign = fx.rand.sign();
  const rotPhase = fx.rand.range(-0.22, 0.22);
  const turnsBase = 0.55 + 0.75 * swirl;
  const spinScale = calm ? 0.2 : 1;

  // ---- Contact marks on the floor first: a soft shadow under the gem and the ring where it locks.
  const gemGrow = (u: number): number => {
    const t = tOf(u);
    if (t <= tMerge) return 0;
    const open = clamp01((t - tMerge) / 0.24);
    return ease.outBack(open) * fadeK(t);
  };
  const shadowSize = gemHalf * 1.05;
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0], dur: D,
    size: (u) => shadowSize * Math.pow(clamp01(gemGrow(u)), 0.6),
    color: 'dark', color2: 'dark', alpha: 0.38, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.45 },
  });
  const ringR = gemHalf * 0.95 + 0.36 * R0;
  const ringSize = ringR / 0.75;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: tMerge, dur: 0.55, pos: [0, 0],
    size: (u) => ringSize * (0.22 + 0.78 * ease.outCubic(u)),
    color: 'primary', color2: 'accent', alpha: 1, glow: soft ? 0.55 : 0,
    p: { radius: 0.68, width: (u) => 0.14 * Math.pow(1 - u, 1.35), bloom: 0.8 },
  });

  // ---- Soft prismatic halo behind the gem: a faint shimmer while the shards gather, bright on the fusion.
  // Only soft styles draw it: in flat themes a see-through glow shader would show as a solid blob.
  if (soft) {
    const auraQ = (u: number): number => {
      const t = tOf(u);
      if (t <= tMerge) return gemHalf * (0.5 + 0.42 * clamp01(t / Math.max(0.08, tMerge)));
      const since = t - tMerge;
      return gemHalf * 1.65 * (1 + 0.22 * Math.exp(-since * 7)) * (1 + 0.04 * Math.sin(since * 6.5)) * fadeK(t);
    };
    fx.shape(glow, {
      name: 'gem', pos: [0, centerY, 0], dur: D,
      size: (u) => Math.max(0, auraQ(u)),
      color: 'secondary', color2: 'accent', glow: 0.55,
      alpha: keys([0, 0], [0.08, 0.55], [tMerge / D, 1], [(tMerge + 0.1) / D, 0.74], [fadeStart / D, 0.6], [1, 0]),
      p: { radius: 0.94, power: 1.9 },
    });
  }

  // ---- Two tilted spiral bands of prismatic light winding into the gem as the shards fuse.
  const bandW = 0.11 * k * (0.75 + 0.4 * gemSize);
  const bandFade = (u: number): number => Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6);
  const headAt = (u: number): number => 0.02 + 0.98 * ease.in(u);
  const lagAt = (u: number): number => 0.38 * Math.sin(Math.PI * clamp01(u * 0.95));
  for (let i = 0; i < 2; i += 1) {
    const ph = phase + i * Math.PI + (calm ? 0.35 : 0);
    fx.ribbon({
      name: 'shards', at: 0, dur: tMerge, segments: 28,
      path: (s: number): [number, number, number] => {
        const a = ph + s * Math.PI * 2 * turnsBase;
        const r = R0 * 0.82 * (1 - s);
        return [Math.cos(a) * r, centerY + Math.sin(a) * r * 0.32, Math.sin(a) * r * 0.85];
      },
      head: headAt,
      tail: (u: number) => Math.max(0.02, headAt(u) - lagAt(u)),
      width: (u: number) => Math.max(0, bandW * bandFade(u)),
      taper: (s: number) => 0.3 + 0.7 * clamp01(s * 1.08),
      color: ['secondary', 'accent', 'core'],
      alpha: 1, glow: soft ? 0.8 : 0.15,
    });
  }

  // ---- Solid tumbling crystal shards converging on the gem from a horizontal ring at its middle height.
  const shardR = (0.15 + 0.075 * gemSize) * k;
  const shardIn = (u: number): number => ease.outCubic(clamp01(u / 0.06));
  const shardCollapse = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.7) / 0.3));
  fx.mesh({
    name: 'shards', geometry: 'shards', at: 0, dur: tMerge,
    count: Math.max(1, Math.round(shards * fx.intensity)),
    pos: [0, 0, centerY],
    radius: (u) => R0 * 0.9 * (1 - ease.inCubic(u)),
    size: (u) => shardR * shardIn(u) * shardCollapse(u),
    rot: (u) => phase + (calm ? 0.4 : 2.3) * swirl * u,
    tilt: 0.3,
    spin: (calm ? 2 : 8.5) * swirl,
    speed: 0, lift: 0, gravity: 0, variation: 0.32,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.78, emissive: 0.38,
    fallback: {
      shape: ring,
      spec: {
        at: 0, dur: tMerge, size: (u) => Math.max(0, R0 * 0.9 * (1 - ease.in(u))),
        color: 'primary', color2: 'accent', alpha: 1, glow: soft ? 0.5 : 0,
        p: { radius: 0.84, width: 0.12 * swirl },
      },
    },
  });

  // ---- Loose prismatic shard streaks streaming out of the air and pulled into the gem in 3D.
  const prismRing = Math.min(0.62 * R0, Math.max(0.24, centerY - 0.12));
  fx.sprites({
    name: 'shards', at: 0, count: Math.max(1, Math.round(streaks * fx.intensity)),
    emit: tMerge * 0.26, sprite: 'shard',
    life: [tMerge * 0.56, tMerge * 0.74],
    from: { shape: 'ring', r: prismRing, at: [0, centerY] },
    speed: [0.15 * R0, 0.5 * R0], drag: 3.4,
    pull: { to: [0, centerY], over: (u) => ease.inCubic(u) },
    depthOffset: (p) => (p.r[3] - 0.5) * R0 * 1.5 * (1 - p.u),
    size: [0.1 * k, 0.2 * k], aspect: [1.5, 2.5],
    sizeOver: keys([0, 0.4], [0.14, 1], [0.78, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.86, 1], [1, 0]),
    rot: [0, Math.PI * 2], spin: [-6 * spinScale, 6 * spinScale],
    color: ['accent', 'secondary', 'core'], glow: 0.85,
  });

  // ---- The faceted gem: a solid body and a raised table facet that pop in at the fusion and settle upright.
  const settle = (t: number): number => ease.outCubic(clamp01((t - tMerge) / 0.34));
  const gemYaw = (t: number): number => rotPhase + tiltSign * (calm ? 0.12 : 0.85) * (1 - settle(t))
    + (calm ? 0.08 : 0.8) * (t / D);
  const gemTilt = (t: number): number => tiltSign * (calm ? 0.08 : 0.4) * (1 - settle(t));

  fx.mesh({
    name: 'gem', geometry: GEM_BODY,
    pos: [0, 0, 0], size: (u) => gemS * Math.max(0, gemGrow(u)),
    rot: (u) => gemYaw(tOf(u)), tilt: (u) => gemTilt(tOf(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.88, emissive: 0.42, fallback: 'none',
  });
  fx.mesh({
    name: 'gem', geometry: GEM_TABLE,
    pos: [0, 0, 0], size: (u) => gemS * Math.max(0, gemGrow(u)),
    rot: (u) => gemYaw(tOf(u)), tilt: (u) => gemTilt(tOf(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    rim: 0.96, emissive: 0.6, fallback: 'none',
  });

  // ---- Fusion flash: a bright starburst, a soft bloom (soft styles) and a short light.
  const F = flare * (1.05 + 0.75 * gemHalf);
  fx.shape(burst, {
    name: 'flash', at: tMerge, dur: 0.5,
    pos: [0, centerY, 0],
    size: (u) => {
      const s = u < 0.16 ? ease.outExpo(u / 0.16) : Math.pow(Math.max(0, 1 - (u - 0.16) / 0.84), 1.15);
      return F * (calm ? 0.68 : 1) * s;
    },
    rot: (u) => phase + (calm ? 0.1 : 0.5) * u,
    color: 'accent', color2: 'core', glow: 0.9,
    p: { radius: 0.9, spikes: 8, sharp: 1.9, inner: 0.14, jitter: 0.35 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: tMerge, dur: 0.46,
      pos: [0, centerY, 0],
      size: (u) => F * (calm ? 0.5 : 0.78) * ease.outCubic(clamp01(u * 2.6)) * (1 - ease.inCubic(u)),
      color: 'secondary', color2: 'core', glow: 0.8,
      alpha: (u) => 1 - ease.in(u),
      p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'flash', at: tMerge, dur: 0.55, color: 'accent',
    intensity: keys([0, 0], [0.12, calm ? 1 : 1.7], [0.5, 0.72], [1, 0]), radius: 2.6 * k,
  });

  // ---- Prismatic sparkles thrown outward as the gem locks, radiating in 3D from its heart.
  fx.field({
    name: 'sparkles', at: tMerge, count: Math.max(2, Math.round(sparkles * fx.intensity)), emit: 0.14,
    life: [0.34, 0.6], sprite: 'flare',
    from: { shape: 'ring', r: gemHalf * 0.5, at: [0, centerY] },
    from3d: { shape: 'sphere', at: [0, centerY, 0], r: gemHalf * 0.42 },
    speed: [1.1 * k * (calm ? 0.6 : 1), 2.6 * k * (calm ? 0.6 : 1)], drag: 2.4, gravity: 1.6,
    size: [0.11 * k, 0.23 * k],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.72, 0.72], [1, 0]),
    alphaOver: keys([0, 0.08], [0.1, 1], [0.68, 0.86], [1, 0]),
    spin: [-4 * spinScale, 4 * spinScale],
    color: ['core', 'accent', 'secondary'], glow: 0.9,
  });

  // ---- Prismatic twinkling glints hovering around the formed gem, spread through depth in 3D.
  const post = Math.max(0.34, D - 0.16 - tMerge);
  const glintAt = tMerge + Math.min(0.14, post * 0.18);
  const glintDur = Math.max(0.26, post - (glintAt - tMerge));
  const glintEmit = glintDur * 0.5;
  const glintLifeMax = Math.max(0.2, glintDur * 0.46);
  const glintLifeMin = Math.max(0.14, glintLifeMax * 0.68);
  fx.sprites({
    name: 'sparkles', at: glintAt, count: Math.max(1, Math.round(glints * fx.intensity)), emit: glintEmit,
    life: [glintLifeMin, glintLifeMax], sprite: 'flare',
    from: { shape: 'disc', r: gemHalf * 1.18, at: [0, centerY] },
    speed: [0.06 * k, 0.28 * k], drag: 2.2,
    depthOffset: (p) => (p.r[3] - 0.5) * gemHalf * 2.5,
    size: [0.12 * k, 0.27 * k],
    sizeOver: keys([0, 0.08], [0.3, 1], [0.72, 0.78], [1, 0]),
    alphaOver: keys([0, 0.04], [0.26, 1], [0.68, 0.85], [1, 0]),
    rot: [0, Math.PI * 2], spin: [-1.3 * spinScale, 1.3 * spinScale],
    color: ['core', 'primary', 'accent'], glow: 0.9,
  });

  // ---- Timing, sound and feel of the fusion.
  fx.signal('fused', tMerge);
  fx.sound('whoosh', { at: 0.02, pitch: 1.35, volume: 0.34 });
  fx.sound('charge', { at: 0.04, pitch: 1.45, volume: 0.22 });
  fx.sound('chime', { at: tMerge, pitch: 1.15, volume: 0.62 });
  fx.sound('sparkle', { at: tMerge + 0.06, pitch: 1.32, volume: 0.46 });
  if (!calm) fx.feel({ at: tMerge, shake: 0.14, zoom: 0.035 });
}

export default defineEffect({
  id: 'pickup.prismatic-gem-fusion',
  title: 'Prismatic shards fuse into a gem',
  category: 'pickup',
  use: 'Play at a spot where scattered crystal shards spiral in through the air and lock together into a gleaming faceted gem.',
  find: {
    en: [
      'prismatic shards merge into gem', 'shards fuse into a gem', 'crystal shards form a gem',
      'prismatic gem fusion', 'shards gathering into gem', 'gem forming from shards',
    ],
    zh: ['棱镜碎片融合成宝石', '碎片合成宝石', '水晶碎片汇聚成宝石', '宝石凝聚', '碎片聚合成宝石'],
  },
  events: ['pickup.gem'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.65],
  extent: 2.1,
  extentMax: 3.5,
  elemental: true,
  kind: 'debris',
  objects: [],
  params: {
    shards: { default: 11, min: 5, max: 20, about: 'Number of tumbling solid crystal shards that fly in and fuse.' },
    spread: { default: 1.5, min: 0.9, max: 2.2, about: 'How far out from the gem the shards start.' },
    gemSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the finished faceted gem.' },
    gather: { default: 0.78, min: 0.46, max: 1.05, about: 'Seconds the shards take to spiral in and fuse.' },
    swirl: { default: 1, min: 0.35, max: 1.8, about: 'How fast the shards tumble and wind around the gem.' },
    streaks: { default: 24, min: 8, max: 48, about: 'Loose prismatic shard streaks streaming inward.' },
    sparkles: { default: 18, min: 6, max: 34, about: 'Prismatic sparkles thrown outward as the gem locks.' },
    glints: { default: 10, min: 4, max: 22, about: 'Twinkling prismatic glints hovering around the finished gem.' },
    flare: { default: 1, min: 0.65, max: 1.25, about: 'Reach of the fusion starburst flash around the gem.' },
  },
  variants: {
    ruby: {
      about: 'A rich crimson ruby: fewer, larger shards snap together around a bold red stone.',
      colors: ['#ff2d5e', '#8a0030', '#ff9ec2'],
      params: { shards: 8, spread: 1.25, gemSize: 1.18, gather: 0.68, swirl: 0.8, streaks: 18, sparkles: 14, glints: 8, flare: 0.9 },
    },
    sapphire: {
      about: 'An ice-blue sapphire gathered slowly from a wide swirl of many small shards.',
      colors: ['#55b8ff', '#1d3f9e', '#cdefff'],
      params: { shards: 16, spread: 1.95, gemSize: 0.86, gather: 0.94, swirl: 1.5, streaks: 40, sparkles: 24, glints: 14, flare: 1.25 },
    },
    emerald: {
      about: 'A bright green emerald that flashes wide with a dense shower of prismatic sparkles.',
      colors: ['#39f59b', '#067a44', '#e0ffd2'],
      params: { shards: 14, spread: 1.5, gemSize: 1.08, gather: 0.7, swirl: 1.1, streaks: 34, sparkles: 30, glints: 18, flare: 1.25 },
    },
    mini: {
      about: 'A small quick gem for frequent pickups: a tight ring of shards and a brief glint.',
      scale: 0.72,
      params: { shards: 6, spread: 1.05, gemSize: 0.85, gather: 0.52, swirl: 0.7, streaks: 14, sparkles: 10, glints: 6, flare: 0.8 },
    },
  },
  build(fx) { fuse(fx, false); },
  reduced(fx) { fuse(fx, true); },
});
