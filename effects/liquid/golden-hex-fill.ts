import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { goldenHexPool, goldenHexPuddle, goldenHexRim, goldenHexSheen } from '../../shapes/golden-hex-fill.ts';

type Params = 'size' | 'fill' | 'fillTime' | 'posts' | 'wave' | 'overflow' | 'bubbles' | 'glints';

/** Whole play, in seconds. */
const DURATION = 2.7;
/** Hexagon apothem in quad half-size units; the rim band and corner posts sit around the same hexagon. */
const APOTHEM = 0.84;
/** The rim band's quad is larger than the basin so its hexagon frame and glow fit inside the quad. */
const RIM_SCALE = 1.32;
/** The pool and sheen quads are larger than the basin so the hexagon and its glow stay clear of the quad border. */
const POOL_SCALE = 1.22;
/** When the liquid starts to rise, in seconds. */
const RISE_AT = 0.12;
/** Seconds when every part shrinks away so the play ends empty. */
const CLOSE_START = 2.18;
const CLOSE_END = 2.66;

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

type P3 = readonly [number, number, number];

/** Spill stream control points: [right, away, height] in basin-size units. */
const SPILL_PTS: readonly P3[] = [
  [0, -1.3, 0.04],
  [0, -1.22, 0.18],
  [0, -1.12, 0.26],
  [0, -1.0, 0.24],
  [0, -0.86, 0.14],
  [0, -0.7, 0.05],
];

/** Catmull-Rom through the spill control points, s from the puddle (0) back up over the corner (1). */
function spillCurve(pts: readonly P3[], s: number): P3 {
  const n = pts.length;
  const f = clamp01(s) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const t = f - i;
  const p0 = pts[Math.max(0, i - 1)]!;
  const p1 = pts[i]!;
  const p2 = pts[i + 1]!;
  const p3 = pts[Math.min(n - 1, i + 2)]!;
  const c = (k: 0 | 1 | 2): number =>
    0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
      + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return [c(0), c(1), c(2)];
}

