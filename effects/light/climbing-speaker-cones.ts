import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { climbingCones, climbingPoolRow } from '../../shapes/climbing-speaker-cones.ts';

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
/** Seconds the clean close takes after stop(). */
const RELEASE = 0.6;
/** Pool speaker proportions, as fractions of the poolSpread parameter. */
const POOL_HH = 0.32;
const POOL_HW = 0.42;
const POOL_FACE = 0.25;
/** Gap between the top of the pool speaker row and the bottom cone of the stack, in units. */
const STACK_GAP = 0.14;

type Params =
  | 'stackCount'
  | 'coneRadius'
  | 'spacing'
  | 'climbs'
  | 'pulseReach'
  | 'bandWidth'
  | 'poolCount'
  | 'poolSpread'
  | 'motes'
  | 'rise';

interface Layout {
  N: number;
  M: number;
  R: number;
  gap: number;
  g: number;
  band: number;
  reach: number;
  bh: number;
  bw: number;
  fr: number;
  /** World y of the bottom cone centre (the origin is the middle of the cone stack). */
  baseY: number;
  topConeY: number;
  /** Square stack quad: centre, half-width and height/width ratio. */
  mid: number;
  halfW: number;
  halfH: number;
  /** Pool row quad: centre, half-width and height/width ratio. */
  poolCy: number;
  poolHalfW: number;
  poolHalfH: number;
  /** Distance from the effect origin to the furthest corner of either quad. */
  extent: number;
}

/** All geometry in effect units, with the origin at the middle of the cone stack and the pool row below it. */
function layout(p: Readonly<Record<Params, number>>): Layout {
  const N = Math.max(3, Math.round(p.stackCount));
  const M = Math.max(3, Math.round(p.poolCount));
  const R = p.coneRadius;
  const gap = p.spacing;
  const band = p.bandWidth;
  const reach = p.pulseReach;
  const g = p.poolSpread;
  const bh = g * POOL_HH;
  const bw = g * POOL_HW;
  const fr = g * POOL_FACE;
  const stackHalf = ((N - 1) * gap) / 2;
  const baseY = -stackHalf;
  const topConeY = stackHalf;
  const coneTop = stackHalf + R;
  const coneBottom = -stackHalf - R;
  const poolTop = coneBottom - STACK_GAP;
  const poolCy = poolTop - bh;
  const ringV = (R * 0.94 + reach) * 0.5;
  // The top accounts for the cone rim, the pulse ring, the climbing glow and the highest a glow mote can rise.
  const moteTop = topConeY + 0.27 + 0.5 * 0.42 * 1.4 * 2.25 + 0.09;
  const top = Math.max(coneTop + 0.08, topConeY + ringV + 0.08, topConeY + R + band * 1.4, moteTop);
  const bottom = Math.min(poolTop - 2 * bh, coneBottom - band * 1.4);
  const rowHalf = ((M - 1) / 2) * g + bw;
  const halfW = Math.max(R * 0.94 + reach + band * 0.4 + 0.03, R + band * 1.4 + 0.03);
  const halfH = (top - bottom) / 2 + 0.03;
  const mid = (top + bottom) / 2;
  const poolHalfW = rowHalf + 0.04;
  const poolHalfH = bh + 0.04;
  const stackExtent = Math.max(halfW, Math.abs(mid) + halfH);
  const poolExtent = Math.max(poolHalfW, Math.abs(poolCy) + poolHalfH);
  return {
    N, M, R, gap, g, band, reach, bh, bw, fr, baseY, topConeY,
    mid, halfW, halfH, poolCy, poolHalfW, poolHalfH,
    extent: Math.max(stackExtent, poolExtent),
  };
}

