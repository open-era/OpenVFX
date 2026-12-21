import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceSpiderFrost, iceSpiderGlints, iceSpiderLegs, iceSpiderPrism } from '../../shapes/ice-spider-legs.ts';

type Controls = 'legs' | 'reach' | 'arch' | 'splay' | 'girth' | 'prism' | 'glint' | 'shards' | 'motes' | 'frost';

const DURATION = 2.0;
/** Shader geometry reaches uv x = 0.88 at the leg tips; quad half-size follows reach / 0.88. */
const RX = 0.88;
/** Ground sits at uv.y = -0.86 in the leg quads, so the quad centre is 0.86 S above the origin. */
const GY = 0.86;
/** Frost ring quad, as a share of the leg quad half-size. */
const FROST_Q = 0.86;
const UP = Math.PI / 2;

function make(fx: Fx<Controls>, calm: boolean): void {
  const { legs, reach, arch, splay, girth, prism, glint, shards, motes, frost } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = reach / RX;
  const quadY = GY * S;
  const pairs = Math.max(3, Math.min(5, Math.round(legs * 0.5)));

  const soft = fx.look.edge > 0.2;
  const shapeGlow = soft ? 0.42 : 0;
  const prismGlow = soft ? 0.45 : 0;
  const glintGlow = soft ? 0.85 : 0.05;
  const frostGlow = soft ? 0.4 : 0;
  const phase0 = fx.rand.next();
  const frostSpin = fx.rand.next() * TAU;

  // ---- 1. Ground frost ring spreading out under the planted tips.
  const frostDur = 1.62;
  const frostGrow = (u: number): number => {
    const t = u * frostDur;
    const x = clamp01(t / 0.24);
    return Math.min(1.05, ease.outBack(x));
  };
  const frostWidth = (u: number): number => {
    const t = u * frostDur;
    const up = ease.outCubic(clamp01((t - 0.02) / 0.16));
    const down = 1 - ease.inCubic(clamp01((t - 0.80) / 0.52));
    return 0.062 * up * down * (0.82 + 0.3 * frost);
  };
  fx.shape(iceSpiderFrost, {
    name: 'frost', space: 'ground', pos: [0, 0], size: S * FROST_Q, dur: frostDur,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: frostGlow,
    p: {
      radius: frost,
      width: frostWidth,
      points: Math.max(6, Math.round(legs)),
      grow: frostGrow,
      spin: frostSpin,
    },
  });

  // ---- 2. Prismatic light split from the hub and from each knee joint (drawn under the legs).
  const legDur = 1.86;
  const openCurve = (u: number): number => {
    const t = u * legDur;
    if (t < 0.52) {
      const x = clamp01(t / 0.52);
      return calm ? ease.outCubic(x) : Math.min(1.12, ease.outBack(x));
    }
    if (t < 1.22) return 1;
    return 1 - ease.inCubic(clamp01((t - 1.22) / 0.58));
  };
  const sweepCurve = (u: number): number => {
    const t = u * legDur;
    if (calm) return 0.1 + 0.85 * ease.smooth(clamp01((t - 0.15) / 1.25));
    return 0.52 + 0.58 * Math.sin(TAU * (t - 0.18) * 0.72);
  };

  const prismDur = 1.72;
  const prismFlash = (u: number): number => {
    const t = u * prismDur;
    const rise = ease.outCubic(clamp01(t / 0.30));
    const fall = 1 - ease.inCubic(clamp01((t - 1.12) / 0.50));
    const shimmer = 0.86 + 0.14 * Math.sin(TAU * (t - 0.30) * 0.9);
    return Math.max(0, Math.min(rise, fall)) * shimmer;
  };
  fx.shape(iceSpiderPrism, {
    name: 'prism', pos: [0, quadY], size: S, dur: prismDur,
    color: 'core', color2: 'primary', color3: 'accent', glow: prismGlow,
    p: {
      pairs, arch, splay, prism,
      open: openCurve,
      sweep: sweepCurve,
      flash: prismFlash,
    },
  });

  // ---- 3. Jointed crystal spider legs unfolding from the hub and pulling back at the end.
  fx.shape(iceSpiderLegs, {
    name: 'legs', pos: [0, quadY], size: S, dur: legDur,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: shapeGlow,
    p: {
      pairs, arch, splay, girth, prism,
      open: openCurve,
      sweep: sweepCurve,
    },
  });

  // ---- 4. Frost star glints twinkling at the hub, knees and planted tips.
  const glintDur = 1.72;
  const glintFlash = (u: number): number => {
    const t = u * glintDur;
    const rise = ease.outCubic(clamp01(t / 0.42));
    const fall = 1 - ease.inCubic(clamp01((t - 1.10) / 0.46));
    return Math.max(0, Math.min(rise, fall));
  };
  fx.shape(iceSpiderGlints, {
    name: 'glints', pos: [0, quadY], size: S, dur: glintDur,
    color: 'core', color2: 'primary', color3: 'accent', glow: glintGlow,
    p: {
      pairs, arch, splay, glint,
      open: openCurve,
      phase: (u) => u * (calm ? 1.4 : 4.6) + phase0,
      flash: glintFlash,
    },
  });

  // ---- 5. Ice shards chipped off the arches, falling under gravity as the legs snap open.
  const shardCount = Math.round(shards * fx.intensity);
  if (shardCount > 0) {
    fx.sprites({
      name: 'shards', sprite: 'shard', at: 0.34, count: shardCount, emit: 0.5,
      life: [0.42, 0.72],
      from: { shape: 'disc', r: S * 0.5, at: [0, S * 0.7] },
      dir: UP, spread: 2.2, speed: calm ? [0.35, 0.9] : [0.8, 2.0],
      gravity: 7.2, drag: 1.4,
      size: [0.022 * S, 0.048 * S], aspect: [1.4, 2.4], rot: [0, TAU],
      spin: calm ? [-2, 2] : [-9, 9],
      sizeOver: keys([0, 0.32], [0.12, 1], [0.75, 0.82], [1, 0]),
      alphaOver: fade(0.05, 0.4),
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 6. Cold sparkle motes drifting up around the legs.
  const moteCount = Math.round(motes * fx.intensity);
  if (moteCount > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.1, count: moteCount, emit: 0.85,
      life: [0.5, 0.9],
      from: { shape: 'disc', r: S * 0.65, at: [0, S * 0.45] },
      dir: UP, spread: 2.6, speed: calm ? [0.12, 0.35] : [0.22, 0.75],
      gravity: -0.55, drag: 1.0,
      size: [0.03 * k * (S / 2.27), 0.062 * k * (S / 2.27)],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.7], [1, 0]),
      alphaOver: fade(0.12, 0.4),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.3,
    });
  }

  // ---- Sound and camera feel.
  fx.sound('shimmer', { volume: 0.48, pitch: 1.26 });
  fx.sound('rise', { at: 0.04, volume: 0.4, pitch: 1.24 });
  fx.sound('sparkle', { at: 0.5, volume: 0.42, pitch: 1.32 });
  fx.sound('chime', { at: 0.62, volume: 0.26, pitch: 1.5 });
  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.12, zoom: 0.025 });
    fx.feel({ at: 1.22, shake: 0.07 });
  }
}

