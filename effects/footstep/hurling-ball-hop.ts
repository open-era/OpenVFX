import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hurledBall, turfBurst, turfScuff } from '../../shapes/hurling-ball-hop.ts';

type Param = 'steps' | 'stride' | 'puffSize' | 'puffLife' | 'ballSize' | 'hopHeight' | 'hops' | 'runDistance' | 'kick';

const DURATION = 1.32;
// The hop is a small, lively leather ball: a short fall of 30 units/s^2 gives snappy arcs that fit the run.
const GRAVITY = 30;
const RESTITUTION = 0.68;
const RING_DUR = 0.2;

/**
 * Shared builder for the full and reduced-motion plays.
 * Origin (0, 0) is ground level halfway along the run; the runner heads +x, feet alternating either side of the
 * path, while the ball hops down the centre line in front of them. Puffs and grit spread in depth around the run,
 * ground scuffs and landing dust lie on the floor, and the ball is a pair of dome meshes forming a closed sphere.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const S = p.puffSize * k;
  const R = p.ballSize * k;
  const run = p.runDistance;
  const nSteps = Math.max(2, Math.round(p.steps));
  const stride = p.stride;
  const kick = p.kick * (calm ? 0.55 : 1);
  const firstFoot = fx.rand.sign();
  const puffCount = Math.max(2, Math.round(9 * fx.intensity));
  const ballDustCount = Math.max(2, Math.round(8 * fx.intensity));
  const gritCount = Math.max(6, Math.round(24 * fx.intensity));

  // ---- 1. Running footfalls: 3D dust puffs kicked back and up off the turf, with a ground scuff under each ----
  for (let i = 0; i < nSteps; i++) {
    const at = i * stride;
    const side = firstFoot * (i % 2 === 0 ? 1 : -1);
    const x = -run / 2 + (run * i) / (nSteps - 1) + fx.rand.range(-0.04, 0.04);
    const z = side * 0.17 + fx.rand.range(-0.03, 0.03);
    const back = Math.PI - 0.36 - side * 0.12;
    const scuffTurn = fx.rand.range(-0.24, 0.24);

    fx.sprites({
      name: 'puffs', sprite: 'puff', at, count: puffCount, emit: 0.035,
      life: [p.puffLife * 0.8, p.puffLife],
      from: { shape: 'box', w: 0.22 * S, h: 0.08 * S, at: [x, 0.08 * S] },
      flight: { from3d: { shape: 'sphere', at: [x, 0.09 * S, z], r: 0.14 * S }, tilt: 0.38, dragZ: 2.4, flowZ: 0.07 },
      dir: back, spread: 1.05,
      speed: [0.45 * S * kick, 1.3 * S * kick],
      drag: 3.0, gravity: -0.95 * S * (calm ? 0.5 : 1),
      size: [0.13 * S, 0.24 * S],
      sizeOver: keys([0, 0.55], [0.22, 1.1], [0.6, 0.9], [1, 0]),
      rot: [0, TAU], spin: [-2.0, 2.0],
      color: ['accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      glow: soft ? 0.32 : 0,
      wobble: { amp: 0.025 * S, freq: 5 },
    });

    fx.shape(turfScuff, {
      name: 'scuffs', at, dur: 0.2, space: 'ground',
      pos: [x - 0.05 * S, z], size: [0.42 * S, 0.2 * S], rot: scuffTurn,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.1 : 0,
      alpha: keys([0, 0.88], [0.22, 1], [1, 0]),
      p: { press: keys([0, 0.45], [0.16, 1], [0.6, 0.86], [1, 0]), length: 0.68, width: 0.3, streak: 0.35 + 0.45 * p.kick },
    });

    fx.sound('step', { at, pitch: 0.84 + 0.1 * (i % 2), volume: 0.32 });
  }

  // ---- 2. The hopping ball: a decaying run of bounces down the centre line, landing dust on each touch-down ----
  const nHops = Math.max(1, Math.round(p.hops));
  const H1 = p.hopHeight * k * (calm ? 0.42 : 1);
  const rawT1 = 2 * Math.sqrt((2 * H1) / GRAVITY);
  const totalHopTime = rawT1 * (1 - RESTITUTION ** nHops) / (1 - RESTITUTION);
  const hopTimeScale = Math.min(1, (DURATION - 0.12) / Math.max(totalHopTime, 1e-4));
  const T1 = rawT1 * hopTimeScale;
  const gHop = GRAVITY / (hopTimeScale * hopTimeScale);
  const travel = run * 0.92;
  const ballStartX = -run / 2 + 0.32;
  const vx0 = (travel * (1 - RESTITUTION * RESTITUTION)) / (T1 * (1 - RESTITUTION ** (2 * nHops)));
  const v0 = Math.sqrt(2 * gHop * H1);
  let hopAt = 0;
  let hopX = ballStartX;
  for (let i = 0; i < nHops; i++) {
    const decay = RESTITUTION ** i;
    const T = T1 * decay;
    const hi = H1 * decay * decay;
    const v = v0 * decay;
    const vx = vx0 * decay;
    const spin = (calm ? 1.4 : 6.2) * fx.rand.range(0.82, 1.18);
    const landTurn = fx.rand.range(0, TAU);

    // Solid ball: an upright dome and an inverted dome share the same centre and spin, forming a closed sphere.
    fx.mesh({
      name: 'ball', geometry: 'dome', count: 1, at: hopAt, dur: T,
      size: R, pos: [hopX, 0, R], variation: 0, speed: vx, lift: v, gravity: gHop, drag: 0, spin,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.12,
      fallback: {
        shape: hurledBall,
        spec: {
          at: hopAt, dur: T,
          pos: (u: number): [number, number] => [hopX + vx * u * T, R + hi * 4 * u * (1 - u)],
          size: R / 0.86,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0,
          p: { radius: 0.86, seam: (u: number) => spin * u * T, seamWidth: 0.085, gloss: calm ? 0.35 : 0.7 },
        },
      },
    });
    fx.mesh({
      name: 'ball', geometry: 'dome', count: 1, at: hopAt, dur: T,
      size: R, pos: [hopX, 0, R], variation: 0, speed: vx, lift: v, gravity: gHop, drag: 0, spin, tilt: Math.PI,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.12, fallback: 'none',
    });

    const landAt = hopAt + T;
    const landX = hopX + vx * T;

    // Contact mark on the turf: a ragged low ring of landing dust that expands and thins out.
    fx.shape(turfBurst, {
      name: 'ballDust', at: landAt, dur: RING_DUR, space: 'ground',
      pos: [landX, 0], rot: landTurn,
      size: (u: number) => R * (1.6 + 2.0 * ease.outCubic(u)) * (0.8 + 0.2 * p.puffSize),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0,
      alpha: keys([0, 0], [0.1, 0.95], [0.65, 0.75], [1, 0]),
      p: {
        radius: ramp(0.34, 0.84, ease.outCubic),
        width: ramp(0.5, 0.16, ease.out),
        grit: 0.65, scatter: ramp(0.35, 1, ease.out),
      },
    });

    // Dust thrown up and out by the landing, spread through depth around the touch-down.
    fx.sprites({
      name: 'ballDust', sprite: 'puff', at: landAt, count: ballDustCount, emit: 0.03,
      life: [RING_DUR * 0.55, RING_DUR * 0.95],
      from: { shape: 'box', w: 0.1 * (R / 0.14), h: 0.04 * S, at: [landX, 0.05 * S] },
      flight: { from3d: { shape: 'sphere', at: [landX, 0.06 * S, 0], r: 0.08 * (R / 0.14) }, tilt: 0.3, dragZ: 3.0, flowZ: 0.05 },
      dir: Math.PI / 2, spread: 2.6,
      speed: [0.3 * S * kick, 0.9 * S * kick],
      drag: 3.8, gravity: -0.7 * S * (calm ? 0.5 : 1),
      size: [0.11 * S, 0.2 * S],
      sizeOver: keys([0, 0.55], [0.24, 1.08], [0.64, 0.84], [1, 0]),
      rot: [0, TAU], spin: [-2.4, 2.4],
      color: ['accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.82], [1, 0]),
      glow: soft ? 0.3 : 0,
    });

    fx.sound('pop', { at: landAt, pitch: 1.35 - 0.22 * i, volume: 0.42 * decay + 0.12 });

    hopAt = landAt;
    hopX = landX;
  }

  // ---- 3. Loose grit kicked off the run in depth: a field of tiny shards trailing along the footfalls ----
  const runTime = Math.max(0.1, (nSteps - 1) * stride);
  fx.field({
    name: 'grit', sprite: 'shard', count: gritCount, emit: runTime,
    life: [0.18, 0.34],
    from: { shape: 'box', w: run, h: 0.06, at: [0, 0.06] },
    from3d: { shape: 'box', w: run, h: 0.06, d: 0.36, at: [0, 0.07, 0] },
    dir: Math.PI - 0.5, spread: 1.15, tilt: 0.32,
    speed: [0.5 * S * kick, 1.4 * S * kick],
    gravity: 10, drag: 2.6, dragZ: 2.6,
    size: [0.032 * S, 0.062 * S], spin: [-7, 7],
    color: ['core', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.9], [1, 0]),
    glow: soft ? 0.3 : 0,
  });
}

export default defineEffect({
  id: 'footstep.hurling-ball-hop',
  title: 'Hurling ball hop with footstep puffs',
  category: 'footstep',
  kind: 'vapour',
  objects: ['ball'],
  use: 'Play at ground level when a hurler starts a solo run along +x: running footfalls kick up dust puffs along the turf while the leather ball hops ahead and bounces to a stop.',
  find: {
    en: ['hurling footstep puffs and ballhop', 'hurling ball hop', 'hurler running with ball', 'ball bouncing on the run', 'running footstep puffs with ball hop', 'solo run ball bounce dust', 'footstep dust and bouncing ball', 'ballhop'],
    zh: ['奔跑脚步扬尘与球弹跳', '带球跑动尘土', '球跳步', '板棍球带球跑动', '脚步烟尘加球弹跳'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 2.4,
  center: [0.05, 0.5],
  elemental: true,
  params: {
    steps: { default: 4, min: 3, max: 5, about: 'Running footfalls that kick up dust along the run; 3 is a short dash, 5 a longer sprint.' },
    stride: { default: 0.17, min: 0.14, max: 0.2, about: 'Seconds between consecutive footfalls, from a quick sprint to a steady run.' },
    puffSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of the dust puffs kicked up by each footfall.' },
    puffLife: { default: 0.34, min: 0.26, max: 0.42, about: 'Seconds each dust puff hangs behind the runner before breaking up.' },
    ballSize: { default: 0.14, min: 0.11, max: 0.19, about: 'Radius of the hurled ball.' },
    hopHeight: { default: 0.78, min: 0.5, max: 0.95, about: 'Height of the first ball hop above the turf; later hops shrink by the bounce.' },
    hops: { default: 3, min: 2, max: 3, about: 'Number of bounces in the ball hop; 2 ends the run of hops sooner.' },
    runDistance: { default: 1.4, min: 1, max: 1.8, about: 'Length of the run along +x from the first footfall to the last.' },
    kick: { default: 1, min: 0.5, max: 1.5, about: 'How hard the footfalls and ball landings throw dust back and out.' },
  },
  variants: {
    sprint: {
      about: 'A fast full-tilt sprint: quick steps, bigger dust puffs and a higher, livelier ball hop.',
      speed: 1.1,
      params: { steps: 5, stride: 0.14, puffSize: 1.25, hopHeight: 0.92, kick: 1.25 },
    },
    turf: {
      about: 'Heavy dry turf thrown up in broad earthy clods with a low, weighty ball that barely clears the grass.',
      colors: ['#e6c57a', '#8f6a3c', '#fff0c4'],
      params: { puffSize: 1.4, puffLife: 0.4, hopHeight: 0.55, ballSize: 0.17, kick: 1.35 },
    },
    mini: {
      about: 'A tiny practice jog: small light puffs, short low hops and a small ball.',
      scale: 0.82,
      params: { steps: 3, stride: 0.19, puffSize: 1.05, puffLife: 0.3, ballSize: 0.13, hopHeight: 0.58, runDistance: 1.15, kick: 0.85 },
    },
    wet: {
      about: 'Rain-slick ground: a heavy ball splashes low and barely lifts while close, cool dust stays low to the turf.',
      colors: ['#cfe9f7', '#4d7a99', '#ffffff'],
      params: { hopHeight: 0.52, puffLife: 0.28, puffSize: 0.9, kick: 0.8, ballSize: 0.16 },
      parts: { grit: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
