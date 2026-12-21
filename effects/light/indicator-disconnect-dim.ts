import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import {
  indicatorHalo,
  indicatorLens,
  indicatorLink,
  indicatorPanel,
} from '../../shapes/indicator-disconnect-dim.ts';

type Params =
  | 'lensSize'
  | 'panelScale'
  | 'haloReach'
  | 'hold'
  | 'dimSpan'
  | 'flicker'
  | 'linkReach'
  | 'breakGap'
  | 'embers'
  | 'glintScale';

// Long enough for the longest hold + dim span, the panel exit and the falling motes to finish.
const DURATION = 1.55;
const LINK_DUR = 0.68;
const GLINT_DUR = 0.22;

/** Stutter envelope in seconds after the drop: two uneven dips as the connection cuts out. */
function stutterAt(t: number, shift: number): number {
  const dips: readonly (readonly [number, number])[] = [
    [0.085, 0.07],
    [0.235, 0.045],
  ];
  let s = 0;
  for (const dip of dips) {
    const q = (t - dip[0] - shift) / dip[1];
    if (q > -1 && q < 1) s = Math.max(s, Math.cos(q * Math.PI * 0.5));
  }
  return s;
}

function make(fx: Fx<Params>): void {
  const { lensSize, panelScale, haloReach, hold, dimSpan, flicker, linkReach, breakGap, embers, glintScale } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const sizeK = 0.9 + 0.1 * k;
  const flat = fx.look.solid > 0;
  const rLens = lensSize * sizeK;
  const play = fx.duration;

  // Seeded variation: where the link ring breaks, where the glint leans, and the stutter's timing.
  const linkTilt = fx.rand.range(-0.32, 0.32);
  const glintTilt = fx.rand.range(-0.3, 0.3);
  const stutterShift = fx.rand.range(-0.018, 0.018);

  /** Brightness of the indicator over the play, 1 while connected and easing to 0 after the drop. */
  const levelAt = (t: number): number => {
    if (t <= hold) return 1;
    const p = (t - hold) / dimSpan;
    if (p >= 1) return 0;
    const base = Math.pow(1 - p, 1.3);
    const stutter = flicker * stutterAt(t - hold, stutterShift);
    return clamp01(base * (1 - 0.68 * stutter));
  };
  const lv = (u: number): number => levelAt(u * play);

  // Panel geometry keeps the lens inside its socket at every combination of the size parameters.
  const panelHalfH = (rLens * 1.55 + 0.05) * panelScale;
  const panelHalfW = panelHalfH * 1.55;
  const socket = Math.min(0.84, Math.max(0.25, (rLens * 1.3) / panelHalfH));
  const exitAt = hold + dimSpan + 0.04;
  const panelOut = (u: number): number => {
    const t = u * play;
    if (t <= exitAt) return 1;
    return 1 - ease.in(clamp01((t - exitAt) / 0.22));
  };

  // ---- 1. Halo of light behind the indicator, shrinking to nothing with the light in flat styles.
  const haloQuad = haloReach * (flat ? 1.1 : 1.35) * sizeK;
  fx.shape(indicatorHalo, {
    name: 'halo',
    pos: [0, 0],
    size: (u) => haloQuad * (flat ? Math.sqrt(lv(u)) : 0.9 + 0.1 * Math.sqrt(lv(u))),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: (u) => (flat ? 1 : lv(u)),
    glow: flat ? 0 : 0.78,
    p: { radius: 0.9, power: 2.1, solid: flat ? 1 : 0 },
  });
  fx.light({
    name: 'halo',
    pos: [0, 0],
    color: 'primary',
    radius: haloQuad * 2.4,
    intensity: (u) => 1.15 * sizeK * lv(u),
  });

  // ---- 2. Indicator panel object ('bezel'): plate, socket and trim; leaves at the end.
  fx.shape(indicatorPanel, {
    name: 'bezel',
    pos: [0, 0],
    size: [(u) => panelHalfW * panelOut(u), (u) => panelHalfH * panelOut(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => (flat ? 1 : panelOut(u)),
    glow: flat ? 0 : 0.18,
    p: { corner: 0.17, socket, rim: 0.07, screw: 0.068 },
  });

  // ---- 3. The LED lens: bright while lit, stuttering and dimming to dark after the drop.
  const lensQuad = rLens * 1.5;
  fx.shape(indicatorLens, {
    name: 'lens',
    pos: [0, 0],
    size: (u) => lensQuad * (flat ? Math.sqrt(lv(u)) : 0.92 + 0.08 * Math.sqrt(lv(u))),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: (u) => (flat ? 1 : Math.pow(lv(u), 0.9)),
    glow: flat ? 0 : 0.82,
    p: { radius: 0.66, level: (u) => lv(u), core: 0.44 },
  });

  // ---- 4. Cross glint on the lit lens at the start.
  const glintQuad = rLens * (1.5 + 1.1 * glintScale);
  fx.shape(burst, {
    name: 'glint',
    pos: [0, 0],
    dur: GLINT_DUR,
    rot: glintTilt,
    size: glintQuad,
    color: 'accent',
    color2: 'core',
    alpha: (u) => (flat ? 1 : 1 - u * u),
    glow: flat ? 0 : 0.85,
    p: {
      radius: (u) => 0.94 * (1 - ease.in(u)),
      spikes: 4,
      sharp: 2.2,
      inner: 0.12,
      jitter: 0.12,
    },
  });

  // ---- 5. Broken link ring: expands from the lens and splits into two arcs as the connection drops.
  const linkQuad = linkReach * 1.15 * sizeK;
  const linkStart = Math.min(0.6, (rLens * 1.5) / linkQuad);
  fx.shape(indicatorLink, {
    name: 'link',
    pos: [0, 0],
    at: hold,
    dur: LINK_DUR,
    size: linkQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: (u) => (flat ? 1 : 1 - u * u),
    glow: flat ? 0 : 0.8,
    p: {
      radius: ramp(linkStart, 0.86, ease.outCubic),
      width: (u) => 0.078 * (1 - ease.in(u)),
      gap: (u) => breakGap * (0.15 + 0.85 * ease.outCubic(u)),
      turn: linkTilt,
    },
  });

  // ---- 6. Dying light motes that drop off the lens as it dims.
  const emberCount = Math.round(embers * fx.intensity);
  if (emberCount > 0) {
    const eMin = Math.max(0.05, rLens * 0.24);
    const eMax = Math.max(0.08, rLens * 0.38);
    fx.sprites({
      name: 'embers',
      sprite: 'mote',
      count: emberCount,
      at: hold,
      emit: dimSpan * 0.55,
      life: [0.34, 0.52],
      from: { shape: 'ring', r: rLens * 1.05 },
      speed: [0.12, 0.42],
      gravity: 3,
      drag: 0.7,
      size: [eMin, eMax],
      sizeOver: keys([0, 0.18], [0.55, 1], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.1], [0.2, 1], [0.72, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.72,
    });
  }

  // Indicator click as the drop cuts the link, then a fading power hiss.
  fx.sound('click', { at: hold, volume: 0.38, pitch: 1.05 });
  fx.sound('zap', { at: hold + 0.03, volume: 0.24, pitch: 0.85 });
  fx.sound('hiss', { at: hold + 0.12, volume: 0.18, pitch: 0.8 });
}

export default defineEffect({
  id: 'light.indicator-disconnect-dim',
  title: 'Indicator disconnect dim',
  category: 'light',
  use: 'Play at a status indicator when its connection drops: the lit lens stutters, its link ring breaks open and the light dims to dark.',
  find: {
    en: [
      'indicator light dimming on disconnect',
      'status light dimming',
      'connection lost light',
      'indicator led dimming out',
      'device status light fade',
      'offline indicator dimming',
      'disconnect status light',
      'link lost indicator',
    ],
    zh: ['断开连接指示灯变暗', '断线指示灯渐暗', '连接丢失状态灯', '状态灯熄灭', '设备指示灯变暗'],
  },
  events: ['enemy.lost', 'ui.error'],
  timing: 'once',
  duration: DURATION,
  extent: 1,
  extentMax: 1.45,
  elemental: false,
  kind: 'glow',
  objects: ['bezel'],
  params: {
    lensSize: {
      default: 0.21,
      min: 0.15,
      max: 0.26,
      about: 'Radius of the glowing indicator lens in units.',
    },
    panelScale: {
      default: 1,
      min: 0.72,
      max: 1.4,
      about: 'Scale of the indicator panel and bezel around the lens.',
    },
    haloReach: {
      default: 0.55,
      min: 0.35,
      max: 0.85,
      about: 'How far the light halo spreads around the lit lens in units.',
    },
    hold: {
      default: 0.32,
      min: 0.2,
      max: 0.42,
      about: 'Seconds the indicator stays brightly lit before the connection drops.',
    },
    dimSpan: {
      default: 0.66,
      min: 0.45,
      max: 0.8,
      about: 'Seconds the light takes to fade from full brightness to dark after the drop.',
    },
    flicker: {
      default: 0.6,
      min: 0,
      max: 1,
      about: 'Strength of the uneven stutter dips during the drop; 0 for a smooth dim.',
    },
    linkReach: {
      default: 0.82,
      min: 0.6,
      max: 1.25,
      about: 'How far the broken link ring spreads outward from the lens in units.',
    },
    breakGap: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'How wide the gaps in the broken link ring open; 0 for a closed ring.',
    },
    embers: {
      default: 8,
      min: 0,
      max: 18,
      about: 'Dying light motes that drop from the lens as it dims; 0 for none.',
    },
    glintScale: {
      default: 0.65,
      min: 0.3,
      max: 1.2,
      about: 'Size of the cross-glint on the lit lens at the start.',
    },
  },
  variants: {
    signalDrop: {
      about: 'A fast amber drop that stutters hard as the link cuts out.',
      colors: ['#ffb347', '#7a4a24', '#ffe1a3', '#fff7e3'],
      params: { hold: 0.24, dimSpan: 0.52, flicker: 1, breakGap: 0.8 },
      parts: { halo: { brightness: 1.1 }, glint: { size: 1.25 } },
    },
    slowFade: {
      about: 'A slow, almost steady cyan fade that lingers like a dying beacon.',
      colors: ['#5fd8ff', '#1e4d70', '#a9f0ff', '#f0fdff'],
      speed: 0.8,
      params: { hold: 0.42, dimSpan: 0.8, flicker: 0.1, linkReach: 1.1 },
      parts: { bezel: { opacity: 0.8 } },
    },
    mini: {
      about: 'A small, quick status pip for a tiny panel.',
      scale: 0.6,
      params: { lensSize: 0.16, panelScale: 0.72, haloReach: 0.4, linkReach: 0.65, glintScale: 0.35, embers: 3 },
    },
    bare: {
      about: 'The bare light with no panel, for dropping onto your own device.',
      params: { lensSize: 0.24, haloReach: 0.78, linkReach: 1.1 },
      parts: { bezel: { off: true } },
    },
  },
  build(fx) {
    make(fx);
  },
});
