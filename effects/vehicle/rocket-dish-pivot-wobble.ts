import { TAU, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { dishGlint, dishPlate, rocketHull } from '../../shapes/rocket-dish-pivot.ts';

type Params = 'plates' | 'pivotAngle' | 'plateSize' | 'swingTime' | 'wobble' | 'wobbleFreq' | 'damping' | 'sparks';

const D = 2.4;
const HX = 0.33;
const STOWED = -Math.PI / 2;
/** Quad half-size in world units per unit of plateSize. */
const DISH_BASE = 2.0;
/** Distance of the feed knob centre from the hinge, in the shape's uv. */
const FEED_R = 0.875;

/** Hinge slots on the hull: side (+1 right, -1 left) and height in world units, per plate count. */
function slotsFor(count: number): readonly (readonly [number, number])[] {
  if (count <= 1) return [[1, 0.28]];
  if (count === 2) return [[1, 0.26], [-1, 0.26]];
  if (count === 3) return [[1, 0.52], [-1, 0.52], [1, -0.32]];
  return [[1, 0.52], [-1, 0.52], [1, -0.32], [-1, -0.32]];
}

/** One builder for both versions: `calm` keeps the swing and the latch but damps the wobble to a calm settle. */
function buildRocket(fx: Fx<Params>, calm: boolean): void {
  const { plates, pivotAngle, plateSize, swingTime, wobble, wobbleFreq, damping, sparks } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.min(4, Math.round(plates)));
  const slots = slotsFor(count);
  const S = plateSize * DISH_BASE;
  const ringBase = plateSize * 0.44;

  // Pop in quickly and collapse to nothing before the end, so every theme ends on an empty frame.
  const grow = (t: number): number => {
    const inn = ease.outCubic(clamp01(t / 0.16));
    const out = 1 - ease.inCubic(clamp01((t - (D - 0.40)) / 0.32));
    return Math.max(0, Math.min(inn, out));
  };

  // 1. Rocket hull.
  fx.shape(rocketHull, {
    name: 'rocket', dur: D, loop: false,
    pos: [0, 0],
    size: (u) => 1.12 * grow(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0.04,
  });

  for (let i = 0; i < count; i += 1) {
    const slot = slots[i] as readonly [number, number];
    const side = slot[0];
    const hy = slot[1];
    const t0 = 0.10 + 0.16 * i;
    const tW = t0 + swingTime * 0.55;
    const tLock = t0 + swingTime;
    const w = TAU * wobbleFreq * (1 + fx.rand.range(-0.05, 0.05));
    const wobAmp = wobble * (calm ? 0.16 : 1) * (1 + fx.rand.range(-0.08, 0.08));
    const damp = damping * (calm ? 1.5 : 1);
    const phase = fx.rand.range(-0.35, 0.35);

    // Pivot from folded against the hull (straight down) up and out, then a damped spring wobble.
    const angleAt = (t: number): number => {
      const q = clamp01((t - t0) / swingTime);
      const sw = ease.outCubic(q);
      const base = STOWED + (pivotAngle - STOWED) * sw;
      if (t <= tW) return base;
      const dt = t - tW;
      const env = clamp01(dt / 0.07) * Math.exp(-damp * dt);
      return base + wobAmp * env * Math.sin(w * dt + phase) * sw;
    };

    const hingeAt = (t: number): readonly [number, number] => {
      const g = grow(t);
      return [side * HX * g, hy * g];
    };
    const feedAt = (t: number): readonly [number, number] => {
      const a = angleAt(t);
      const g = grow(t);
      const d = FEED_R * S * g;
      return [side * (HX * g + Math.cos(a) * d), hy * g + Math.sin(a) * d];
    };

    // 2. Hinged dish plate.
    fx.shape(dishPlate, {
      name: 'dishes', dur: D, loop: false,
      pos: (u) => hingeAt(u * D),
      size: (u) => S * grow(u * D),
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.16 : 0.04,
      p: { angle: (u) => angleAt(u * D), side },
    });

    // 3. Latch ring and hinge sparks when the plate arrives at its deployed angle.
    fx.shape(ring, {
      name: 'latchRing', at: tLock, dur: 0.30, loop: false,
      pos: hingeAt(tLock),
      size: (u) => ringBase * Math.min(ease.outCubic(clamp01(u / 0.18)), 1 - ease.inCubic(clamp01((u - 0.58) / 0.42))),
      color: 'core', color2: 'accent',
      alpha: soft ? keys([0, 0.08], [0.08, 1], [0.55, 0.8], [1, 0]) : 1,
      glow: soft ? 0.7 : 0.05,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.16, 0.025, ease.outCubic), bloom: 0.85 },
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: tLock,
      count: Math.max(1, Math.round(sparks * fx.intensity)),
      life: [0.18, 0.30],
      from: { shape: 'disc', r: 0.06, at: hingeAt(tLock) },
      speed: [1.4 * k, 3.2 * k],
      gravity: 4.5, drag: 2.2,
      size: [0.05, 0.09], aspect: [1.6, 2.8],
      sizeOver: keys([0, 0.35], [0.35, 1], [1, 0]),
      alphaOver: fade(0.05, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.8 : 0.05,
    });

    // 4. Sparkle glints on the feed: one as the plate locks, then one on its first wobble peak.
    const glintDur = 0.28;
    const addGlint = (tg: number, amount: number): void => {
      const base = 0.36 * (0.6 + 0.4 * plateSize / 0.62) * amount;
      fx.shape(dishGlint, {
        name: 'glints', at: tg, dur: glintDur, loop: false,
        pos: (u) => feedAt(tg + u * glintDur),
        rot: fx.rand.range(-0.3, 0.3),
        size: (u) => base * Math.min(ease.outCubic(clamp01(u / 0.16)), 1 - ease.inCubic(clamp01((u - 0.52) / 0.48))),
        color: 'core', color2: 'accent', color3: 'primary',
        alpha: soft ? keys([0, 0.08], [0.08, 1], [0.5, 0.7], [1, 0]) : 1,
        glow: soft ? 0.75 : 0.05,
        p: { rays: ramp(0.55, 0.96, ease.outCubic), core: ramp(0.26, 0.14, ease.outCubic) },
      });
    };
    addGlint(tLock, 1);
    if (!calm) {
      let peakDone = false;
      for (let n = 0; n < 6; n += 1) {
        const tg = tW + (Math.PI / 2 + n * Math.PI - phase) / w;
        const env = Math.exp(-damp * (tg - tW));
        if (!peakDone && tg > tLock + 0.04 && tg <= D - 0.65 && env >= 0.4) {
          addGlint(tg, 0.55 + 0.45 * env);
          peakDone = true;
        }
      }
    }

    // 5. Mechanical sound: swing sweep, then a latch click.
    fx.sound('click', { at: tLock, volume: 0.42, pitch: 1.05 + 0.07 * i });
    fx.sound('pop', { at: tLock, volume: 0.22, pitch: 0.85 });
  }

  fx.sound('sweep', { at: 0.08, volume: 0.28, pitch: 1.15 });
}

