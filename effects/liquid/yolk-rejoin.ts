import { clamp01, defineEffect, ease, fall, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { yolkDome, yolkGleam, yolkPool } from '../../shapes/yolk-rejoin.ts';

type Params = 'blobs' | 'spread' | 'size' | 'height' | 'wobble' | 'droplets' | 'gloss' | 'poolSpread';

// One-shot yolk merge: separated glossy blobs jiggle on a thin albumen pool, slide together with a springy
// wobble, fuse into a single glossy yolk dome that rocks and settles, then melt back down into the floor.
// Times below are seconds into the play.
const DUR = 2.9;
const SLIDE_START = 0.5;
const SLIDE_END = 1.2;
const DOME_START = 0.68;
const DOME_FULL = 1.42;
const MERGE_AT = 1.06;
const FUSE_START = 1.1;
const FUSE_END = 1.58;
const SINK_START = 2.4;
const SINK_END = 2.84;
const GROUND_SQUASH = 0.42;

const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));

// Damped spring oscillation: 0 before t0, then rings down at `freq` Hz losing amplitude at `decay` per second.
const spring = (t: number, t0: number, freq: number, decay: number): number =>
  t <= t0 ? 0 : Math.exp(-decay * (t - t0)) * Math.sin(TAU * freq * (t - t0));

interface Blob {
  a0: number;
  phi: number;
  scale: number;
}

