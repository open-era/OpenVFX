import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { hatSnowCap, hatSnowRim, paperHatBrim, paperHatCrown } from '../../shapes/paper-hat-brim.ts';

type Params =
  | 'crownHeight'
  | 'brimSpread'
  | 'flapAmount'
  | 'waves'
  | 'paperCurl'
  | 'scrapRate'
  | 'breezeWidth'
  | 'snow'
  | 'dripRate';

/** 2 s loop: a whole number of drawings in toon (15 fps, 30 steps) and pixel (12 fps, 24 steps). */
const PERIOD = 2;
const RELEASE = 0.5;

/** Shared builder for full and calm reduced-motion playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const crownHeight = fx.p.crownHeight;
  const brimSpread = fx.p.brimSpread;
  const flapAmount = fx.p.flapAmount;
  const waves = Math.max(1, Math.min(6, Math.round(fx.p.waves)));
  const paperCurl = fx.p.paperCurl;
  const scrapRate = fx.p.scrapRate;
  const breezeWidth = fx.p.breezeWidth;
  const snow = clamp01(fx.p.snow);
  const dripRate = fx.p.dripRate;

  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const seed = fx.rand.next();

  const amp = (calm ? 0.28 : 1) * flapAmount;
  const sway = calm ? 0.014 : 0.038;

  // Hat geometry in effect units: the brim quad is wider than the crown quad and leaves room for its flapping rim.
  const brimHalfW = 1.55 * brimSpread * k;
  const brimHalfH = brimHalfW * 0.68;
  const brimY = 0;
  const crownW = 0.86 * k;
  const crownH = 0.80 * crownHeight * k;
  const crownY = 0.05 * k + 0.86 * crownH;

  // Every travelling wave completes whole cycles over the loop so the seam closes exactly.
  const phase = (u: number): number => seed + waves * u;
  const lean = (u: number): number => sway * Math.sin(TAU * (seed + u));

  // Standing shapes close by shrinking so flat themes leave no ghost.
  const closeShape = { size: keys([0, 1], [0.42, 1], [0.88, 0]) };
  const closeRibbon = {
    size: keys([0, 1], [0.34, 0]),
    alpha: keys([0, 1], [0.30, 1], [0.38, 0]),
  };
  const closeFleck = { size: keys([0, 1], [0.30, 0]) };

  // ---- 1. The flapping pleated paper brim
  fx.shape(paperHatBrim, {
    name: 'brim',
    pos: [0, brimY],
    size: [brimHalfW, brimHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.12 : 0,
    p: { phase, amp, rim: 0.50, lobes: waves, curl: paperCurl, pleats: 7 },
    close: closeShape,
  });

  // ---- 2. The folded paper crown (declared in `objects`)
  fx.shape(paperHatCrown, {
    name: 'crown',
    pos: [0, crownY],
    size: [crownW, crownH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    rot: lean,
    glow: soft ? 0.10 : 0,
    p: { phase: (u) => seed + u, crease: 0.75, sheen: 0.7 },
    close: closeShape,
  });

  // ---- 3. Snow heaped on the crown and along the brim rim (only when `snow` is above 0)
  if (snow > 0.02) {
    fx.shape(hatSnowCap, {
      name: 'snow',
      pos: [0, crownY],
      size: [crownW, crownH],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      rot: lean,
      glow: soft ? 0.10 : 0,
      p: { amount: snow, phase },
      close: closeShape,
    });
    fx.shape(hatSnowRim, {
      name: 'snow',
      pos: [0, brimY],
      size: [brimHalfW, brimHalfH],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      glow: soft ? 0.12 : 0,
      p: { phase, amp, rim: 0.50, lobes: waves, curl: paperCurl, thick: 0.07 + 0.11 * snow },
      close: closeShape,
    });
  }

  // ---- 4. Wind streaks sweeping across the hat
  const streamCount = calm ? 1 : 2;
  const streamW = breezeWidth * (flat ? Math.min(chunk, 1.2) : 1.08);
  const xStart = -brimHalfW * 1.12;
  const xEnd = brimHalfW * 1.05;
  for (let i = 0; i < streamCount; i += 1) {
    const delayU = i * 0.5;
    const yBase = (streamCount === 1 ? 0.34 : i === 0 ? 0.46 : 0.12) * k;
    const waveOffset = i * 1.9 + seed * TAU;
    const localT = (u: number): number => (u + delayU) % 1;
    fx.ribbon({
      name: 'breeze',
      segments: 18,
      path: (s, u): Vec2 => {
        const x = lerp(xStart, xEnd, s);
        const env = ease.smooth(s) * (0.35 + 0.65 * s);
        const w =
          Math.sin(s * 5.4 - TAU * (seed + waves * u) + waveOffset) *
          (0.09 + 0.15 * flapAmount) *
          env *
          (calm ? 0.45 : 1);
        return [x, yBase + w];
      },
      head: (u) => ease.outCubic(Math.min(1, localT(u) / 0.55)),
      tail: (u) => {
        const t = localT(u);
        return t < 0.24 ? 0 : ease.inOut(Math.min(1, (t - 0.24) / 0.68));
      },
      width: (u) => {
        const t = localT(u);
        const w = streamW * keys([0, 0], [0.12, 1], [0.66, 0.85], [0.86, 0])(t);
        return flat && w < 0.03 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.65,
      color: i === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'core', 'secondary'],
      alpha: flat ? 1 : 0.9,
      glow: soft ? 0.72 : 0,
      close: closeRibbon,
    });
  }

  // ---- 5. Paper flecks torn off the fluttering brim under real gravity
  const rate = scrapRate * fx.intensity * (calm ? 0.45 : 1);
  if (rate >= 0.5) {
    fx.sprites({
      name: 'flecks',
      sprite: 'shard',
      rate,
      life: [0.3, 0.5],
      from: { shape: 'line', from: [-brimHalfW * 0.62, 0.02], to: [brimHalfW * 0.62, 0.06] },
      dir: 0.12,
      spread: 0.62,
      speed: calm ? [0.6, 1.1] : [1.05 + 0.4 * flapAmount, 1.7 + 0.5 * flapAmount],
      gravity: 1.4,
      drag: 1.9,
      wobble: calm ? undefined : { amp: 0.16, freq: 3.2 },
      size: [0.068 * (pix ? 0.9 : 1) * k, 0.112 * (pix ? 0.9 : 1) * k],
      aspect: pix ? [1, 1.35] : [1.2, 1.8],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.4], [0.22, 1], [0.78, 0.7], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.12, 0.38) }),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.6 : 0,
      close: closeFleck,
    });
  }

  // ---- 6. Meltwater drops falling off the front rim of the brim (only when `dripRate` is above 0)
  const drip = dripRate * fx.intensity * (calm ? 0.5 : 1);
  if (drip >= 0.5) {
    const dripY = brimY - brimHalfH * 0.54;
    fx.sprites({
      name: 'drips',
      sprite: 'drop',
      rate: drip,
      life: [0.32, 0.5],
      from: { shape: 'line', from: [-brimHalfW * 0.50, dripY], to: [brimHalfW * 0.50, dripY] },
      dir: -Math.PI / 2,
      spread: 0.12,
      speed: [0.05, 0.35],
      gravity: 9.2,
      drag: 0.5,
      size: [0.05 * k, 0.082 * k],
      aspect: 1.85,
      rot: -Math.PI / 2,
      sizeOver: keys([0, 0], [0.16, 1], [0.8, 0.9], [1, 0]),
      color: ['primary', 'core', 'primary'],
      glow: soft ? 0.18 : 0,
      close: closeFleck,
    });
  }

  fx.sound('wind', { loop: true, volume: 0.26, pitch: 1.12 });
  if (dripRate > 0.5) fx.sound('drip', { loop: true, volume: 0.14, pitch: 1.16 });
}

export default defineEffect({
  id: 'wind.paper-hat-brim-flapping',
  title: 'Paper hat brim flapping',
  category: 'wind',
  kind: 'strips',
  objects: ['crown'],
  use: 'Play around a folded paper hat when a breeze sets its curved brim flapping and lifting; stop when the gust dies, or pick the snowmelt variant for a snow-laden hat dripping from its brim.',
  find: {
    en: [
      'paper hat brim flapping',
      'paper hat in wind',
      'flapping hat brim',
      'curved paper brim fluttering',
      'hat brim flap',
      'snowmelt dripping from hat brim',
      'snowy hat dripping',
    ],
    zh: ['纸帽檐飘动', '纸帽被风吹动', '帽檐翻飞', '帽檐扇动', '雪融从帽檐滴落', '积雪帽子滴水'],
  },
  events: ['ambient.dust', 'weather.storm', 'weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.05,
  extentMax: 2.6,
  params: {
    crownHeight: { default: 1, min: 0.7, max: 1.35, about: 'Height of the folded paper crown above its brim.' },
    brimSpread: { default: 1, min: 0.72, max: 1.35, about: 'How far the curved paper brim spreads out around the crown.' },
    flapAmount: { default: 0.7, min: 0.2, max: 1.2, about: 'How strongly the brim lifts and flutters in the wind.' },
    waves: { default: 2, min: 1, max: 4, about: 'Number of travelling flutters and pleats around the brim.' },
    paperCurl: { default: 0.5, min: 0, max: 1, about: 'How much the brim edges curl and flick at the sides; 0 keeps a plain flat rim.' },
    scrapRate: { default: 10, min: 0, max: 18, about: 'Paper flecks torn off the brim each second; 0 for none.' },
    breezeWidth: { default: 0.09, min: 0.05, max: 0.16, about: 'Width of the wind streaks sweeping past the hat.' },
    snow: { default: 0, min: 0, max: 1, about: 'How much snow piles on the crown and brim; 0 for none (a plain paper hat).' },
    dripRate: { default: 0, min: 0, max: 14, about: 'Meltwater drops falling off the front brim each second; 0 for none.' },
  },
  variants: {
    snowmelt: {
      about: 'A snow-laden paper hat whose curved brim drips slow meltwater while its flutter calms down.',
      colors: ['#e4f2ff', '#6fa5c9', '#ffffff'],
      params: { snow: 1, dripRate: 10, flapAmount: 0.38, waves: 1, paperCurl: 0.25, scrapRate: 0, crownHeight: 1.05 },
      speed: 0.75,
    },
    gale: {
      about: 'A hard gust whips deep fast ripples across the brim and tears a swirl of paper flecks off its rim.',
      colors: ['#fff0bd', '#d98a2b', '#fffdf2'],
      params: { flapAmount: 1.2, waves: 3, paperCurl: 1, scrapRate: 18, breezeWidth: 0.16, brimSpread: 1.2, crownHeight: 1.1 },
      speed: 1.35,
    },
    fiesta: {
      about: 'A bright party-paper hat with a tall crown, tight pleats and a lively proud curl.',
      colors: ['#ff3b6b', '#7a00ff', '#ffe45c'],
      params: { crownHeight: 1.3, waves: 4, paperCurl: 0.85, brimSpread: 0.82, flapAmount: 0.85, scrapRate: 12, breezeWidth: 0.07 },
      speed: 1.15,
    },
    mini: {
      about: 'A small paper hat for a tiny character: a compact brim, a gentle slow flutter and only a few flecks.',
      params: { crownHeight: 0.82, brimSpread: 0.78, flapAmount: 0.45, waves: 1, paperCurl: 0.32, scrapRate: 3, breezeWidth: 0.06 },
      scale: 0.72,
      speed: 0.82,
    },
    yellowPulse: {
      about: 'A vivid yellow paper hat whose bright glowing rim catches fast travelling ripples of light that pulse around the edge as it flaps.',
      colors: ['#ffdf00', '#d48f00', '#ffe24d'],
      glow: 1.35,
      speed: 1.8,
      params: { flapAmount: 1.15, waves: 4, paperCurl: 0.78, brimSpread: 1.12, scrapRate: 8, breezeWidth: 0.08 },
      parts: { brim: { brightness: 1.08, glow: 1.2 }, crown: { brightness: 1.05 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
