import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { linenBolt, linenSheet, wetLawn, wickerBasket } from '../../shapes/ambient-linen-bleaching-lawns.ts';

type LinenParams =
  | 'unrollSpeed'
  | 'clothWidth'
  | 'clothLength'
  | 'rippleSpread'
  | 'rippleWaves'
  | 'weaveContrast'
  | 'dewDrops'
  | 'basketSize';

const DEW_SEGMENTS = 6;

function buildLinen(fx: Fx<LinenParams>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const uSpeed = fx.p.unrollSpeed;
  const clothW = fx.p.clothWidth * (0.85 + 0.15 * k);
  const clothL = fx.p.clothLength * (0.9 + 0.1 * k);
  const ripSpread = fx.p.rippleSpread;
  const ripWaves = Math.round(fx.p.rippleWaves);
  const weave = fx.p.weaveContrast;
  const basketR = fx.p.basketSize * (0.88 + 0.12 * k);

  // Horizontal composition centered cleanly around x = 0:
  // wicker hamper on the left (-x), sheet unrolling evenly toward +x across the wet lawn.
  const nearX = -clothL * 0.38;
  const farX = clothL * 0.62;
  const sheetMidX = 0.5 * (nearX + farX);
  const basketX = nearX - basketR * 0.52;

  // Timing beats inside duration = 1.8 s:
  // 1) Draw from basket & unroll across wet lawn in a long, even stroke (0.06..~0.88 s at default)
  // 2) Soft settling ripple runs from near edge to far edge (~0.78..1.34 s)
  // 3) Quiet stillness on the lawn (~1.34..1.46 s), then clean settle-close before 1.80 s
  const unrollStart = 0.06;
  const unrollDur = clamp01((0.82 / uSpeed - 0.42) / 0.92) * 0.68 + 0.44;
  const unrollEnd = Math.min(1.14, unrollStart + unrollDur);
  const ripStart = Math.min(unrollEnd - 0.1, 0.82);
  const ripDur = Math.min(0.6, 1.42 - ripStart);
  const ripEnd = ripStart + ripDur;
  const exitStart = 1.38;
  const exitEnd = flat ? 1.68 : 1.72;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const unrollAt = (t: number): number => {
    if (t <= unrollStart) return 0;
    if (t >= unrollEnd) return 1;
    const f = (t - unrollStart) / Math.max(1e-4, unrollEnd - unrollStart);
    // Long, even unrolling stroke with a soft start and soft settle at the far hem
    return 0.78 * ease.inOut(f) + 0.22 * ease.outCubic(f);
  };

  const exitAt = (t: number): number => {
    if (t <= exitStart) return 0;
    if (t >= exitEnd) return 1;
    return ease.inOut((t - exitStart) / Math.max(1e-4, exitEnd - exitStart));
  };

  // Exact world mapping for linenSheet (visible cloth sits in uv.x = -0.88..+0.88, uv.y = -0.64..+0.64).
  const sheetHalfW = clothL / 1.76;
  const sheetHalfH = (clothW * 0.5) / 0.64;
  const leadXAt = (t: number): number => sheetMidX + lerp(-0.85, 0.88, unrollAt(t)) * sheetHalfW;

  // 1. Wet morning lawn swath beneath the linen sheet and basket.
  const lawnLeft = basketX - basketR * 0.72;
  const lawnRight = farX + 0.34;
  const lawnMidX = 0.5 * (lawnLeft + lawnRight);
  const lawnHalfW = (lawnRight - lawnLeft) / 1.8;
  const lawnHalfH = clothW * 0.5 + 0.48;
  const lawnDur = exitEnd;
  fx.shape(wetLawn, {
    name: 'lawn',
    space: 'ground',
    at: 0,
    dur: lawnDur,
    pos: [lawnMidX, -0.02, 0],
    size: [lawnHalfW, lawnHalfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    alpha: flat ? 1 : (u) => fade(0.08, 0)(u) * (1 - exitAt(u * lawnDur)),
    glow: soft ? 0.22 : 0,
    p: {
      reveal: (u) => {
        const t = u * lawnDur;
        // Reveal runs just ahead of the unrolling bolt so the lawn unfolds organically with the stroke
        return clamp01(0.16 + 0.84 * ease.out(clamp01(t / Math.max(0.32, unrollEnd * 0.92))));
      },
      close: (u) => exitAt(u * lawnDur),
      tufts: Math.round(9 + clothL * 2.2),
      dew: calm ? 0.55 : 0.95,
      solid: flat ? 1 : 0,
    },
  });

  // 2. Woven wicker basket with side handle at the near edge.
  const basketDur = exitEnd;
  const basketScale = (u: number): number => {
    const t = u * basketDur;
    const enter = ease.outBack(clamp01((t + 0.02) / 0.14));
    const leave = 1 - exitAt(t);
    const s = enter * leave;
    return flat && leave < 1 && s < 0.2 ? 0 : s;
  };
  fx.shape(wickerBasket, {
    name: 'basket',
    space: 'ground',
    at: 0,
    dur: basketDur,
    pos: [basketX, 0, 0.028],
    size: [(u) => basketR * 1.28 * basketScale(u), (u) => basketR * 1.2 * basketScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : (u) => 1 - exitAt(u * basketDur),
    glow: soft ? 0.2 : 0,
    p: {
      tug: calm
        ? 0
        : (u) => {
            const t = u * basketDur;
            if (t < unrollStart || t > unrollEnd) return 0;
            const f = (t - unrollStart) / Math.max(1e-4, unrollEnd - unrollStart);
            return Math.sin(f * Math.PI) * Math.sin(f * Math.PI * 3);
          },
      linenIn: (u) => 1 - 0.82 * unrollAt(u * basketDur),
      solid: flat ? 1 : 0,
    },
  });

  // 3. Hero unrolling woven linen sheet with travelling settle ripple from near edge to far edge.
  const sheetDur = exitEnd;
  fx.shape(linenSheet, {
    name: 'sheet',
    space: 'ground',
    at: 0,
    dur: sheetDur,
    pos: [sheetMidX, 0, 0.015],
    size: [sheetHalfW, sheetHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('sheet'),
    alpha: flat ? 1 : (u) => 1 - exitAt(u * sheetDur),
    glow: soft ? 0.3 : 0,
    p: {
      unroll: (u) => unrollAt(u * sheetDur),
      ripPos: (u) => {
        const t = u * sheetDur;
        if (t <= ripStart) return -0.22;
        if (t >= ripEnd) return 1.24;
        const f = (t - ripStart) / Math.max(1e-4, ripEnd - ripStart);
        return lerp(-0.18, 1.22, ease.out(f));
      },
      ripAmp: (u) => {
        const t = u * sheetDur;
        if (t <= ripStart || t >= ripEnd) return 0;
        const f = (t - ripStart) / Math.max(1e-4, ripEnd - ripStart);
        const env = Math.sin(f * Math.PI) * (1 - 0.34 * f);
        const strength = (calm ? 0.25 : 0.78 + 0.26 * ripSpread) * env;
        return clamp01(strength);
      },
      ripSpread,
      ripWaves,
      weave,
      close: (u) => exitAt(u * sheetDur),
      solid: flat ? 1 : 0,
    },
  });

  // Soft dawn light gliding over the unrolling sheet (shares 'sheet' part name).
  fx.light({
    name: 'sheet',
    at: 0.06,
    dur: 1.48,
    pos: [sheetMidX, 0.1],
    color: 'primary',
    intensity: keys([0, 0], [0.22, 0.75 * k], [0.76, 0.6 * k], [1, 0]),
    radius: Math.max(2, clothL * 0.9),
  });

  // 4. Cylindrical rolled linen bolt riding the exact leading unfurl edge.
  const boltStart = 0.03;
  const boltEnd = Math.min(exitEnd - 0.04, unrollEnd + 0.2);
  const boltDur = Math.max(0.28, boltEnd - boltStart);
  const boltMaxHalfW = 0.54 * (0.85 + 0.15 * k);
  const boltHalfH = (clothW * 0.6) / 0.68;
  const boltScale = (u: number): number => {
    const t = boltStart + u * boltDur;
    const enter = ease.outCubic(clamp01((t - boltStart) / 0.07));
    if (t <= unrollEnd) return enter;
    const tail = 1 - ease.inCubic(clamp01((t - unrollEnd) / Math.max(0.06, boltEnd - unrollEnd)));
    const s = enter * tail;
    return flat && s < 0.2 ? 0 : s;
  };
  fx.shape(linenBolt, {
    name: 'bolt',
    space: 'ground',
    at: boltStart,
    dur: boltDur,
    pos: (u) => {
      const t = boltStart + u * boltDur;
      return [leadXAt(t), 0, 0.045];
    },
    size: [(u) => boltMaxHalfW * boltScale(u), (u) => boltHalfH * boltScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: hot('bolt'),
    alpha: flat
      ? 1
      : (u) => {
          const t = boltStart + u * boltDur;
          return t <= unrollEnd ? 1 : 1 - ease.in(clamp01((t - unrollEnd) / Math.max(0.06, boltEnd - unrollEnd)));
        },
    glow: soft ? 0.34 : 0,
    p: {
      radius: (u) => lerp(0.68, 0.28, unrollAt(boltStart + u * boltDur)),
      spin: calm ? 0 : (u) => unrollAt(boltStart + u * boltDur) * clothL * 3.8,
      weave,
      solid: flat ? 1 : 0,
    },
  });

  // 5. Soft travelling settle-ripple ribbons gliding near-to-far across the cloth width, then going still.
  const waveCount = calm ? 1 : Math.max(1, Math.min(4, ripWaves));
  const ribbonColors: readonly Role[] = own('ripple')
    ? ['secondary', 'primary', 'primary']
    : ['accent', hot('ripple'), 'accent'];
  for (let w = 0; w < waveCount; w += 1) {
    const lag = waveCount === 1 ? 0 : (w / waveCount) * Math.min(0.24, ripDur * 0.42);
    const wStart = ripStart + lag;
    const wDur = Math.max(0.22, ripEnd - wStart - 0.04 * (waveCount - 1 - w));
    const ampScale = 1 - w * 0.16;
    const baseWidth = (0.11 + 0.075 * ripSpread) * ampScale * (calm ? 0.72 : 1) * (pixel ? 1.15 : 1);
    const bow = (0.18 + 0.12 * ripSpread) * ampScale * (calm ? 0.35 : 1);
    const spanY = clothW * 0.5;
    fx.ribbon({
      name: 'ripple',
      space: 'ground',
      at: wStart,
      dur: wDur,
      path: (s, u) => {
        const prog = ease.out(u);
        const baseX = lerp(nearX + 0.1, farX - 0.08, prog);
        const damp = 1 - 0.52 * prog;
        const arch = Math.sin(s * Math.PI) * bow * damp;
        const y = lerp(-spanY, spanY, s);
        return [baseX + arch, y, 0.05 + 0.08 * Math.sin(s * Math.PI) * damp];
      },
      head: 1,
      tail: 0,
      width: (u) => {
        const env = Math.sin(u * Math.PI) * (1 - 0.32 * u);
        const wVal = baseWidth * env;
        return flat && wVal < 0.025 ? 0 : wVal;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.6,
      color: ribbonColors,
      alpha: flat ? 1 : keys([0, 0.25], [0.22, 0.92], [0.76, 0.68], [1, 0]),
      glow: soft ? 0.78 : 0,
      segments: 18,
    });
  }

  // 6. Wet morning lawn dew droplets kicked up along the advancing roll edge, arcing and falling with real gravity.
  const totalDew = Math.round(fx.p.dewDrops * fx.intensity * (pixel ? 0.78 : 1));
  if (totalDew >= 1) {
    const share = (i: number): number =>
      Math.round((totalDew * (i + 1)) / DEW_SEGMENTS) - Math.round((totalDew * i) / DEW_SEGMENTS);
    const dewColors: readonly Role[] = own('dew')
      ? ['primary', 'primary', 'secondary']
      : [hot('dew'), 'accent', 'secondary'];
    const sizeMul = 0.9 + 0.14 * clamp01(fx.p.dewDrops / 36);
    const sz: readonly [number, number] = pixel
      ? [0.065 * sizeMul, 0.1 * sizeMul]
      : flat
        ? [0.075 * sizeMul, 0.12 * sizeMul]
        : [0.07 * sizeMul, 0.125 * sizeMul];
    const dewSizeOver = flat
      ? keys([0, 0.25], [0.22, 1], [0.72, 0.52], [0.721, 0])
      : bump(0.24);
    const dewAlphaOver = flat ? fade(0, 0) : fade(0.08, 0.36);

    for (let i = 0; i < DEW_SEGMENTS; i += 1) {
      const count = share(i);
      if (count >= 1) {
        const f0 = i / DEW_SEGMENTS;
        const f1 = (i + 1) / DEW_SEGMENTS;
        const segAt = lerp(unrollStart, unrollEnd, f0);
        const segEmit = Math.max(0.03, lerp(unrollStart, unrollEnd, f1) - segAt);
        const x0 = leadXAt(segAt);
        const x1 = leadXAt(segAt + segEmit);
        const maxLife = Math.max(0.2, Math.min(0.48, exitStart - segAt - segEmit));
        const edgeY = clothW * 0.52;

        fx.sprites({
          name: 'dew',
          sprite: 'mote',
          at: segAt,
          emit: segEmit,
          count,
          life: [Math.min(0.24, maxLife * 0.65), maxLife],
          from: { shape: 'line', from: [x0, -edgeY], to: [x1, edgeY] },
          dir: Math.PI * 0.45,
          spread: calm ? 0.9 : 1.45,
          speed: calm ? [0.45, 1.05] : [1.85, 3.35],
          drag: 1.7,
          gravity: calm ? 2.4 : 6.2,
          size: sz,
          sizeOver: dewSizeOver,
          color: dewColors,
          alphaOver: dewAlphaOver,
          glow: soft ? 0.85 : 0,
          depthOffset: (p) => (p.r[3] - 0.5) * 0.55 * (0.25 + p.u) + 0.08,
        });
      }
    }
  }

  // Tactile feel and timed foley sounds (kept in reduced motion too).
  fx.feel({ at: 0.06, shake: 0.03, zoom: 0.012 });
  fx.sound('whoosh', { at: 0.05, pitch: 0.92, volume: 0.65 });
  fx.sound('sweep', { at: Math.min(0.3, unrollStart + 0.16), pitch: 1.04, volume: 0.55 });
  fx.sound('sparkle', { at: ripStart + 0.05, pitch: 0.88, volume: 0.36 });
}

export default defineEffect<LinenParams>({
  id: 'ambient.linen-bleaching-lawns',
  title: 'Linen Bleaching Lawns',
  category: 'ambient',
  kind: 'peel',
  objects: ['lawn', 'basket', 'sheet', 'bolt'],
  use: 'A bolt of pale linen unrolls from a wicker basket across a wet morning lawn and settles flat with a gentle ripple. Place it where cloth is laid out along the +x direction.',
  find: {
    en: ['linen', 'bleaching lawn', 'cloth unroll', 'fabric roll', 'wicker basket', 'dawn meadow', 'sheet ripple', 'linen bolt'],
    zh: ['漂白草坪', '亚麻布展开', '织布卷', '柳条篮', '晨露草地', '布面波纹'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: 1.8,
  extent: 2.5,
  extentMax: 3.6,
  elemental: true,
  source: 'linen-bleaching-lawns/linen-roll-unfurl-at-dawn',
  params: {
    unrollSpeed: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'How briskly the linen bolt unrolls across the wet lawn; higher values finish the stroke sooner and leave longer stillness.',
    },
    clothWidth: {
      default: 1.15,
      min: 0.65,
      max: 1.75,
      about: 'Crosswise width of the linen sheet in units, from a narrow runner to a broad bleaching cloth.',
    },
    clothLength: {
      default: 2.8,
      min: 1.6,
      max: 3.8,
      about: 'How far the linen sheet stretches from the wicker basket across the lawn, in units.',
    },
    rippleSpread: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Broadness and lift of the settling ripple that runs from the near edge to the far one.',
    },
    rippleWaves: {
      default: 2,
      min: 1,
      max: 4,
      about: 'How many soft settling waves run down the sheet before it goes flat and still.',
    },
    weaveContrast: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Strength of the woven linen cross-grain, selvedge hems and bolt wrap bands.',
    },
    dewDrops: {
      default: 18,
      min: 0,
      max: 42,
      about: 'How many morning dew droplets kick up from the wet grass behind the rolling bolt; 0 for none.',
    },
    basketSize: {
      default: 0.72,
      min: 0.42,
      max: 1.05,
      about: 'Size of the woven wicker basket at the near edge, in units.',
    },
  },
  variants: {
    morningDew: {
      about: 'Cool emerald dawn turf with crisp mist-white linen and a lively spray of morning dew droplets.',
      colors: ['#e8f7ee', '#3c8c58', '#6de6c8', '#ffffff'],
      params: { dewDrops: 36, rippleSpread: 1.35, unrollSpeed: 1.15 },
    },
    sunBleached: {
      about: 'Bright midday bleaching light: a wide golden-ivory cloth unrolled slowly with bold weave and a single calm ripple.',
      colors: ['#fff2cc', '#c9933b', '#ffe07a', '#ffffff'],
      params: { clothWidth: 1.55, clothLength: 3.4, unrollSpeed: 0.72, rippleWaves: 1, weaveContrast: 1.5, dewDrops: 8 },
      speed: 0.85,
    },
    runnerStrip: {
      about: 'A quick, narrow table-linen runner drawn briskly from a compact basket with crisp ripples and no lawn backdrop.',
      colors: ['#f2e6ff', '#7b54b8', '#b894ff', '#ffffff'],
      params: { clothWidth: 0.75, clothLength: 3.2, unrollSpeed: 1.45, rippleWaves: 3, basketSize: 0.52, dewDrops: 10 },
      parts: { lawn: { off: true } },
      speed: 1.2,
    },
    indigoDye: {
      about: 'Freshly rinsed indigo-dyed linen unrolled over damp turf with heavy folds and slow deep ripples.',
      colors: ['#4c7dff', '#1e3570', '#8cf0ff', '#d6ecff'],
      params: { clothWidth: 1.4, rippleSpread: 1.6, rippleWaves: 3, weaveContrast: 1.6, dewDrops: 28 },
      speed: 0.9,
    },
    breathingCloth: {
      about: 'A broad flat sheet of pale woven fabric with slow, soft ripples swelling gently across it like calm breathing.',
      colors: ['#e9e1d2', '#7a8a98', '#c8d4dc', '#f5f0e6'],
      params: { clothWidth: 1.75, clothLength: 3.6, unrollSpeed: 1.55, rippleSpread: 1.5, rippleWaves: 3, weaveContrast: 0.9, dewDrops: 0 },
      parts: { lawn: { off: true }, basket: { off: true }, bolt: { off: true }, dew: { off: true }, ripple: { off: true } },
      glow: 0.45,
      speed: 0.5,
    },
  },
  build(fx) {
    buildLinen(fx, false);
  },
  reduced(fx) {
    buildLinen(fx, true);
  },
});
