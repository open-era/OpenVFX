import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { counterChillMat, gelPackBody, packSeamSheen } from '../../shapes/ice-ice-pack-frost-crackle.ts';

const TAU = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const OPEN = 0.22;

type Params =
  | 'sheenStrength'
  | 'seamWidth'
  | 'packWidth'
  | 'packHeight'
  | 'gelSoftness'
  | 'sheenSpeed'
  | 'frostGlints'
  | 'chillDrops';

function compose(fx: Fx<Params>, calm: boolean): void {
  const { sheenStrength, seamWidth, packWidth, packHeight, gelSoftness, sheenSpeed, frostGlints, chillDrops } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Integer laps per 2 s period so the sliding seam sheen loops with zero stutter in stepped themes.
  const laps = calm ? 1 : Math.max(1, Math.round(sheenSpeed));

  // Framing for the gel pack and its resting kitchen-counter chill pad slightly below/around it.
  const padMargin = 0.24;
  const packQuadW = packWidth + padMargin;
  const packQuadH = packHeight + padMargin;
  const hxUv = packWidth / packQuadW;
  const hyUv = packHeight / packQuadH;

  const matQuadW = packWidth * 1.34 + 0.22;
  const matQuadH = packHeight * 1.32 + 0.22;
  const matHxUv = (packWidth * 1.18) / matQuadW;
  const matHyUv = (packHeight * 1.14) / matQuadH;
  const matPosY = -packHeight * 0.14;

  // Clean warming release curves: sheen dims away first, then frost and gel pack shrink together cleanly before release ends.
  const closeMat: Closing = flat
    ? {
        size: keys([0, 1], [0.18, 1.02], [0.5, 0.48], [0.51, 0], [1, 0]),
        p: { frost: keys([0, 1], [0.35, 0]) },
      }
    : {
        size: ramp(1, 0.92, ease.out),
        alpha: keys([0, 1], [0.25, 0.72], [0.76, 0], [1, 0]),
        p: { frost: keys([0, 1], [0.55, 0]) },
      };

  const closePack: Closing = flat
    ? {
        size: keys([0, 1], [0.18, 1.03], [0.5, 0.48], [0.51, 0], [1, 0]),
        p: { soft: keys([0, 1], [0.45, 0.2]) },
      }
    : {
        size: ramp(1, 0.94, ease.out),
        alpha: keys([0, 1], [0.35, 0.75], [0.8, 0], [1, 0]),
        p: { soft: keys([0, 1], [0.65, 0.25]) },
      };

  const closeSheen: Closing = flat
    ? {
        size: keys([0, 1], [0.36, 0.5], [0.37, 0], [1, 0]),
        p: { strength: keys([0, 1], [0.36, 0]) },
      }
    : {
        alpha: keys([0, 1], [0.48, 0], [1, 0]),
        p: { strength: keys([0, 1], [0.48, 0]) },
      };

  // 1. Kitchen-counter chill halo and corner frost-crackle markings resting beneath the gel pack.
  const matParams = {
    hx: matHxUv,
    hy: matHyUv,
    frost: 0.7 + 0.3 * sheenStrength,
    pulse: calm ? 0 : ramp(0, 1, ease.linear),
    fillAmt: soft ? 0.56 : 1,
  };
  if (flat) {
    fx.shape(counterChillMat, {
      name: 'counterFrost',
      loop: false,
      dur: OPEN,
      pos: [0, matPosY],
      size: [(u) => matQuadW * (0.55 + 0.45 * ease.outCubic(u)), (u) => matQuadH * (0.55 + 0.45 * ease.outCubic(u))],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      close: closeMat,
      p: matParams,
    });
  }
  fx.shape(counterChillMat, {
    name: 'counterFrost',
    at: flat ? OPEN : 0,
    pos: [0, matPosY],
    size: [matQuadW, matQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    close: closeMat,
    p: matParams,
  });
  fx.light({
    name: 'counterFrost',
    color: 'primary',
    intensity: 0.75 * fx.intensity * (0.65 + 0.35 * sheenStrength),
    radius: Math.max(packWidth, packHeight) * 1.9,
    close: { alpha: keys([0, 1], [0.65, 0], [1, 0]) },
  });

  // 2. Blue gel pack resting on the counter with crimped sealed seams and soft internal gel marbling.
  const packParams = {
    hx: hxUv,
    hy: hyUv,
    seam: seamWidth,
    soft: gelSoftness,
    phase: calm ? 0 : ramp(0, 1, ease.linear),
    fillAmt: soft ? 0.92 : 1,
  };
  if (flat) {
    fx.shape(gelPackBody, {
      name: 'gelPack',
      loop: false,
      dur: OPEN,
      size: [(u) => packQuadW * (0.58 + 0.42 * ease.outCubic(u)), (u) => packQuadH * (0.58 + 0.42 * ease.outCubic(u))],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      close: closePack,
      p: packParams,
    });
  }
  fx.shape(gelPackBody, {
    name: 'gelPack',
    at: flat ? OPEN : 0,
    size: [packQuadW, packQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    close: closePack,
    p: packParams,
  });

  // 3. Soft pale sheen sliding smoothly around the heat-sealed perimeter seams of the gel pack.
  const sheenParams = {
    hx: hxUv,
    hy: hyUv,
    seam: seamWidth,
    travel: ramp(0, laps, ease.linear),
    strength: sheenStrength * (calm ? 0.72 : 1),
  };
  if (flat) {
    fx.shape(packSeamSheen, {
      name: 'seamSheen',
      loop: false,
      dur: OPEN,
      size: [(u) => packQuadW * (0.58 + 0.42 * ease.outCubic(u)), (u) => packQuadH * (0.58 + 0.42 * ease.outCubic(u))],
      color: hot('seamSheen'),
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      close: closeSheen,
      p: sheenParams,
    });
  }
  fx.shape(packSeamSheen, {
    name: 'seamSheen',
    at: flat ? OPEN : 0,
    size: [packQuadW, packQuadH],
    color: hot('seamSheen'),
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.92 : 0,
    close: closeSheen,
    p: sheenParams,
  });

  // 4. Crisp frost-crackle sparkles twinkling along the cold sealed seams (longest life 1 s divides 2 s period).
  const glintRate = frostGlints * fx.intensity * (calm ? 0.45 : 1);
  if (glintRate > 0) {
    const glintSizeCurve = flat
      ? keys([0, 0.55], [0.22, 1], [0.72, 0.52], [0.725, 0])
      : bump(0.35);
    fx.sprites({
      name: 'frostGlints',
      sprite: 'flare',
      rate: glintRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: packWidth * 2.02, h: packHeight * 2.02 },
      dir: HALF_PI,
      spread: 1.4,
      speed: calm ? [0.06, 0.2] : [0.12, 0.42],
      gravity: -0.95,
      drag: 2.2,
      size: pixel ? [0.07, 0.11] : [0.085, 0.145],
      sizeOver: glintSizeCurve,
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-2.5, 2.5],
      color: [hot('frostGlints'), 'accent'],
      alphaOver: flat ? fade(0, 0) : bump(0.35),
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // 5. Fine condensation beads & frost flecks shedding off the cold pack edges under real downward gravity.
  const dropRate = chillDrops * fx.intensity * (calm ? 0.45 : 1);
  if (dropRate > 0) {
    const dropSizeCurve = flat
      ? keys([0, 0.68], [0.2, 1], [0.72, 0.52], [0.725, 0])
      : keys([0, 0.5], [0.18, 1], [0.76, 0.6], [1, 0]);
    fx.sprites({
      name: 'chillDrops',
      sprite: 'mote',
      rate: dropRate,
      life: [0.25, 0.5],
      from: { shape: 'line', from: [-packWidth * 0.94, -packHeight * 0.82], to: [packWidth * 0.94, -packHeight * 0.82] },
      dir: -HALF_PI,
      spread: 0.95,
      speed: calm ? [0.12, 0.3] : [0.22, 0.62],
      gravity: 3.2,
      drag: 1.8,
      size: pixel ? [0.06, 0.09] : [0.065, 0.105],
      sizeOver: dropSizeCurve,
      color: ['primary', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      glow: soft ? 0.68 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Gentle warming meltwater bead burst right as the pack stops and warms on the counter.
    fx.sprites({
      name: 'chillDrops',
      when: 'stop',
      at: 0.02,
      sprite: 'mote',
      count: Math.max(3, Math.round(dropRate * 0.45)),
      life: [0.16, 0.3],
      from: { shape: 'line', from: [-packWidth * 0.85, -packHeight * 0.78], to: [packWidth * 0.85, -packHeight * 0.78] },
      dir: -HALF_PI,
      spread: 1.1,
      speed: [0.25, 0.85],
      gravity: 4.2,
      drag: 1.4,
      size: pixel ? [0.06, 0.09] : [0.065, 0.105],
      sizeOver: dropSizeCurve,
      color: ['accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      glow: soft ? 0.65 : 0,
    });
  }

  // Quiet kitchen-counter frost sounds and delicate tactile feel.
  fx.sound('shield', { pitch: 1.26, volume: 0.36 });
  fx.sound('sparkle', { at: 0.08, pitch: 1.32, volume: 0.3 });
  fx.sound('sweep', { when: 'stop', pitch: 0.84, volume: 0.38 });

  if (!calm) {
    fx.feel({ shake: 0.03, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'ice.ice-pack-frost-crackle',
  title: 'Ice Pack Frost Crackle',
  category: 'ice',
  kind: 'sweep',
  objects: ['gelPack'],
  use: 'A chilled blue gel pack rests on a counter while a soft pale sheen slides continuously along its sealed plastic seams, dimming gently as the room warms.',
  find: {
    en: ['ice pack', 'gel pack', 'frost crackle', 'seam sheen', 'cold pack', 'chill pad', 'cooling', 'frozen gel'],
    zh: ['冰袋', '冷敷袋', '霜花裂纹', '封边光泽', '蓝色凝胶袋'],
  },
  events: ['debuff.freeze', 'debuff.slow', 'buff.defense'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  attack: 0.2,
  extent: 2.35,
  extentMax: 3.35,
  elemental: true,
  params: {
    sheenStrength: {
      default: 1.0,
      min: 0.25,
      max: 1.9,
      about: 'Brightness and span of the pale sheen gliding along the sealed plastic seams.',
    },
    seamWidth: {
      default: 0.14,
      min: 0.06,
      max: 0.26,
      about: 'Width of the heat-sealed crimped plastic seam around the gel pack edge, as a share of the pack.',
    },
    packWidth: {
      default: 1.45,
      min: 0.9,
      max: 2.15,
      about: 'Half-width of the gel pack resting on the counter, in units.',
    },
    packHeight: {
      default: 0.92,
      min: 0.58,
      max: 1.42,
      about: 'Half-height of the gel pack resting on the counter, in units.',
    },
    gelSoftness: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Strength of the soft marbled gel shading shifting slowly under the plastic skin.',
    },
    sheenSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Laps the pale sheen makes around the sealed seams every 2 s; rounded to a whole number.',
    },
    frostGlints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Rate of crisp frost-crackle twinkles along the chilled seams per second; 0 for none.',
    },
    chillDrops: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Rate of condensation beads and frost flecks dropping off the chilled pack per second; 0 for none.',
    },
  },
  variants: {
    deepFreeze: {
      about: 'Fresh out of the freezer: vivid arctic blue gel with a bright double-speed seam sheen and crackling frost glints.',
      colors: ['#63e6ff', '#1658d8', '#d4f7ff'],
      params: { sheenStrength: 1.65, frostGlints: 22, sheenSpeed: 2, seamWidth: 0.17 },
    },
    mintGel: {
      about: 'A soothing seafoam-and-mint cooling pack with broad crimped seams and lush marbled gel.',
      colors: ['#4ef2c2', '#0e7a6d', '#c6ff8e'],
      params: { gelSoftness: 1.75, seamWidth: 0.22, packWidth: 1.65, chillDrops: 14 },
    },
    thawingWarm: {
      about: 'A warming counter pack with a dimmer, slower seam sheen, softer gel and steady falling meltwater drops.',
      colors: ['#9ab4e8', '#42598c', '#c8e4ff'],
      speed: 0.72,
      params: { sheenStrength: 0.45, gelSoftness: 1.6, chillDrops: 24, frostGlints: 3 },
    },
    pocketPack: {
      about: 'A compact lunchbox cold pad with narrow seams and no falling condensation drops.',
      scale: 0.76,
      params: { packWidth: 1.0, packHeight: 0.65, seamWidth: 0.08, frostGlints: 12 },
      parts: { chillDrops: { off: true } },
    },
    dryFrost: {
      about: 'A crisp bare gel pillow with no counter chill mat beneath, highlighting the gliding seam sheen.',
      colors: ['#7ae4ff', '#2247b8', '#a8b8ff'],
      parts: { counterFrost: { off: true } },
      params: { sheenStrength: 1.5, seamWidth: 0.2, frostGlints: 18 },
    },
  },
  source: 'ice-pack-frost-crackle/blue-gel-pack-seam-sheen',
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