function paint(fx: Fx<Params>, calm: boolean): void {
  const { blobs: blobsIn, spread: spreadIn, size: sizeIn, height: heightIn, wobble: wobbleIn, droplets: dropIn, gloss, poolSpread: poolIn } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const calmK = calm ? 0.34 : 1;
  const S = sizeIn * k;
  const spread = spreadIn * k;
  const R_d0 = S * 1.75 * heightIn;
  const wob = wobbleIn * calmK;
  const n = Math.max(2, Math.round(blobsIn));
  const seedA = fx.rand.angle();
  const spinDir = fx.rand.sign();

  // Seeded arrangement of separated blobs around the centre; flat view draws the far ones first.
  const list: Blob[] = [];
  for (let i = 0; i < n; i += 1) {
    list.push({
      a0: seedA + (TAU * i) / n + fx.rand.range(-0.22, 0.22),
      phi: fx.rand.angle(),
      scale: 0.84 + 0.22 * fx.rand.next(),
    });
  }
  list.sort((p, q) => Math.sin(q.a0) - Math.sin(p.a0));

  const poolPhase = fx.rand.range(0, 1);
  const domeFreq = 1.8 + 0.35 * fx.rand.next();
  const domeDecay = 1.0 + 0.3 * fx.rand.next();

  // ---- timing curves, all in seconds ----
  const slide = (t: number): number => ease.inOut(seg(t, SLIDE_START, SLIDE_END));
  const blobOsc = (t: number, phi: number): number => {
    const apart = Math.sin(TAU * 1.65 * t + phi);
    const squeeze = ease.inOut(seg(t, SLIDE_START - 0.08, SLIDE_END + 0.08));
    return 0.65 * apart + 0.5 * Math.sin(TAU * 2.35 * t + phi * 1.9) * squeeze;
  };
  const blobDist = (t: number): number => spread * (0.04 + 0.96 * (1 - slide(t)));
  const blobAngle = (t: number, b: Blob): number => b.a0 + spinDir * 0.32 * slide(t);
  const blobR = (t: number, b: Blob): number => S * b.scale * ease.outCubic(seg(t, 0, 0.24)) * (1 + wob * blobOsc(t, b.phi));

  const domeBase = (t: number): number => R_d0 * ease.outCubic(seg(t, DOME_START, DOME_FULL)) * (1 - 0.88 * ease.in(seg(t, SINK_START, SINK_END)));
  const domeWave = (t: number): number => {
    const dt = t - (DOME_FULL - 0.14);
    if (dt <= 0) return 0;
    return Math.exp(-domeDecay * dt) * (Math.sin(TAU * domeFreq * dt) * 0.9 + 0.32 * Math.sin(TAU * (domeFreq * 1.72) * dt));
  };
  const domeWob = (t: number): number => wob * domeWave(t);
  const domeSize = (t: number): number => domeBase(t) * (1 + 0.55 * domeWob(t));
  const domeSway = (t: number): number => R_d0 * 0.9 * domeWob(t);

  // 1. Thin albumen pool on the ground: spreads under the blobs as they appear and fades as the dome sinks.
  const poolQuad = ((spread * 0.96 + S * 0.84) * poolIn) / 0.86;
  const poolAlpha = keys([0, 0], [0.016, 1], [0.82, 1], [0.975, 0], [1, 0]);
  fx.shape(yolkPool, {
    name: 'pool',
    space: 'ground',
    dur: DUR,
    size: (u: number): number =>
      poolQuad * (0.22 + 0.78 * ease.outCubic(seg(u * DUR, 0, 0.42))) * (1 - 0.2 * ease.in(seg(u * DUR, SINK_START, SINK_END))),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: poolAlpha,
    glow: soft ? 0.1 : 0.02,
    p: {
      ripple: (u: number): number => seg(u * DUR, 0.2, 2.6),
      phase: poolPhase,
      wet: 1,
      gloss,
    },
  });

  // 2. Merge ripple on the ground, drawn before the blobs and dome so their feet stand in front of it.
  const rippleQuad = R_d0 * 1.65 + 0.32 * S;
  fx.shape(ring, {
    name: 'ripple',
    space: 'ground',
    at: MERGE_AT,
    dur: 0.7,
    size: rippleQuad,
    color: 'accent',
    color2: 'core',
    alpha: keys([0, 0.95], [0.35, 0.85], [0.78, 0.4], [1, 0]),
    glow: soft ? 0.5 : 0.12,
    p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.14, 0.025, ease.out), bloom: 1 },
  });

  // 3. Separated yolk blobs built as 3D dome meshes standing on the ground at a radius, wobbling as damped
  //    springs, then sliding together and eroding into the growing centre dome. The flat projection uses the
  //    glossy dome shape with jelly squash-stretch.
  const blobFade = keys([0, 0], [0.014, 1], [0.48, 1], [0.56, 0], [1, 0]);
  for (const b of list) {
    fx.mesh({
      name: 'blobs',
      geometry: 'dome',
      dur: DUR,
      size: (u: number): number => blobR(u * DUR, b),
      radius: (u: number): number => blobDist(u * DUR),
      rot: (u: number): number => blobAngle(u * DUR, b),
      tilt: (u: number): number => 0.45 * wob * blobOsc(u * DUR, b.phi + 0.8),
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.8,
      emissive: 0.28,
      erode: (u: number): number => ease.in(seg(u * DUR, FUSE_START, FUSE_END)),
      alpha: blobFade,
      fallback: {
        shape: yolkDome,
        spec: {
          dur: DUR,
          pos: (u: number): [number, number] => {
            const t = u * DUR;
            const w = wob * blobOsc(t, b.phi);
            const R = blobR(t, b);
            const halfH = 0.58 * R * (1 - 0.55 * w);
            const a = blobAngle(t, b);
            const d = blobDist(t);
            return [Math.cos(a) * d, Math.sin(a) * d * GROUND_SQUASH + 0.86 * halfH];
          },
          size: [
            (u: number): number => {
              const t = u * DUR;
              const w = wob * blobOsc(t, b.phi);
              return 1.11 * blobR(t, b) * (1 + 0.9 * w);
            },
            (u: number): number => {
              const t = u * DUR;
              const w = wob * blobOsc(t, b.phi);
              return 0.58 * blobR(t, b) * (1 - 0.55 * w);
            },
          ],
          color: 'primary',
          color2: 'secondary',
          color3: 'core',
          alpha: blobFade,
          glow: soft ? 0.1 : 0.02,
          p: {
            wobble: (u: number): number => clamp01(0.25 + 0.55 * wob * Math.abs(blobOsc(u * DUR, b.phi))),
            gloss,
            phase: b.phi / TAU,
          },
        },
      },
    });
  }

  // 4. The merged yolk dome: one glossy 3D dome mesh at the centre that swells as the blobs fuse and wobbles on
  //    a damped spring, with a matching glossy dome shape as the 2D projection. It sinks back down at the end.
  const domeAlpha = keys([0, 0], [0.2, 0], [0.29, 1], [0.855, 1], [0.98, 0], [1, 0]);
  fx.mesh({
    name: 'dome',
    geometry: 'dome',
    dur: DUR,
    size: (u: number): number => domeSize(u * DUR),
    radius: (u: number): number => domeSway(u * DUR),
    rot: 0,
    tilt: (u: number): number => 0.45 * domeWob(u * DUR),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.32,
    alpha: domeAlpha,
    fallback: {
      shape: yolkDome,
      spec: {
        dur: DUR,
        pos: (u: number): [number, number] => {
          const t = u * DUR;
          const w = domeWob(t);
          const R = domeBase(t);
          const halfH = 0.58 * R * (1 - 0.55 * w);
          return [domeSway(t), 0.86 * halfH];
        },
        size: [
          (u: number): number => {
            const t = u * DUR;
            return 1.11 * domeBase(t) * (1 + 0.85 * domeWob(t));
          },
          (u: number): number => {
            const t = u * DUR;
            return 0.58 * domeBase(t) * (1 - 0.55 * domeWob(t));
          },
        ],
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        alpha: domeAlpha,
        glow: soft ? 0.12 : 0.02,
        p: {
          wobble: (u: number): number => clamp01(0.26 + 0.55 * wob * Math.abs(domeWave(u * DUR))),
          gloss,
          phase: domeFreq * 0.31,
        },
      },
    },
  });

  // 5. Yolk droplets thrown into the air around the fusing seam in 3D, falling back under gravity.
  const dropCount = Math.max(4, Math.round(dropIn * fx.intensity));
  fx.field({
    name: 'droplets',
    sprite: 'mote',
    at: MERGE_AT - 0.1,
    emit: 0.38,
    count: dropCount,
    life: [0.38, 0.72],
    from3d: { shape: 'sphere', r: 0.3 * R_d0, at: [0, 0.48 * R_d0, 0] },
    dir: Math.PI / 2,
    spread: 1.45,
    speed: [1.1 * k, 2.6 * k],
    gravity: 4.8,
    drag: 0.45,
    size: [0.08 * k, 0.15 * k],
    sizeOver: fall(0.25, ease.out),
    alphaOver: fade(0.05, 0.3),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.6 : 0.2,
  });

  // 6. Wet gleam on the merged dome's crown: a star glint that flares as the dome forms and twinkles as it wobbles.
  const gleamAlpha = keys([0, 0], [0.21, 0], [0.29, 0.95], [0.4, 0.55], [0.54, 0.9], [0.74, 0.45], [0.85, 0], [1, 0]);
  fx.shape(yolkGleam, {
    name: 'gleam',
    dur: DUR,
    pos: (u: number): [number, number] => {
      const t = u * DUR;
      const R = domeSize(t);
      return [domeSway(t) - 0.3 * R, 0.58 * R];
    },
    size: (u: number): number => {
      const t = u * DUR;
      const R = domeBase(t);
      const tw = 0.5 + 0.5 * Math.sin(TAU * 2.3 * (t - MERGE_AT) + 0.4);
      return R * 0.95 * (0.38 + 0.62 * tw);
    },
    color: 'core',
    color2: 'accent',
    alpha: gleamAlpha,
    glow: 0.78,
    p: {
      grow: (u: number): number => 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(TAU * 2.3 * (u * DUR - MERGE_AT) + 0.9)),
      spin: (u: number): number => 0.5 * Math.sin(TAU * 0.6 * u * DUR),
      phase: 0,
    },
  });

  fx.sound('bubble', { at: 0.02, volume: 0.45, pitch: 0.9 });
  fx.sound('pop', { at: MERGE_AT, volume: 0.55, pitch: 0.85 });
  fx.sound('splash', { at: MERGE_AT + 0.05, volume: 0.3 });
  fx.feel({ at: MERGE_AT, shake: 0.06, zoom: 0.02 });
}

