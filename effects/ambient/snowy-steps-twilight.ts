import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { snowyDuskSky, snowyStepsDrift, snowyStepsFlight } from '../../shapes/snowy-steps-twilight.ts';

type Param =
  | 'stepCount'
  | 'stairWidth'
  | 'stepRise'
  | 'snowDepth'
  | 'snowDrift'
  | 'duskDepth'
  | 'warmth'
  | 'turnSpeed'
  | 'snowfall'
  | 'snowGlints'
  | 'starCount';

const DUR = 3.0;
const RUN = 0.42;

/** Fits a downward-tilted camera above the flight so every parameter set frames the stair in the same quad. */
function frameCamera(topY: number, zTot: number, W: number, nearY: number): { camY: number; camZ: number; sinP: number; cosP: number; Fx: number } {
  const Fy = 0.78;
  const m = 0.42;
  const A = 0.82;
  const B = 0.40;
  const K = topY + m;
  let lo = 0.20;
  let hi = 1.35;
  const f = (p: number): number => {
    const sp = Math.sin(p);
    const cp = Math.cos(p);
    const den = sp - B * Fy * cp;
    if (den <= 1e-4) return 1e5;
    return m * (cp + B * Fy * sp) / den - zTot - K * (cp - A * Fy * sp) / (sp + A * Fy * cp);
  };
  const flo = f(lo);
  for (let i = 0; i < 36; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if ((fm > 0) === (flo > 0)) lo = mid;
    else hi = mid;
  }
  const p = (lo + hi) / 2;
  const sp = Math.sin(p);
  const cp = Math.cos(p);
  const camZ = K * (cp - A * Fy * sp) / (sp + A * Fy * cp);
  const minDepth = sp * (K - nearY) + cp * camZ;
  const Fx = Math.max(0.5, W / (Math.max(minDepth, 0.2) * 0.84));
  return { camY: K, camZ, sinP: sp, cosP: cp, Fx };
}

