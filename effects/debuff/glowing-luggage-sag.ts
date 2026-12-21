import { clamp01, defineEffect, ease, type Fx, type Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { duffelFace, pouchFace, suitcaseFace } from '../../shapes/glowing-luggage-sag.ts';

// Solid luggage, cut from flat outlines and a turned profile. Their origin is the handle point they swing from.
const SUITCASE_OUTLINE: readonly Vec2[] = [
  [0.84, 0], [0.96, -0.06], [1, -0.16], [1, -2.14], [0.96, -2.24], [0.84, -2.3],
  [-0.84, -2.3], [-0.96, -2.24], [-1, -2.14], [-1, -0.16], [-0.96, -0.06], [-0.84, 0],
];
const DUFFEL_OUTLINE: readonly Vec2[] = [
  [0.55, 0], [0.98, -0.12], [1.08, -0.62], [1.05, -1.22], [0.86, -1.68], [0.45, -1.84],
  [-0.45, -1.84], [-0.86, -1.68], [-1.05, -1.22], [-1.08, -0.62], [-0.98, -0.12], [-0.55, 0],
];
const POUCH_PROFILE: readonly Vec2[] = [
  [0, -2], [0.62, -1.75], [0.95, -1.25], [1, -0.65], [0.72, -0.16], [0, 0],
];
const SUITCASE = { kind: 'extrude', outline: SUITCASE_OUTLINE, depth: 0.62, bevel: 0.055 } as const;
const DUFFEL = { kind: 'extrude', outline: DUFFEL_OUTLINE, depth: 0.56, bevel: 0.08 } as const;
const POUCH = { kind: 'lathe', profile: POUCH_PROFILE, segments: 12 } as const;

function build(fx: Fx) {
  const { weight, sag, swing, bagSize, motes, pool, drop } = fx.p as Record<
    'weight' | 'sag' | 'swing' | 'bagSize' | 'motes' | 'pool' | 'drop', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.18 : 1;
  const flat = fx.look.solid > 0;
  const heavy = fx.rand.sign();
  const bagJit = [fx.rand.range(0.95, 1.05), fx.rand.range(0.95, 1.05), fx.rand.range(0.94, 1.06)] as const;
  const swingPh = [fx.rand.range(-0.35, 0.35), fx.rand.range(-0.35, 0.35), fx.rand.range(-0.35, 0.35)] as const;
  const swingFreq = [fx.rand.range(9, 12.5), fx.rand.range(9, 12.5), fx.rand.range(8.5, 11.5)] as const;
  const pouchX = fx.rand.range(-0.08, 0.08);
  const D = fx.duration;
  const dropT = drop;
  const bx = 0.28 + 1.05 * bagSize;
  const shHalf = 0.62 + 1.0 * bagSize;
  const topY = 1.02;

  const enter = (u: number) => ease.outCubic(clamp01(u / 0.1));
  const leave = (u: number) => 1 - ease.smooth(clamp01((u - 0.85) / 0.09));
  const env = (u: number) => enter(u) * leave(u);

  // The load hits at dropT and the shoulder overshoots, then settles.
  const pullAt = (u: number) => {
    const t = u - dropT;
    if (t <= 0) return 0;
    if (fx.reduced) return ease.outCubic(clamp01(t / 0.15));
    return 1 - Math.exp(-5.5 * t) * Math.cos(11 * t);
  };
  const droop = (s: number) => 0.72 + 0.28 * (heavy > 0 ? s : 1 - s);
  const shX = (s: number) => (2 * s - 1) * shHalf;
  const shZ = (s: number) => -0.17 + 0.27 * Math.pow(Math.abs(2 * s - 1), 1.6);
  const shY = (s: number, u: number) => 1.5 + 0.08 * (1 - Math.pow(Math.abs(2 * s - 1), 1.6)) - sag * weight * pullAt(u) * droop(s);

  const swingAt = (u: number, dir: number, lag: number, freq: number, ph: number) => {
    const t = u - dropT - lag;
    if (t <= 0) return 0;
    const wave = fx.reduced
      ? Math.sin(Math.min(Math.PI, t * 4.5)) * Math.exp(-1.8 * t) * 0.25
      : Math.sin(t * freq + ph) * Math.exp(-3.4 * t) * ease.outCubic(clamp01(t / 0.06));
    return swing * weight * calm * dir * wave;
  };
  const bagScale = (u: number, sc: number, jit: number) =>
    bagSize * sc * jit * k * enter(u) * leave(u) * (1 - 0.09 * Math.min(1.3, weight) * Math.exp(-Math.pow((u - dropT) / 0.05, 2)));
  const scAt = (u: number) => bagScale(u, 1, bagJit[0]);
  const dfAt = (u: number) => bagScale(u, 0.9, bagJit[1]);
  const pcAt = (u: number) => bagScale(u, 0.62, bagJit[2]);

  // Ground light pool under the load, and the contact ring the weight stamps on the floor.
  fx.shape(disc, {
    name: 'glow', space: 'ground', pos: [0, 0, 0.015],
    size: u => pool * (flat ? 0.5 : 0.78) * (0.8 + 0.2 * enter(u)) * (1 + 0.03 * weight * pullAt(u)) * leave(u) * k,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: u => (flat ? 0.8 : 0.58) * enter(u) * leave(u) * (1 + 0.12 * weight * pullAt(u)),
    glow: 0.45, p: { radius: 0.86, hole: -0.1, bloom: 0.9 },
  });
  fx.shape(glow, {
    name: 'glow', pos: [0, 0.74, -0.32],
    size: u => pool * 0.92 * (0.7 + 0.3 * enter(u)) * (1 + 0.06 * weight * pullAt(u)) * leave(u) * k,
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: u => (flat ? 0 : 0.38) * enter(u) * leave(u),
    glow: 0.7, p: { radius: 0.95, power: 1.9 },
  });
  fx.shape(ring, {
    name: 'weight', space: 'ground', pos: [0, 0, 0.025], at: dropT * D, dur: 0.55,
    size: u => 1.0 * pool * (0.68 + 0.32 * ease.outCubic(u)) * k,
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: u => 0.85 * (1 - ease.smooth(clamp01((u - 0.7) / 0.3))),
    glow: 0.65,
    p: { radius: u => 0.16 + 0.44 * ease.outCubic(u), width: u => 0.11 * (1 - ease.smooth(clamp01((u - 0.45) / 0.55))), bloom: 0.4 },
  });

  // The glowing shoulder yoke: a collar band in depth that the load pulls down on the heavy side.
  fx.ribbon({
    name: 'shoulder', segments: 28,
    width: u => 0.16 * env(u) * (1 + 0.12 * weight * pullAt(u)),
    alpha: u => leave(u),
    taper: s => 0.82 + 0.18 * Math.sin(Math.PI * s),
    path: (s, u): [number, number, number] => [shX(s), shY(s, u), shZ(s)],
    color: ['primary', 'accent', 'core', 'accent', 'primary'],
    glow: 0.55,
  });
  for (const s of [0, 1]) {
    fx.shape(disc, {
      name: 'shoulder', pos: (u): [number, number, number] => [shX(s), shY(s, u), shZ(s) + 0.01],
      size: u => 0.155 * env(u) * k * (1 + 0.1 * weight * pullAt(u)),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: 0.6, p: { radius: 0.78, hole: -0.1, bloom: 0.7 },
    });
  }

  // Straps run from the shoulder band to each bag handle and pull taut as the load lands.
  const anchorX = bx * 0.78;
  const rigs: readonly [number, number, number, number, number, number][] = [
    [0.5 - anchorX / (2 * shHalf), -bx, 1.04, -0.14, -1, 1],
    [0.5 + anchorX / (2 * shHalf), bx, topY, 0.06, 1, 1],
    [0.5, pouchX, 1.0, 0.24, 0, 2.2],
  ];
  for (const [sA, tx, ty, tz, side, bow] of rigs) {
    fx.ribbon({
      name: 'straps', segments: 16,
      width: u => 0.058 * env(u),
      alpha: u => leave(u),
      taper: () => 1,
      path: (s, u): [number, number, number] => {
        const ax = shX(sA), ay = shY(sA, u), az = shZ(sA);
        const slack = (1 - 0.72 * clamp01(pullAt(u) / 1.05)) * 0.16;
        const arc = Math.sin(Math.PI * s);
        return [
          ax + (tx - ax) * s + side * arc * slack * 0.9,
          ay + (ty - ay) * s - arc * slack * 0.55,
          az + (tz - az) * s + arc * slack * 0.5 * bow,
        ];
      },
      color: ['primary', 'accent', 'core'],
      glow: 0.55,
    });
  }

  // Solid bags hanging from the straps, at three depths; the weight makes them swing and settle.
  fx.mesh({
    name: 'luggage', geometry: SUITCASE, pos: [bx, -0.06, topY], variation: 0,
    size: scAt,
    tilt: u => swingAt(u, heavy, 0, swingFreq[0], swingPh[0]),
    rot: u => -0.24 * heavy * pullAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.3,
    fallback: { shape: suitcaseFace, spec: {
      pos: (u): [number, number, number] => [bx, topY - 1.15 * scAt(u), 0.06],
      size: u => 1.3158 * scAt(u),
      rot: u => -swingAt(u, heavy, 0, swingFreq[0], swingPh[0]),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
    } },
  });
  fx.mesh({
    name: 'luggage', geometry: DUFFEL, pos: [-bx, 0.14, 1.04], variation: 0,
    size: dfAt,
    tilt: u => swingAt(u, -0.85 * heavy, 0.02, swingFreq[1], swingPh[1]),
    rot: u => 0.24 * heavy * pullAt(u),
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.65, emissive: 0.32,
    fallback: { shape: duffelFace, spec: {
      pos: (u): [number, number, number] => [-bx, 1.04 - 0.9293 * dfAt(u), -0.14],
      size: u => 1.2558 * dfAt(u),
      rot: u => -swingAt(u, -0.85 * heavy, 0.02, swingFreq[1], swingPh[1]),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.18,
    } },
  });
  fx.mesh({
    name: 'luggage', geometry: POUCH, pos: [pouchX, -0.24, 1.0], variation: 0,
    size: pcAt,
    tilt: u => swingAt(u, 0.7 * heavy, 0.045, swingFreq[2], swingPh[2]),
    rot: u => 0.12 * heavy * pullAt(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.65, emissive: 0.34,
    fallback: { shape: pouchFace, spec: {
      pos: (u): [number, number, number] => [pouchX, 1.0 - pcAt(u), 0.24],
      size: u => 1.1628 * pcAt(u),
      rot: u => -swingAt(u, 0.7 * heavy, 0.045, swingFreq[2], swingPh[2]),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.18,
    } },
  });

  // Glowing motes shed from the bags and fall onto the pool.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity),
    from3d: { shape: 'box', at: [0, 0.68, 0.02], w: 2.0 * bagSize + 0.6, h: 1.9 * bagSize + 0.25, d: 1.6 * bagSize + 0.2 },
    emit: 0.6, life: [0.38, 0.7],
    speed: [0.12 * k, 0.55 * k], gravity: 2.4, drag: 0.6,
    size: [0.042 * k, 0.08 * k], sizeOver: u => 1 - 0.35 * u,
    color: ['core', 'primary', 'accent'],
    alphaOver: u => Math.min(1, u * 9) * (1 - ease.smooth(clamp01((u - 0.66) / 0.34))),
    glow: 0.82,
  });

  fx.sound('sparkle', { volume: 0.45, pitch: 1.25 });
  fx.sound('heavy', { at: dropT * D, volume: 0.85, pitch: 0.82 });
}

