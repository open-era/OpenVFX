import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { burrowMouth, sunPool, wolfRun, wolfShadows } from '../../shapes/sunlit-wolf-pack-den.ts';

type Params = 'count' | 'radius' | 'size' | 'laps' | 'stride' | 'denSize' | 'sun' | 'shadowLen' | 'motes' | 'dust';

const DURATION = 4;
const CLOSE = { size: keys([0, 1], [0.14, 1], [0.62, 0.18], [0.82, 0]) };
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, size, laps: lapsParam, stride: strideParam, denSize, sun, shadowLen, motes, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(count));
  const R = radius * k;
  const S = size * k;
  const laps = Math.max(1, Math.round(lapsParam));
  const stride = strideParam * (calm ? 0.3 : 1);
  const omega = (TAU * laps) / DURATION;
  const phase0 = fx.rand.angle();
  const stagger = fx.rand.range(-0.11, 0.11);
  const seedPhase = fx.rand.range(0, 1);
  const stepSeed = fx.rand.range(0, 1);
  const D = denSize * k;
  const half = shadowLen * S;
  const quadShadow = R + 2.15 * half + 0.3;
  const thetaOf = (i: number, u: number): number => phase0 + TAU * laps * u + i * (TAU / n + stagger);

  // ---- sunlight: a dappled pool of low sun on the floor around the den, drawn first so it lies under everything
  const soft = fx.look.edge > 0.2;
  const P = R + 0.6;
  const poolQ = P + 0.3;
  fx.shape(sunPool, {
    name: 'sunlight', space: 'ground', facing: 'floor', dur: DURATION, close: CLOSE,
    pos: [0, 0, 0.008], size: poolQ, color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.32 : 0.12,
    alpha: soft ? 0.2 + 0.22 * sun : 1,
    p: { rad: P / poolQ, freq: 3.2 / Math.max(1, R), rays: 7, sun },
  });
  fx.light({ name: 'sunlight', color: 'accent', intensity: (u) => sun * 0.38 * (0.75 + 0.25 * Math.sin(TAU * u)), radius: P + 0.4, pos: [0, 0.5, 0] });

  // ---- long cast shadows sweeping on the floor, one for each wolf in the pack
  fx.shape(wolfShadows, {
    name: 'shadows', space: 'ground', facing: 'floor', dur: DURATION, close: CLOSE,
    pos: [0, 0, 0.05], size: quadShadow, alpha: soft ? 0.6 : 0.9,
    color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      count: n, ring: R / quadShadow, phase: (u) => phase0 + TAU * laps * u, stagger,
      bw: (0.46 * S) / quadShadow, len: half / quadShadow, dirx: -0.78, diry: -0.62, seed: seedPhase,
    },
  });

  // ---- the den: an earth mound, a ring of stones at its foot, and the dark arched burrow mouth facing the viewer
  fx.mesh({
    name: 'den', space: 'ground', close: CLOSE,
    geometry: { kind: 'lathe', profile: [[1.1, 0], [1.02, 0.16], [0.9, 0.4], [0.68, 0.68], [0.38, 0.88], [0.0, 1.0]], segments: 18 },
    size: D, pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.06,
    fallback: 'none',
  });
  fx.mesh({
    name: 'den', space: 'ground', close: CLOSE,
    geometry: 'chunks', count: 8, radius: 0.84 * D, size: 0.33 * D, pos: [0, 0.02, 0.04],
    speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0.45,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.05,
    fallback: { shape: ring, spec: { space: 'ground', size: 0.96 * D, color: 'secondary', color2: 'primary', glow: 0.2, p: { radius: 0.84, width: 0.16 } } },
  });
  fx.shape(burrowMouth, {
    name: 'den', space: 'ground', facing: 'upright', dur: DURATION, close: CLOSE,
    pos: [0, -0.82 * D, 0.43 * D], size: [0.78 * D, 0.5 * D],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08, p: { sun },
  });

  // ---- the pack: upright wolves standing on the ring and trotting round the den in space
  for (let i = 0; i < n; i++) {
    const vary = 0.9 + 0.1 * Math.sin(i * 2.3 + seedPhase * 6.0);
    const ws = S * vary;
    const legOffset = i * 0.27 + stepSeed;
    fx.shape(wolfRun, {
      name: 'wolves', space: 'ground', facing: 'upright', dur: DURATION, close: CLOSE,
      pos: (u): Vec3 => {
        const th = thetaOf(i, u);
        const bob = stride * ws * 0.07 * Math.sin(TAU * u * laps * 8 + i * 1.1);
        return [R * Math.cos(th), R * Math.sin(th), ws * 0.72 + bob];
      },
      size: [ws * 1.35, ws], color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
      p: {
        phase: (u) => ((u * laps * 4 + legOffset) % 1 + 1) % 1,
        stride,
        face: (u) => (Math.sin(thetaOf(i, u)) <= 0 ? 1 : -1),
        turn: (u) => 0.5 + 0.5 * smooth(Math.abs(Math.sin(thetaOf(i, u))) / 0.8),
      },
    });
  }

  // ---- golden motes hanging in the sunlit air around the clearing
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), life: [1.2, 2],
    from3d: { shape: 'sphere', at: [0, 0.55, 0], r: Math.max(0.6, R * 0.85) },
    speed: [0.02, 0.15], drag: 0.9, gravity: -0.055,
    size: [0.024, calm ? 0.05 : 0.06],
    sizeOver: keys([0, 0.45], [0.22, 1], [0.72, 0.85], [1, 0.25]),
    alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85, close: { size: keys([0, 1], [0.32, 0]) },
  });

  // ---- dust kicked up along the track the pack runs round the den
  fx.sprites({
    name: 'dust', sprite: 'puff', space: 'ground', rate: dust * fx.intensity * (calm ? 0.35 : 1), life: [1, 2],
    from: { shape: 'ring', r: R }, orbit: omega, speed: [0.02, 0.14], drag: 1.1,
    size: [0.07 * S, 0.15 * S], sizeOver: keys([0, 0.55], [0.3, 1], [1, 0.35]),
    alphaOver: keys([0, 0], [0.16, 0.75], [0.6, 0.5], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.16, depthOffset: (p) => 0.04 + 0.09 * p.u,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.sound('wind', { loop: true, pitch: 0.82, volume: 0.24 });
}

function build(fx: Fx<Params>): void {
  make(fx, false);
}

function reduced(fx: Fx<Params>): void {
  make(fx, true);
}

export default defineEffect({
  id: 'ambient.sunlit-wolf-pack-den',
  title: 'Sunlit wolf pack circling a den',
  category: 'ambient',
  use: 'Place the den at the centre of a sunny clearing, a camp or a spawn point to show a wolf pack circling its burrow in low sunlight.',
  find: {
    en: ['sunlit wolf pack circling a den', 'wolves circling a den', 'sunlit wolf pack', 'wolf den in sunlight', 'pack around a burrow'],
    zh: ['阳光下的狼群围着巢穴', '狼群绕着狼穴跑', '阳光狼穴', '狼群盘旋', '日照狼群'],
  },
  events: ['ambient.dust', 'buff.luck'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 3.3,
  extentMax: 4.7,
  kind: 'orbit',
  objects: ['den'],
  elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Wolves in the pack circling the den.' },
    radius: { default: 1.65, min: 1.25, max: 2.15, about: 'Radius of the circle the pack runs round the den.' },
    size: { default: 0.62, min: 0.46, max: 0.78, about: 'Size of each wolf.' },
    laps: { default: 1, min: 1, max: 2, about: 'Whole laps the pack runs each loop.' },
    stride: { default: 0.75, min: 0.25, max: 1, about: 'How far the legs swing and the bodies bounce as they run.' },
    denSize: { default: 1, min: 0.75, max: 1.3, about: 'Scale of the earth mound and its burrow.' },
    sun: { default: 0.85, min: 0.3, max: 1, about: 'Brightness of the dappled sunlight and its warm touch.' },
    shadowLen: { default: 1, min: 0.6, max: 1.3, about: 'Length of the long shadows thrown by the low sun.' },
    motes: { default: 40, min: 12, max: 90, about: 'Dust motes sparkling in the sunlit air around the den.' },
    dust: { default: 14, min: 4, max: 32, about: 'Dust puffs kicked up per second along the track.' },
  },
  variants: {
    goldenHour: { about: 'Low golden light throws the longest shadows across a wider ring.', colors: ['#ffc25c', '#7a3418', '#fff2c8'], params: { sun: 1, shadowLen: 1.28, radius: 1.9, motes: 60 } },
    moonlit: { about: 'A small cold blue pack circles the den in moonlight.', colors: ['#8fb8ff', '#1d2f66', '#e8f2ff'], params: { count: 3, size: 0.56, sun: 0.35, shadowLen: 1.2, dust: 6, motes: 22 }, speed: 0.8 },
    stampede: { about: 'Five big wolves race two laps per loop in a cloud of dust.', colors: ['#ffb347', '#b04a1f', '#fff0c0'], params: { count: 5, size: 0.72, radius: 1.9, laps: 2, stride: 1, dust: 30, motes: 55 }, speed: 1.1 },
  },
  build,
  reduced,
});
