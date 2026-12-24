import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { candleWick } from '../../shapes/fire-candle-smoke-cut-break.ts';

type Params =
  | 'flameHeight'
  | 'emberGlow'
  | 'candleSize'
  | 'cutSpan'
  | 'smokeCurl'
  | 'ashRadius'
  | 'sparks'
  | 'smokePuffs';

const DURATION = 1.15;
const ROOM = 1.18;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flameH = fx.p.flameHeight;
  const emberAmt = fx.p.emberGlow;
  const candleR = fx.p.candleSize;
  const cutSpan = fx.p.cutSpan;
  const curlAmt = (calm ? 0.45 : 1) * fx.p.smokeCurl;
  const ashR = fx.p.ashRadius;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const candlePos: Vec2 = [0, -0.06];
  const wickTip: Vec2 = [0, candlePos[1] + 0.15 * candleR];
  const cutY = candlePos[1] + 0.38 * candleR;
  const groundPos: Vec2 = [0, candlePos[1] - 0.58 * candleR];

  // ---- 1. Ground Snuff-Ash Ring expanding around the bone candlestick dish ----
  if (flat) {
    fx.shape(solidRing, {
      name: 'snuffRing',
      at: 0.26,
      dur: 0.52,
      space: 'ground',
      pos: groundPos,
      size: ashR * 1.04,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.9, ease.outCubic),
        width: (u) => {
          if (u > 0.78) return 0;
          const w = 0.145 * Math.max(0.85, Math.sqrt(chunk)) * (1 - 0.62 * ease.out(u / 0.78));
          return w < 0.048 ? 0 : w;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'snuffRing',
      at: 0.26,
      dur: 0.58,
      space: 'ground',
      pos: groundPos,
      size: ashR * ROOM,
      color: 'accent',
      color2: 'primary',
      glow: 0.78,
      alpha: keys([0, 0], [0.14, 0.78], [0.62, 0.46], [0.95, 0]),
      p: {
        radius: ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.7,
      },
    });
  }

  // ---- 2. Tall Tallow Candle in Bone Dish: steady flame pinches down to a glowing ember bead ----
  const candleDur = 1.04;
  fx.shape(candleWick, {
    name: 'candle',
    at: 0,
    dur: candleDur,
    pos: candlePos,
    size: candleR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    alpha: flat ? (u) => (u > 0.94 ? 0 : 1) : keys([0, 0], [0.09, 0.98], [0.76, 0.92], [0.97, 0]),
    p: {
      flame: (u) => {
        if (u < 0.26) return flameH * (0.94 + 0.08 * Math.sin(u * 26 + phase * 6.283));
        if (u < 0.39) {
          const t = (u - 0.26) / 0.13;
          return flameH * (1 - ease.inCubic(t));
        }
        return 0;
      },
      ember: (u) => {
        if (u < 0.28) return 0;
        if (u < 0.42) return emberAmt * ease.outCubic((u - 0.28) / 0.14);
        if (u < 0.84) {
          const t = (u - 0.42) / 0.42;
          return emberAmt * (1 - ease.in(t)) * (0.9 + 0.1 * Math.sin(t * 14));
        }
        return 0;
      },
      scale: (u) => {
        if (u < 0.12) return 0.35 + 0.65 * ease.outBack(u / 0.12);
        if (u > 0.72) {
          const s = 1 - ease.in(Math.min(1, (u - 0.72) / 0.22));
          return flat && s < 0.24 ? 0 : Math.max(0, s);
        }
        return 1;
      },
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Curse-Breaking Severing Slash slicing cleanly across the wick & smoke column ----
  const slashW = (pix ? 0.165 : 0.135) * Math.max(0.85, Math.sqrt(chunk));
  const slashPath = (s: number): Vec2 => {
    const t = s * 2 - 1; // -1..+1
    const x = t * cutSpan * 0.92;
    const y = cutY + t * 0.15 * candleR + (1 - t * t) * 0.07 * candleR;
    return [x, y];
  };
  fx.ribbon({
    name: 'cutSlash',
    at: 0.24,
    dur: 0.31,
    path: slashPath,
    head: ramp(0.05, 1, ease.outCubic),
    tail: (u) => (u < 0.2 ? 0 : ease.inCubic((u - 0.2) / 0.72)),
    width: flat
      ? (u) => (u > 0.82 ? 0 : slashW * (1 - 0.7 * ease.in(u / 0.82)))
      : keys([0, slashW * 1.1], [0.35, slashW], [0.92, 0]),
    taper: (s) => Math.sin(Math.PI * s) ** 0.5,
    color: ['accent', 'primary', 'secondary'],
    alpha: flat ? (u) => (u > 0.82 ? 0 : 1) : keys([0, 0.95], [0.48, 0.8], [0.92, 0]),
    glow: soft ? 0.9 : 0,
    segments: 18,
  });

  // ---- 4. Severed Thread of Rising Smoke curling upward from the snuffed wick ----
  const smokeW = (pix ? 0.125 : 0.098) * Math.max(0.85, Math.sqrt(chunk));
  const addSmoke = (at: number, dur: number, y0: number, h: number, xShift: number, bend: number): void => {
    const path = (s: number): Vec2 => {
      const sway = Math.sin(s * Math.PI * 2.2 + phase * 4) * 0.18 * curlAmt * candleR * Math.pow(s, 0.7);
      return [xShift + bend * s * s * candleR + sway, y0 + s * h];
    };
    fx.ribbon({
      name: 'smokeThread',
      at,
      dur,
      path,
      head: ramp(0.06, 1, ease.outCubic),
      tail: (u) => (u < 0.26 ? 0 : ease.in((u - 0.26) / 0.68)),
      width: flat
        ? (u) => (u > 0.84 ? 0 : smokeW * (1 - 0.68 * ease.in(u / 0.84)))
        : keys([0, smokeW * 0.9], [0.35, smokeW * 1.15], [0.92, 0]),
      taper: (s) => Math.sin(Math.PI * s) ** 0.55,
      color: ['secondary', 'accent', 'primary'],
      alpha: flat ? (u) => (u > 0.84 ? 0 : 1) : keys([0, 0.85], [0.55, 0.65], [0.92, 0]),
      glow: soft ? 0.35 : 0,
      segments: 20,
    });
  };
  // Lower rising thread from the glowing ember bead up to the severing line.
  addSmoke(0.32, 0.66, wickTip[1] + 0.03, 0.32 * candleR * (0.7 + 0.3 * curlAmt), 0, -0.08 * curlAmt);
  // Upper severed smoke thread drifting cleanly apart above the cut line.
  if (!calm) {
    addSmoke(0.35, 0.64, cutY + 0.18 * candleR, 0.52 * candleR * (0.65 + 0.35 * curlAmt), 0.14 * candleR, 0.22 * curlAmt);
  }

  // ---- 5. Cool Dawn Curse-Break Sparks scattering from the severed wick under real gravity ----
  const sparkCount = Math.round(fx.p.sparks * k);
  const sparkPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary'];
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.15, 1], [0.74, 0.8], [0.9, 0])
    : flat
      ? keys([0, 0.4], [0.15, 1], [0.74, 0.65], [0.88, 0])
      : bump(0.18);

  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks',
      at: 0.29,
      sprite: 'spark',
      count: sparkCount,
      emit: 0.12,
      life: [0.32, 0.56],
      from: { shape: 'line', from: [-cutSpan * 0.44, cutY - 0.06], to: [cutSpan * 0.44, cutY + 0.08] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.35,
      speed: [0.8, 1.9],
      gravity: 1.55,
      drag: 1.45,
      wobble: { amp: calm ? 0.01 : 0.08, freq: 2.0 },
      size: [0.085, 0.155],
      sizeOver: sparkSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.06, 0.38),
      color: sparkPaint,
      glow: 0.95,
    });
  }

  // ---- 6. Rising Buoyant Smoke Puffs curling upward from the cooling ember ----
  // Real negative gravity (-1.55) so buoyant warm smoke rises naturally and responds to Styling.gravity & wind.
  const puffCount = Math.round(fx.p.smokePuffs * k);
  const puffPaint: readonly Role[] = ['secondary', 'accent', 'primary'];
  const puffSizeOver = pix
    ? keys([0, 0.4], [0.22, 1], [0.74, 0.85], [0.9, 0])
    : flat
      ? keys([0, 0.35], [0.22, 1], [0.74, 0.7], [0.88, 0])
      : keys([0, 0.3], [0.35, 1], [0.85, 1.15], [1, 0]);

  if (puffCount > 0) {
    fx.sprites({
      name: 'smokePuffs',
      at: 0.33,
      sprite: 'puff',
      count: puffCount,
      emit: 0.2,
      life: [0.34, 0.52],
      from: { shape: 'disc', r: 0.2 * candleR, at: [0.04 * candleR, cutY + 0.06] },
      dir: Math.PI * 0.5,
      spread: 0.7,
      speed: [0.28, 0.7],
      gravity: -1.6,
      drag: 1.55,
      wobble: { amp: calm ? 0.01 : 0.12 * curlAmt, freq: 1.5 },
      size: flat ? [0.075, 0.135] : [0.095, 0.175],
      sizeOver: puffSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
      color: puffPaint,
      glow: 0.22,
    });
  }

  // ---- 7. Warm Candlelight dimming into Cool Snuff Afterglow ----
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.98,
    pos: wickTip,
    color: 'primary',
    intensity: keys([0, 0], [0.1, 1.05 * flameH], [0.28, 1.0 * flameH], [0.34, 1.35], [0.48, 0.55 * emberAmt], [0.95, 0]),
    radius: candleR * 2.5,
  });

  // Crisp snuff-cut zoom accent and blade-sever + ember-hiss sounds.
  fx.feel({ at: 0.31, zoom: 0.024 });
  fx.sound('slash', { at: 0.28, volume: 0.65, pitch: 1.18 });
  fx.sound('whoosh', { at: 0.34, volume: 0.5, pitch: 0.85 });
  fx.sound('sparkle', { at: 0.38, volume: 0.42, pitch: 1.25 });
}