export default defineEffect({
  id: 'ice.refracting-spider-legs',
  title: 'Refracting ice spider legs',
  category: 'ice',
  use: 'Burst a fan of jointed clear-ice spider legs from the ground at a target, splitting prismatic light as they unfurl and frost spreads under their tips.',
  find: {
    en: [
      'icy refracting spider legs',
      'crystal spider legs burst',
      'prismatic ice limbs',
      'frost arachnid legs emerging',
      'refracting glacial legs',
    ],
    zh: ['冰晶蜘蛛腿', '折射寒冰蛛腿', '冰棱蛛足', '棱镜冰蛛腿', '破土冰蛛腿'],
  },
  events: ['spell.cast', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 4.85,
  center: [0, 1.14],
  kind: 'figure',
  objects: [],
  elemental: true,
  params: {
    legs: { default: 8, min: 6, max: 10, about: 'Number of jointed ice legs, rounded to an even number.' },
    reach: { default: 2, min: 1.4, max: 2.8, about: 'How far the leg tips plant from the centre, in units.' },
    arch: { default: 1, min: 0.45, max: 1.25, about: 'How high the knees arch above the hub; 0.45 is a low crouch and 1.25 a tall stride.' },
    splay: { default: 1, min: 0.55, max: 1.3, about: 'How widely the legs fan out from the centre.' },
    girth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness of each jointed ice leg; 0.5 is needle-thin and 1.6 is massive.' },
    prism: { default: 1, min: 0.2, max: 1.7, about: 'Width and dispersion of the prismatic light bands and split rays.' },
    glint: { default: 1, min: 0.25, max: 1.8, about: 'Size and brightness of the frost star glints at the joints and tips.' },
    shards: { default: 24, min: 0, max: 48, about: 'Ice shards chipped off the arches and falling under gravity; 0 for none.' },
    motes: { default: 18, min: 0, max: 40, about: 'Cold sparkle motes drifting up around the legs; 0 for none.' },
    frost: { default: 0.85, min: 0.55, max: 1, about: 'Radius of the jagged frost ring on the ground, as a share of the leg span.' },
  },
  variants: {
    glacial: {
      about: 'Massive slow glacial legs with broad arches, heavy prism split and a full frost ring.',
      colors: ['#b9f7ff', '#1b57c8', '#e8fdff'],
      speed: 0.75,
      params: { girth: 1.45, arch: 1.2, splay: 1.15, prism: 1.45, frost: 1, shards: 36, motes: 22, glint: 0.9 },
    },
    needles: {
      about: 'Ten tall needle-thin legs snapping out fast with sharp glints and tiny split rays.',
      colors: ['#e3fbff', '#3f9cff', '#ffffff'],
      speed: 1.4,
      params: { legs: 10, girth: 0.55, arch: 1.2, splay: 1.28, prism: 0.5, glint: 1.7, shards: 14, motes: 24 },
    },
    prismBloom: {
      about: 'A low crouched spider under wide rainbow-tinted prism rays with few falling shards.',
      colors: ['#ff62cf', '#6a4bff', '#6bffd8', '#ffffff'],
      speed: 0.95,
      params: { prism: 1.65, arch: 0.8, splay: 1.12, glint: 1.15, shards: 10, motes: 32, frost: 0.92 },
    },
    frostMite: {
      about: 'A small quick six-legged spiderling with short cool legs and a dense cloud of rising frost motes.',
      colors: ['#cdf6ff', '#3c6fe0', '#f4ffff'],
      speed: 1.25,
      params: { legs: 6, reach: 1.45, arch: 0.68, splay: 0.72, girth: 0.82, shards: 0, motes: 38, frost: 0.65, prism: 0.75 },
    },
    amberGlass: {
      about: 'Warm amber glass legs in a shattering stance with a heavy shower of falling shards and few motes.',
      colors: ['#ffd9a0', '#b8541f', '#fff6de'],
      speed: 1.12,
      params: { girth: 0.78, arch: 0.85, prism: 0.65, glint: 0.7, shards: 46, motes: 8, frost: 0.62, splay: 1.18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
