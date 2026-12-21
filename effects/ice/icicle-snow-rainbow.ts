import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Closing, Fx } from '../../core/index.ts';
import { iceFringe, prismCurtain, snowBow, snowDrift } from '../../shapes/icicle-snow-rainbow.ts';

type Param = 'count' | 'length' | 'span' | 'snow' | 'bands' | 'fall' | 'glow' | 'sway';

const PERIOD = 3;
const RELEASE = 0.7;
const Y_BOTTOM = -1.95;
const EAVE_Y = 1.52;
const EAVE_H = 0.26;
const ROOT_Y = 1.43;
const WAVE_AMP = 0.10;
const SNOW_BASE = 1.0;

function cast(fx: Fx<Param>, calm: boolean): void {
  const { count, length, span, snow, bands, fall, glow, sway } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const W = span * k;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const H = SNOW_BASE * snow * k;
  const hs = (H + 0.30 * k) / 2;
  const yc = Y_BOTTOM * k + hs;
  const yT = Y_BOTTOM * k + H;
  const phase = fx.rand.angle();
  const motion = calm ? 0.3 : 1;
  const sw = sway * motion;
  const calmFactor = calm ? 0.6 : 1;
  const brace = Math.max(0.45, Math.min(1.5, glow));
  const n = Math.max(1, Math.round(count));
  const spanRow = 1.68 * W;
  const spacing = n > 1 ? spanRow / (n - 1) : 1.68 * W;
  const snowW = 1.02 * W;

  // Height of the wavy snow crest, matching the formula the snow, rainbow and fan shaders use.
  const crest = (x: number): number => {
    const q = x / W;
    const e = clamp01((Math.abs(q) - 0.64) / 0.345);
    const edge = e * e * (3 - 2 * e);
    const wave = 0.55 * Math.sin(2.1 * q + phase) + 0.32 * Math.sin(3.7 * q - 1.3 * phase)
      + 0.20 * Math.sin(5.3 * q + 0.7 * phase);
    return yT + WAVE_AMP * k * wave * (1 - edge) - (H - 0.16 * hs) * edge;
  };

  const closeShape = (): Closing => (flat
    ? { size: keys([0, 1], [0.45, 0]) }
    : { alpha: (u: number) => 1 - ease.smooth(u) });

  // ---- 1. Prismatic fans falling from the icicle tips to the snow (behind the snow bank).
  const lenMax = 1.02 * length * k;
  const hwMax = Math.min(0.28 * k, spacing * 0.24) * 1.18;
  const tipShiftMax = 0.28 * 1.4 * hwMax;
  const leanMax = (0.16 * lenMax + 0.05 * k) * calmFactor;
  const fanWMax = Math.min(0.36 * k, spacing * 0.38) * Math.sqrt(glow);
  const xr = 0.84 * W + 0.10 * spacing + tipShiftMax + leanMax + fanWMax + 0.14 * k;
  let minCrest = Infinity;
  for (let i = 0; i <= 32; i++) minCrest = Math.min(minCrest, crest(-xr + (2 * xr * i) / 32));
  const curtainTop = (ROOT_Y + 0.05) * k;
  const curtainBot = minCrest - 0.34 * k;
  const curtainY = (curtainTop + curtainBot) / 2;
  fx.shape(prismCurtain, {
    name: 'shafts',
    pos: [0, curtainY],
    size: [xr, (curtainTop - curtainBot) / 2],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      y0: curtainY,
      k,
      W,
      count: n,
      len: length,
      H,
      phase,
      prism: fx.recoloured('shafts') || fx.look.element ? 0 : 1,
      glow,
      calm: calmFactor,
      sway: sw,
    },
    close: closeShape(),
  });

  // ---- 2. The snowdrift.
  fx.shape(snowDrift, {
    name: 'snow',
    pos: [0, yc],
    size: [snowW, hs],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { y0: yc, k, H, phase },
    close: closeShape(),
  });

  // ---- 3. The rainbow the icicles cast across the snow.
  const rippleAmp = 0.05 * k * Math.min(sw, 1.8);
  const d0 = 0.055 * k + rippleAmp;
  const qA = 0.70;
  const qe = clamp01((qA - 0.64) / 0.345);
  const edgeA = qe * qe * (3 - 2 * qe);
  const available = H - 0.16 * hs - 0.11 * k - edgeA * (H - 0.16 * hs);
  const desired = H * (0.28 + 0.22 * glow);
  const thick = Math.max(0.05 * k, Math.min(desired, available - d0 - rippleAmp));
  fx.shape(snowBow, {
    name: 'rainbow',
    pos: [0, yc],
    size: [snowW, hs],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.32,
    p: {
      y0: yc,
      k,
      H,
      phase,
      d0,
      thick,
      bands: Math.max(2, Math.round(bands)),
      sway: sw,
      prism: fx.recoloured('rainbow') || fx.look.element ? 0 : 1,
      bright: brace,
    },
    close: closeShape(),
  });

  // ---- 4. The snow-capped eave and its hanging icicles.
  const fringeTop = (EAVE_Y + EAVE_H * 0.74 + 0.06) * k;
  const fringeBot = (ROOT_Y - 1.02 * length - 0.05) * k;
  const fringeY = (fringeTop + fringeBot) / 2;
  fx.shape(iceFringe, {
    name: 'icicles',
    pos: [0, fringeY],
    size: [snowW, (fringeTop - fringeBot) / 2],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { y0: fringeY, k, count: n, len: length, phase },
    close: closeShape(),
  });

  // ---- 5. Twinkling ice glints at the icicle tips and along the snow crest.
  const twinkle = keys([0, 0], [0.38, 1], [1, 0]);
  const glintFade = keys([0, 0], [0.35, 1], [1, 0]);
  const glintPace = fx.intensity * (calm ? 0.55 : 1);
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: 5 * glintPace, life: [0.6, 1],
    from: { shape: 'box', w: 1.68 * W, h: 0.5 * k, at: [0, 0.76 * k] },
    dir: 0, spread: 0, speed: 0,
    size: [0.085 * k, 0.17 * k], sizeOver: twinkle,
    alphaOver: flat ? 1 : glintFade,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.2,
    close: { size: keys([0, 1], [0.35, 0]) },
  });
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: 4.5 * glintPace, life: [0.6, 1],
    from: { shape: 'box', w: 1.64 * W, h: 0.22 * k, at: [0, yT - 0.02 * k] },
    dir: 0, spread: 0, speed: 0,
    size: [0.075 * k, 0.15 * k], sizeOver: twinkle,
    alphaOver: flat ? 1 : glintFade,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.2,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- 6. Flakes drifting down through the prismatic light.
  fx.sprites({
    name: 'snowfall', sprite: 'mote',
    rate: 30 * fall * fx.intensity * (calm ? 0.55 : 1),
    life: [0.8, 1],
    from: { shape: 'box', w: 1.8 * W, h: 0.5 * k, at: [0, 1.08 * k] },
    dir: -Math.PI / 2, spread: calm ? 0.10 : 0.22,
    speed: [0.5 * k, 1.3 * k], gravity: 1.7, drag: 0.15,
    wobble: { amp: (calm ? 0.02 : 0.08) * k, freq: calm ? 0.5 : 1.2 },
    size: [0.034 * k, 0.07 * k],
    sizeOver: keys([0, 0], [0.15, 1], [0.82, 1], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.84, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.55 : 0.15,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('wind', { loop: true, volume: calm ? 0.28 : 0.36 });
  fx.sound('sparkle', { pitch: 1.28, volume: 0.22 });
}

export default defineEffect({
  id: 'ice.icicle-snow-rainbow',
  title: 'Icicles casting a snow rainbow',
  category: 'ice',
  use: 'Place at a snowy eave or window ledge when winter sunlight through hanging icicles throws a shimmering rainbow across the snow.',
  find: {
    en: ['icicles casting snow rainbow', 'icicle rainbow on snow', 'frozen eave prism light', 'winter rainbow cast by ice', 'sunlight through icicles snow'],
    zh: ['冰柱投下雪地彩虹', '冰棱折射彩虹', '雪地彩虹光', '冬日冰柱反光', '屋檐冰柱冬日阳光'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.25,
  extentMax: 3.1,
  center: [0, -0.05],
  elemental: true,
  kind: 'lightcast',
  objects: ['icicles', 'snow'],
  params: {
    count: { default: 6, min: 4, max: 10, about: 'Number of icicles hanging from the eave; rounded to a whole number.' },
    length: { default: 1, min: 0.55, max: 1.35, about: 'Length of the hanging icicles.' },
    span: { default: 1.9, min: 1.5, max: 2.35, about: 'Half-width of the eave and snow bank in units.' },
    snow: { default: 1, min: 0.55, max: 1.45, about: 'Height of the snowdrift below the icicles.' },
    bands: { default: 5, min: 3, max: 8, about: 'Number of spectral bands in the rainbow cast on the snow.' },
    fall: { default: 1, min: 0.3, max: 2.5, about: 'How many snowflakes drift down through the light.' },
    glow: { default: 1, min: 0.55, max: 1.5, about: 'Size and brightness of the prism light fans and rainbow.' },
    sway: { default: 1, min: 0.2, max: 1.8, about: 'How strongly the rainbow ripples and its colours shimmer.' },
  },
  variants: {
    midnight: {
      about: 'A cold blue-violet night where the prism bands burn brighter over dimmer snow.',
      colors: ['#7fc8ff', '#3b2f8f', '#f0b8ff', '#fff6d8'],
      params: { glow: 1.3, bands: 4, fall: 0.7, sway: 0.7 },
    },
    crystalMini: {
      about: 'A small quiet eave with short icicles and a thin, slow rainbow for close-up scenes.',
      params: { span: 1.55, length: 0.72, count: 5, bands: 4, fall: 0.5, sway: 0.55 },
      speed: 0.85,
    },
    blizzardPrism: {
      about: 'Heavy snow and wide bright prism beams sweeping past a few long icicles.',
      params: { fall: 2.4, count: 5, length: 1.3, span: 2.2, glow: 1.45, sway: 1.6, bands: 6 },
      volume: 1.25,
    },
    sunsetCast: {
      about: 'Warm amber and rose sunlight turns the cast rainbow gold across the snow.',
      colors: ['#ffb14f', '#c4466a', '#ffe27a', '#fff4d6'],
      params: { glow: 1.15, bands: 6, sway: 0.8 },
    },
    clearIce: {
      about: 'Sharp icicles and their prismatic beams alone, without the snowdrift or falling flakes.',
      params: { count: 9, length: 1.15, bands: 4, glow: 1.2 },
      parts: { snow: { off: true }, snowfall: { off: true } },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
