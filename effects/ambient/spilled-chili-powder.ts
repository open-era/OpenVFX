import { clamp01, defineEffect, ease, keys, lerp, materialShape, type Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { chiliPod, powderSkirt } from '../../shapes/chili-pod.ts';

type Param = 'spill' | 'bounce' | 'pods' | 'podSize' | 'powder' | 'puff' | 'drift' | 'spin' | 'hang';

/** Whole play, seconds. */
const D = 1.9;
/** Height of a chili pod lying on the floor, in effect units. */
const REST_Y = 0.15;
/** Pods rest on the floor from their landing until HOLD, then thin away by HOLD + LEAVE. */
const HOLD = 1.26;
const LEAVE = 0.46;
/** The powder cluster's centre on the floor, as a share of the spill reach. */
const CLOUD_X = 0.42;

function make(fx: Fx<Param>, calm: boolean): void {
  const { spill, bounce, pods, podSize, powder, puff, drift, spin, hang } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const kSpill = spill;
  const kSize = podSize * k;
  const spinP = spin * (calm ? 0.3 : 1);
  const hopScale = bounce * (calm ? 0.55 : 1);

  const leaveA = (t: number): number => 1 - ease.smooth(clamp01((t - HOLD) / LEAVE));

  // ------------------------------------------------------------------ chilies
  // Whole dried chilies spill out of the upper left and tumble across the floor. Each one flies as a solid 3D cone
  // tumbling on a ballistic arc under gravity, then at touchdown hands over to a curved chili pod shape lying flat on
  // the ground plane, which hops once and settles into a heap before thinning away.
  const count = Math.max(1, Math.round(pods));
  for (let i = 0; i < count; i++) {
    const r = Array.from({ length: 18 }, () => fx.rand.next());
    const t0 = 0.02 + 0.16 * r[0]!;
    const t1 = 0.34 + 0.22 * r[4]!;
    const t2 = 0.16 + 0.10 * r[7]!;
    const x0 = -(1.50 + 0.35 * r[1]!) * kSpill;
    const y0 = 1.02 + 0.42 * r[2]!;
    const x1 = (-0.28 + 1.62 * r[3]!) * kSpill;
    const arcApex = 0.05 + 0.24 * r[5]!;
    const hopH = (0.13 + 0.16 * r[6]!) * hopScale;
    const dx2 = 0.12 + 0.26 * r[8]!;
    const omega = (5.2 + 4.8 * r[10]!) * spinP;
    const rot0 = r[15]! * 6.283;
    const angA1 = rot0 + omega * t1;
    const restBase = -0.55 + 1.1 * r[9]!;
    const restAng = restBase + Math.round((angA1 - restBase) / Math.PI) * Math.PI;

    const flightPos = (t: number): [number, number] => {
      if (t <= t0) return [x0, y0];
      const q = clamp01((t - t0) / t1);
      return [lerp(x0, x1, q), lerp(y0, REST_Y, q) + 4 * arcApex * q * (1 - q)];
    };
    const flightRot = (t: number): number => rot0 + omega * Math.max(0, t - t0);
    const enter = (t: number): number => ease.smooth(clamp01((t - t0) / 0.07));

    // 3D flight: right, away, height. The arc lands on the floor at the end of t1 seconds.
    const depth0 = 0.35 + 0.35 * r[16]!;
    const depth1 = 0.10 + 0.70 * r[17]!;
    const groundDx = x1 - x0;
    const groundDz = depth1 - depth0;
    const groundDist = Math.hypot(groundDx, groundDz);
    const groundAngle = Math.atan2(groundDz, groundDx);
    const drag3 = 0.3;
    const travel3 = (1 - Math.exp(-drag3 * t1)) / drag3;
    const accel3 = (t1 - travel3) / drag3;
    const g3 = 15;
    const lift3 = Math.max(0.25, (g3 * accel3 + REST_Y - y0) / travel3);
    const speed3 = groundDist / travel3;
    const podP = {
      bend: 0.07 + 0.17 * r[12]!,
      fat: 0.36 + 0.12 * r[13]!,
      stem: 0.10 + 0.11 * r[14]!,
      vary: r[11]!,
    };
    const sxBase = 0.55 * kSize;
    const syBase = 0.36 * kSize;
    const flyDur = t1 + 0.04;

    fx.mesh({
      name: 'chilies',
      at: 0,
      dur: flyDur,
      geometry: 'spikes',
      count: 1,
      pos: [x0, depth0, y0],
      rot: groundAngle,
      variation: 0.08,
      size: 0.62 * kSize,
      speed: speed3,
      lift: lift3,
      gravity: g3,
      drag: drag3,
      spin: omega,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0,
      fallback: {
        shape: chiliPod,
        spec: {
          name: 'chilies',
          at: 0,
          dur: flyDur,
          pos: u => flightPos(u * flyDur),
          size: [sxBase, syBase],
          rot: u => flightRot(u * flyDur),
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          alpha: u => enter(u * flyDur),
          p: podP,
        },
      },
    });

    // At touchdown: a pod lying flat on the floor hops once, rolls to rest, stays in the heap, then thins away.
    const restAt = t1 - 0.015;
    const restDur = D - restAt;
    // Screen height of the landing point (away on the floor plus the resting height), so the pod takes over exactly
    // where the tumbling cone meets the ground; pods that land farther back sit higher in the heap.
    const restY = 0.13 + 0.5 * depth1;
    const restPos = (t: number): [number, number] => {
      const q = t - t1;
      if (q <= 0) return [x1, restY];
      if (q < t2) {
        const n = q / t2;
        return [x1 + dx2 * n, restY + 4 * hopH * n * (1 - n)];
      }
      return [x1 + dx2, restY];
    };
    const restRot = (t: number): number => lerp(angA1, restAng, ease.outCubic(clamp01((t - t1) / t2)));
    const restAlpha = (t: number): number => ease.smooth(clamp01((t - restAt) / 0.05)) * leaveA(t);
    const restSize = (t: number): number => 0.72 + 0.28 * leaveA(t);

    fx.shape(chiliPod, {
      name: 'chilies',
      space: 'ground',
      at: restAt,
      dur: restDur,
      pos: u => restPos(restAt + u * restDur),
      size: [u => sxBase * restSize(restAt + u * restDur), u => syBase * restSize(restAt + u * restDur)],
      rot: u => restRot(restAt + u * restDur),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: u => restAlpha(restAt + u * restDur),
      p: podP,
    });
  }

  // ------------------------------------------------------------------ ground dust skirts
  // Powder thrown outward across the floor in ragged splats where the chilies strike. They lie flat on the ground
  // plane in three.js and are squashed ellipses in a side view.
  const skirtX = CLOUD_X * kSpill;
  const skirts = [
    { at: 0.36, x: -0.10, r: 1.25, dur: 0.86 },
    { at: 0.58, x: 0.50, r: 0.92, dur: 0.76 },
  ];
  for (let i = 0; i < skirts.length; i++) {
    const s = skirts[i]!;
    const vary = fx.rand.next();
    const R = s.r * puff * k * (0.72 + 0.28 * powder) * (0.90 + 0.10 * drift);
    const px = s.x * kSpill + 0.16 * drift;
    fx.shape(powderSkirt, {
      name: 'dust',
      space: 'ground',
      at: s.at,
      dur: s.dur * hang,
      pos: u => [px + 0.14 * drift * ease.out(u), 0.015],
      size: [u => R * (0.42 + 0.58 * ease.outCubic(u)), u => R * 0.60 * (0.42 + 0.58 * ease.outCubic(u))],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      alpha: keys([0, 0], [0.03, 0], [0.13, 0.92], [0.55, 0.70], [1, 0]),
      glow: 0.05,
      p: {
        radius: u => lerp(0.34, 0.86, ease.outCubic(u)),
        ragged: 0.62,
        vary,
      },
    });
  }

  // ------------------------------------------------------------------ rolled powder clouds
  // Billowing paprika powder rolls up and drifts away from the landings. In a volumetric host each is an upright
  // ray-marched dust box; flat hosts draw the same rolling billow shape.
  const clouds = [
    { at: 0.36, x: -0.05, w: 0.95, dur: 0.95 },
    { at: 0.55, x: 0.78, w: 0.82, dur: 0.86 },
  ];
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i]!;
    const jx = fx.rand.range(-0.07, 0.07);
    const jy = fx.rand.range(-0.04, 0.04);
    const w = c.w * puff * k * (0.85 + 0.22 * drift);
    const cx = c.x * kSpill + 0.10 * drift + jx;
    const cy = 0.18 + jy;
    const rise = 0.48 * drift * (0.65 + 0.35 * c.w);
    const slide = 0.30 * drift;
    fx.volume({
      name: 'powder',
      fallback: billow,
      at: c.at,
      dur: c.dur * 1.05 * hang,
      pos: u => [cx + slide * ease.out(u), cy + rise * ease.outCubic(u)],
      size: [u => w * (0.30 + 0.70 * ease.outCubic(u)), u => w * 0.70 * (0.30 + 0.70 * ease.outCubic(u))],
      thickness: 0.85,
      density: 0.55 + 0.45 * powder,
      turbulence: 0.85,
      flow: 0.55,
      ...materialShape('earth'),
      glow: 0.06,
      alpha: keys([0, 0], [0.03, 0], [0.15, 1], [0.62, 0.92], [0.88, 0.50], [1, 0]),
      p: { age: u => clamp01(0.06 + 0.88 * u), light: 2.35, relief: 1 },
    });
  }

  // ------------------------------------------------------------------ airborne powder
  // Fine powder motes and small powder puffs erupt in 3D from a shallow box on the floor around the landings, then
  // hang, curl and settle slowly.
  const fineCount = 160 * powder * fx.intensity;
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: 0.24,
    emit: 0.30,
    count: fineCount,
    life: [0.55 * hang, 1.12 * hang],
    from3d: { shape: 'box', w: 1.9 * kSpill + 0.5, h: 0.18, d: 0.6, at: [skirtX, 0.10, 0] },
    dir: Math.PI / 2 - 0.10,
    spread: 2.45,
    speed: [0.5, 2.35],
    gravity: 0.78,
    drag: 2.0,
    size: [0.030 * k, 0.075 * k],
    sizeOver: keys([0, 0.25], [0.22, 1], [0.72, 0.82], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.04, 0], [0.13, 0.95], [0.58, 0.75], [1, 0]),
    glow: 0.15,
    flow: { strength: 0.32, scale: 0.85, scroll: 0.6, z: 0.28 },
  });

  fx.field({
    name: 'motes',
    sprite: 'puff',
    at: 0.30,
    emit: 0.30,
    count: 40 * powder * fx.intensity,
    life: [0.44 * hang, 0.95 * hang],
    from3d: { shape: 'sphere', r: 0.28, at: [skirtX, 0.14, 0] },
    dir: Math.PI / 2 - 0.08,
    spread: 2.3,
    speed: [0.4, 1.6],
    gravity: 0.34,
    drag: 2.0,
    size: [0.14 * puff * k, 0.30 * puff * k],
    sizeOver: keys([0, 0.35], [0.20, 1], [0.65, 1.1], [1, 0]),
    color: ['primary', 'accent', 'core'],
    alphaOver: keys([0, 0], [0.04, 0], [0.14, 0.9], [0.52, 0.68], [1, 0]),
    glow: 0.05,
    flow: { strength: 0.24, scale: 0.9, scroll: 0.5, z: 0.22 },
  });

  // ------------------------------------------------------------------ sound and feel
  fx.sound('whoosh', { volume: 0.42, pitch: 1.15 });
  fx.sound('hit', { at: 0.5, volume: 0.50, pitch: 0.74 });
  fx.sound('hiss', { at: 0.56, volume: 0.30, pitch: 1.25 });
  fx.sound('tick', { at: 0.8, volume: 0.25, pitch: 0.95 });
  fx.feel({ at: 0.5, shake: 0.14 });
}

