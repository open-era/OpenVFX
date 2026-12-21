import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { cragWall } from '../../shapes/frozen-rock-face.ts';

type Param = 'count' | 'length' | 'spread' | 'drop' | 'tumble' | 'shards' | 'dust' | 'chips' | 'cliffSize' | 'stagger';

const DURATION = 2.0;

interface Icicle {
  x: number;
  away: number;
  rootZ: number;
  length: number;
  snap: number;
  fall: number;
  impact: number;
  landX: number;
  landAway: number;
  angle: number;
  spin: number;
  speed: number;
  pitch: number;
  thud: number;
}

const shardCurve = keys([0, 1], [0.58, 1], [0.82, 0.52], [0.94, 0.04], [1, 0]);
const chipSize = keys([0, 0.45], [0.18, 1], [0.62, 0.75], [1, 0.1]);
const dustSize = keys([0, 0.5], [0.22, 0.95], [0.62, 1.05], [1, 1.25]);
const splashSize = keys([0, 0.5], [0.2, 0.95], [0.6, 1.15], [1, 1.35]);
const fadeOut = keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]);
const chipFade = keys([0, 0], [0.08, 1], [0.5, 0.75], [1, 0]);
const splashFade = keys([0, 0], [0.08, 1], [0.45, 0.8], [1, 0]);
const cliffErode = keys([0, 0], [0.52, 0], [0.84, 1], [1, 1]);
const cliffShrink = keys([0, 1], [0.52, 1], [0.84, 0.35], [1, 0.25]);