const defaults = {
  stackCount: 4, coneRadius: 0.64, spacing: 1.12, climbs: 1, pulseReach: 1.15,
  bandWidth: 0.34, poolCount: 5, poolSpread: 0.84, motes: 16, rise: 0.8,
};
const widest = {
  stackCount: 5, coneRadius: 0.78, spacing: 1.3, climbs: 2, pulseReach: 1.4,
  bandWidth: 0.46, poolCount: 7, poolSpread: 1.02, motes: 36, rise: 1.4,
};
const BASE = layout(defaults);
const WIDE = layout(widest);

/** Shared builder for the normal and reduced-motion versions; calm holds the light on one cone. */
function draw(calm: boolean): (fx: Fx<Params>) => void {
  return (fx) => {
    const p = fx.p;
    const L = layout(p);
    const k = Math.sqrt(fx.intensity);
    const climbs = Math.max(1, Math.round(p.climbs));
    // A small seeded head start: every play climbs on its own beat, close to the bottom of the stack.
    const phase = fx.rand.next() * 0.06;
    const power = 0.85 + 0.15 * Math.min(fx.intensity, 2);
    const shut = keys([0, 1], [0.76, 0], [1, 0]);
    const close = { size: shut };

    // Both shaders read every length as a fraction of their quad's half-width.
    const stackParams = {
      count: L.N,
      radius: L.R / L.halfW,
      gap: L.gap / L.halfW,
      base: L.baseY / L.halfW,
      cy: L.mid / L.halfW,
      ratio: L.halfH / L.halfW,
      reach: L.reach / L.halfW,
      band: L.band / L.halfW,
      climbs,
      phase,
      calm: calm ? 1 : 0,
      power,
    };
    const stackSize: [number, number] = [L.halfW * k, L.halfH * k];
    const stackPos: [number, number] = [0, L.mid * k];

    const poolParams = {
      count: L.M,
      gap: L.g / L.poolHalfW,
      bw: L.bw / L.poolHalfW,
      bh: L.bh / L.poolHalfW,
      cy: L.bh / L.poolHalfW,
      ratio: L.poolHalfH / L.poolHalfW,
      face: L.fr / L.poolHalfW,
      climbs,
      phase,
      calm: calm ? 1 : 0,
      power,
    };
    const poolSize: [number, number] = [L.poolHalfW * k, L.poolHalfH * k];
    const poolPos: [number, number] = [0, L.poolCy * k];

    // The row of pool speakers under the stack (objects).
    fx.shape(climbingPoolRow, {
      name: 'pool', pos: poolPos, size: poolSize, dur: PERIOD,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
      p: { ...poolParams, layer: 0 }, close,
    });
    // The stacked speaker cones themselves (objects).
    fx.shape(climbingCones, {
      name: 'cones', pos: stackPos, size: stackSize, dur: PERIOD,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.42,
      p: { ...stackParams, layer: 0 }, close,
    });
    // Light climbing up the stack.
    fx.shape(climbingCones, {
      name: 'climb', pos: stackPos, size: stackSize, dur: PERIOD,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
      p: { ...stackParams, layer: 1 }, close,
    });
    // Pulse rings thrown outward by the lit cone.
    fx.shape(climbingCones, {
      name: 'pulse', pos: stackPos, size: stackSize, dur: PERIOD,
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0.72,
      p: { ...stackParams, layer: 2 }, close,
    });
    // Lamps around the pool speaker cones, lighting in a row.
    fx.shape(climbingPoolRow, {
      name: 'poolLamps', pos: poolPos, size: poolSize, dur: PERIOD,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.92,
      p: { ...poolParams, layer: 1 }, close,
    });
    // Glow motes drifting up off the stack.
    const rate = Math.max(1, Math.round(p.motes * fx.intensity));
    const colH = (L.topConeY - L.baseY + L.R * 2) * k;
    fx.sprites({
      name: 'motes', sprite: 'mote', rate, life: [0.75, 1.5], dur: PERIOD,
      from: { shape: 'box', w: L.R * 1.5 * k, h: colH, at: [0, ((L.baseY + L.topConeY) / 2) * k] },
      dir: Math.PI / 2, spread: 0.9, speed: [0.05, 0.18],
      gravity: -0.42 * p.rise * k, drag: 0.35,
      size: [0.05 * k, 0.095 * k],
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.12, 0.5), glow: 0.85,
      close: { size: shut, alpha: shut },
    });
    fx.sound('hum', { loop: true, volume: calm ? 0.14 : 0.2, pitch: 0.85 });
  };
}