export default defineEffect({
  id: 'vehicle.rocket-dish-pivot-wobble',
  title: 'Rocket dish plates pivot and wobble',
  category: 'vehicle',
  use: 'Play on a rocket when its hinged dish plates swing out into position and wobble to a stop.',
  find: {
    en: ['rocket dish plate pivots then wobbles', 'hinged dish plate swings into position', 'rocket side dish panel deploys', 'antenna plate pivot settle', 'rocket dish flap oscillates'],
    zh: ['火箭碟形板旋转展开后晃动', '铰接碟形板摆动并振荡', '火箭侧翼碟形天线展开', '旋转到位后晃动'],
  },
  events: ['ui.ready', 'spawn', 'charge.release'],
  timing: 'once',
  duration: D,
  extent: 1.5,
  extentMax: 1.95,
  kind: 'jolt',
  objects: ['rocket', 'dishes'],
  params: {
    plates: { default: 2, min: 1, max: 4, about: 'Number of hinged dish plates mounted on the rocket, rounded to a whole number.' },
    pivotAngle: { default: 0.38, min: 0.12, max: 0.65, about: 'Deployed angle of each dish arm above horizontal, in radians.' },
    plateSize: { default: 0.62, min: 0.38, max: 0.78, about: 'Size of the dish plates and how far they reach from the hull.' },
    swingTime: { default: 0.50, min: 0.25, max: 0.75, about: 'Seconds each plate takes to swing from folded to deployed.' },
    wobble: { default: 0.44, min: 0.18, max: 0.66, about: 'Swing amplitude of the settling wobble in radians.' },
    wobbleFreq: { default: 1.5, min: 0.8, max: 3.2, about: 'Wobbles per second as the plates settle.' },
    damping: { default: 0.9, min: 0.4, max: 4.0, about: 'How quickly the wobble dies away.' },
    sparks: { default: 10, min: 3, max: 18, about: 'Sparks thrown from each hinge when its plate locks.' },
  },
  variants: {
    quickSnap: {
      about: 'A brisk deployment that snaps into place with stiff, quickly damped plates.',
      speed: 1.15,
      params: { swingTime: 0.28, wobble: 0.20, wobbleFreq: 2.4, damping: 3.5, sparks: 18 },
    },
    heavyDishes: {
      about: 'Oversized slow dishes that swing out heavily and wobble for a long time.',
      colors: ['#ffb347', '#6b3410', '#ffe4ad'],
      speed: 0.85,
      params: { plates: 3, plateSize: 0.74, pivotAngle: 0.56, swingTime: 0.68, wobble: 0.58, wobbleFreq: 1.2, damping: 0.5 },
    },
    flutter: {
      about: 'Four small dishes chattering quickly with a light, springy wobble.',
      colors: ['#45d7ff', '#12346f', '#e6f9ff'],
      speed: 1.1,
      params: { plates: 4, plateSize: 0.42, pivotAngle: 0.34, swingTime: 0.30, wobble: 0.42, wobbleFreq: 3.0, damping: 1.5 },
    },
  },
  build(fx) {
    buildRocket(fx, false);
  },
  reduced(fx) {
    buildRocket(fx, true);
  },
});