export default defineEffect({
  id: 'ambient.spilled-chili-powder',
  title: 'Spilled chilies kick up powder',
  category: 'ambient',
  use: 'Play where a handful of dried chilies spills across a floor and kicks up paprika powder as they tumble and land.',
  find: {
    en: ['spilled chilies kick up powder', 'spilled chilies', 'chili spill', 'dried chilies tumbling', 'paprika dust kick', 'pepper spill dust', 'chili pods powder'],
    zh: ['打翻辣椒扬起粉末', '辣椒撒落', '干辣椒翻滚', '辣椒粉飞扬', '泼洒辣椒'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  extentMax: 3.6,
  center: [0, 0.75],
  kind: 'debris',
  objects: [],
  elemental: true,
  params: {
    spill: { default: 1, min: 0.65, max: 1.35, about: 'How far the spilled chilies tumble across the floor.' },
    bounce: { default: 1, min: 0.35, max: 1.6, about: 'How high each chili hops after it strikes the floor.' },
    pods: { default: 6, min: 4, max: 7, about: 'How many whole dried chilies spill out.' },
    podSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of each tumbling chili pod.' },
    powder: { default: 1, min: 0.4, max: 1.7, about: 'Amount of fine paprika powder kicked up.' },
    puff: { default: 1, min: 0.55, max: 1.45, about: 'Size of the billowing powder clouds and dust skirts.' },
    drift: { default: 1, min: 0.4, max: 1.6, about: 'How far the powder clouds roll and drift.' },
    spin: { default: 1, min: 0.4, max: 1.8, about: 'How fast the tumbling chilies spin in flight.' },
    hang: { default: 1, min: 0.6, max: 1.15, about: 'How long the powder hangs in the air before it thins away.' },
  },
  variants: {
    paprika: {
      about: 'A warm paprika-red spill: big billowing orange clouds and a thick shower of fine powder.',
      colors: { primary: '#d93a1c', secondary: '#7a1a0e', accent: '#f4b23c', core: '#ffe8c2' },
      params: { puff: 1.3, powder: 1.45, drift: 1.25, hang: 1.12 },
    },
    cayenne: {
      about: 'A small, quick spill of hot little chilies with a tight puff of sharp red dust.',
      colors: ['#e8311b', '#8f1d10', '#ffb15c'],
      params: { pods: 4, podSize: 0.74, spill: 0.8, puff: 0.68, powder: 0.8, bounce: 1.45, spin: 1.6, hang: 0.72 },
    },
    marketSpill: {
      about: 'A big market spill: plump chilies tumble far and throw up a heavy cloud of powder.',
      colors: ['#c92f18', '#61160d', '#ffc24a'],
      params: { pods: 7, podSize: 1.32, spill: 1.25, puff: 1.4, powder: 1.6, drift: 1.45, hang: 1.12, bounce: 1.15, spin: 0.85 },
    },
    slowDust: {
      about: 'A slow, dreamy spill: a few chilies tumble gently while a fine dust cloud hangs and drifts.',
      speed: 0.8,
      colors: ['#e05b2a', '#6f2412', '#ffd27a'],
      params: { pods: 5, podSize: 0.92, spill: 0.9, puff: 1.35, powder: 1.5, drift: 1.5, bounce: 0.6, spin: 0.55, hang: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