export default defineEffect({
  id: 'debuff.glowing-luggage-sag',
  title: 'Glowing luggage pulls shoulders down',
  category: 'debuff',
  use: 'Play when a character shoulders glowing luggage and the weight visibly drags their shoulders down.',
  find: {
    en: ['glowing luggage pulls shoulders down', 'glowing bags weigh shoulders down', 'luminous luggage tugs shoulder down', 'heavy glowing suitcase sag'],
    zh: ['发光行李压下肩膀', '肩上的发光行李箱', '行李压垮肩膀'],
  },
  events: ['pickup.item'],
  kind: 'glow',
  objects: ['shoulder', 'straps', 'luggage'],
  timing: 'once',
  duration: 1.9,
  extent: 1.45,
  extentMax: 1.9,
  center: [0, 0.58],
  params: {
    weight: { default: 1, min: 0.4, max: 1.4, about: 'How hard the load pulls the shoulders down and swings the bags.' },
    sag: { default: 0.26, min: 0.12, max: 0.36, about: 'How far in effect units the shoulders drop at their heaviest.' },
    swing: { default: 0.34, min: 0.08, max: 0.6, about: 'How widely the hanging bags swing after the weight lands.' },
    bagSize: { default: 0.32, min: 0.24, max: 0.4, about: 'Half-size of the solid luggage, and the width of the shoulder yoke.' },
    motes: { default: 40, min: 10, max: 80, about: 'Glowing motes shed from the bags.' },
    pool: { default: 1, min: 0.6, max: 1.3, about: 'Radius of the light pool and halo on the floor.' },
    drop: { default: 0.3, min: 0.16, max: 0.48, about: 'Share of the play before the load lands and the shoulders are yanked down.' },
  },
  variants: {
    heavy: { about: 'A crushing oversized load drags both shoulders far down and swings the bags hard.', params: { weight: 1.35, sag: 0.34, swing: 0.55, bagSize: 0.36, pool: 1.15, motes: 60, drop: 0.26 } },
    feather: { about: 'A light, small load barely dips the shoulder and sheds only a few sparks.', params: { weight: 0.4, sag: 0.12, swing: 0.08, bagSize: 0.24, pool: 0.6, motes: 10, drop: 0.45 } },
    cargo: { about: 'Warm amber cargo lights fill a wide pool under a broad glowing load.', colors: ['#ffc15a', '#b3541e', '#fff3cf'], params: { weight: 1.15, sag: 0.3, swing: 0.42, bagSize: 0.36, pool: 1.3, motes: 80, drop: 0.3 } },
  },
  build,
});
