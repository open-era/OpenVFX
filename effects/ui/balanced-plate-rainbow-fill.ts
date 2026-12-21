import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  plateOutlineStroke,
  plateQuarterCross,
  plateQuartersFill,
  plateRimGlow,
} from '../../shapes/ui-balanced-plate-rainbow-fill.ts';

type Params =
  | 'gridLineWidth'
  | 'drawSpeed'
  | 'plateRadius'
  | 'quarterFill'
  | 'rimGlow'
  | 'quarterGap'
  | 'sparkles';

const DURATION = 1.5;
// Plate radius inside the quad's UV space (-1..1), leaving generous margin for rim glow and halos.
const PLATE_UV = 0.66;

/** Smoothly ramp 0 -> 1 between layer times `t0` and `t1`. */
function windowCurve(t0: number, t1: number, easing: (x: number) => number = ease.outCubic): (u: number) => number {
  const span = Math.max(1e-4, t1 - t0);
  return (u) => easing(clamp01((u - t0) / span));
}

/** Shared builder for full-motion and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { gridLineWidth, drawSpeed, plateRadius: R, quarterFill, rimGlow, quarterGap, sparkles } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const quad = R / PLATE_UV;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const lip = R * fx.rand.range(0.14, 0.2);

  // Timing phases driven by `drawSpeed` (0.55..1.8), while guaranteeing clean completion before u = 0.88.
  // Slow speed stretches the stroke and quarter cascade gracefully; fast speed snaps them crisply.
  const pace = 1 / (0.62 + 0.38 * drawSpeed); // ~1.21 at min 0.55, 1.0 at def 1.0, ~0.77 at max 1.8
  const rimEnd = Math.min(0.32, 0.24 * pace);
  const crossStart = rimEnd * 0.72;
  const crossEnd = Math.min(0.46, crossStart + 0.14 * pace);
  const qStart = crossEnd * 0.88;
  const qStep = Math.min(0.11, 0.085 * pace);
  const qRise = Math.min(0.14, 0.105 * pace);
  const qDone = qStart + qStep * 3 + qRise;

  // Clean exit curve: holds strong after all quarters light, then shrinks/fades completely to 0 by u = 0.86
  // so stepped flat themes (toon 15 fps, pixel 12 fps) are spotless before the final frame.
  const exitStart = Math.max(0.68, Math.min(0.74, qDone + 0.05));
  const exitFade = (u: number): number => (u <= exitStart ? 1 : clamp01(1 - ease.in((u - exitStart) / (0.86 - exitStart))));
  // Once shader exitFade hits 0 at u = 0.86, drop layer alpha cleanly to 0 so no empty shape quads emit at the end.
  const shapeAlpha = keys([0, 1], [0.86, 1], [0.88, 0]);

  const rimW = 0.058 * gridLineWidth * (flat ? 1.15 : 1);
  const crossW = 0.036 * gridLineWidth * (flat ? 1.2 : 1);
  const gap = 0.036 * quarterGap + crossW * 0.56;
  const glowW = 0.056 * rimGlow * (flat ? 1.08 : 1);

  // Per-part single-colour recolour support for parts whose default main role is not `primary`.
  const crossMain = fx.recoloured('quarterCross', true) ? 'primary' : 'core';
  const glowMain = fx.recoloured('rimGlow', true) ? 'primary' : 'accent';

  // Quarter illumination curves (in calm mode all four gently brighten together).
  const qCurve = (idx: number): ((u: number) => number) =>
    calm
      ? windowCurve(0.08, 0.32, ease.outCubic)
      : windowCurve(qStart + idx * qStep, qStart + idx * qStep + qRise, ease.outBack);

  const q0 = qCurve(0);
  const q1 = qCurve(1);
  const q2 = qCurve(2);
  const q3 = qCurve(3);

  // ---- 1. Round plate outline drawn in one bright stroke
  const rimSweep = calm ? () => 1 : windowCurve(0.0, rimEnd, ease.outCubic);
  const rimFade = calm
    ? (u: number): number => Math.min(windowCurve(0, 0.16, ease.out)(u), exitFade(u))
    : exitFade;

  fx.shape(plateOutlineStroke, {
    name: 'plateRim',
    space: 'ground',
    pos: [0, 0, lip * 0.55],
    dur: DURATION,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: shapeAlpha,
    glow: flat ? 0.05 : 0.75,
    p: { radius: PLATE_UV, width: rimW, sweep: rimSweep, fade: rimFade, solid },
  });
  // Lower ceramic foot ring and raised outer dish lip in ground space so the plate rises off the table in 3D.
  for (const ringDef of [
    { r: R * 0.78, z: 0.015, w: 0.038 * gridLineWidth, a: 0.45 },
    { r: R * 1.04, z: lip * 1.08, w: 0.042 * gridLineWidth, a: 0.65 },
  ]) {
    fx.ribbon({
      name: 'plateRim',
      space: 'ground',
      dur: DURATION * 0.86,
      segments: 32,
      path: (s): Vec3 => {
        const ang = Math.PI * 0.5 - s * TAU;
        return [Math.cos(ang) * ringDef.r, Math.sin(ang) * ringDef.r, ringDef.z];
      },
      head: (u) => rimSweep(u * 0.86),
      tail: 0,
      width: (u) => {
        const f = exitFade(u * 0.86);
        return f < 0.08 ? 0 : ringDef.w * (R / 1.05) * f;
      },
      taper: () => 1,
      color: ['secondary', 'primary', 'secondary'],
      alpha: (u) => (flat ? (u > 0.96 ? 0 : 1) : ringDef.a * rimFade(u * 0.86) * shapeAlpha(u * 0.86)),
      glow: flat ? 0 : 0.52,
    });
  }

  // Bright calligraphic brush-head ribbon riding the raised circular plate lip during Beat 1.
  if (!calm) {
    const strokeDur = Math.max(0.28, rimEnd * DURATION * 1.18);
    const ribW = 0.065 * gridLineWidth * (R / 1.05) * (flat ? 1.1 : 1);
    fx.ribbon({
      name: 'plateRim',
      space: 'ground',
      at: 0,
      dur: strokeDur,
      path: (s): Vec3 => {
        const ang = Math.PI * 0.5 - s * TAU;
        return [Math.cos(ang) * R, Math.sin(ang) * R, lip];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.82)),
      tail: (u) => ease.inOut(clamp01((u - 0.18) / 0.72)),
      width: (u) => ribW * keys([0, 0.3], [0.15, 1], [0.75, 0.85], [0.95, 0], [1, 0])(u),
      taper: (s) => 0.25 + 0.75 * s,
      color: ['primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.92,
      glow: flat ? 0.15 : 0.95,
      segments: 28,
    });
  }

  // ---- 2. Four equal quarters lighting up in clockwise sequence inside the shallow dish
  fx.shape(plateQuartersFill, {
    name: 'quarters',
    space: 'ground',
    pos: [0, 0, lip * 0.32],
    dur: DURATION,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: shapeAlpha,
    glow: flat ? 0.04 : 0.55,
    p: {
      radius: PLATE_UV - rimW * 0.58,
      gap,
      fill: quarterFill,
      q0,
      q1,
      q2,
      q3,
      fade: exitFade,
      solid,
    },
  });

  // ---- 3. Dividing cross of thin lines splitting the plate into four quarters
  const crossGrow = calm
    ? windowCurve(0.05, 0.22, ease.outCubic)
    : windowCurve(crossStart, crossEnd, ease.outCubic);
  fx.shape(plateQuarterCross, {
    name: 'quarterCross',
    space: 'ground',
    pos: [0, 0, lip * 0.68],
    dur: DURATION,
    size: quad,
    color: crossMain,
    color2: 'secondary',
    color3: 'accent',
    alpha: shapeAlpha,
    glow: flat ? 0.06 : 0.78,
    p: {
      radius: PLATE_UV - rimW * 0.42,
      width: crossW,
      grow: crossGrow,
      fade: exitFade,
      solid,
    },
  });

  // ---- 4. Soft curved glow along each illuminated quarter's outer rim (+ warm light)
  fx.shape(plateRimGlow, {
    name: 'rimGlow',
    space: 'ground',
    pos: [0, 0, lip * 0.92],
    dur: DURATION,
    size: quad,
    color: glowMain,
    color2: 'core',
    color3: 'primary',
    alpha: shapeAlpha,
    glow: flat ? 0.1 : 0.92,
    p: {
      radius: PLATE_UV + rimW * 0.48 + glowW * 0.25,
      width: glowW,
      q0,
      q1,
      q2,
      q3,
      fade: exitFade,
      solid,
    },
  });

  fx.light({
    name: 'rimGlow',
    dur: DURATION,
    color: 'accent',
    intensity: (u) => (0.25 + 0.85 * Math.max(q0(u), q3(u))) * exitFade(u) * rimGlow,
    radius: R * 2.8,
  });

  // ---- 5. Cheerful sparks & colour garnish dots popping up off the grounded plate rim in 3D
  if (sparkles > 0) {
    const scaleS = R / 1.05;
    const dotBase = Math.max(1, sparkles * 0.22 * k * (calm ? 0.5 : 1));
    const qAngles = [Math.PI * 0.25, -Math.PI * 0.25, -Math.PI * 0.75, Math.PI * 0.75] as const;
    const qColors = [
      ['core', 'primary'] as const,
      ['core', 'secondary'] as const,
      ['core', 'accent'] as const,
      ['core', 'primary', 'accent'] as const,
    ];

    // Stroke sparks shed as the initial bright circle draws around the plate rim.
    if (!calm) {
      fx.sprites({
        name: 'sparkles',
        space: 'ground',
        at: 0.02,
        emit: Math.max(0.14, rimEnd * DURATION * 0.85),
        sprite: 'spark',
        count: Math.max(2, Math.round(sparkles * 0.35 * k)),
        life: [0.22, 0.36],
        from: { shape: 'ring', r: R * 1.02 },
        depthOffset: (p) => lip + p.u * (1 - p.u) * 1.65 * (0.45 + 0.55 * p.r[3]) * scaleS,
        speed: [0.85 * scaleS, 1.9 * scaleS],
        gravity: 2.3,
        drag: 2.4,
        size: [0.058 * scaleS, 0.092 * scaleS],
        aspect: pix ? [1, 1.35] : [1.8, 3.0],
        sizeOver: fall(0.28),
        ...(flat ? {} : { alphaOver: fall(0.42) }),
        color: ['core', 'primary', 'accent'],
        glow: flat ? 0.12 : 0.9,
      });
    }

    // Sequential cheerful colour dots & stars popping gently from each quarter's curved rim.
    for (let i = 0; i < 4; i += 1) {
      const ang = qAngles[i] ?? 0;
      const col = qColors[i] ?? (['core', 'primary'] as const);
      const startSec = calm ? 0.14 + i * 0.03 : Math.min(0.84, (qStart + i * qStep) * DURATION);
      const maxLife = Math.max(0.26, Math.min(0.42, 1.18 - startSec));
      fx.sprites({
        name: 'sparkles',
        space: 'ground',
        at: startSec,
        emit: 0.05,
        sprite: i % 2 === 0 ? 'flare' : 'mote',
        count: Math.max(2, Math.round(dotBase)),
        life: [maxLife * 0.6, maxLife],
        from: { shape: 'arc', r: R * 0.98, a0: ang - 0.55, a1: ang + 0.55 },
        depthOffset: (p) => lip + p.u * (1 - p.u) * 1.85 * (0.45 + 0.55 * p.r[3]) * scaleS,
        dir: ang,
        spread: 0.9,
        speed: [0.75 * scaleS, 1.75 * scaleS],
        gravity: 2.5,
        drag: 2.0,
        size: [0.068 * scaleS, 0.118 * scaleS],
        sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0]),
        ...(flat ? {} : { alphaOver: fade(0.08, 0.38) }),
        spin: calm || pix ? 0 : [-4, 4],
        color: col,
        glow: flat ? 0.15 : 0.92,
      });
    }
  }

  // ---- Sound & camera feel
  fx.sound('sweep', { at: 0, volume: 0.52, pitch: 1.04 });
  fx.sound('pop', { at: crossStart * DURATION, volume: 0.45, pitch: 1.18 });
  fx.sound('sparkle', { at: qStart * DURATION + 0.06, volume: 0.54, pitch: 1.02 });
  fx.sound('coin', { at: Math.min(1.05, qDone * DURATION), volume: 0.48, pitch: 1.22 });
  if (!calm) {
    fx.feel({ at: Math.min(1.05, qDone * DURATION), zoom: 0.018, shake: 0.03 });
  }
}

export default defineEffect({
  id: 'ui.balanced-plate-rainbow-fill',
  title: 'Balanced Plate Rainbow Fill',
  category: 'ui',
  kind: 'trace',
  use: 'A cheerful plate completion or selection flourish: a round plate outline sweeps in one bright stroke, a thin cross splits it into four equal quarters, and each quarter lights up in turn with a soft curved rim glow.',
  find: {
    en: [
      'balanced plate',
      'rainbow fill',
      'quarter plate',
      'four quarters',
      'grid draw',
      'dish complete',
      'meal ui',
      'pie chart',
      'radial fill',
    ],
    zh: ['均衡餐盘', '彩虹填充', '四等分圆盘', '餐盘网格', '美食界面', '象限点亮', '盘边微光'],
  },
  events: ['ui.confirm', 'ui.ready', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  // At plateRadius 1.65 the quad reaches 2.5 units and arcing garnish sparkles reach ~3.05 units.
  extentMax: 3.1,
  source: 'balanced-plate-rainbow-fill/quarter-plate-grid-draw',
  params: {
    gridLineWidth: {
      default: 1,
      min: 0.45,
      max: 2,
      about: 'Thickness of the round plate outline stroke and the dividing cross lines splitting it into four quarters.',
    },
    drawSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How briskly the outline stroke draws around, the cross splits the plate and each quarter lights in turn.',
    },
    plateRadius: {
      default: 1.05,
      min: 0.6,
      max: 1.65,
      about: 'Radius of the round plate in units; 1.05 frames a single plated dish or UI badge cleanly.',
    },
    quarterFill: {
      default: 1,
      min: 0.35,
      max: 1.6,
      about: 'Radial fullness and colour depth of the four illuminated quarter sections inside the plate.',
    },
    rimGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Width and brightness of the soft curved glow left along each quarter rim as it lights up.',
    },
    quarterGap: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Clear spacing separating the four quarters from the dividing cross lines.',
    },
    sparkles: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Bright drawing sparks and cheerful colour garnish dots popped from the rim and quarters; 0 for none.',
    },
  },
  variants: {
    rainbowHarvest: {
      about: 'A vibrant emerald, golden citrus and berry balanced plate with lush quarter fills and lively garnish sparkles.',
      colors: ['#2ee88a', '#ffb82e', '#ff4f7a'],
      params: { quarterFill: 1.45, rimGlow: 1.4, sparkles: 28 },
    },
    porcelain: {
      about: 'A refined cobalt-and-sky ceramic dish with fine hairline dividers, wide quarter gaps and a leisurely draw.',
      colors: ['#4a8eff', '#1c42b8', '#a8e6ff'],
      params: { gridLineWidth: 0.55, quarterGap: 1.75, drawSpeed: 0.72, sparkles: 8 },
    },
    bentoPop: {
      about: 'A snappy tangerine-and-mint bento badge with bold grid lines, wide rim glow and a brisk pop.',
      colors: ['#ff7a2b', '#2ad4a0', '#ffe04a'],
      params: { gridLineWidth: 1.75, drawSpeed: 1.6, rimGlow: 1.65, sparkles: 32 },
      pitch: 1.18,
    },
    miniDish: {
      about: 'A small side-plate icon with clean quarters and no loose sparkles for compact HUD or recipe slots.',
      params: { plateRadius: 0.68, quarterGap: 1.2, sparkles: 0 },
      volume: 0.65,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
