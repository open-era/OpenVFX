import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bulbStrand, deadCrackGlint } from '../../shapes/light-light-string-dead-bulb.ts';

type Params =
  | 'gapWidth'
  | 'glassGlint'
  | 'bulbs'
  | 'strandWidth'
  | 'sag'
  | 'bulbSize'
  | 'sparks'
  | 'smoke';

const DURATION = 1.02;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const gapW = fx.p.gapWidth;
  const glint = fx.p.glassGlint;
  const rawBulbs = Math.round(fx.p.bulbs);
  const bulbs = Math.floor(Math.max(5, Math.min(9, rawBulbs)) / 2) * 2 + 1;
  const strandW = fx.p.strandWidth;
  const sag = fx.p.sag * fx.rand.range(0.86, 1.14);
  const bulbScale = fx.p.bulbSize;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-play subtle glint angle and blow-out timing jitter so consecutive plays feel alive and varied.
  const glintAngle = fx.rand.range(0.15, 1.15);
  const popAt = fx.rand.range(0.19, 0.27);

  // Square quad keeps every pearl bulb, socket and halo geometrically round.
  const strandQuad = strandW * 1.16 * k;
  const bR = 0.086 * bulbScale * (1 - 0.22 * clamp01((bulbs - 5) / 4));
  // Exact world y of the dead centre bulb and cord at x = 0.
  const cordCenterY = (0.24 - sag) * strandQuad;
  const deadBulbY = cordCenterY - bR * 1.48 * strandQuad;

  // ---- 1. Draped porch light string: glowing pearl neighbours stopping short of the dark cracked centre bulb
  const strandDur = 0.94;
  const popU = popAt / strandDur;
  const strandAlpha = flat ? 1 : keys([0, 0.7], [0.06, 1], [0.76, 1], [0.92, 0]);

  fx.shape(bulbStrand, {
    name: 'strand',
    dur: strandDur,
    size: strandQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.52,
    alpha: strandAlpha,
    p: {
      bulbs,
      gap: gapW,
      sag,
      bulbScale,
      // Centre filament overheats in a sharp warm spike right before blowing out at popU.
      flare: (u) => {
        if (calm) return u < popU ? 0.35 : 0;
        if (u < 0.08) return 0;
        if (u < popU) return ease.in((u - 0.08) / Math.max(0.05, popU - 0.08));
        return Math.max(0, 1 - (u - popU) / 0.06);
      },
      blown: (u) => (u < popU ? 0 : Math.min(1, (u - popU) / 0.04)),
      glint,
      vis: keys([0, 0.88], [0.08, 1], [0.78, 1], [0.96, 0]),
    },
  });

  // Warm neighbour light flanking the dark centre gap.
  fx.light({
    name: 'strand',
    dur: 0.96,
    pos: [0, cordCenterY],
    color: 'primary',
    intensity: keys([0, 0.8], [popU, 1.4], [popU + 0.08, 0.7], [0.85, 0.6], [1, 0]),
    radius: strandW * 2.2,
  });

  // ---- 2. Paired current-recoil glints racing outward along the left & right catenary cord away from the gap
  const pulseDur = 0.38;
  const pulseAlpha = flat ? 1 : fade(0.08, 0.3);
  const pulseBaseW = (0.075 + 0.03 * chunk) * Math.min(1.25, 0.65 + 0.35 * bulbScale) * k;
  const halfCord = 0.78 * strandQuad;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'wirePulse',
      at: popAt,
      dur: pulseDur,
      segments: 14,
      path: (s) => {
        const startFrac = 0.14 + gapW * 0.22;
        const f = startFrac + s * (1 - startFrac);
        const x = side * f * halfCord;
        const y = (0.24 - sag * (1 - f * f)) * strandQuad;
        return [x, y];
      },
      head: ramp(0.06, 1, ease.outCubic),
      tail: keys([0, 0], [0.24, 0], [1, 1]),
      width: (u) => pulseBaseW * keys([0, 0.25], [0.22, 1], [0.7, 0.65], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'secondary'],
      alpha: pulseAlpha,
      glow: 0.9,
    });
  }

  // ---- 3. Crisp fractured-glass specular glint catching neighbour light across the cracked centre bulb
  const glintDur = 0.52;
  const glintQuad = (0.42 + 0.36 * glint) * bulbScale * k;
  fx.shape(deadCrackGlint, {
    name: 'glassGlint',
    at: popAt - 0.02,
    dur: glintDur,
    pos: [0, deadBulbY],
    size: glintQuad,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.95,
    alpha: flat ? 1 : keys([0, 0.3], [0.14, 1], [0.7, 0.85], [1, 0]),
    p: {
      reach: keys([0, 0.12], [0.14, 0.68], [0.42, 0.44], [0.68, 0.58], [0.94, 0]),
      rot: (u) => glintAngle + (calm ? 0 : u * 0.65),
    },
  });

  // ---- 4. Crisp tiny filament-blow pop ring snapping around the dead centre bulb
  const popRingSize = (0.52 + 0.42 * gapW) * bulbScale * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'popRing',
      at: popAt,
      dur: 0.28,
      pos: [0, deadBulbY],
      size: popRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.16 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'popRing',
      at: popAt,
      dur: 0.3,
      pos: [0, deadBulbY],
      size: popRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0.85,
      alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.14, 0.02, ease.out), bloom: 0.7 },
    });
  }

  // ---- 5. Tiny glass chips and filament fizzle sparks snapping out sideways under real gravity
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sparks',
      at: popAt,
      sprite: 'shard',
      count: fx.p.sparks * fx.intensity,
      emit: 0.06,
      life: [0.22, 0.42],
      from: { shape: 'disc', r: 0.08 * bulbScale, at: [0, deadBulbY] },
      spread: TAU,
      speed: [1.6, 3.8 + gapW * 1.4],
      drag: 2.2,
      gravity: 6.8,
      size: [0.055, 0.095],
      aspect: [1.4, 2.6],
      rot: 'velocity',
      spin: calm ? 0 : [-6, 6],
      sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.76, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- 6. Wispy curl of blown-filament smoke lifting buoyantly off the cracked dead socket
  if (fx.p.smoke >= 1) {
    fx.sprites({
      name: 'smoke',
      at: popAt + 0.03,
      sprite: 'puff',
      count: fx.p.smoke * fx.intensity,
      emit: 0.16,
      life: [0.3, 0.48],
      from: { shape: 'disc', r: 0.1 * bulbScale, at: [0, deadBulbY + 0.05] },
      dir: UP,
      spread: 0.95,
      speed: [0.45, 1.15],
      drag: 1.6,
      gravity: -1.8,
      wobble: calm ? undefined : { amp: 0.16, freq: 2.6 },
      size: [0.09, 0.165],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.76, 0.8], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : fade(0.1, 0.42),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.35,
    });
  }

  fx.feel({ at: popAt, shake: 0.12, zoom: 0.02, hitstop: 20 });
  fx.sound('pop', { at: popAt, volume: 0.75, pitch: 1.35 });
  fx.sound('zap', { at: popAt + 0.02, volume: 0.45, pitch: 1.4 });
  fx.sound('sparkle', { at: popAt + 0.12, volume: 0.35, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.light-string-dead-bulb',
  title: 'Light String Dead Bulb',
  category: 'light',
  kind: 'lamprow',
  objects: ['strand'],
  use: 'A row of mini porch bulbs loses its middle bulb with a sharp glass crack and fizzle, leaving a dark gap where the neighbouring glow stops short; play centred on the string.',
  find: {
    en: ['light string dead bulb', 'blown bulb', 'cracked bulb', 'fairy lights', 'porch lights', 'string lights', 'short circuit', 'dead socket'],
    zh: ['灯串坏灯泡', '灯泡炸裂', '彩灯熄灭', '碎灯泡', '门廊灯串', '灯丝烧断'],
  },
  events: ['break.glass', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  attack: 0.15,
  extent: 2.35,
  // At max strandWidth (2.65), bulbSize (1.45), gapWidth (0.72), glassGlint (2), all shapes and particles stay inside 3.6 units.
  extentMax: 3.6,
  elemental: true,
  source: 'light-string-dead-bulb/cracked-pearl-bulb-gap',
  params: {
    gapWidth: { default: 0.34, min: 0.12, max: 0.72, about: 'How wide the unlit dark gap spreads around the dead centre bulb between the glowing neighbours.' },
    glassGlint: { default: 1, min: 0.25, max: 2, about: 'Brightness and size of the crisp specular glint flashing on the cracked dead bulb.' },
    bulbs: { default: 7, min: 5, max: 9, about: 'Total mini bulbs along the porch string; rounded to an odd whole number (5, 7 or 9) so one bulb sits in the middle.' },
    strandWidth: { default: 2, min: 1.35, max: 2.65, about: 'Half-width of the draped porch light string in units.' },
    sag: { default: 0.26, min: 0.06, max: 0.52, about: 'How deeply the light string cord sags in a catenary curve toward the centre.' },
    bulbSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of each pearl mini bulb and its socket along the strand.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Glass chips and filament fizzle sparks popping sideways from the cracked bulb; 0 for none.' },
    smoke: { default: 8, min: 0, max: 20, about: 'Small blown-filament smoke puffs rising from the dead socket; 0 for none.' },
  },
  variants: {
    porchPearl: {
      about: 'A warm pearl-white porch string with ivory-gold neighbours, a dark bronze cracked bulb, wide gap and gentle rising smoke.',
      colors: ['#fff2cc', '#4b556b', '#ffd166', '#ffffff'],
      params: { gapWidth: 0.44, glassGlint: 1.45, bulbs: 7, sag: 0.3, smoke: 12 },
    },
    festiveFrost: {
      about: 'A wintry ice-cyan eaves strand of nine bulbs sagging deeply with a sharp frozen glass glint, flying shards and no smoke.',
      colors: ['#5ce1ff', '#273a6e', '#d6f8ff', '#ffffff'],
      params: { bulbs: 9, sag: 0.45, glassGlint: 1.75, sparks: 26, smoke: 0 },
    },
    shortCircuit: {
      about: 'A snappy amber-crimson short circuit with oversized bulbs, wide dark gap, heavy spark shower and thick rising smoke.',
      colors: ['#ff8c2b', '#5e2330', '#ffe95c', '#ffffff'],
      speed: 1.3,
      params: { gapWidth: 0.62, bulbSize: 1.25, sparks: 30, smoke: 16 },
    },
    shortStrand: {
      about: 'A taut, compact five-bulb window strand popping quietly with a crisp glass glint and no loose sparks or smoke.',
      params: { bulbs: 5, strandWidth: 1.45, sag: 0.1, sparks: 0, smoke: 0, glassGlint: 1.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
