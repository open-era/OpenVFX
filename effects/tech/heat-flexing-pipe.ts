import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flexPipe, heatRipple } from '../../shapes/heat-flexing-pipe.ts';

type Param = 'span' | 'bore' | 'sag' | 'heat' | 'surge' | 'hotWidth' | 'haze' | 'embers' | 'steam';

const DURATION = 2;
const RELEASE = 0.8;
const UP = Math.PI / 2;

/** Shared builder for both normal and reduced-motion plays. */
function buildPipe(fx: Fx<Param>, calm: boolean): void {
  const { span, bore, sag, heat, surge, hotWidth, haze, embers, steam } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;

  // One heat wave per period: the heated middle softens and droops, then eases back as the heat recedes.
  // Periodic in u, so a held or looping play repeats seamlessly. With reduced motion the swell is stilled.
  const surgeAt = calm ? surge * 0.35 : surge;
  const wave = (u: number, lag: number): number => 0.5 - 0.5 * Math.cos(TAU * (u - lag));
  const heatAt = (u: number): number => (1 - surgeAt) + surgeAt * wave(u, 0.05);
  const sagAt = (u: number): number => (1 - surgeAt) + surgeAt * wave(u, 0.10);

  const halfSpan = span * k; // world half-length of the pipe
  const S = halfSpan / 0.88; // quad half-size so the barrel ends at +-span
  const boreW = bore * k;
  const hotHalfW = hotWidth * halfSpan; // world half-width of the hot zone
  const sagW = sag * k;

  const bowUv = (u: number): number => sagW * sagAt(u) / S;
  const radUv = boreW / S;
  const spreadUv = hotWidth * 1.76;

  // ---- The pipe: a brushed steel barrel with clamped collars, then the incandescent band over the hot stretch.
  const pipeClose = {
    size: keys([0, 1], [0.66, 1], [0.93, 0], [1, 0]),
    p: { bow: (r: number) => 1 - 0.85 * ease.smooth(clamp01(r)), heat: (r: number) => 1 - 0.92 * clamp01(r) },
  };
  const pipeCommon = {
    name: 'pipe', dur: DURATION, size: S, close: pipeClose,
    p: {
      bow: bowUv, radius: radUv, spread: spreadUv,
      heat: (u: number) => heat * heatAt(u), sheen: 1, collar: 1,
    },
  };
  fx.shape(flexPipe, {
    ...pipeCommon, color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...pipeCommon.p, pass: 0 },
  });
  fx.shape(flexPipe, {
    ...pipeCommon, color: 'core', color2: 'secondary', color3: 'primary', glow: 0.72,
    p: { ...pipeCommon.p, pass: 1 },
  });

  // ---- Soft halo of heat around the hot zone (soft themes only; flat themes keep crisp shapes).
  if (soft) {
    const glowW = hotHalfW * 1.45 + boreW * 1.2 + 0.32 * k;
    const glowH = boreW * 3.4 + 0.9 * k;
    fx.shape(glow, {
      name: 'heatGlow', dur: DURATION, pos: [0, -sagW * 0.6],
      size: [
        (u: number) => glowW * (0.8 + 0.3 * heatAt(u) * clamp01(heat)),
        (u: number) => glowH * (0.78 + 0.32 * heatAt(u)),
      ],
      color: 'secondary', color2: 'core', glow: 0.7,
      alpha: (u: number) => clamp01(heat) * (0.35 + 0.5 * heatAt(u)),
      close: { size: (r: number) => 1 - r, alpha: (r: number) => 1 - r },
      p: { radius: 0.84, power: 2.2 },
    });
  }

  // ---- Rising heat waves above the hot stretch of the pipe.
  const hazeSize = 1.5 * k;
  const hazeLanes = Math.max(3, Math.min(6, Math.round(3 + 2 * haze)));
  fx.shape(heatRipple, {
    name: 'heatHaze', dur: DURATION, size: hazeSize,
    color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.35 : 0,
    close: { size: keys([0, 1], [0.64, 1], [0.92, 0], [1, 0]), p: { rise: (r: number) => 1 - 0.85 * clamp01(r) } },
    p: {
      phase: fx.rand.range(0, TAU), lanes: hazeLanes,
      reach: Math.min(0.92, Math.max(0.14, 0.42 * hotWidth * span * k)),
      rise: Math.min(0.95, Math.max(0.12, 0.30 + 0.42 * haze)),
      width: 0.05 * (0.75 + 0.25 * haze),
      sway: 0.06 + 0.025 * haze,
    },
  });

  // ---- Embers lifting off the hot steel, buoyant under real negative gravity.
  const emberRate = embers * n * 1.9;
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers', sprite: 'mote', rate: emberRate, life: [0.4, 0.5],
      from: { shape: 'box', w: hotHalfW * 1.6, h: boreW * 0.5, at: [0, -sagW * 0.78 + boreW * 0.55] },
      dir: UP, spread: 1.05, speed: [0.45 * k, 1.2 * k],
      gravity: -2.1, drag: 0.7, wobble: { amp: 0.12 * k, freq: 3.1 },
      size: [0.055 * k, 0.115 * k], sizeOver: fall(0.4),
      alphaOver: fade(0.06, 0.55), color: ['core', 'primary', 'secondary'], glow: 0.9,
      close: { size: (r: number) => 1 - r * r },
    });
  }

  // ---- Steam wisps curling up off the pipe.
  const steamRate = steam * n * 1.15;
  if (steamRate > 0) {
    fx.sprites({
      name: 'steam', sprite: 'puff', rate: steamRate, life: [0.5, 1.0],
      from: { shape: 'box', w: hotHalfW * 1.5, h: boreW * 0.4, at: [0, -sagW * 0.76 + boreW * 0.85] },
      dir: UP, spread: 0.85, speed: [0.2 * k, 0.62 * k],
      gravity: -0.95, drag: 0.5, wobble: { amp: 0.12 * k, freq: 1.9 },
      size: [0.055 * k, 0.105 * k], sizeOver: ramp(0.75, 1.55, ease.out),
      alphaOver: fade(0.12, 0.42), color: ['secondary', 'primary', 'core'], glow: 0,
      close: { size: (r: number) => 1 - r * r },
    });
  }

  // ---- Warm glow light on nearby surfaces and a slow searing hiss while the metal carries the heat.
  fx.light({
    name: 'heatGlow', dur: DURATION, pos: [0, -sagW * 0.55],
    color: 'secondary', radius: (hotHalfW + boreW + 1.1) * k,
    intensity: (u: number) => clamp01(heat) * heatAt(u) * 1.15,
    close: { alpha: (r: number) => 1 - r },
  });
  fx.sound('hiss', { loop: true, volume: 0.24, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.heat-flexing-pipe',
  title: 'Heat flexing pipe',
  category: 'tech',
  use: 'Place on a metal pipe or conduit that softens, glows and sags in the middle while the heat holds it.',
  find: {
    en: ['metal pipe flexing from heat', 'heat bent pipe', 'sagging hot pipe', 'glowing overheated pipe',
      'hot metal conduit bend', 'softened steel pipe droop', 'superheated pipe flex', 'heat warped pipe'],
    zh: ['高温弯曲的金属管', '金属管受热变形', '烧红软化的管道', '热胀弯管', '发热下垂的钢管', '高温管道'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  extent: 2.35,
  extentMax: 3.2,
  kind: 'deform',
  objects: ['pipe'],
  params: {
    span: { default: 2.2, min: 1.5, max: 2.9, about: 'Half-length of the pipe from the middle to each clamped end, in units.' },
    bore: { default: 0.28, min: 0.17, max: 0.4, about: 'Radius of the metal pipe barrel, in units.' },
    sag: { default: 0.44, min: 0.12, max: 0.78, about: 'How far the middle droops when the heat is at its strongest, in units.' },
    heat: { default: 0.95, min: 0.35, max: 1.4, about: 'Brightness of the incandescent hot band and its glow.' },
    surge: { default: 0.6, min: 0, max: 1, about: 'How much the heat and sag swell and relax each cycle; 0 holds a steady heat.' },
    hotWidth: { default: 0.34, min: 0.2, max: 0.56, about: 'Share of the pipe length that runs red hot around the middle.' },
    haze: { default: 1, min: 0.35, max: 1.6, about: 'Height and brightness of the rising heat waves above the pipe.' },
    embers: { default: 14, min: 4, max: 32, about: 'Rate of glowing embers lifting off the hot steel.' },
    steam: { default: 8, min: 3, max: 18, about: 'Rate of steam puffs curling up from the pipe.' },
  },
  variants: {
    furnace: {
      about: 'A white-hot furnace pipe droops deeply with a broad hot zone, dense embers and heavy steam.',
      colors: ['#ff9d3c', '#7a2410', '#ffd76a', '#fff7e0'],
      speed: 0.85,
      params: { heat: 1.4, sag: 0.72, surge: 0.85, hotWidth: 0.5, embers: 26, steam: 14, haze: 1.4 },
    },
    gentle: {
      about: 'A cool grey steel line only warms in a small patch and barely bends, with a little rising haze.',
      colors: ['#c9d3dd', '#5a6b7d', '#ffb347', '#fff1d6'],
      speed: 1.1,
      params: { sag: 0.2, heat: 0.55, hotWidth: 0.22, surge: 0.35, embers: 6, steam: 4, haze: 0.6 },
    },
    wide: {
      about: 'A long, thick industrial main sags with a broad hot zone and a tall curtain of heat waves.',
      params: { span: 2.8, bore: 0.39, sag: 0.6, hotWidth: 0.54, haze: 1.55, embers: 22, steam: 16 },
    },
    rapid: {
      about: 'A fast, hard heat surge snaps the red-hot pipe between straight and deeply bowed with each pulse.',
      colors: ['#ff6b3d', '#7a1f1f', '#ffd27a', '#fff1d6'],
      speed: 1.6,
      params: { surge: 1, heat: 1.1, embers: 18, steam: 10 },
    },
  },
  build(fx) {
    buildPipe(fx, false);
  },
  reduced(fx) {
    buildPipe(fx, true);
  },
});
