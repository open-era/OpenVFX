import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { clashBurst, eggShadow, redEgg, shellShard } from '../../shapes/impact-red-egg-clash.ts';

type Params = 'eggSize' | 'gap' | 'clashTime' | 'shards' | 'scatter' | 'chips' | 'recoil' | 'dust';

/** Total play length in seconds. */
const D = 1.8;
/** Half-height of the shell inside its quad, and its widest half-width as a share of the quad half-size. */
const EGG_H = 0.92;
const EGG_W = 0.65;

/** Shared builder for full and reduced-motion plays, so both stay in lockstep. */
function collide(fx: Fx<Params>, calm: boolean): void {
  const { eggSize, gap, clashTime, shards, scatter, chips, recoil, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = eggSize * k;
  const T0 = clashTime;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const rand = fx.rand;
  const rockPhase = rand.range(-0.5, 0.5);
  const lean = rand.range(-0.06, 0.06);
  const crackPhase = rand.next();
  const starTurn = rand.angle();

  // The two eggs stand on the floor at the origin, sliding toward each other along the ground plane.
  const cy = EGG_H * S + 0.02;
  const touchX = 0.62 * S;
  const startX = touchX + gap;
  const crackX = -touchX;
  const crackDur = T0 + 0.44;
  const eggDur = D - 0.02;
  const exitStart = D - 0.48;
  const exitDur = 0.42;

  // --- Approach and knock.
  const approach = (t: number): number => {
    const p = clamp01(t / T0);
    return calm ? ease.inOut(p) : ease.in(p);
  };
  const crackXAt = (t: number): number => {
    if (t <= T0) return -startX + gap * approach(t);
    const q = clamp01((t - T0) / 0.12);
    return -touchX - 0.055 * S * (calm ? 0.4 : 1) * ease.out(q);
  };
  const crackCurve = (t: number): number => ease.outCubic(clamp01((t - T0) / (0.09 + 0.04 * crackPhase)));
  const splitCurve = (t: number): number => ease.out(clamp01((t - (T0 + 0.06)) / 0.30));
  const crackExit = (t: number): number => ease.inCubic(clamp01((t - (T0 + 0.27)) / 0.17));

  const recoilAt = (t: number): number => {
    if (t <= T0) return 0;
    const q = clamp01((t - T0) / 0.34);
    return recoil * k * (ease.outCubic(q) - 0.06 * Math.sin(Math.PI * q) * (1 - q));
  };
  const intactXAt = (t: number): number => (t <= T0 ? startX - gap * approach(t) : touchX + recoilAt(t));
  const intactExit = (t: number): number => ease.inCubic(clamp01((t - exitStart) / exitDur));
  const intactHop = (t: number): number => {
    if (t <= T0) return 0;
    const q = clamp01((t - T0) / 0.34);
    const knockHop = 0.18 * S * (calm ? 0.3 : 1) * Math.sin(Math.PI * q) * (1 - 0.25 * q);
    const qe = clamp01((t - exitStart) / exitDur);
    const pop = 0.14 * S * Math.sin(Math.PI * qe) * (1 - qe);
    return knockHop + pop;
  };
  const intactRock = (t: number): number => {
    if (calm) return 0;
    const dt = t - T0;
    if (dt <= 0) return 0;
    return 0.19 * Math.sin(dt * 22 + rockPhase) * Math.exp(-dt * 4.4) + 0.05 * Math.sin(dt * 10 + rockPhase * 2) * Math.exp(-dt * 3);
  };
  const intactSquash = (t: number): number => {
    if (t <= T0) return 0;
    const dt = t - T0;
    return (calm ? 5 : 13) * Math.sin(dt * 30) * Math.exp(-dt * 9);
  };
  const intactShine = (t: number): number => {
    if (t <= T0) return 0;
    return Math.pow(Math.sin(Math.PI * clamp01((t - (T0 + 0.16)) / 0.62)), 1.5);
  };

  // ---- 1. Ground shadows for the two eggs (they ground the shells on the floor in both views).
  fx.shape(eggShadow, {
    name: 'crackingEgg', space: 'ground', dur: crackDur, pos: (u) => [crackXAt(u * crackDur), 0],
    size: (u) => S * 0.7 * (1 - 0.3 * splitCurve(u * crackDur)) * (1 - crackExit(u * crackDur)),
    color: 'bad', color2: 'secondary', glow: 0,
    p: { width: 0.6, height: 0.28, bloom: 0.65 },
  });
  fx.shape(eggShadow, {
    name: 'intactEgg', space: 'ground', dur: eggDur, pos: (u) => [intactXAt(u * eggDur), 0],
    size: (u) => {
      const t = u * eggDur;
      const lift = 1 / (1 + intactHop(t) * 1.8);
      return S * 0.7 * (1 + 0.3 * intactSquash(t)) * lift * (1 - intactExit(t));
    },
    color: 'bad', color2: 'secondary', glow: 0,
    p: { width: 0.6, height: 0.28, bloom: 0.65 },
  });

  // ---- 2. Dust shock ring kicked out along the floor from the knock.
  const ringR = dust * k;
  const ringSize = ringR / 0.9;
  if (flat) {
    fx.shape(solidRing, {
      name: 'dustRing', space: 'ground', at: T0 + 0.02, dur: 0.44, pos: [0, -0.01], size: ringSize,
      color: 'bad', color2: 'secondary', glow: 0, alpha: 1,
      p: {
        radius: ramp(0.18, 0.9, ease.outCubic),
        width: keys([0, 0.16 * fx.look.chunk], [0.55, 0.09 * fx.look.chunk], [0.82, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'dustRing', space: 'ground', at: T0 + 0.02, dur: 0.44, pos: [0, -0.01], size: ringSize,
      color: 'bad', color2: 'secondary', color3: 'core', alpha: fall(0.18, ease.out), glow: 0.35,
      p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.16, 0.025, ease.out), bloom: 0.8 },
    });
  }
  fx.sprites({
    name: 'dustRing', space: 'ground', sprite: 'puff', at: T0 + 0.02, emit: 0.08,
    count: Math.max(2, Math.round((3 + 4 * dust) * fx.intensity)),
    from: { shape: 'ring', r: 0.18 * ringR },
    speed: [0.5 * ringR, 1.35 * ringR], drag: 2.4, gravity: -0.35,
    life: [0.3, 0.6], size: [0.07 * ringR, 0.13 * ringR], rot: [0, TAU],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.7, 0.8], [1, 0]),
    alphaOver: fall(0.3), color: ['secondary', 'core'], glow: 0.05,
  });

  // ---- 3. The cracking red egg (left): slides in, cracks across, splits open onto its hot interior and breaks away.
  fx.shape(redEgg, {
    name: 'crackingEgg', dur: crackDur,
    pos: (u) => [crackXAt(u * crackDur), cy],
    size: (u) => S * (1 - crackExit(u * crackDur)),
    rot: (u) => {
      const t = u * crackDur;
      const before = lean * (0.4 + 0.6 * clamp01(t / T0));
      const after = t > T0 ? -0.13 * (calm ? 0.5 : 1) * ease.out(clamp01((t - T0) / 0.16)) : 0;
      return before + after;
    },
    color: 'bad', color2: 'secondary', color3: 'core', glow: soft ? 0.4 : 0.18,
    p: {
      crack: (u) => crackCurve(u * crackDur),
      split: (u) => splitCurve(u * crackDur),
      shine: 0,
    },
  });

  // ---- 4. The intact red egg (right): knocked back, wobbles, shows a gleam and stays whole, then pops away at the end.
  fx.shape(redEgg, {
    name: 'intactEgg', dur: eggDur,
    pos: (u) => {
      const t = u * eggDur;
      return [intactXAt(t), cy + intactHop(t)];
    },
    size: [
      (u) => {
        const t = u * eggDur;
        return S * (1 + 0.5 * intactSquash(t)) * (1 - intactExit(t));
      },
      (u) => {
        const t = u * eggDur;
        return S * (1 - 0.6 * intactSquash(t)) * (1 - intactExit(t));
      },
    ],
    rot: (u) => {
      const t = u * eggDur;
      return -lean * (1 - clamp01(t / T0)) + intactRock(t);
    },
    color: 'bad', color2: 'secondary', color3: 'core', glow: soft ? 0.4 : 0.18,
    p: {
      crack: 0,
      split: 0,
      shine: (u) => intactShine(u * eggDur),
    },
  });

  // ---- 5. Big tumbling shell shards bursting off the cracked egg in three dimensions, bouncing low over the floor.
  const shardBase = 0.34 * S;
  const launch = 2.6 * scatter * k * (calm ? 0.55 : 1);
  const liftV = 2.1 * scatter * k * (calm ? 0.55 : 1);
  fx.mesh({
    name: 'shellShards', geometry: 'shards', at: T0 + 0.03, dur: 0.88,
    count: Math.max(1, Math.round(shards * fx.intensity)),
    pos: [crackX, 0.02 * S, cy * 0.88],
    radius: 0.22 * S,
    size: (u) => shardBase * (0.75 + 0.25 * ease.out(clamp01(u / 0.12))) * (1 - ease.inCubic(clamp01((u - 0.56) / 0.44))),
    speed: launch, lift: liftV, gravity: 8.6, drag: 1.25,
    spin: calm ? 2.4 : 8.5, variation: 0.42, tilt: 0.35,
    color: 'bad', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.1,
    fallback: {
      shape: shellShard,
      spec: {
        name: 'shellShards', at: T0 + 0.03, dur: 0.88,
        pos: (u): Vec2 => [
          crackX - (0.45 + 0.25 * scatter) * S * ease.out(u),
          cy + 0.65 * S * Math.sin(Math.PI * Math.min(1, u * 1.4)) - 0.35 * S * u * u,
        ],
        size: (u) => 0.46 * S * (1 - ease.in(clamp01((u - 0.5) / 0.5))),
        rot: (u) => u * TAU * 1.6,
        color: 'bad', color2: 'core', color3: 'secondary',
        glow: soft ? 0.2 : 0,
      },
    },
  });

  // ---- 6. Small shell flecks thrown out of the crack, launched in space with a planar counterpart for the 2D view.
  fx.sprites({
    name: 'chips', sprite: 'shard', at: T0 + 0.02, emit: 0.07,
    count: Math.max(1, Math.round(chips * fx.intensity)),
    from: { shape: 'disc', r: 0.18 * S, at: [crackX + 0.22 * S, cy + 0.04 * S] },
    dir: Math.PI, spread: 2.5,
    speed: [1.0 * scatter * k, 3.1 * scatter * k],
    gravity: 9, drag: 2.0, life: [0.38, 0.72],
    size: [0.07 * S, 0.13 * S], aspect: [1.4, 2.4], rot: [0, TAU],
    spin: calm ? [-2, 2] : [-9, 9],
    sizeOver: keys([0, 0.65], [0.1, 1], [0.7, 0.88], [1, 0]),
    alphaOver: fall(0.5), color: ['core', 'bad', 'secondary'], glow: 0.35,
    flight: { from3d: { shape: 'sphere', at: [crackX + 0.15 * S, cy, 0], r: 0.16 * S }, tilt: 0.6, dragZ: 1.6 },
  });

  // ---- 7. The impact star at the contact point and its brief light.
  fx.shape(clashBurst, {
    name: 'crackFlash', at: T0, dur: 0.2, pos: [0, cy], rot: starTurn,
    size: (u) => {
      const grow = 0.78 + 0.82 * ease.outExpo(clamp01(u / 0.45));
      const exit = 1 - ease.inCubic(clamp01((u - 0.5) / 0.5));
      return S * grow * exit;
    },
    color: 'core', color2: 'bad', color3: 'secondary',
    alpha: (u) => (u < 0.25 ? 1 : 1 - ease.in((u - 0.25) / 0.75)),
    glow: soft ? 0.85 : 0.25,
    p: { reach: 0.92, core: 0.34, spikes: 12, jag: 0.42 },
  });
  fx.light({
    name: 'crackFlash', at: T0, dur: 0.2, pos: [0, cy],
    color: 'core', intensity: ramp(1.8, 0, ease.out), radius: 3.0 * S,
  });

  fx.feel({ at: T0, shake: calm ? 0.05 : 0.15, hitstop: calm ? 12 : 34, zoom: calm ? 0 : 0.018 });
  fx.sound('whoosh', { at: Math.max(0, T0 - 0.16), pitch: 1.3, volume: 0.22 });
  fx.sound('hit', { at: T0, pitch: 1.25, volume: 0.55 });
  fx.sound('pop', { at: T0 + 0.03, pitch: 1.12, volume: 0.62 });
  fx.sound('sparkle', { at: T0 + 0.18, pitch: 1.45, volume: 0.22 });
  fx.signal('clash', T0);
}

