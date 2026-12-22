import { clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { castLeapShadow, leapingShadow } from '../../shapes/shadow-outlined-leap.ts';

type Param =
  | 'leapSpan'
  | 'arcHeight'
  | 'outlineWidth'
  | 'shadowSize'
  | 'echoes'
  | 'arcWidth'
  | 'rimSparks'
  | 'mistPuffs';

const DURATION = 1.0;

/** Parabolic leap trajectory from (0, 0) to (span, 0) with peak height `height` at t = 0.5. */
function leapPoint(t: number, span: number, height: number): [number, number] {
  const s = clamp01(t);
  return [span * s, height * 4 * s * (1 - s)];
}

/** Smoothly map normalized figure age `u` (0..1) into airborne leap progress `t` (0..1). */
function leapProgress(u: number): number {
  if (u <= 0.09) return 0;
  if (u >= 0.73) return 1;
  return clamp01((u - 0.09) / 0.64);
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildLeap(fx: Fx<Param>, calm: boolean): void {
  const { leapSpan, arcHeight, outlineWidth, shadowSize, arcWidth } = fx.p;
  const echoCount = Math.round(fx.p.echoes);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  // Use 'dark' for the shadow silhouette by default, and switch to 'secondary' whenever the game recolours the effect or part.
  const bodyRole = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'dark');
  const leanJitter = fx.rand.range(-0.04, 0.04);
  const figSize = 1.18 * shadowSize * (0.88 + 0.12 * k);
  const groundSize = 1.32 * shadowSize * (0.88 + 0.12 * k);
  const bodyDur = 0.80;

  // 1. Cast ground shadow sliding along the floor beneath the leaping shadow, with a glowing outline ring and contact waves.
  fx.shape(castLeapShadow, {
    name: 'groundShadow',
    space: 'ground',
    at: 0,
    dur: bodyDur,
    pos: (u) => {
      const t = calm ? lerp(0.35, 0.65, ease.smooth(u)) : leapProgress(u);
      return [leapSpan * t, -0.04];
    },
    size: groundSize,
    color: bodyRole('groundShadow'),
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    alpha: flat ? 1 : keys([0, 0.9], [0.1, 1], [0.8, 0.95], [0.96, 0]),
    p: {
      rx: (u) => {
        const t = calm ? 0.5 : leapProgress(u);
        const air = Math.sin(t * Math.PI);
        return lerp(0.52, 0.40, air);
      },
      ry: (u) => {
        const t = calm ? 0.5 : leapProgress(u);
        const air = Math.sin(t * Math.PI);
        return lerp(0.29, 0.19, air);
      },
      outline: outlineWidth * 0.78 * (flat ? Math.min(1.25, fx.look.chunk) : 1),
      pulse: (u) => {
        if (calm) return 0.25 * Math.sin(u * Math.PI);
        // Contact pulse flares at takeoff (u ~ 0.04..0.24) and again at landing (u ~ 0.70..0.88).
        if (u < 0.26) return clamp01(u / 0.24);
        if (u > 0.68) return clamp01((u - 0.68) / 0.2);
        return 0;
      },
      shrink: (u) => {
        if (u < 0.06) return 0.65 + 0.35 * ease.out(u / 0.06);
        if (u <= 0.82) return 1;
        const s = 1 - ease.in(clamp01((u - 0.82) / 0.14));
        return flat && s < 0.44 ? 0 : Math.max(0, s);
      },
      px,
    },
  });

  // 2. Luminous outline trajectory ribbon sweeping behind the leaping shadow from takeoff to landing.
  const ribbonW = arcWidth * (0.86 + 0.14 * k);
  fx.ribbon({
    name: 'leapArc',
    at: calm ? 0 : 0.04,
    dur: calm ? 0.72 : 0.70,
    path: (s) => {
      const [x, y] = leapPoint(s, leapSpan, arcHeight);
      return [x, y + 0.34 * shadowSize];
    },
    head: calm ? 1 : ramp(0.06, 1, ease.outCubic),
    tail: calm ? 0 : keys([0, 0], [0.36, 0], [0.9, 1]),
    width: keys([0, ribbonW * 0.85], [0.22, ribbonW], [0.68, ribbonW * 0.75], [0.88, 0]),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.55,
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : fall(0.72),
    glow: soft ? 0.86 : 0.12,
    segments: 28,
  });

  // 3. Outlined shadow echoes left behind along the leap arc so the moving silhouette trail reads cleanly.
  if (echoCount >= 1) {
    for (let i = 0; i < echoCount; i += 1) {
      const frac = echoCount === 1 ? 0.45 : lerp(0.14, 0.74, i / (echoCount - 1));
      const [ex, ey] = leapPoint(frac, leapSpan, arcHeight);
      const appearAt = calm ? 0.02 + i * 0.02 : 0.07 + frac * 0.48;
      const echoDur = Math.min(0.70 - appearAt, calm ? 0.56 : 0.25);
      if (echoDur > 0.06) {
        const alt = i % 2 === 1;
        fx.shape(leapingShadow, {
          name: 'shadowEchoes',
          at: appearAt,
          dur: echoDur,
          pos: [ex, ey + 0.58 * shadowSize],
          size: figSize * lerp(0.86, 0.96, frac),
          color: bodyRole('shadowEchoes'),
          color2: alt ? 'accent' : 'primary',
          color3: alt ? 'primary' : 'accent',
          glow: soft ? 0.82 : 0.1,
          alpha: flat ? 1 : keys([0, 0.82], [0.25, 0.72], [0.85, 0]),
          p: {
            phase: frac,
            lean: lerp(0.24, -0.06, frac) + leanJitter,
            outline: outlineWidth * 1.05 * (flat ? Math.min(1.2, fx.look.chunk) : 1),
            hollow: soft ? 0.62 : 0,
            shrink: (u) => {
              if (!flat) return 1 - 0.16 * ease.in(u);
              const s = u < 0.62 ? 1 : 1 - ease.in(clamp01((u - 0.62) / 0.28));
              return s < 0.48 ? 0 : s;
            },
            px,
          },
        });
      }
    }
  }

  // 4. The main leaping moving shadow silhouette with its bold glowing outline.
  fx.shape(leapingShadow, {
    name: 'shadowBody',
    at: 0,
    dur: bodyDur,
    pos: (u) => {
      const t = calm ? lerp(0.35, 0.65, ease.smooth(u)) : leapProgress(u);
      const [x, y] = leapPoint(t, leapSpan, arcHeight);
      // Slight squat down during takeoff coil and landing cushion.
      const squat = calm ? 0 : (u < 0.09 ? -0.1 * (1 - u / 0.09) : u > 0.73 ? -0.1 * clamp01((u - 0.73) / 0.1) : 0);
      return [x, y + (0.62 + squat) * shadowSize];
    },
    size: (u) => {
      const pop = calm ? 1 : u < 0.1 ? 0.84 + 0.16 * ease.outBack(u / 0.1) : 1;
      return figSize * pop;
    },
    color: bodyRole('shadowBody'),
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.92 : 0.12,
    alpha: flat ? 1 : keys([0, 0.95], [0.1, 1], [0.82, 0.96], [0.96, 0]),
    p: {
      phase: (u) => (calm ? lerp(0.35, 0.65, u) : leapProgress(u)),
      lean: (u) => {
        const t = calm ? 0.5 : leapProgress(u);
        return lerp(0.28, -0.08, t) + leanJitter;
      },
      outline: outlineWidth * (flat ? Math.min(1.25, fx.look.chunk) : 1),
      hollow: 0,
      shrink: (u) => {
        if (u <= 0.82) return 1;
        const s = 1 - ease.in(clamp01((u - 0.82) / 0.14));
        return flat && s < 0.46 ? 0 : Math.max(0, s);
      },
      px,
    },
  });

  // 5. Glowing outline sparks shedding off the leaping shadow midair and arcing under real gravity.
  if (fx.p.rimSparks >= 1) {
    const sparkCount = calm ? Math.max(4, fx.p.rimSparks * 0.45) : fx.p.rimSparks;
    fx.sprites({
      name: 'rimSparks',
      sprite: 'spark',
      at: 0.06,
      count: sparkCount * n,
      emit: 0.42,
      life: [0.16, 0.28],
      from: { shape: 'line', from: [0.15, 0.55 * shadowSize], to: [leapSpan * 0.88, arcHeight + 0.35 * shadowSize] },
      dir: Math.PI * 0.72,
      spread: 1.35,
      speed: [1.4 * k, 3.8 * k],
      drag: 2.8,
      gravity: 7.2,
      size: pix ? [0.068, 0.11] : [0.072, 0.12],
      aspect: pix ? [1, 1.2] : [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.7, 0.78], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 1 : 0.15,
    });
  }

  // 6. Shadow mist/dust puffs kicked up at takeoff and at landing under real gravity.
  if (fx.p.mistPuffs >= 1) {
    const half = Math.max(1, fx.p.mistPuffs * 0.5) * n;
    // Takeoff burst at origin (0, 0)
    fx.sprites({
      name: 'stepMist',
      sprite: 'puff',
      at: 0.03,
      count: calm ? Math.max(2, half * 0.5) : half,
      emit: 0.06,
      life: [0.2, 0.36],
      from: { shape: 'box', w: 0.45 * shadowSize, h: 0.12, at: [0, 0.08] },
      dir: 2.45,
      spread: 1.05,
      speed: [1.2 * k, 3.2 * k],
      drag: 3.0,
      gravity: 4.2,
      size: [0.14, 0.25],
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.45], [0.25, 1], [0.75, 0.72], [1, 0.12]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.38 : 0,
    });
    // Landing burst at (leapSpan, 0)
    fx.sprites({
      name: 'stepMist',
      sprite: 'puff',
      at: 0.54,
      count: calm ? Math.max(2, half * 0.5) : half,
      emit: 0.04,
      life: [0.14, 0.19],
      from: { shape: 'box', w: 0.5 * shadowSize, h: 0.12, at: [leapSpan, 0.08] },
      dir: Math.PI * 0.5,
      spread: 1.75,
      speed: [1.0 * k, 2.8 * k],
      drag: 3.2,
      gravity: 5.5,
      size: [0.13, 0.23],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.68, 0.76], [1, 0]) : keys([0, 0.45], [0.24, 1], [0.74, 0.7], [1, 0.12]),
      alphaOver: pix ? undefined : fall(0.42),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.38 : 0,
    });
  }

  // 7. Ambient glow light centered along the leap arc to illuminate nearby surfaces.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.82,
    pos: [leapSpan * 0.5, arcHeight * 0.65 + 0.4 * shadowSize],
    color: 'primary',
    intensity: keys([0, 1.4 * k], [0.25, 1.8 * k], [0.75, 1.1 * k], [1, 0]),
    radius: Math.max(3.2, leapSpan * 1.25),
  });

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.08, zoom: 0.02 });
  }
  fx.sound('whoosh', { at: 0.03, pitch: 1.15, volume: 0.78 });
  fx.sound('rise', { at: 0.15, pitch: 1.25, volume: 0.42 });
  fx.sound('pop', { at: 0.62, pitch: 0.88, volume: 0.55 });
}