export default defineEffect({
  id: 'liquid.yolk-rejoin',
  title: 'Egg yolk wobbling back together',
  category: 'liquid',
  use: 'Play on a plate or open ground when separated egg-yolk blobs wobble together and fuse into one glossy dome.',
  find: {
    en: [
      'egg yolk wobbling back together',
      'separated yolk blobs wobble and merge into one glossy dome',
      'yolk blobs rejoin and fuse',
      'split egg yolk gathers into a single jelly dome',
      'broken yolk wobbles back into one',
    ],
    zh: ['蛋黄晃动重新聚拢', '分开的蛋黄抖动着合成一个圆顶', '蛋黄重新融合', '打散的蛋黄晃动着合为一体', '蛋黄聚回成一个光亮的圆顶'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 1.8,
  extentMax: 2.4,
  center: [0, 0.35],
  kind: 'liquid',
  objects: [],
  elemental: true,
  params: {
    blobs: { default: 4, min: 2, max: 4, about: 'Number of separated yolk blobs that wobble and slide together.' },
    spread: { default: 0.9, min: 0.55, max: 1.1, about: 'Distance of each yolk blob from the centre when the play starts.' },
    size: { default: 0.4, min: 0.28, max: 0.46, about: 'Radius of each separated yolk blob.' },
    height: { default: 1.0, min: 0.75, max: 1.2, about: 'How tall and broad the single merged yolk dome grows.' },
    wobble: { default: 0.18, min: 0.05, max: 0.34, about: 'Strength of the jelly wobble; 0.05 is a near-still set, higher jiggles more.' },
    droplets: { default: 16, min: 6, max: 30, about: 'Yolk droplets flung into the air as the blobs fuse.' },
    gloss: { default: 1.0, min: 0.45, max: 1.4, about: 'Size of the wet highlight and sheen on the yolk.' },
    poolSpread: { default: 1.0, min: 0.7, max: 1.1, about: 'Radius of the thin albumen pool lying under the blobs.' },
  },
  variants: {
    golden: {
      about: 'A rich amber egg-yolk palette with a glossier, wetter wobble and heavy droplets.',
      colors: ['#ffb81c', '#d97400', '#ff5a36', '#fff3c4'],
      params: { wobble: 0.24, gloss: 1.25, droplets: 22 },
    },
    twin: {
      about: 'Two large separated blobs wobble together and fuse into one tall glossy dome.',
      colors: ['#ffd24a', '#b86a00', '#ff9d5c', '#fff7d6'],
      params: { blobs: 2, spread: 0.78, size: 0.46, height: 1.12, wobble: 0.26, droplets: 12, poolSpread: 0.92 },
    },
    bouncy: {
      about: 'A fast, bouncy jelly wobble that flings a spray of droplets as the blobs snap together.',
      colors: ['#ffe066', '#e0801a', '#ff5f7a', '#fffbe8'],
      params: { wobble: 0.34, droplets: 30, height: 0.85, size: 0.36, spread: 0.95 },
      speed: 1.2,
    },
    mini: {
      about: 'A small, neat yolk merge with a compact pool for tight spots and small UI slots.',
      scale: 0.62,
      colors: ['#ffc73d', '#cc7a10', '#ff6b4a', '#fff6d8'],
      params: { size: 0.32, spread: 0.62, droplets: 8, gloss: 0.85, poolSpread: 0.85 },
      speed: 1.12,
    },
  },
  build(fx) {
    paint(fx as Fx<Params>, false);
  },
  reduced(fx) {
    paint(fx as Fx<Params>, true);
  },
});