export default defineEffect({
  id: 'fire.candle-smoke-cut-break',
  title: 'Candle Smoke Cut Break',
  category: 'fire',
  kind: 'flame',
  objects: ['candle'],
  source: 'candle-smoke-cut-break/marrowlamp-wick-dims',
  use: 'A tall tallow candle in a bone dish burns brightly until a swift slash snuffs the flame down to a glowing ember bead, severing a curling thread of smoke and scattering dawn sparks as a curse breaks.',
  find: {
    en: [
      'candle snuff', 'curse break', 'smoke cut', 'wick ember', 'dispel curse',
      'tallow candle', 'sever smoke', 'flame wink out', 'cleanse hex', 'marrowlamp',
    ],
    zh: ['烛火熄灭', '破咒', '斩断烟丝', '烛芯余烬', '驱散诅咒', '蜡烛熄灭', '破除减益'],
  },
  events: ['debuff.clear', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0, 0.1],
  extentMax: 4.1,
  elemental: true,
  params: {
    flameHeight: {
      default: 1, min: 0.45, max: 1.8,
      about: 'Height and prominence of the tallow candle flame before it is pinched out.',
    },
    emberGlow: {
      default: 1, min: 0.35, max: 1.85,
      about: 'Size and lingering glow of the charred wick ember bead after the flame winks out.',
    },
    candleSize: {
      default: 1.55, min: 0.9, max: 2.05,
      about: 'Overall scale of the tallow taper candle and bone chamberstick dish, in units.',
    },
    cutSpan: {
      default: 1.45, min: 0.75, max: 2.05,
      about: 'Horizontal sweep reach of the curse-breaking slash that severs the smoke thread, in units.',
    },
    smokeCurl: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Sinuous curl amplitude and rise height of the severed smoke thread ribbons.',
    },
    ashRadius: {
      default: 1.15, min: 0.6, max: 1.85,
      about: 'Reach of the ground snuff-ash ring expanding around the candlestick dish, in units.',
    },
    sparks: {
      default: 16, min: 0, max: 38,
      about: 'Scattered dawn sparks bursting from the severed wick and falling under gravity; 0 for none.',
    },
    smokePuffs: {
      default: 12, min: 0, max: 28,
      about: 'Buoyant rising smoke puffs curling upward after the flame winks out; 0 for none.',
    },
  },
  variants: {
    marrowDawn: {
      about: 'Classic curse-breaking marrowlamp: pale bone wax, blue-gold flame winking down to an amber bead with silver-dawn sparks.',
      colors: ['#f5b841', '#c7d2e8', '#7ce8ff'],
      params: { flameHeight: 1.2, emberGlow: 1.35, sparks: 22 },
    },
    chapelTaper: {
      about: 'Tall cathedral beeswax taper: high golden flame, sweeping severing slash, and tall billowing smoke curls.',
      colors: ['#ff9e2c', '#f2e0b6', '#fff2a6'],
      params: { candleSize: 1.65, flameHeight: 1.6, cutSpan: 1.75, smokeCurl: 1.5, smokePuffs: 22 },
    },
    quietSnuff: {
      about: 'Hushed cellar taper pinched silently out: compact candle, low flame, lingering ember bead, and no ground ash ring.',
      colors: ['#d96b43', '#8c8696', '#ffb48a'],
      speed: 0.82,
      params: { candleSize: 0.95, flameHeight: 0.65, emberGlow: 1.5, sparks: 4 },
      parts: { snuffRing: { off: true } },
    },
    hexSever: {
      about: 'Violent arcane curse-break: wide violet blade slash snapping a thick coiling smoke thread with heavy dawn sparks.',
      colors: ['#b54cff', '#d8c4ff', '#6ef7ff'],
      params: { cutSpan: 1.9, smokeCurl: 1.65, ashRadius: 1.65, sparks: 32, smokePuffs: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