export default defineEffect({
  id: 'impact.red-egg-clash',
  title: 'Clashing red eggs',
  category: 'impact',
  use: 'Play where two red eggs slide together and knock: one shell cracks into tumbling shards while the other bounces back intact.',
  find: {
    en: ['red eggs colliding one cracks', 'two red eggs knocking together', 'red egg clash', 'egg collision crack', 'one red egg cracks', 'eggs colliding'],
    zh: ['红蛋相撞', '两个红蛋碰撞', '红蛋撞裂', '蛋壳撞碎', '红蛋相撞一裂'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once',
  duration: D,
  extent: 2.15,
  extentMax: 3.2,
  center: [0, 0.25],
  kind: 'debris',
  objects: ['crackingEgg', 'intactEgg'],
  params: {
    eggSize: { default: 0.62, min: 0.46, max: 0.86, about: 'Half-size of each red egg in units.' },
    gap: { default: 0.85, min: 0.5, max: 1.25, about: 'How far each egg starts from the meeting point before sliding in, in units.' },
    clashTime: { default: 0.34, min: 0.22, max: 0.52, about: 'Seconds the two eggs take to slide together and knock.' },
    shards: { default: 10, min: 4, max: 20, about: 'Number of big shell shards that break off the cracking egg.' },
    scatter: { default: 1, min: 0.55, max: 1.6, about: 'How wide and fast the shell pieces fly, as a multiple of the burst speed.' },
    chips: { default: 16, min: 6, max: 34, about: 'Number of small shell flecks thrown from the crack.' },
    recoil: { default: 0.62, min: 0.28, max: 1.05, about: 'How far the intact egg is knocked back after the knock, in units.' },
    dust: { default: 1, min: 0.45, max: 1.65, about: 'Radius of the dust ring kicked out along the floor, in units.' },
  },
  variants: {
    bigClash: {
      about: 'Two large heavy eggs slam together with a wide spray of shards and a long recoil.',
      scale: 1.12,
      params: { eggSize: 0.8, gap: 1.1, clashTime: 0.44, shards: 18, scatter: 1.45, chips: 30, recoil: 0.95, dust: 1.45 },
    },
    tinyTap: {
      about: 'A quick little tap: small eggs, a short slide, a few shards and a tight dust ring.',
      scale: 0.78, speed: 1.15,
      params: { eggSize: 0.48, gap: 0.55, clashTime: 0.24, shards: 5, scatter: 0.7, chips: 8, recoil: 0.34, dust: 0.55 },
    },
    golden: {
      about: 'Two golden eggs knock open in a warm yellow shell burst.',
      colors: ['#ffcf3f', '#c96a1c', '#fff6d2'],
      params: { eggSize: 0.66, shards: 14, chips: 24, dust: 1.15, scatter: 1.15 },
    },
    shellOnly: {
      about: 'A clean break: the knock and its shell shards with no dust cloud on the floor.',
      parts: { dustRing: { off: true } },
      params: { shards: 14, scatter: 1.2 },
    },
  },
  build(fx) {
    collide(fx, false);
  },
  reduced(fx) {
    collide(fx, true);
  },
});