function paint(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const stepsN = Math.max(5, Math.min(8, Math.round(p.stepCount)));
  const W = p.stairWidth;
  const H = p.stepRise;
  const S = p.snowDepth;
  const driftP = p.snowDrift;
  const depth = p.duskDepth;
  const warm = p.warmth;
  const turn = p.turnSpeed;
  const snowfall = p.snowfall;
  const glints = p.snowGlints;
  const stars = p.starCount;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const topY = stepsN * H + S;
  const zTot = stepsN * RUN;
  const cam = frameCamera(topY, zTot, W + S * 0.36, H + S);

  // Dusk curve: 0 = late warm dusk, 1 = deep blue twilight; never popping, saturating by the closing shrink.
  const nightAt = (u: number): number => (calm ? 0.85 : Math.pow(ease.inOut(clamp01((u - 0.05) / 0.70)), turn));
  // Reduced motion holds the blue-twilight scene steady for the whole play (no brighten-then-dim pulse that a
  // flash counter could read as a flash); the engine ends the one-shot at its duration.
  const openAt = (u: number): number => {
    if (calm) return 1;
    if (u < 0.10) return ease.outCubic(u / 0.10);
    if (u <= 0.76) return 1;
    return 1 - ease.in(clamp01((u - 0.76) / 0.16));
  };
  const alphaKeys = calm ? keys([0, 1], [1, 1]) : keys([0, 0], [0.08, 1], [0.78, 1], [0.92, 0]);
  const solidP = flat ? 1 : 0;

  // 1. sky: broad full-screen twilight gradient behind the stairs, draining into blue hour.
  fx.post(snowyDuskSky, {
    name: 'sky',
    dur: DUR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: alphaKeys,
    p: {
      night: nightAt,
      depth,
      warmth: warm,
      calm: calm ? 1 : 0,
      open: openAt,
      solid: solidP,
      seed,
    },
  });

  // 2. steps (object): the 3D flight of snow-covered stone steps, snow caps turning blue with the dusk.
  fx.shape(snowyStepsFlight, {
    name: 'steps',
    dur: DUR,
    pos: [0, 0.1],
    size: [2.35, 2.35],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : alphaKeys,
    p: {
      steps: stepsN,
      width: W,
      rise: H,
      run: RUN,
      snow: S,
      camY: cam.camY,
      camZ: cam.camZ,
      sinP: cam.sinP,
      cosP: cam.cosP,
      Fx: cam.Fx,
      Fy: 0.78,
      night: nightAt,
      depth,
      open: openAt,
      solid: solidP,
      seed,
    },
  });

  // 3. snowdrift: foreground snowbanks piled at the foot and sides of the stair.
  fx.shape(snowyStepsDrift, {
    name: 'snowdrift',
    dur: DUR,
    pos: [0, 0.1],
    size: [2.35, 2.35],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : alphaKeys,
    p: {
      drift: driftP,
      night: nightAt,
      open: openAt,
      solid: solidP,
      seed,
    },
  });

  // 4. twilightWash: cool blue colour grade settling over the whole snowy scene as night deepens.
  const washMax = 0.15 + 0.27 * clamp01((depth - 0.45) / 1.15);
  fx.post(screenTint, {
    name: 'twilightWash',
    dur: DUR,
    color: 'primary',
    alpha: (u) => {
      const n = nightAt(u);
      const env = calm ? 1 : keys([0, 0], [0.08, 1], [0.78, 1], [0.92, 0])(u);
      return washMax * n * env;
    },
    p: { radial: 0.55 },
  });

  // 5. stars: first twilight stars emerging in the upper sky as the blue hour settles.
  if (stars > 0 && !calm) {
    const starN = Math.max(2, Math.round((calm ? 0.6 : 1) * stars * k));
    const starScale = pix ? 0.85 : flat ? 1.0 : 1.25;
    fx.sprites({
      name: 'stars',
      at: calm ? 0 : DUR * 0.25,
      emit: calm ? 0 : DUR * 0.40,
      sprite: 'flare',
      count: starN,
      life: calm ? [2.35, 2.45] : [0.50, 0.80],
      from: { shape: 'box', w: 3.5, h: 1.15, at: [0, 1.38] },
      speed: 0,
      size: calm ? [0.05 * starScale, 0.085 * starScale] : [0.07 * starScale, 0.13 * starScale],
      sizeOver: calm ? keys([0, 1], [0.86, 1], [1, 0]) : keys([0, 0.25], [0.22, 1], [0.74, 0.85], [1, 0]),
      rot: pix ? 0 : [0, 1.57],
      color: calm ? ['primary', 'accent', 'secondary'] : ['core', 'accent', 'primary'],
      alphaOver: calm ? keys([0, 0.85], [0.86, 0.85], [1, 0]) : keys([0, 0], [0.22, 1], [0.68, 0.78], [1, 0]),
      glow: soft ? (calm ? 0.5 : 0.95) : 0,
    });
  }

  // 6. snowGlints: sparkles waking on the snowy treads as they turn blue.
  if (glints > 0 && !calm) {
    const glintN = Math.max(2, Math.round((calm ? 0.65 : 1) * glints * k));
    const glintScale = pix ? 0.8 : flat ? 0.95 : 1.15;
    fx.sprites({
      name: 'snowGlints',
      at: calm ? 0 : DUR * 0.24,
      emit: calm ? 0 : DUR * 0.40,
      sprite: 'flare',
      count: glintN,
      life: calm ? [2.3, 2.4] : [0.40, 0.68],
      from: { shape: 'box', w: 2.9, h: 1.3, at: [0, -0.52] },
      speed: 0,
      size: calm ? [0.05 * glintScale, 0.085 * glintScale] : [0.07 * glintScale, 0.13 * glintScale],
      sizeOver: calm ? keys([0, 1], [0.86, 1], [1, 0]) : keys([0, 0.25], [0.24, 1], [0.70, 0.82], [1, 0]),
      rot: pix ? 0 : [0, 1.57],
      color: calm ? ['primary', 'accent', 'secondary'] : ['core', 'accent', 'primary'],
      alphaOver: calm ? keys([0, 0.85], [0.86, 0.85], [1, 0]) : keys([0, 0], [0.24, 1], [0.66, 0.85], [1, 0]),
      glow: soft ? (calm ? 0.5 : 0.95) : 0,
    });
  }

  // 7. snowfall: slow snowflakes drifting down under real gravity across the twilight stairs.
  // Reduced motion holds the still blue-twilight scene without moving flakes (no flashing cells).
  if (snowfall > 0 && !calm) {
    const flakeN = Math.max(2, Math.round(snowfall * k * (calm ? 0.5 : 1)));
    fx.sprites({
      name: 'snowfall',
      at: calm ? 0 : DUR * 0.02,
      emit: calm ? DUR * 0.55 : DUR * 0.42,
      sprite: 'mote',
      count: flakeN,
      life: calm ? [0.9, 1.25] : [0.75, 1.15],
      from: { shape: 'box', w: 4.2, h: 0.5, at: [0, 2.0] },
      dir: -Math.PI / 2,
      spread: 0.55,
      speed: calm ? [0.04, 0.12] : [0.10, 0.35],
      gravity: calm ? 0.55 : 1.9,
      drag: 0.22,
      size: calm ? [0.03, 0.045] : [0.055, 0.10],
      sizeOver: keys([0, 0.4], [0.22, 1], [0.74, 0.86], [1, 0]),
      color: calm ? ['primary', 'secondary', 'secondary'] : ['core', 'primary', 'accent'],
      alpha: calm ? 0.4 : 1,
      alphaOver: calm ? keys([0, 0.6], [0.2, 0.8], [0.8, 0.6], [1, 0]) : keys([0, 0], [0.18, 1], [0.62, 0.82], [1, 0]),
      glow: soft ? (calm ? 0.25 : 0.65) : 0,
    });
  }

  fx.sound('rise', { pitch: 0.5, volume: 0.22 });
  if (stars > 0) fx.sound('sparkle', { at: DUR * 0.45, volume: 0.14, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.snowy-steps-twilight',
  title: 'Snowy Steps Twilight',
  category: 'ambient',
  kind: 'wash',
  objects: ['steps'],
  use: 'Play over a level vista or at the foot of a staircase as blue twilight settles over a flight of snow-covered stone steps, snow glints and first stars.',
  find: {
    en: [
      'snowy steps turn twilight blue',
      'snow-covered steps at dusk',
      'snowy staircase blue hour',
      'stairs turning twilight blue',
      'evening snow steps',
      'twilight flight of steps',
      'frozen steps nightfall',
    ],
    zh: ['雪覆台阶转入蓝调暮色', '暮色中的雪台阶', '雪地楼梯黄昏变蓝', '蓝调时刻雪阶', '傍晚积雪台阶', '雪中石阶入夜'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.1],
  extent: 2.35,
  params: {
    stepCount: {
      default: 7,
      min: 5,
      max: 8,
      about: 'Number of steps in the flight, from a short stair to a long climb.',
    },
    stairWidth: {
      default: 1.35,
      min: 1.0,
      max: 1.7,
      about: 'Half-width of the snow-covered staircase in world units.',
    },
    stepRise: {
      default: 0.42,
      min: 0.30,
      max: 0.54,
      about: 'Height of each stone step in world units.',
    },
    snowDepth: {
      default: 0.26,
      min: 0.12,
      max: 0.48,
      about: 'Thickness of the snow blanket resting on each tread in world units.',
    },
    snowDrift: {
      default: 0.85,
      min: 0.3,
      max: 1.4,
      about: 'Height of the foreground snowbanks piled along the sides and foot of the stair.',
    },
    duskDepth: {
      default: 1.0,
      min: 0.45,
      max: 1.6,
      about: 'How deep and dark the blue twilight becomes by full dusk.',
    },
    warmth: {
      default: 0.55,
      min: 0.1,
      max: 1.0,
      about: 'How much warm afterglow lingers on the horizon behind the steps.',
    },
    turnSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.5,
      about: 'How quickly the warm dusk drains into blue twilight across the play.',
    },
    snowfall: {
      default: 26,
      min: 0,
      max: 60,
      about: 'How many snowflakes drift down across the stairs; 0 for none.',
    },
    snowGlints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'How many glints twinkle on the snow as it turns blue; 0 for none.',
    },
    starCount: {
      default: 10,
      min: 0,
      max: 28,
      about: 'How many first stars emerge in the upper sky; 0 for none.',
    },
  },
  variants: {
    blueHour: {
      about: 'A cold cobalt blue-hour twilight with a bright starry sky and sparser snowfall.',
      colors: ['#2f5ea8', '#0d1738', '#6f9fe6', '#e8f4ff'],
      params: { duskDepth: 1.4, starCount: 24, warmth: 0.25, snowfall: 32 },
    },
    heavySnow: {
      about: 'Thick snow blankets pile high on the steps and drifts while dense snow falls at dusk.',
      colors: ['#8fc8f2', '#3b4670', '#c8e6ff', '#ffffff'],
      params: { snowDepth: 0.48, snowDrift: 1.4, snowfall: 60, snowGlints: 6 },
    },
    emberDusk: {
      about: 'A lingering warm amber afterglow holds over the stair before the blue finally arrives.',
      colors: ['#e08a6a', '#3a2a5c', '#ffc27a', '#fff2d8'],
      params: { warmth: 0.95, duskDepth: 0.55, starCount: 2, snowGlints: 8, turnSpeed: 0.6 },
    },
    moonlit: {
      about: 'A crisp moonlit blue night with bright glints on the snow and only a few slow flakes.',
      colors: ['#9cc9ff', '#1a2a5e', '#d6ecff', '#ffffff'],
      params: { duskDepth: 1.5, snowfall: 8, snowGlints: 26, starCount: 26, warmth: 0.12 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
