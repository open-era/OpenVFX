import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { ashLogHalf, ironSplitWedge } from '../../shapes/impact-yoke-water-buckets-sway.ts';

type Param =
  | 'grainDepth'
  | 'splitSpeed'
  | 'logScale'
  | 'openAngle'
  | 'sapSheen'
  | 'crackWidth'
  | 'strikeForce'
  | 'splinterCount';

/** Solid D-shaped half-cylinder ash billet (`right, away, up`): flat front & split seam, rounded bark back. */
function makeLogHalfMesh(side: -1 | 1) {
  const ring: readonly [number, number][] = [
    [0, 0],
    [0.56, 0],
    [0.68, 0.14],
    [0.69, 0.3],
    [0.58, 0.45],
    [0.38, 0.56],
    [0.16, 0.61],
    [0, 0.62],
  ];
  const n = ring.length;
  const positions: number[] = [];
  for (const [x, y] of ring) positions.push(side * x * 1.07, y, -0.88);
  for (const [x, y] of ring) positions.push(side * x * 0.96, y, 0.88);
  const indices: number[] = [];
  const tri = (a: number, b: number, c: number): void => {
    if (side === 1) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  for (let i = 1; i < n - 1; i++) {
    tri(0, i + 1, i);
    tri(n, n + i, n + i + 1);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(i, j, n + j);
    tri(i, n + j, n + i);
  }
  return { kind: 'custom' as const, positions, indices };
}

const LOG_HALF_RIGHT = makeLogHalfMesh(1);
const LOG_HALF_LEFT = makeLogHalfMesh(-1);

function buildLogSplit(fx: Fx<Param>, calm: boolean): void {
  const { grainDepth, splitSpeed, logScale, openAngle, sapSheen, crackWidth, strikeForce, splinterCount } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);
  const lift = 0.9 * logScale;

  const TOTAL_DUR = 1.18;
  const HIT_U = 0.12;
  const HIT_TIME = HIT_U * TOTAL_DUR;

  // Speed-controlled split progress with a heavy wooden bounce settle as the two halves fall open into yoke blanks.
  const splitSpan = 0.42 / Math.max(0.5, splitSpeed);
  const splitAt = (u: number): number => {
    const t = clamp01((u - HIT_U) / Math.max(0.18, splitSpan));
    const base = ease.outCubic(t);
    if (calm || t <= 0.65) return base;
    const bt = (t - 0.65) / 0.35;
    return base + 0.06 * Math.sin(bt * Math.PI) * (1 - bt);
  };

  // Clean geometric open & close finishing by u = 0.9 so stepped toon/pixel frames have zero stray end dots.
  const openScale = (u: number): number => {
    const enter = ease.out(clamp01(u / 0.05));
    const exit = 1 - ease.inCubic(clamp01((u - 0.74) / 0.16));
    return enter * exit;
  };

  // Generous quad dimensions so rotated chunky halves and sap glow never touch the quad border.
  const halfQuadW = 1.24 * logScale;
  const halfQuadH = 1.38 * logScale;
  const pivotOffY = -0.62 * logScale;
  const halfTilt = (u: number): number => openAngle * (calm ? 0.65 : 1) * splitAt(u);
  const halfX = (side: -1 | 1, u: number): number => {
    const sp = splitAt(u);
    const ang = side * halfTilt(u);
    const spreadX = side * (0.01 + sp * (0.28 + openAngle * 0.38)) * logScale;
    const pivX = -Math.sin(ang) * pivotOffY * 0.46;
    return spreadX + pivX;
  };

  // 1. Two straight-grained ash log halves falling open into rough yoke blanks with fresh sap sheen along each cut.
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'ashLogHalves',
      geometry: side === 1 ? LOG_HALF_RIGHT : LOG_HALF_LEFT,
      dur: TOTAL_DUR,
      variation: 0,
      pos: [0, 0.02 * logScale, lift - 0.08 * logScale],
      rot: 0,
      radius: (u) => halfX(side, u),
      tilt: (u) => side * halfTilt(u),
      size: (u) => logScale * openScale(u),
      color: 'primary',
      color2: 'secondary',
      color3: own('ashLogHalves') ? 'primary' : 'accent',
      alpha: keys([0, 0.2], [0.04, 1], [0.84, 1], [0.94, 0]),
      rim: 0.48,
      emissive: soft && !lightBg ? clamp01(0.14 + sapSheen * 0.14) : 0,
      fallback: 'none',
    });
    fx.shape(ashLogHalf, {
      name: 'ashLogHalves',
      facing: 'upright',
      at: 0,
      dur: TOTAL_DUR,
      pos: (u) => {
        const sp = splitAt(u);
        const dropY = -sp * (0.14 + openAngle * 0.12) * logScale;
        return [halfX(side, u), lift + dropY, 0.02 * logScale];
      },
      size: [halfQuadW, halfQuadH],
      rot: (u) => -side * halfTilt(u),
      color: 'primary',
      color2: own('ashLogHalves') ? 'primary' : 'accent',
      color3: 'secondary',
      alpha: keys([0, 0.2], [0.04, 1], [0.84, 1], [0.94, 0]),
      glow: soft && !lightBg ? clamp01(0.14 + sapSheen * 0.14) : 0,
      p: {
        side,
        grain: grainDepth,
        sap: sapSheen,
        split: splitAt,
        scale: openScale,
      },
    });
  }

  // 2. Iron splitting wedge driven sharply downward into the top of the ash grain on mallet impact, clearing as the halves open.
  const wedgeDur = Math.min(TOTAL_DUR * 0.56, HIT_TIME + 0.44 / Math.max(0.55, splitSpeed));
  const wedgeW = 0.6 * logScale;
  const wedgeH = 0.68 * logScale;
  const wedgeScale = (u: number): number => {
    const enter = ease.out(clamp01(u / 0.08));
    const exit = 1 - ease.inCubic(clamp01((u - 0.66) / 0.26));
    return enter * exit;
  };
  fx.shape(ironSplitWedge, {
    name: 'ironWedge',
    facing: 'upright',
    at: 0,
    dur: wedgeDur,
    pos: (u) => {
      const hitW = HIT_TIME / wedgeDur;
      if (u < hitW) {
        const pre = ease.in(u / Math.max(0.05, hitW));
        return [0, lift + lerp(1.16, 0.86, pre) * logScale, 0.08 * logScale];
      }
      const drive = ease.outCubic(clamp01((u - hitW) / Math.max(0.15, 0.72 - hitW)));
      return [0, lift + lerp(0.86, -0.18, drive) * logScale, 0.06 * logScale];
    },
    size: [wedgeW, wedgeH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0], [0.05, 1], [0.75, 1], [0.95, 0]),
    glow: soft && !lightBg ? 0.32 : 0,
    p: {
      scale: wedgeScale,
      glow: keys([0, 0.2], [0.22, 1], [0.55, 0.5], [1, 0.1]),
    },
  });

  // 3. Pale jagged split crack racing downward along the ash grain right ahead of the wedge blade.
  const crackDur = Math.min(0.62, 0.42 / Math.max(0.5, splitSpeed) + 0.18);
  const crackW = (0.085 + 0.055 * crackWidth) * logScale * (soft ? 1.0 : 1.18);
  const zigSeed = fx.rand.angle();
  fx.ribbon({
    name: 'grainCrack',
    at: HIT_TIME,
    dur: crackDur,
    path: (s) => {
      const y = lift + lerp(0.72, -0.78, s) * logScale;
      const zig = Math.sin(s * 17.0 + zigSeed) * 0.055 * Math.sin(s * Math.PI) * logScale;
      const z = (0.08 + 0.18 * Math.sin(s * Math.PI)) * logScale;
      return [zig, y, z];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.56)),
    tail: (u) => ease.inOut(clamp01((u - 0.34) / 0.56)),
    width: keys([0, crackW * 0.7], [0.22, crackW], [0.7, crackW * 0.7], [0.94, 0]),
    taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI * 0.85),
    color: own('grainCrack') ? ['primary', 'accent'] : ['accent', 'accent', 'primary'],
    alpha: fall(0.72),
    glow: soft && !lightBg ? 0.78 : 0,
    segments: 24,
  });

  // 4. Overhead mallet strike flash burst & shockwave ring on the wedge poll.
  const strikeY = lift + 0.86 * logScale;
  const strikeR = (0.72 + 0.32 * strikeForce) * logScale;
  fx.shape(ring, {
    name: 'malletStrike',
    facing: 'floor',
    at: HIT_TIME,
    dur: calm ? 0.34 : 0.28,
    pos: [0, strikeY, 0],
    size: strikeR * 1.15,
    color: 'accent',
    color2: 'primary',
    alpha: fall(0.38),
    glow: soft && !lightBg ? 0.78 : 0,
    p: {
      radius: (u) => lerp(0.14, 0.84, ease.outCubic(u)),
      width: (u) => lerp(0.22, 0.02, ease.out(u)),
      bloom: soft ? 0.65 : 0,
    },
  });
  if (!calm) {
    fx.shape(burst, {
      name: 'malletStrike',
      facing: 'upright',
      at: HIT_TIME,
      dur: 0.16,
      pos: [0, strikeY, 0.08 * logScale],
      size: strikeR * 0.78,
      rot: fx.rand.angle(),
      color: 'accent',
      color2: 'core',
      alpha: fall(0.35),
      glow: soft && !lightBg ? 0.88 : 0,
      p: { spikes: 7, sharp: 1.8, inner: 0.28, jitter: 0.45 },
    });
  }

  fx.light({
    name: 'malletStrike',
    at: HIT_TIME,
    dur: 0.55,
    pos: [0, lift + 0.35 * logScale],
    color: 'accent',
    radius: 2.2 * logScale,
    intensity: keys([0, 1.4 * strikeForce * fx.intensity], [0.28, 0.8 * fx.intensity], [1, 0]),
  });

  // 5. Flying ash wood splinters & fresh sawdust specks kicked off the split seam, tumbling under real gravity.
  if (splinterCount >= 1) {
    const total = Math.max(4, Math.round(splinterCount * (calm ? 0.45 : 1) * fx.intensity));
    const chipN = Math.max(2, Math.round(total * 0.6));
    const dustN = Math.max(2, total - chipN);
    const chipSz = (0.06 + 0.028 * logScale) * (soft ? 1.15 : 1.05);

    fx.sprites({
      name: 'woodSplinters',
      sprite: 'shard',
      at: HIT_TIME + 0.02,
      emit: calm ? 0.08 : 0.05,
      count: chipN,
      life: [0.38, 0.62],
      depthOffset: (p) => -0.14 * logScale + (p.r[3] - 0.5) * 1.4 * logScale * (0.4 + 0.8 * p.u),
      from: { shape: 'line', from: [0, lift + 0.62 * logScale], to: [0, lift - 0.25 * logScale] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.25,
      speed: calm ? [0.7, 1.4] : [1.45, 3.2],
      gravity: calm ? 3.5 : 7.2,
      drag: 1.35,
      size: [chipSz * 0.78, chipSz * 1.45],
      aspect: [1.5, 2.8],
      rot: [0, 6.28],
      spin: [-8, 8],
      sizeOver: keys([0, 0.7], [0.18, 1], [0.72, 0.8], [1, 0]),
      color: own('woodSplinters') ? ['primary', 'secondary'] : ['primary', 'secondary', 'accent'],
      alpha: 0.96,
      alphaOver: fade(0.06, 0.35),
      glow: soft && !lightBg ? 0.25 : 0,
    });

    fx.sprites({
      name: 'woodSplinters',
      sprite: 'mote',
      at: HIT_TIME + 0.06,
      emit: 0.14,
      count: dustN,
      life: [0.3, 0.52],
      depthOffset: (p) => -0.12 * logScale + (p.r[3] - 0.5) * 1.2 * logScale * (0.4 + 0.8 * p.u),
      from: { shape: 'line', from: [0, lift + 0.5 * logScale], to: [0, lift - 0.5 * logScale] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.4,
      speed: calm ? [0.4, 0.9] : [0.85, 2.0],
      gravity: calm ? 2.6 : 5.2,
      drag: 1.8,
      size: [chipSz * 0.68, chipSz * 1.2],
      sizeOver: fall(0.5),
      color: own('woodSplinters') ? ['secondary', 'accent'] : ['accent', 'primary', 'secondary'],
      alpha: 0.94,
      alphaOver: fall(0.45),
      glow: soft && !lightBg ? 0.42 : 0,
    });
  }

  fx.feel(calm ? { hitstop: 25 } : { shake: 0.24 * strikeForce, hitstop: 35, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.02, pitch: 1.1, volume: 0.28 });
  fx.sound('heavy', { at: HIT_TIME, pitch: 0.95, volume: 0.55 });
  fx.sound('hit', { at: HIT_TIME + 0.08, pitch: 1.35, volume: 0.38 });
  fx.sound('sparkle', { at: HIT_TIME + 0.2, pitch: 0.9, volume: 0.2 });
}

export default defineEffect({
  id: 'impact.yoke-water-buckets-sway',
  title: 'Split ash yoke blank',
  category: 'impact',
  use: 'A straight ash log is cleaved along its grain by a driven iron wedge and mallet, splitting open into two rough yoke blanks with glistening fresh sap.',
  find: {
    en: ['split log', 'ash yoke', 'wood cleave', 'wedge mallet', 'wood grain', 'sap sheen', 'timber split'],
    zh: ['劈开白蜡木', '木楔劈木', '扁担坯料开裂', '新鲜树液木纹'],
  },
  events: ['break.wood', 'hit.heavy'],
  timing: 'once',
  duration: 1.28,
  center: [0, 0.9],
  extent: 2.4,
  extentMax: 3.7,
  elemental: false,
  params: {
    grainDepth: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Contrast and carved relief depth of the vertical ash wood grain fibres and rugged outer bark.',
    },
    splitSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How swiftly the iron wedge drives in, the pale crack races ahead and the two halves fall open.',
    },
    logScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall height and width of the ash log billet and iron splitting wedge.',
    },
    openAngle: {
      default: 0.48,
      min: 0.2,
      max: 0.82,
      about: 'How wide the two cleaved ash halves fall open into yoke blanks, in radians.',
    },
    sapSheen: {
      default: 0.85,
      min: 0.2,
      max: 1.6,
      about: 'Brightness and width of the fresh glistening sap sheen exposed along both inner cut faces.',
    },
    crackWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Thickness of the pale jagged split crack running down the grain ahead of the wedge blade.',
    },
    strikeForce: {
      default: 1.0,
      min: 0.45,
      max: 1.65,
      about: 'Size and punch of the overhead mallet strike burst, shockwave ring and camera shake.',
    },
    splinterCount: {
      default: 18,
      min: 0,
      max: 38,
      about: 'How many ash wood splinters and sawdust specks burst out from the split seam; 0 for none.',
    },
  },
  variants: {
    greenAsh: {
      about: 'Freshly felled green ash with bright glistening sap along the cut, deep grain and abundant splinters.',
      colors: ['#c9a96e', '#593d22', '#b8f28a'],
      params: { sapSheen: 1.45, grainDepth: 1.5, splinterCount: 30, openAngle: 0.68 },
    },
    seasonedOak: {
      about: 'Dense dry amber oak split cleanly with a heavy mallet blow, wide impact ring and muted sap sheen.',
      colors: ['#b5763a', '#4a2914', '#ffe099'],
      speed: 0.85,
      params: { sapSheen: 0.28, strikeForce: 1.55, grainDepth: 1.65, splitSpeed: 0.72 },
    },
    quickCleave: {
      about: 'A fast, clean workshop cleave throwing a bold pale crack ahead of the wedge with no loose splinters.',
      speed: 1.35,
      params: { splitSpeed: 1.65, crackWidth: 1.6, openAngle: 0.72 },
      parts: { woodSplinters: { off: true } },
    },
    frostTimber: {
      about: 'Frozen pale silver-blue winter timber cleaving cleanly with bright crystalline sap shimmer.',
      colors: ['#9fd8f5', '#2a4a6e', '#e0f7ff'],
      params: { logScale: 1.2, sapSheen: 1.35, splinterCount: 24, crackWidth: 1.35 },
    },
  },
  source: 'yoke-water-buckets-sway/split-ash-yoke-blank',
  build(fx) {
    buildLogSplit(fx, false);
  },
  reduced(fx) {
    buildLogSplit(fx, true);
  },
});