export default defineEffect({
  id: 'shadow.outlined-leap',
  title: 'Outlined Leaping Shadow',
  category: 'shadow',
  use: 'Show a dark shadow silhouette with a vivid glowing outline leaping across an arc with trailing echoes and a moving ground shadow; place at the takeoff point facing +x.',
  find: {
    en: [
      'blue outline leap moving shadow',
      'outlined leaping shadow',
      'leaping shadow',
      'moving shadow',
      'shadow jump',
      'outlined shadow',
      'shadow leap',
      'blue outline shadow',
      'glowing outline shadow',
      'phantom leap',
    ],
    zh: ['蓝色描边跳跃影子', '描边黑影跳跃', '移动影子', '跳跃阴影', '暗影飞跃', '发光轮廓影子'],
  },
  events: ['jump', 'dash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 4.8,
  center: [1.4, 1.05],
  elemental: true,
  kind: 'echo',
  objects: [],
  params: {
    leapSpan: {
      default: 2.8,
      min: 1.4,
      max: 4.2,
      about: 'Horizontal distance the shadow leaps forward from takeoff to landing, in units.',
    },
    arcHeight: {
      default: 1.5,
      min: 0.7,
      max: 2.4,
      about: 'Peak height of the shadow leap above the ground, in units.',
    },
    outlineWidth: {
      default: 0.085,
      min: 0.04,
      max: 0.16,
      about: 'Thickness of the vivid glowing outline wrapping the leaping shadow and its ground pool.',
    },
    shadowSize: {
      default: 1.05,
      min: 0.65,
      max: 1.5,
      about: 'Scale of the leaping shadow silhouette and its cast ground shadow.',
    },
    echoes: {
      default: 3,
      min: 0,
      max: 5,
      about: 'Number of outlined shadow afterimages left along the leap arc; 0 for none.',
    },
    arcWidth: {
      default: 0.22,
      min: 0.08,
      max: 0.42,
      about: 'Width of the luminous outline ribbon sweeping behind the leaping shadow.',
    },
    rimSparks: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Number of glowing outline sparks shedding off the shadow during the leap; 0 for none.',
    },
    mistPuffs: {
      default: 8,
      min: 0,
      max: 16,
      about: 'Number of shadow dust puffs kicked up at takeoff and landing; 0 for none.',
    },
  },
  variants: {
    cobalt: {
      about: 'A deep moving shadow wrapped in a thick electric-blue outline with four crisp cobalt echoes.',
      colors: ['#2b9eff', '#10367a', '#7cf0ff'],
      params: { outlineWidth: 0.125, echoes: 4, arcWidth: 0.28 },
    },
    pounce: {
      about: 'A fast, low horizontal shadow lunge with a heavy glowing rim and dense landing puffs.',
      colors: ['#38d9ff', '#1a275c', '#c2f7ff'],
      params: { leapSpan: 3.9, arcHeight: 0.85, outlineWidth: 0.13, mistPuffs: 14, echoes: 2 },
      speed: 1.2,
    },
    phantom: {
      about: 'A high, lingering spectral vault leaving five glowing violet-blue afterimages with no ground mist.',
      colors: ['#7c6dff', '#1e1652', '#52e8ff'],
      params: { arcHeight: 2.2, leapSpan: 2.6, echoes: 5, outlineWidth: 0.095, mistPuffs: 0, rimSparks: 24 },
      speed: 0.85,
    },
    crimson: {
      about: 'A large scarlet-outlined shadow bound trailing blazing sparks without afterimages.',
      colors: ['#ff3b5c', '#4a0c1e', '#ffb84d'],
      params: { shadowSize: 1.3, outlineWidth: 0.14, echoes: 0, rimSparks: 28, arcWidth: 0.34 },
    },
    moonlit: {
      about: 'A pale silver-rimmed night silhouette clearing a roof gap in one high leap, with no echoes and only a faint moonlit cast shadow.',
      colors: ['#a3bce4', '#0b1220', '#dce8ff'],
      speed: 0.9,
      params: { leapSpan: 3.4, arcHeight: 2.05, outlineWidth: 0.065, arcWidth: 0.1, echoes: 0, rimSparks: 5, mistPuffs: 5 },
      parts: { groundShadow: { glow: 0.12, colors: { secondary: '#080e1a', primary: '#1e2c44', accent: '#4d6082' } } },
    },
  },
  build(fx) {
    buildLeap(fx, false);
  },
  reduced(fx) {
    buildLeap(fx, true);
  },
});
