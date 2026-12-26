import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { levelColumn } from '../../shapes/level-column.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'height' | 'stars' | 'radius' | 'pillars' | 'starSize' | 'sparks' | 'burstSize' | 'textSize';

const UP = Math.PI / 2;
const DURATION = 1.8;
const CLIMB_START = 0.04;
const CLIMB_DUR = 0.6;
const TOP_AT = CLIMB_START + CLIMB_DUR;
// Soft rings get extra quad margin with radius and width divided by ROOM so their outer halo never clips at uv = +-1.
const ROOM = 1.38;

/** Shared builder for full and reduced-motion versions so both stay in sync. */
function makeLevelUp(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const H = fx.p.height;
  const R = fx.p.radius * k;
  const pillars = Math.round(fx.p.pillars);
  const starS = fx.p.starSize;
  const burstS = fx.p.burstSize * k;
  const textS = fx.p.textSize;
  const phase = fx.rand.next();
  const burstRot = fx.rand.angle();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixelated = fx.look.theme.pixel > 0;
  const warmTrail: readonly Role[] = ['core', 'gold', 'gold'];
  const coolTrail: readonly Role[] = ['accent', 'secondary', 'secondary'];

  // ---- 1. Bright ring spreading on the floor around the feet.
  if (flat) {
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', dur: 0.78, size: R * 1.32,
      color: 'gold', color2: 'core', glow: 0,
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: keys([0, 0.22], [0.22, 0.16], [0.8, 0.06], [0.94, 0], [1, 0]) },
    });
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', at: 0.08, dur: 0.54, size: R * 0.96,
      color: 'secondary', color2: 'gold', glow: 0,
      p: { radius: ramp(0.22, 0.88, ease.out), width: keys([0, 0.15], [0.74, 0.05], [0.92, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', dur: 0.9, size: R * 1.35 * ROOM,
      color: 'gold', color2: 'core', glow: 0.95, alpha: keys([0, 0.55], [0.08, 1], [0.55, 0.75], [1, 0]),
      p: { radius: ramp(0.18 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.18 / ROOM, 0.03 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', at: 0.06, dur: 0.64, size: R * 0.96 * ROOM,
      color: 'secondary', color2: 'gold', glow: 0.85, alpha: keys([0, 0.2], [0.12, 0.75], [1, 0]),
      p: { radius: ramp(0.24 / ROOM, 0.86 / ROOM, ease.out), width: ramp(0.12 / ROOM, 0.025 / ROOM, ease.out) },
    });
  }

  // ---- 2. Thin tapering pillars of light rising from the floor ring edge, sweeping upward and fading behind the climb.
  const colDur = 0.96;
  const climbCurve = (u: number): number => ease.outCubic(Math.min(1, (u * colDur) / CLIMB_DUR));
  const colFade = flat
    ? keys([0, 1], [0.56, 1], [0.88, 0.12], [0.94, 0], [1, 0])
    : keys([0, 0.15], [0.1, 1], [0.58, 0.9], [1, 0]);
  fx.shape(levelColumn, {
    name: 'pillars', at: CLIMB_START, dur: colDur,
    pos: [0, H * 0.5],
    size: flat
      ? [
        (u) => R * 1.18 * (u < 0.94 ? 1 : 0),
        (u) => H * 0.56 * (u < 0.94 ? 1 : 0),
      ]
      : [R * 1.2, H * 0.56],
    color: 'gold', color2: 'core', color3: 'secondary', glow: 0.9,
    p: { climb: climbCurve, fade: colFade, pillars, width: 0.74, phase },
  });

  // ---- 3. Second bright ring climbing up the whole body from feet (y = 0) to above the head (y = H) over 0.6 s.
  // Drawn in view space as a foreshortened horizontal halo; pixel themes use a slightly thicker band so the
  // vertical squash never dips under one art pixel.
  const climbPos = (u: number): readonly [number, number] => [0, H * ease.outCubic(u)];
  if (flat) {
    const hoopW = pixelated ? 0.34 : 0.22;
    const hoopY = pixelated ? 0.44 : 0.36;
    fx.shape(solidRing, {
      name: 'climbRing', at: CLIMB_START, dur: CLIMB_DUR + 0.06,
      pos: climbPos,
      size: [ramp(R * 0.94, R * 1.1, ease.out), ramp(R * (hoopY - 0.04), R * (hoopY + 0.04), ease.out)],
      color: 'gold', color2: 'accent', glow: 0,
      p: { radius: 0.82, width: keys([0, hoopW * 0.85], [0.15, hoopW], [0.84, hoopW * 0.85], [0.95, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'climbRing', at: CLIMB_START, dur: CLIMB_DUR + 0.08,
      pos: climbPos,
      size: [ramp(R * 0.94 * ROOM, R * 1.14 * ROOM, ease.out), ramp(R * 0.3 * ROOM, R * 0.38 * ROOM, ease.out)],
      color: 'gold', color2: 'accent', glow: 1,
      alpha: keys([0, 0.35], [0.1, 1], [0.86, 1], [1, 0]),
      p: { radius: 0.84 / ROOM, width: keys([0, 0.16 / ROOM], [0.5, 0.18 / ROOM], [1, 0.04 / ROOM]) },
    });
  }

  // ---- 4. Overhead burst at the top of the climb (at 0.64 s, pos [0, H]).
  // Ring draws behind the starburst so the celebratory star flash reads crisply in toon and pixel too.
  if (soft) {
    fx.shape(glow, {
      name: 'burst', at: TOP_AT - 0.04, dur: calm ? 0.45 : 0.36,
      pos: [0, H], size: ramp(0.6 * burstS, 1.55 * burstS, ease.outExpo),
      color: 'gold', color2: 'accent', glow: 1,
      alpha: calm ? keys([0, 0], [0.25, 0.65], [1, 0]) : keys([0, 0], [0.12, 0.95], [1, 0]),
      p: { power: 1.65 },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'burst', at: TOP_AT - 0.02, dur: 0.42,
      pos: [0, H], size: 1.42 * burstS,
      color: 'secondary', color2: 'accent', glow: 0,
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: keys([0, 0.18], [0.7, 0.06], [0.92, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'burst', at: TOP_AT - 0.02, dur: 0.48,
      pos: [0, H], size: 1.5 * burstS * ROOM,
      color: 'secondary', color2: 'accent', glow: 0.95,
      alpha: calm ? keys([0, 0], [0.22, 0.65], [1, 0]) : fall(0.2, ease.out),
      p: { radius: ramp(0.2 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.18 / ROOM, 0.025 / ROOM, ease.out) },
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'burst', at: TOP_AT - 0.03, dur: 0.28,
      pos: [0, H],
      size: flat
        ? keys([0, 0.92 * burstS], [0.24, 1.36 * burstS], [0.72, 0.62 * burstS], [0.92, 0], [1, 0])
        : ramp(0.65 * burstS, 1.38 * burstS, ease.outExpo),
      rot: burstRot, color: 'gold', color2: 'core', glow: 0.95,
      alpha: flat ? 1 : fall(0.28, ease.out),
      p: { spikes: 8, sharp: 2.05, inner: ramp(0.32, 0.14), jitter: 0.2 },
    });
  }

  // ---- 5. Ring of stars bursting out overhead in 3D and raining gently down around the character under real gravity.
  const starCount = fx.p.stars * fx.intensity;
  const starChunk = 1 / Math.sqrt(fx.look.chunk);
  fx.sprites({
    name: 'stars', at: TOP_AT - 0.02, sprite: 'star',
    count: starCount * 0.55, emit: 0.05,
    life: flat ? [0.75, 0.98] : [0.8, 1.06],
    from: { shape: 'ring', r: R * 0.34, at: [0, H] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.45 + 1.05 * p.u),
    dir: UP, spread: 4.5,
    speed: calm ? [1.2, 2.1] : [1.8, 3.4],
    gravity: 3.6, drag: 1.45,
    size: [0.2 * starS * starChunk, 0.32 * starS * starChunk],
    sizeOver: flat
      ? keys([0, 0.45], [0.14, 1], [0.72, 0.86], [0.88, 0.35], [0.94, 0], [1, 0])
      : keys([0, 0.35], [0.14, 1], [0.75, 0.85], [1, 0.15]),
    rot: [0, TAU], spin: calm ? [-0.8, 0.8] : [-2.8, 2.8],
    alphaOver: flat ? 1 : fade(0.06, 0.35),
    color: warmTrail, glow: 0.95,
  });
  fx.sprites({
    name: 'stars', at: TOP_AT - 0.01, sprite: 'star',
    count: starCount * 0.45, emit: 0.06,
    life: flat ? [0.72, 0.96] : [0.78, 1.04],
    from: { shape: 'ring', r: R * 0.36, at: [0, H] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.45 + 1.05 * p.u),
    dir: UP, spread: 4.5,
    speed: calm ? [1.1, 2.0] : [1.7, 3.2],
    gravity: 3.6, drag: 1.45,
    size: [0.18 * starS * starChunk, 0.3 * starS * starChunk],
    sizeOver: flat
      ? keys([0, 0.45], [0.14, 1], [0.72, 0.86], [0.88, 0.35], [0.94, 0], [1, 0])
      : keys([0, 0.35], [0.14, 1], [0.75, 0.85], [1, 0.15]),
    rot: [0, TAU], spin: calm ? [-0.8, 0.8] : [-2.8, 2.8],
    alphaOver: flat ? 1 : fade(0.06, 0.35),
    color: coolTrail, glow: 0.95,
  });

  // ---- 6. Golden sparks and twinkling motes raining down in 3D from the burst around the character.
  if (fx.p.sparks >= 1) {
    const sparkCount = fx.p.sparks * fx.intensity;
    fx.sprites({
      name: 'sparks', at: TOP_AT - 0.02, sprite: 'spark',
      count: sparkCount * 0.55, emit: 0.06,
      life: flat ? [0.55, 0.88] : [0.6, 0.96],
      from: { shape: 'ring', r: R * 0.38, at: [0, H] },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.5 + 1.15 * p.u),
      dir: UP, spread: 4.8,
      speed: calm ? [1.0, 2.2] : [1.8, 3.6],
      gravity: 4.2, drag: 1.8,
      size: [0.06, 0.095], aspect: [2.0, 3.4],
      sizeOver: flat ? keys([0, 0.55], [0.14, 1], [0.74, 0.45], [0.9, 0], [1, 0]) : bump(0.18),
      alphaOver: flat ? 1 : fade(0.06, 0.4),
      color: ['core', 'accent', 'gold'], glow: 1,
    });
    fx.sprites({
      name: 'sparks', at: TOP_AT + 0.02, sprite: 'mote',
      count: sparkCount * 0.45, emit: 0.12,
      life: flat ? [0.62, 0.92] : [0.68, 1.02],
      from: { shape: 'disc', r: R * 0.65, at: [0, H * 0.95] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
      dir: UP, spread: 3.4,
      speed: calm ? [0.6, 1.3] : [0.9, 2.1],
      gravity: 2.8, drag: 1.3,
      size: [0.06, 0.1],
      sizeOver: flat ? keys([0, 0.5], [0.15, 1], [0.72, 0.5], [0.9, 0], [1, 0]) : bump(0.22),
      alphaOver: flat ? 1 : fade(0.08, 0.38),
      wobble: { amp: 0.09, freq: 2.0 },
      color: coolTrail, glow: 1,
    });
  }

  // ---- 7. Optional rising text ('LEVEL UP' by default, or the game's `text` option) holding above the head.
  const popText = flat
    ? keys([0, 0.15], [0.12, 1.14], [0.22, 1], [0.76, 1], [0.9, 0.42], [0.92, 0], [1, 0])
    : keys([0, 0.15], [0.12, 1.14], [0.22, 1], [0.85, 1], [1, 0.92]);
  fx.text({
    name: 'label', at: TOP_AT - 0.08, dur: 1.14,
    text: fx.label || 'LEVEL UP',
    pos: (u) => [0, H + 0.14 + 0.5 * ease.outCubic(Math.min(1, u / 0.34))],
    size: (u) => textS * popText(u),
    color: 'gold',
    alpha: flat ? fade(0.04, 0) : fade(0.08, 0.22),
  });

  // ---- 8. Warm golden light, subtle celebratory camera feel, and rising chime fanfare.
  fx.light({
    name: 'light', dur: 1.3, pos: [0, H * 0.55], color: 'gold',
    intensity: keys([0, 0.5], [0.42, 1.4], [0.5, 2.4], [0.7, 1.3], [1, 0]),
    radius: R * 3.8 + 1.5,
  });
  if (!calm) {
    fx.feel({ at: TOP_AT - 0.02, shake: 0.12, zoom: 0.045 });
  }
  fx.sound('rise', { at: 0, pitch: 1.05, volume: 0.72 });
  fx.sound('sparkle', { at: TOP_AT - 0.04, pitch: 1.05, volume: 0.95 });
  fx.sound('coin', { at: TOP_AT - 0.01, pitch: 1.15, volume: 0.65 });
}

export default defineEffect({
  id: 'reward.level-up',
  title: 'Level up',
  category: 'reward',
  kind: 'rings',
  objects: [],
  use: 'A character gains a level: a bright floor ring, rising light pillars, a climbing body ring, an overhead star burst and rising LEVEL UP text. Play it at the character feet.',
  find: {
    en: ['level up', 'levelup', 'level up upgrade glow', 'tower upgrade sparkle', 'upgrade glow', 'rank up', 'promotion', 'upgrade', 'character level', 'celebration', 'pillar of light'],
    zh: ['升级', '等级提升', '进阶', '晋升', '升级光柱', '角色升级'],
  },
  events: ['levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.85,
  center: [0, 1.1],
  // At height 3.4, radius 1.8, burstSize 1.6, starSize 1.6, textSize 0.76, everything stays inside 4.8 units from center.
  extentMax: 4.8,
  needs: ['text'],
  params: {
    height: { default: 2.25, min: 1.3, max: 3.4, about: 'How high above the feet the climbing ring rises and bursts, in units.' },
    stars: { default: 14, min: 4, max: 32, about: 'How many stars burst out overhead and rain down around the character.' },
    radius: { default: 1.15, min: 0.6, max: 1.8, about: 'Radius of the floor ring and light column around the character, in units.' },
    pillars: { default: 6, min: 3, max: 8, about: 'Number of thin light pillars rising from the floor ring edge; rounded to a whole number.' },
    starSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of the bursting stars, as a share of the usual size.' },
    sparks: { default: 24, min: 0, max: 54, about: 'How many golden sparks and glints shower down from the overhead burst (0 for none).' },
    burstSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the celebratory burst ring and flash above the head.' },
    textSize: { default: 0.54, min: 0.3, max: 0.78, about: 'Cap height of the rising LEVEL UP text in units.' },
  },
  variants: {
    royal: {
      about: 'A grand royal rank-up in violet and gold: tall dense pillars, a wide burst and a rich shower of large stars.',
      colors: ['#ffd54a', '#8c3dff', '#fff4c2'],
      params: { height: 2.8, radius: 1.4, pillars: 8, stars: 26, starSize: 1.35, sparks: 42, burstSize: 1.35 },
    },
    quick: {
      about: 'A crisp, compact level-up for fast action games: faster playback, tighter column and no floating text.',
      speed: 1.35,
      params: { height: 1.75, radius: 0.9, stars: 10, sparks: 14, burstSize: 0.85 },
      parts: { label: { off: true } },
    },
    arcane: {
      about: 'A mystic sapphire-cyan ascension: tall slender pillars of blue light raining diamond sparks with no floor ring.',
      colors: ['#4fd8ff', '#3a5bff', '#e8fbff'], shapes: { mote: 'diamond' },
      params: { height: 2.7, radius: 1.0, pillars: 8, stars: 18, sparks: 32 },
      parts: { floorRing: { off: true } },
    },
    heroic: {
      about: 'A blazing crimson-gold milestone celebration: wide column, bold oversized text, big burst and radiant stars.',
      colors: ['#ff8a1f', '#e02840', '#fff08a'],
      params: { height: 2.55, radius: 1.35, stars: 22, starSize: 1.25, burstSize: 1.45, textSize: 0.72 },
      volume: 1.25,
    },
    upgrade: {
      about: 'A golden-blue building, tower or gear upgrade glow: rising light pillars and dense sparkling stars with no floating text.',
      colors: ['#ffd95c', '#29b6f6', '#fff8d6'],
      params: { height: 2.1, radius: 1.25, pillars: 6, stars: 20, sparks: 40, burstSize: 1.2 },
      parts: { label: { off: true } },
    },
    subtle: {
      about: 'A clean, understated stat gain: low climb, gentle emerald light, few stars and no heavy spark shower.',
      colors: ['#63f2a0', '#1d9a6c', '#e6fff0'],
      params: { height: 1.65, radius: 0.85, pillars: 4, stars: 6, sparks: 0, burstSize: 0.75, textSize: 0.42 },
      volume: 0.65,
    },
  },
  build(fx) {
    makeLevelUp(fx, false);
  },
  reduced(fx) {
    makeLevelUp(fx, true);
  },
});