export default defineEffect({
  id: 'liquid.golden-hex-fill',
  title: 'Golden liquid fills a hexagon',
  category: 'liquid',
  kind: 'liquid',
  objects: ['vessel'],
  use: 'Place on the ground as a reward, offering or puzzle beat: golden liquid rises inside a hexagonal basin ringed by six golden posts, spills over its near corner into a spreading puddle, and bubbles and glints lift off.',
  find: {
    en: ['golden liquid filling hexagon', 'golden liquid fills hexagon', 'hexagon basin filling with gold', 'molten gold hexagon pool', 'golden syrup hexagon vessel', 'honey filling a hexagonal tray'],
    zh: ['金色液体填满六边形', '金色液体注入六边形', '黄金六边形水池', '蜂蜜填满六角盆', '六边形发光液体'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, -0.22],
  extentMax: 2.8,
  params: {
    size: { default: 1.15, min: 0.8, max: 1.5, about: 'Half-width of the hexagonal basin relative to a character width.' },
    fill: { default: 0.88, min: 0.45, max: 1, about: 'Share of the hexagon the liquid reaches before it brims over; 1 fills it to the top.' },
    fillTime: { default: 1.15, min: 0.6, max: 1.55, about: 'Seconds the liquid takes to rise and fill the hexagon.' },
    posts: { default: 0.24, min: 0.1, max: 0.5, about: 'Height of the six golden posts standing around the hexagon sides.' },
    wave: { default: 0.65, min: 0.15, max: 1.3, about: 'Strength of the ripples rolling across the rising liquid surface.' },
    overflow: { default: 0.65, min: 0.2, max: 1, about: 'How heavily the liquid spills over the near corner and spreads its puddle.' },
    bubbles: { default: 8, min: 2, max: 16, about: 'Bubbles that swell and rise through the golden liquid.' },
    glints: { default: 14, min: 4, max: 28, about: 'Golden motes that lift off the surface as it fills.' },
  },
  variants: {
    brimful: {
      about: 'A brimming hexagon swells to the very top and gushes over the corner into a wide puddle.',
      params: { fill: 1, overflow: 1, wave: 1.1, bubbles: 12, glints: 20 },
    },
    slowSyrup: {
      about: 'Thick amber syrup creeps up the hexagon slowly with a glassy surface and a thin trickle.',
      colors: ['#ff9a1f', '#6b2c08', '#ffd998'],
      params: { fillTime: 1.5, wave: 0.22, overflow: 0.35, bubbles: 3, glints: 6, posts: 0.36 },
    },
    fizzing: {
      about: 'A quick bright fill fizzes with many rising bubbles and a cloud of golden sparkles.',
      colors: ['#ffd83d', '#1f7a6d', '#f6ffd4'],
      params: { fillTime: 0.65, bubbles: 16, glints: 28, wave: 1.2, overflow: 0.55 },
    },
    shallowTray: {
      about: 'A small shallow hexagon fills halfway with low posts and only a light spill.',
      colors: ['#e7c46a', '#5a3a1a', '#fff0c4'],
      params: { size: 0.9, fill: 0.52, posts: 0.12, overflow: 0.3, bubbles: 4, glints: 8 },
    },
  },
  build(fx: Fx<Params>) {
    const { size, fill, fillTime, posts, wave, overflow, bubbles, glints } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = size * k;
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();

    const tOf = (u: number): number => u * DURATION;
    const fadeAt = (t: number): number => 1 - smooth((t - CLOSE_START) / (CLOSE_END - CLOSE_START));
    const close = (u: number): number => fadeAt(tOf(u));

    // Timeline: the liquid rises from RISE_AT for fillTime seconds, then spills over the corner and settles.
    const fillStart = RISE_AT;
    const fillEnd = RISE_AT + fillTime;
    const fillAmt = (t: number): number => fill * smooth((t - fillStart) / fillTime);
    /** Height of the liquid surface in basin-size units, so the surface lifts slightly as it rises. */
    const liftR = (t: number): number => 0.02 + 0.045 * fillAmt(t);
    const overflowAt = fillEnd - 0.1;
    const spillEnd = Math.min(overflowAt + 1.05, 2.24);
    const spillDur = Math.max(0.35, spillEnd - overflowAt);
    const puddleAt = overflowAt + 0.1;
    const puddleDur = DURATION - puddleAt;

    const apothemU = APOTHEM * R;
    const poolP = {
      apothem: APOTHEM / POOL_SCALE,
      fill: (u: number): number => fillAmt(tOf(u)),
      wave: wave * (calm ? 0.35 : 1) / POOL_SCALE,
      clock: (u: number): number => phase + tOf(u) * (calm ? 1.0 : 4.4),
      phase,
    };

    // ---- 1. The golden liquid body rising inside the hexagon.
    fx.shape(goldenHexPool, {
      name: 'liquid',
      space: 'ground',
      pos: (u): Vec3 => [0, 0, liftR(tOf(u)) * R * close(u)],
      size: (u): number => R * POOL_SCALE * close(u),
      color: 'gold',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.24 : 0.06,
      p: { ...poolP, glowR: 0.18 / POOL_SCALE },
    });
    // ---- 2. Caustic light ridges and twinkling sparkles skimming over that surface.
    fx.shape(goldenHexSheen, {
      name: 'liquid',
      space: 'ground',
      pos: (u): Vec3 => [0, 0, (liftR(tOf(u)) + 0.006) * R * close(u)],
      size: (u): number => R * POOL_SCALE * close(u),
      color: 'accent',
      color2: 'core',
      color3: 'gold',
      glow: soft ? 0.72 : 0.14,
      p: { ...poolP, phase: phase + 1.7 },
    });

    // ---- 3. The puddle that the spill spreads on the floor past the near corner.
    const puddleGrow = keys([0, 0.06], [0.25, 0.58], [0.62, 0.94], [0.85, 1], [1, 1]);
    const puddleW = R * (0.33 + 0.25 * overflow);
    const puddleH = R * (0.27 + 0.21 * overflow);
    fx.shape(goldenHexPuddle, {
      name: 'puddle',
      space: 'ground',
      at: puddleAt,
      dur: puddleDur,
      pos: [0, -1.32 * R, 0.03 * R],
      size: [
        (u): number => puddleW * puddleGrow(u) * fadeAt(puddleAt + u * puddleDur),
        (u): number => puddleH * puddleGrow(u) * fadeAt(puddleAt + u * puddleDur),
      ],
      color: 'secondary',
      color2: 'gold',
      color3: 'accent',
      glow: soft ? 0.2 : 0.05,
      p: {
        radius: 0.72,
        wobble: 0.12,
        clock: (u): number => phase + (puddleAt + u * puddleDur) * (calm ? 1.1 : 3.4),
        phase: phase + 0.6,
      },
    });

    // ---- 4. The hexagonal basin's golden rim band lying around the pool on the floor.
    fx.shape(goldenHexRim, {
      name: 'vessel',
      space: 'ground',
      pos: (u): Vec3 => [0, 0, 0.03 * R * close(u)],
      size: (u): number => R * RIM_SCALE * close(u),
      color: 'accent',
      color2: 'gold',
      color3: 'accent',
      glow: soft ? 0.25 : 0.08,
      p: { apothem: 0.895 / RIM_SCALE, thickness: 0.13 / RIM_SCALE },
    });

    // ---- 5. Six solid golden posts standing on the rim at the middle of each hexagon side.
    const postH = R * (0.24 + 1.35 * posts);
    fx.mesh({
      name: 'vessel',
      geometry: 'column',
      count: 6,
      radius: (u): number => 0.9 * R * close(u),
      variation: 0,
      spin: 0,
      size: (u): number => postH * close(u),
      color: 'gold',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.7,
      emissive: soft ? 0.26 : 0.12,
      fallback: 'none',
    });

    // ---- 6. The overflow stream arcing from inside the basin, over the near corner, down to the puddle.
    const spillWidth = R * (0.13 + 0.15 * overflow) * (calm ? 0.82 : 1);
    const spillPath = (s: number, u: number): Vec3 => {
      const t = overflowAt + u * spillDur;
      const sc = fadeAt(t);
      const headZ = liftR(t);
      const pts: readonly P3[] = [SPILL_PTS[0]!, SPILL_PTS[1]!, SPILL_PTS[2]!, SPILL_PTS[3]!, SPILL_PTS[4]!, [0, -0.7, headZ]];
      const [x0, y0, z0] = spillCurve(pts, s);
      const sway = 0.028 * Math.sin(s * 8.5 + u * (calm ? 2 : 14)) * Math.sin(Math.PI * s);
      return [(x0 + sway) * R * sc, y0 * R * sc, z0 * R * sc];
    };
    const spillHead = keys([0, 0.05], [0.42, 1], [1, 1]);
    const spillTail = keys([0, 0], [0.58, 0.02], [1, 1]);
    const spillW = keys([0, 0.35], [0.14, 1], [0.72, 0.9], [1, 0.2]);
    fx.ribbon({
      name: 'spill',
      space: 'ground',
      at: overflowAt,
      dur: spillDur,
      path: spillPath,
      head: spillHead,
      tail: spillTail,
      width: (u): number => spillWidth * spillW(u),
      taper: (s): number => 0.5 + 0.5 * Math.sin(Math.PI * s),
      color: ['gold', 'accent', 'core'],
      glow: soft ? 0.75 : 0.15,
    });

    // ---- 7. Droplets thrown off the spill crest that arc out and fall back to the floor.
    const dropCount = Math.max(1, Math.round((5 + 16 * overflow) * fx.intensity));
    fx.field({
      name: 'spill',
      space: 'ground',
      sprite: 'drop',
      at: overflowAt + 0.04,
      count: dropCount,
      emit: Math.min(0.55, spillDur * 0.62),
      life: [0.28, 0.55],
      from: { shape: 'box', w: 0.32 * R, h: 0.08 * R, at: [0, -1.04 * R] },
      from3d: { shape: 'box', w: 0.32 * R, h: 0.08 * R, d: 0.03 * R, at: [0, -1.04 * R, 0.24 * R] },
      dir: -Math.PI / 2,
      spread: 0.85,
      speed: [0.14 * R, 0.7 * R],
      gravityZ: -6.2 * R,
      drag: 0.35,
      dragZ: 0.2,
      size: [0.036 * R, 0.08 * R],
      aspect: [1.2, 2.0],
      rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.2, 1], [0.8, 0.9], [1, 0.25]),
      alphaOver: keys([0, 0], [0.1, 1], [0.75, 1], [1, 0]),
      color: ['core', 'gold', 'accent'],
      glow: soft ? 0.7 : 0.15,
    });

    // ---- 8. Bubbles swelling and lifting through the liquid and popping above its surface.
    const bubbleAt = fillStart + fillTime * 0.28;
    fx.field({
      name: 'bubbles',
      space: 'ground',
      sprite: 'ring',
      at: bubbleAt,
      count: Math.max(1, Math.round(bubbles * fx.intensity)),
      emit: fillTime * 0.52,
      life: [0.34, 0.66],
      from: { shape: 'disc', r: 0.66 * apothemU },
      from3d: { shape: 'box', w: 1.12 * apothemU, h: 1.12 * apothemU, d: 0.04 * R, at: [0, 0, 0.06 * R] },
      speed: [0.02 * R, 0.14 * R],
      drag: 0.5,
      gravityZ: (calm ? 1.8 : 3.4) * R,
      dragZ: 0.5,
      size: [0.036 * R, 0.08 * R],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.78, 1.18], [1, 0.1]),
      alphaOver: keys([0, 0], [0.14, 0.9], [0.78, 0.9], [1, 0]),
      color: ['core', 'accent', 'gold'],
      glow: soft ? 0.55 : 0.12,
    });

    // ---- 9. Golden motes lifting off the surface as it fills, curling gently in the air.
    const glintAt = fillStart + fillTime * 0.35;
    const glintEmit = Math.max(0.2, Math.min(fillTime * 0.65 + 0.35, 2.6 - glintAt - 0.95));
    fx.field({
      name: 'glints',
      space: 'ground',
      sprite: 'mote',
      at: glintAt,
      count: Math.max(1, Math.round(glints * fx.intensity)),
      emit: glintEmit,
      life: [0.45, 0.95],
      from: { shape: 'disc', r: 0.78 * apothemU },
      from3d: { shape: 'box', w: 1.4 * apothemU, h: 1.4 * apothemU, d: 0.05 * R, at: [0, 0, 0.05 * R] },
      speed: [0.04 * R, 0.22 * R],
      drag: 0.6,
      gravityZ: (calm ? 1.2 : 2.2) * R,
      dragZ: 0.5,
      flow: { strength: 0.12 * R * (calm ? 0.4 : 1), scale: 0.5 * R, scroll: 1.1, z: 0.05 * R },
      size: [0.036 * R, 0.075 * R],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.9], [1, 0]),
      color: ['core', 'accent', 'gold'],
      glow: soft ? 0.95 : 0.2,
    });

    fx.sound('drip', { at: fillStart + 0.08, volume: 0.26, pitch: 1.15 });
    fx.sound('bubble', { at: fillStart + fillTime * 0.4, volume: 0.24, pitch: 0.9 });
    fx.sound('splash', { at: overflowAt + 0.12, volume: 0.34, pitch: 1.05 });
    fx.sound('shimmer', { at: overflowAt + 0.32, volume: 0.2, pitch: 1.2 });
  },
});
