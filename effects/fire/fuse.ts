import { defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { fuseSpark } from '../../shapes/fuse-spark.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'speed' | 'sparkRate' | 'length' | 'curve' | 'cordWidth' | 'tipSize' | 'smoke' | 'popSize';

const DURATION = 2;
const POP_ROOM = 0.48;
const ROOM = 1.2;

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { speed, sparkRate, length: len, curve, cordWidth: cordW, tipSize: tipR, smoke: smokeRate, popSize: popR } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.angle();
  const zSign = Math.cos(phase) >= 0 ? 1 : -1;
  const zAmp = fx.rand.range(0.55, 0.85) * (curve > 0.05 ? 1 : 0.48) * zSign;

  // From origin to target when given, otherwise centred along +x for previews.
  const endPt: Vec2 = fx.target ?? [len * 0.5, 0];
  const startPt: Vec2 = fx.target ? [0, 0] : [-len * 0.5, 0];
  const dist = Math.max(0.2, Math.hypot(endPt[0] - startPt[0], endPt[1] - startPt[1]));
  // On long cords compress the whole speed range together to leave time for the pop.
  const longestRun = (DURATION - POP_ROOM) * 2.4;
  const burnDur = Math.max(0.28, Math.min(longestRun, dist) / speed);
  const burntDur = burnDur + 0.22;

  // Parametric fuse path: always >= 0 in y when endpoints sit on y >= 0, with an organic upward bow
  // and a matching S-curve in z so the cord, burnt tail, tip, smoke and sparks all travel through 3D space.
  const fuseAt = (s: number): Vec2 => {
    const t = s < 0 ? 0 : s > 1 ? 1 : s;
    const wave = 0.78 + 0.22 * Math.sin(t * Math.PI * 2.5) ** 2;
    const arch = curve * 4 * t * (1 - t) * wave;
    return [lerp(startPt[0], endPt[0], t), lerp(startPt[1], endPt[1], t) + arch];
  };
  const fuseZ = (s: number): number => {
    const t = s < 0 ? 0 : s > 1 ? 1 : s;
    return zAmp * Math.sin(t * Math.PI * 2);
  };

  // The burning tip moves steadily along the fuse until burnDur, then holds at the end for the pop.
  const tipAtAge = (age: number): Vec2 => fuseAt(Math.min(1, Math.max(0, age) / burnDur));
  fx.motion(tipAtAge);

  // Uniform-width cord taper with tiny rounded ends.
  const cordTaper = (q: number): number => (q < 0.04 ? q / 0.04 : q > 0.96 ? (1 - q) / 0.04 : 1);
  const segs = Math.min(40, Math.max(20, Math.round(18 + dist * 4)));

  // ---- 1. Unburnt fuse cord ahead of the burning tip (0 .. burnDur)
  // Cancels fx.motion so the cord lies stationary in world space while the spark eats along it.
  fx.ribbon({
    name: 'cord',
    dur: burnDur,
    path: (s, u) => {
      const p = fuseAt(s);
      const cur = tipAtAge(u * burnDur);
      return [p[0] - cur[0], p[1] - cur[1], fuseZ(s)];
    },
    tail: (u) => u,
    head: 1,
    width: keys([0, cordW], [0.92, cordW], [0.99, 0], [1, 0]),
    taper: cordTaper,
    color: ['primary', 'primary', 'secondary'],
    alpha: flat ? 1 : 0.96,
    glow: flat ? 0 : 0.25,
    segments: segs,
  });

  // ---- 2. Darkened burnt line left behind the spark (0 .. burnDur + 0.22 s)
  // Charred dark ash along the burnt path with a brief glowing ember collar right behind the moving tip.
  const endU = burnDur / burntDur;
  fx.ribbon({
    name: 'burnt',
    dur: burntDur,
    path: (s, u) => {
      const p = fuseAt(s);
      const cur = tipAtAge(u * burntDur);
      return [p[0] - cur[0], p[1] - cur[1], fuseZ(s)];
    },
    tail: 0,
    head: (u) => Math.min(1, u / endU),
    width: keys([0, cordW * 0.78], [endU, cordW * 0.76], [0.92, 0], [1, 0]),
    taper: cordTaper,
    color: fx.recoloured('burnt') ? ['secondary', 'secondary', 'primary'] : ['dark', 'dark', 'dark', 'secondary'],
    alpha: flat ? 1 : fall(endU, ease.out),
    glow: 0,
    segments: segs,
  });

  // ---- 3. Thin thread of rising smoke drifting behind the spark along the 3D cord
  // Real buoyant negative gravity so a game's gravity and wind options bend the smoke thread.
  const smokeTotal = Math.round(smokeRate * burnDur * fx.intensity);
  if (smokeTotal > 0) {
    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      dur: burnDur,
      count: smokeTotal,
      emit: burnDur,
      life: [0.28, 0.44],
      from: { shape: 'disc', r: cordW * 0.55 },
      depthOffset: (p) => fuseZ(p.n > 1 ? p.i / (p.n - 1) : 0) + (p.r[3] - 0.5) * (0.35 + 0.65 * p.u),
      dir: Math.PI * 0.62,
      spread: 0.42,
      speed: [0.55, 1.25],
      gravity: -1.9,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.08, freq: 3.1 },
      size: [0.09, 0.17],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.35], [0.24, 1], [0.76, 0.76], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: fx.recoloured('smoke') ? ['secondary', 'primary'] : 'dark',
      alpha: flat ? 1 : 0.72,
      glow: 0,
      world: true,
    });
  }

  // ---- 4. Bright sputtering spark point riding the 3D burn tip (0 .. burnDur)
  const tipQuad = tipR * 1.25;
  const tipPos = (u: number): [number, number, number] => [0, 0, fuseZ(Math.min(1, u))];
  if (soft) {
    fx.shape(glow, {
      name: 'tip',
      dur: burnDur,
      pos: tipPos,
      size: tipR * 1.55,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => (calm ? 0.72 : 0.65 + 0.2 * Math.sin(u * burnDur * 42)) * fall(0.92)(u),
      p: { power: 2 },
    });
  }
  fx.shape(fuseSpark, {
    name: 'tip',
    dur: burnDur,
    pos: tipPos,
    size: tipQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.95,
    alpha: flat ? 1 : fall(0.92),
    p: {
      radius: keys([0, 0.58], [0.05, 0.9], [0.92, 0.9], [1, 0]),
      core: keys([0, 0.22], [0.06, 0.29], [0.92, 0.29], [1, 0]),
      rays: 6,
      crackle: calm ? 0 : 14,
      spin: calm ? 0 : 2.2,
      phase,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 5. Lively sparks spitting in every direction along the 3D burn (world: true, real gravity + wind)
  if (sparkRate > 0) {
    const mainCount = Math.max(1, Math.round(sparkRate * 0.55 * burnDur * fx.intensity));
    const accentCount = Math.max(1, Math.round(sparkRate * 0.45 * burnDur * fx.intensity));
    const sparkSizeOver = pix ? keys([0, 0.6], [0.16, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.5], [0.15, 1], [0.74, 0.75], [1, 0]);
    const sparkAlphaOver = pix ? undefined : fade(0.04, 0.3);

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      dur: burnDur,
      count: mainCount,
      emit: burnDur,
      life: [0.18, 0.32],
      from: { shape: 'disc', r: tipR * 0.28 },
      depthOffset: (p) => fuseZ(p.n > 1 ? p.i / (p.n - 1) : 0) + (p.r[3] - 0.5) * (0.4 + 1.6 * p.u),
      speed: calm ? [1.2, 2.4] : [2.2, 5.4],
      gravity: 6.2,
      drag: 1.6,
      size: [0.065, 0.11],
      aspect: [2.4, 4.6],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['primary', 'secondary', 'secondary'],
      glow: flat ? 0 : 1,
      world: true,
    });

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      dur: burnDur,
      count: accentCount,
      emit: burnDur,
      life: [0.15, 0.28],
      from: { shape: 'disc', r: tipR * 0.24 },
      depthOffset: (p) => fuseZ(p.n > 1 ? p.i / (p.n - 1) : 0) + (p.r[3] - 0.5) * (0.4 + 1.4 * p.u),
      speed: calm ? [1.0, 2.1] : [1.8, 4.6],
      gravity: 5.0,
      drag: 1.8,
      size: [0.06, 0.105],
      aspect: [2.2, 4.0],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'accent'],
      glow: flat ? 0 : 1,
      world: true,
    });
  }

  // ---- 6. Small crisp pop where the fuse ends (at: burnDur .. burnDur + 0.3 s)
  const popAt = { at: burnDur };
  const popQuad = popR * 1.1;
  if (soft) {
    fx.shape(glow, {
      ...popAt,
      name: 'pop',
      dur: 0.22,
      size: popR * 1.18,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.9], [0.25, 0.75], [1, 0]),
      p: { power: 2 },
    });
  }
  fx.shape(burst, {
    ...popAt,
    name: 'pop',
    dur: 0.18,
    size: keys([0, popQuad * 0.38], [0.26, popQuad], [0.8, popQuad * 0.2], [0.9, 0], [1, 0]),
    rot: phase,
    color: 'primary',
    color2: 'core',
    alpha: flat ? 1 : fall(0.45, ease.out),
    glow: flat ? 0 : 0.95,
    p: { spikes: 7, sharp: 2.2, inner: 0.24, jitter: 0.35 },
  });

  const ringQuad = popR * 1.15 * ROOM;
  const popFacing: [number, number, number] = [0.35 * zSign, 0.22, 1];
  if (flat) {
    fx.shape(solidRing, {
      ...popAt,
      name: 'pop',
      dur: 0.22,
      facing: popFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.16 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: keys([0, 0.17 / ROOM], [0.25, 0.12 / ROOM], [0.88, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      ...popAt,
      name: 'pop',
      dur: 0.24,
      facing: popFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: keys([0, 0.95], [0.3, 0.7], [1, 0]),
      p: { radius: ramp(0.16 / ROOM, 0.86 / ROOM, ease.outCubic), width: ramp(0.16 / ROOM, 0.03 / ROOM, ease.out), bloom: 0.9 },
    });
  }

  if (sparkRate > 0) {
    const popCount = Math.max(4, Math.round(12 * (sparkRate / 64) * k));
    fx.sprites({
      ...popAt,
      name: 'sparks',
      sprite: 'spark',
      count: popCount,
      life: [0.14, 0.26],
      from: { shape: 'ring', r: popR * 0.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * p.u,
      speed: [2.4 * (popR / 0.88), 5.4 * (popR / 0.88)],
      gravity: 5.5,
      drag: 2.8,
      size: [0.065, 0.11],
      aspect: [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.7, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.04, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 1,
      world: true,
    });
  }

  // ---- 7. Light, camera feel, signal and sound
  fx.light({
    name: 'light',
    dur: burnDur,
    color: 'primary',
    intensity: (u) => (calm ? 0.9 : 0.82 + 0.18 * Math.sin(u * burnDur * 38)) * fall(0.92)(u),
    radius: tipR * 5 + 0.8,
  });
  fx.light({
    ...popAt,
    name: 'light',
    dur: 0.24,
    color: 'accent',
    intensity: keys([0, 1.5], [0.25, 1.1], [1, 0]),
    radius: popR * 3.2 + 0.8,
  });

  if (!calm) {
    fx.feel({ at: burnDur, shake: 0.08, zoom: 0.02 });
  }
  fx.sound('charge', { at: 0, volume: 0.45, pitch: 1.3 });
  fx.sound('pop', { at: burnDur, volume: 0.85, pitch: 1.05 });
  fx.signal('pop', burnDur);
}

export default defineEffect({
  id: 'fire.fuse',
  title: 'Lit fuse',
  category: 'fire',
  kind: 'pathpulse',
  objects: [],
  use: 'A sputtering spark runs along a fuse from origin to target (or along +x), leaving a darkened burnt line and a thread of smoke before ending in a small pop.',
  find: {
    en: ['lit fuse', 'fuse', 'bomb fuse', 'burning fuse', 'spark trail', 'powder trail', 'dynamite fuse', 'sputtering spark'],
    zh: ['引信', '导火索', '炸弹引信', '燃烧引信', '火花线', '火药引线'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  center: [0.05, 0.3],
  extentMax: 4.5,
  elemental: true,
  params: {
    speed: { default: 2.75, min: 2.4, max: 5.5, about: 'Travel speed in units per second. Runs beyond 3.65 units speed up proportionally to fit the two-second effect.' },
    sparkRate: { default: 64, min: 0, max: 120, about: 'Tiny sparks thrown off in every direction per second; 0 for none.' },
    length: { default: 3.6, min: 1.8, max: 5.2, about: 'Length of the fuse along +x in units when no target is given.' },
    curve: { default: 0.45, min: 0, max: 1.1, about: 'Upward arch of the fuse cord in units: 0 is a straight line, 1.1 a high looping cord.' },
    cordWidth: { default: 0.14, min: 0.06, max: 0.24, about: 'Thickness of the fuse cord and burnt line, in units.' },
    tipSize: { default: 0.42, min: 0.22, max: 0.65, about: 'Radius of the sputtering spark point at the burning tip, in units.' },
    smoke: { default: 22, min: 0, max: 45, about: 'Smoke puffs rising in a thread behind the spark per second; 0 for none.' },
    popSize: { default: 0.88, min: 0.4, max: 1.35, about: 'Size of the small pop at the end of the fuse, in units.' },
  },
  variants: {
    dynamite: {
      about: 'A classic dynamite fuse: high arching thick cord sputtering fiery sparks and a heavy ribbon of smoke.',
      colors: ['#ff8a1f', '#b83210', '#ffe45e'],
      params: { curve: 0.9, cordWidth: 0.2, sparkRate: 95, smoke: 36, popSize: 1.1 },
    },
    fast: {
      about: 'A frantic short fuse: straight line burning rapidly with a fierce spray of sparks and a snappy pop.',
      speed: 1.25,
      params: { speed: 5, curve: 0, sparkRate: 105, tipSize: 0.5, smoke: 12 },
    },
    slow: {
      about: 'A tense slow burn: slender cord with a gentle trickle of sparks and a steady rising thread of smoke.',
      speed: 0.8,
      params: { speed: 2.4, cordWidth: 0.08, sparkRate: 24, smoke: 38, tipSize: 0.28 },
    },
    sparkler: {
      about: 'A dazzling cyan-magenta sparkler fuse: huge crackling star head throwing furious sparks with no smoke.',
      colors: ['#4df7ff', '#3a42ff', '#ff47d1'],
      params: { tipSize: 0.58, sparkRate: 115, smoke: 0, popSize: 1.2 },
      parts: { smoke: { off: true } },
    },
    powder: {
      about: 'A ground powder trail: flat straight burning seam with warm embers, no unburnt cord and a crisp pop.',
      colors: ['#ffb833', '#663311', '#fff099'],
      params: { curve: 0, cordWidth: 0.17, tipSize: 0.26, sparkRate: 36, smoke: 0, popSize: 0.7 },
      parts: { cord: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