/** Shared builder for the normal play and the calmer reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const cs = p.cliffSize * k;
  const soft = fx.look.edge > 0.2;

  const salt = fx.rand.range(0.05, 0.95);
  const cliffAngle = fx.rand.range(-0.3, 0.3);
  const lipCenterX = 0.34 * cs;
  const lipCenterAway = 0.03 * cs;

  // 1. The cliff: a stack of faceted boulders, a pair of rock spires behind them, and an overhanging lip that juts left.
  fx.mesh({
    name: 'cliff',
    geometry: 'chunks',
    count: 2,
    pos: [1.62 * cs, 0.3 * cs, 0.8 * cs],
    radius: 0.24 * cs,
    size: 0.62 * cs,
    variation: 0.18,
    rot: 0.3 + cliffAngle,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.36,
    emissive: 0.04,
    erode: cliffErode,
    fallback: {
      shape: cragWall,
      spec: {
        pos: [1.36 * cs, 1.1 * cs],
        size: [1.2 * cs, 1.3 * cs],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        p: { salt, frost: 0.68 },
        glow: 0,
      },
    },
  });
  fx.mesh({
    name: 'cliff',
    geometry: 'column',
    count: 4,
    pos: [1.5 * cs, 0.34 * cs, 0],
    radius: 0.5 * cs,
    size: (u: number) => 2.15 * cs * cliffShrink(u),
    variation: 0.24,
    rot: 0.35 + cliffAngle * 0.5,
    tilt: 0.07,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.42,
    emissive: 0.03,
    erode: cliffErode,
    fallback: 'none',
  });
  fx.mesh({
    name: 'cliff',
    geometry: 'chunks',
    count: 2,
    pos: [0.52 * cs, 0.02 * cs, 1.82 * cs],
    radius: 0.22 * cs,
    size: (u: number) => 0.5 * cs * cliffShrink(u),
    variation: 0.12,
    rot: 2.6 + cliffAngle,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.55,
    emissive: 0.06,
    erode: cliffErode,
    fallback: 'none',
  });

  // 2. Icicles hang along the lip and snap off one after another, then tumble down and shatter on the shelf below.
  const n = Math.max(2, Math.round(p.count * Math.sqrt(fx.intensity)));
  const baseZ = 1.62 * cs;
  const lift = -0.34 * cs;
  const G = 10.5 * p.drop * cs;
  const gEff = G * fx.look.gravity;
  const gPred = gEff > 0.05 ? gEff : G;
  const wind = fx.look.wind;
  const snapStart = 0.045 + fx.rand.range(0, 0.03);
  const calmSpin = calm ? 0.22 : 1;

  const icicles: Icicle[] = [];
  for (let i = 0; i < n; i++) {
    const lane = n > 1 ? i / (n - 1) - 0.5 : 0;
    const x = lipCenterX + lane * p.spread * cs + fx.rand.range(-0.035, 0.035) * cs;
    const away = lipCenterAway + fx.rand.range(-0.1, 0.16) * cs;
    const rootZ = baseZ + fx.rand.range(-0.07, 0.07) * cs;
    const length = p.length * cs * (1.02 - 0.3 * Math.abs(lane)) * fx.rand.range(0.86, 1.1);
    const snap = snapStart + (n > 1 ? (i / (n - 1)) * p.stagger : 0) + fx.rand.range(-0.012, 0.012);
    const angle = Math.PI + fx.rand.range(-0.22, 0.22) - lane * 0.12;
    const speed = (0.5 + fx.rand.range(0, 0.18)) * cs;
    const spin = p.tumble * calmSpin * fx.rand.range(0.75, 1.2) * fx.rand.sign();
    const fall = (lift + Math.sqrt(lift * lift + 2 * gPred * rootZ)) / gPred;
    const impact = snap + fall;
    const landX = x + Math.cos(angle) * speed * fall + 0.5 * wind * fall * fall;
    const landAway = away + Math.sin(angle) * speed * fall;
    icicles.push({
      x, away, rootZ, length, snap, fall, impact, landX, landAway, angle, spin, speed,
      pitch: fx.rand.range(1.15, 1.55),
      thud: fx.rand.range(0.82, 1.08),
    });
  }

  for (const c of icicles) {
    fx.mesh({
      name: 'icicles',
      geometry: 'spikes',
      count: 1,
      at: c.snap,
      dur: c.fall,
      pos: [c.x, c.away, c.rootZ],
      size: c.length,
      rot: c.angle,
      tilt: Math.PI,
      spin: c.spin,
      speed: c.speed,
      lift,
      gravity: G,
      drag: 0,
      variation: 0,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      rim: 0.7,
      emissive: 0.12,
      fallback: 'none',
    });

    const shardBase = 0.22 * cs * fx.rand.range(0.88, 1.15);
    fx.mesh({
      name: 'shards',
      geometry: 'shards',
      at: c.impact,
      dur: 0.45,
      count: Math.max(2, Math.round(p.shards * fx.intensity)),
      pos: [c.landX, c.landAway, 0.08 * cs],
      radius: 0.07 * cs,
      size: (u: number) => shardBase * shardCurve(u),
      variation: 0.45,
      rot: c.angle + fx.rand.range(-0.6, 0.6),
      speed: 2.0 * cs,
      lift: 2.2 * cs,
      gravity: 11 * cs,
      drag: 0.85,
      spin: 8 * calmSpin,
      erode: keys([0, 0], [0.68, 0], [1, 0.55]),
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      rim: 0.75,
      emissive: 0.15,
      fallback: 'none',
    });

    fx.sound('pop', { at: c.snap, pitch: c.pitch, volume: 0.34 });
    fx.sound('heavy', { at: c.impact, pitch: c.thud, volume: 0.5 });
  }

  const landsX = icicles.map(c => c.landX);
  const firstImpact = Math.min(...icicles.map(c => c.impact));
  const lastImpact = Math.max(...icicles.map(c => c.impact));
  const landMin = Math.min(...landsX) - 0.35 * cs;
  const landMax = Math.max(...landsX) + 0.35 * cs;
  const spanX = Math.max(0.5 * cs, landMax - landMin);
  const landMidX = (landMin + landMax) / 2;

  // 3. Chips of frost and sparks thrown off the lip as each icicle breaks free.
  fx.field({
    name: 'icicles',
    sprite: 'spark',
    at: Math.max(0, snapStart - 0.02),
    emit: (n > 1 ? p.stagger : 0) + 0.12,
    count: Math.max(2, Math.round(p.chips * fx.intensity)),
    life: [0.14, 0.26],
    from3d: { shape: 'box', at: [lipCenterX, 1.5 * cs, -lipCenterAway], w: p.spread * cs + 0.35 * cs, h: 0.3 * cs, d: 0.5 * cs },
    tilt: 0.3,
    speed: [0.4 * cs, 1.2 * cs],
    gravity: 3.2 * cs,
    drag: 2.4,
    aspect: [1.2, 2.0],
    rot: 'velocity',
    size: [0.04 * cs, 0.085 * cs],
    sizeOver: chipSize,
    alphaOver: chipFade,
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0.25,
  });

  // 4. Frost dust kicked up where the broken ice shatters, hanging and drifting before it settles.
  fx.field({
    name: 'frost',
    sprite: 'mote',
    at: Math.max(0, firstImpact - 0.03),
    emit: Math.max(0.05, lastImpact - firstImpact + 0.1),
    count: Math.max(4, Math.round(p.dust * fx.intensity)),
    life: [0.44, 0.64],
    from3d: { shape: 'box', at: [landMidX, 0.2 * cs, -0.06 * cs], w: spanX + 0.45 * cs, h: 0.24 * cs, d: 0.55 * cs },
    tilt: 0.3,
    speed: [0.4 * cs, 1.35 * cs],
    gravity: 1.6 * cs,
    drag: 2.1,
    flow: { strength: 0.22 * cs, scale: 0.55 * cs, scroll: 0.7, z: 0.25 * cs },
    size: [0.055 * cs, 0.13 * cs],
    sizeOver: dustSize,
    alphaOver: fadeOut,
    rot: [0, TAU],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.62 : 0.2,
  });

  // 5. Only the contact marks lie on the floor: pale frost rings opening under each shatter.
  fx.field({
    name: 'frost',
    space: 'ground',
    sprite: 'ring',
    at: Math.max(0, firstImpact - 0.02),
    emit: Math.max(0.05, lastImpact - firstImpact + 0.08),
    count: Math.max(3, Math.round(p.dust * 0.6 * fx.intensity)),
    life: [0.34, 0.54],
    from3d: { shape: 'box', at: [landMidX, 0.05 * cs, 0.02 * cs], w: spanX + 0.3 * cs, h: 0.3 * cs, d: 0.01 },
    speed: 0,
    size: [0.12 * cs, 0.22 * cs],
    sizeOver: splashSize,
    alphaOver: splashFade,
    rot: [0, TAU],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.15,
  });

  fx.feel({ at: firstImpact, shake: 0.1 * k });
}

export default defineEffect({
  id: 'ice.cliff-icicle-snap',
  title: 'Icicles snapping off a cliff',
  category: 'ice',
  use: 'Play beneath a frozen cliff overhang when a row of icicles cracks free, tumbles down and shatters on the shelf below.',
  find: {
    en: ['icicles snapping off cliff', 'cliff icicles breaking loose', 'falling ice spikes', 'ice shards shattering on ground', 'frozen overhang collapse'],
    zh: ['冰柱从悬崖断裂', '悬崖冰锥崩落', '冰凌脱落', '冰柱碎裂', '峭壁冰锥掉落'],
  },
  events: ['break.glass', 'break.stone'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.65,
  center: [0.55, 1.2],
  kind: 'debris',
  objects: ['cliff'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'How many icicles snap off the cliff.' },
    length: { default: 1.08, min: 0.7, max: 1.5, about: 'Length of the longest hanging icicles.' },
    spread: { default: 0.72, min: 0.42, max: 1.1, about: 'Width of the overhanging lip the icicles hang along.' },
    drop: { default: 1, min: 0.7, max: 1.35, about: 'How hard the broken ice pulls down as it falls.' },
    tumble: { default: 2.4, min: 0.6, max: 4.2, about: 'How fast the icicles tumble end over end while falling.' },
    shards: { default: 8, min: 4, max: 12, about: 'Shards each shattered icicle breaks into.' },
    dust: { default: 46, min: 12, max: 80, about: 'Frost motes and ground rings thrown up at the impacts.' },
    chips: { default: 14, min: 4, max: 28, about: 'Chip sparks thrown off as each icicle snaps free.' },
    cliffSize: { default: 1, min: 0.85, max: 1.18, about: 'Size of the cliff and its overhanging lip.' },
    stagger: { default: 0.26, min: 0, max: 0.52, about: 'Seconds between the first and last icicle snapping; 0 snaps them all together.' },
  },
  variants: {
    cascade: {
      about: 'A quick cascade of five long icicles, dense shards and heavy frost dust.',
      params: { count: 5, length: 1.25, spread: 1.0, stagger: 0.1, shards: 11, dust: 68, tumble: 3.4 },
    },
    twinFall: {
      about: 'Two short icicles snap together from a narrow lip with only a light scatter of frost.',
      scale: 0.9, speed: 1.08,
      params: { count: 2, length: 0.74, spread: 0.5, stagger: 0, shards: 5, dust: 16, chips: 6 },
    },
    slowThaw: {
      about: 'A tall cliff sheds long icicles slowly, tumbling little under a heavy pull.',
      speed: 0.78,
      params: { count: 4, cliffSize: 1.16, length: 1.36, spread: 0.95, drop: 0.7, tumble: 1.1, stagger: 0.45, shards: 9, dust: 48 },
    },
    glacier: {
      about: 'A low sharp cliff breaks into fast-spinning icicles and wide-splattering shards.',
      speed: 1.15,
      params: { count: 4, cliffSize: 0.88, length: 0.86, spread: 1.1, drop: 1.35, tumble: 4.0, stagger: 0.16, shards: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