export default defineEffect({
  id: 'light.climbing-speaker-cones',
  title: 'Climbing speaker cones',
  category: 'light',
  use: 'Place a stacked column of speaker cones at a pool side to show a pulse of light climbing them while the pool speakers light up in a row.',
  find: {
    en: ['glow climbing speaker cones', 'light climbing stacked speakers', 'speaker stack pulse light', 'pool speakers lighting in a row', 'audio light climbing cones'],
    zh: ['发光攀爬音箱锥盆', '光沿叠放音箱喇叭向上爬升', '泳池音箱依次亮起', '扬声器锥盆脉冲光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: Math.ceil(BASE.extent * 10) / 10,
  extentMax: Math.ceil(WIDE.extent * 10) / 10,
  kind: 'pathpulse',
  objects: ['cones', 'pool'],
  params: {
    stackCount: { default: defaults.stackCount, min: 3, max: 5, about: 'Number of speaker cones stacked in the column.' },
    coneRadius: { default: defaults.coneRadius, min: 0.48, max: 0.78, about: 'Radius of each stacked speaker cone.' },
    spacing: { default: defaults.spacing, min: 0.94, max: 1.3, about: 'Vertical spacing between the stacked cones.' },
    climbs: { default: defaults.climbs, min: 1, max: 2, about: 'Climbing sweeps of light per loop.' },
    pulseReach: { default: defaults.pulseReach, min: 0.7, max: 1.4, about: 'How far the pulse rings spread outward from each lit cone.' },
    bandWidth: { default: defaults.bandWidth, min: 0.2, max: 0.46, about: 'Thickness of the climbing light band and the pulse rings.' },
    poolCount: { default: defaults.poolCount, min: 3, max: 7, about: 'Number of pool speakers in the row.' },
    poolSpread: { default: defaults.poolSpread, min: 0.62, max: 1.02, about: 'Spacing between neighbouring pool speakers.' },
    motes: { default: defaults.motes, min: 4, max: 36, about: 'Rising glow motes per second around the stack.' },
    rise: { default: defaults.rise, min: 0.3, max: 1.4, about: 'How strongly the glow motes rise.' },
  },
  variants: {
    tallLine: {
      about: 'A tall, narrow column of five cones climbs faster with tight pulses and a short pool row.',
      colors: ['#8fd9ff', '#2b4f9c', '#e9fbff'],
      params: { stackCount: 5, coneRadius: 0.52, spacing: 1.28, climbs: 2, pulseReach: 0.9, bandWidth: 0.28, poolCount: 3, poolSpread: 0.68 },
    },
    wideRow: {
      about: 'A short stack with a wide row of pool speakers lighting across in orange.',
      colors: ['#ff9a3c', '#7a1f4d', '#fff0b8'],
      params: { stackCount: 3, coneRadius: 0.7, spacing: 1.0, climbs: 2, pulseReach: 1.35, poolCount: 7, poolSpread: 1.0 },
    },
    slowBurn: {
      about: 'A slow, heavy pulse with thick glow and a few motes in deep red.',
      colors: ['#ff4d5e', '#5b1024', '#ffd9c2'],
      params: { climbs: 1, pulseReach: 1.4, bandWidth: 0.46, motes: 6, rise: 0.4 },
      speed: 0.74,
    },
    quietGlow: {
      about: 'A clean steady climb with no motes in the air, in cool green.',
      colors: ['#6bffb8', '#125a45', '#effff5'],
      params: { poolCount: 4, poolSpread: 0.9 },
      parts: { motes: { off: true } },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
