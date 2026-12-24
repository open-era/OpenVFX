import { bump, defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  ceilingCanopy,
  ceilingStarDots,
  pinholeRays,
  tinProjectorLamp,
} from '../../shapes/light-star-projector-night-light.ts';

type Params =
  | 'turnSpeed'
  | 'pinholeCount'
  | 'dotSize'
  | 'canopyRadius'
  | 'lampSize'
  | 'beamStrength'
  | 'bulbGlow'
  | 'dustMotes';

const PERIOD = 2;

/** Builds both the full looping star-projector night light and its calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const R = fx.p.canopyRadius;
  const turns = calm ? 0 : Math.max(1, Math.min(4, Math.round(fx.p.turnSpeed)));
  const holes = Math.max(3, Math.min(8, Math.round(fx.p.pinholeCount)));
  const dotSize = fx.p.dotSize;
  const lampQuad = Math.min(fx.p.lampSize, R * 0.44) * 1.34;
  const beamStr = fx.p.beamStrength;
  const warmth = fx.p.bulbGlow;

  const domeY = 0.12;
  const lampY = domeY - R * 0.37;
  const domeQuad = R / 0.74;

  // Release curves: when stopped, projected ceiling dots shrink down to tiny pinpoints before winking out.
  const dotClose = {
    p: { dotSize: keys([0, 1], [0.28, 0.3], [0.56, 0]) },
    alpha: keys([0, 1], [0.34, 1], [0.56, 0]),
  };
  const beamClose = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) };
  const canopyClose = { size: keys([0, 1], [0.16, 1], [0.54, 0]), alpha: keys([0, 1], [0.2, 0.9], [0.54, 0]) };
  const lampClose = flat
    ? { size: keys([0, 1], [0.18, 1.03], [0.56, 0]), alpha: keys([0, 1], [0.22, 1], [0.56, 0]) }
    : { size: keys([0, 1], [0.2, 1], [0.58, 0]), alpha: keys([0, 1], [0.24, 0.9], [0.58, 0]) };
  const moteClose = { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.38, 0]) };

  // ---- 1. Curved night-sky bedroom ceiling dome wash & boundary rim (`canopy`).
  fx.shape(ceilingCanopy, {
    name: 'canopy',
    dur: PERIOD,
    pos: [0, domeY],
    size: domeQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.55,
    p: {
      radius: 0.74,
      warmth,
      solid: flat ? 1 : 0,
    },
    close: canopyClose,
  });

  // ---- 2. Rotating pinhole light shafts fanning out from the tin shade (`beams`).
  fx.shape(pinholeRays, {
    name: 'beams',
    dur: PERIOD,
    pos: [0, domeY],
    size: domeQuad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.78,
    alpha: flat ? 1 : 0.9,
    p: {
      count: holes,
      turns,
      strength: beamStr,
      reach: 0.74,
      solid: flat ? 1 : 0,
    },
    close: beamClose,
  });

  // ---- 3. Two concentric rings of pale star dots sliding across the ceiling (`starDots`).
  // On stop(), dotSize shrinks down to sharp pinpoints before vanishing.
  fx.shape(ceilingStarDots, {
    name: 'starDots',
    dur: PERIOD,
    pos: [0, domeY],
    size: domeQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.9,
    p: {
      count: holes,
      turns,
      dotSize,
      radius: 0.65,
      solid: flat ? 1 : 0,
    },
    close: dotClose,
  });

  // ---- 4. Rotating punched tin shade on its spindle, warm crown leak & pedestal base (`projector`).
  fx.shape(tinProjectorLamp, {
    name: 'projector',
    dur: PERIOD,
    pos: [0, lampY],
    size: lampQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.72,
    p: {
      holes,
      turns,
      warmth,
      solid: flat ? 1 : 0,
    },
    close: lampClose,
  });

  fx.light({
    name: 'projector',
    dur: PERIOD,
    pos: [0, lampY + 0.12],
    color: 'primary',
    radius: R * 1.4,
    intensity: 0.65 + 0.35 * warmth,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- 5. Lazy bedroom dust motes rising in warm bulb air & tiny settling glints (`motes`).
  if (fx.p.dustMotes > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: fx.p.dustMotes * 0.65 * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'disc', r: R * 0.65, at: [0, domeY] },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.18, 0.5],
      drag: 1.9,
      gravity: -0.85,
      size: [0.06, 0.105],
      sizeOver: bump(0.35),
      alphaOver: flat ? 1 : bump(0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      close: moteClose,
    });

    fx.sprites({
      name: 'motes',
      sprite: 'spark',
      rate: fx.p.dustMotes * 0.4 * fx.intensity,
      life: [0.35, 0.5],
      from: { shape: 'ring', r: R * 0.55, at: [0, domeY] },
      dir: Math.PI / 2,
      spread: 1.8,
      speed: [0.3, 0.78],
      gravity: 3.2,
      size: [0.05, 0.08],
      aspect: pixel ? [1.2, 1.6] : [1.6, 2.4],
      sizeOver: fall(0.3),
      alphaOver: flat ? 1 : fall(0.4),
      color: ['accent', 'secondary'],
      glow: 0.78,
      close: moteClose,
    });

    // Brief pinpoint twinkle ring as the shade clicks off (`when: 'stop'`).
    fx.sprites({
      name: 'motes',
      when: 'stop',
      at: 0.02,
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.dustMotes * 0.5 * k)),
      emit: 0.05,
      life: [0.16, 0.26],
      from: { shape: 'ring', r: R * 0.55, at: [0, domeY] },
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.2, 0.55],
      drag: 2.4,
      gravity: -0.9,
      size: [0.075, 0.125],
      sizeOver: bump(0.3),
      alphaOver: flat ? 1 : bump(0.35),
      spin: calm ? 0 : [-2.4, 2.4],
      color: ['core', 'accent'],
      glow: 0.92,
    });
  }

  // ---- 6. Sound.
  fx.sound('sparkle', { loop: true, volume: 0.25, pitch: 1.2 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.star-projector-night-light',
  title: 'Star projector night light',
  category: 'light',
  kind: 'lightcast',
  objects: ['canopy', 'projector'],
  source: 'star-projector-night-light/tin-shade-pinhole-turn',
  use: 'A rotating punched tin night-light shade turns gently around its bulb, sweeping shafts of light and pale sliding star dots across the ceiling that shrink to pinpoints when stopped; place on a bedside lamp or quiet room.',
  find: {
    en: ['star projector', 'night light', 'tin shade', 'pinhole lamp', 'ceiling stars', 'bedtime lamp', 'rotating stars', 'nursery light'],
    zh: ['星空投影灯', '小夜灯', '铁皮灯罩', '针孔星光', '天花板星点', '旋转星灯'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.24,
  release: 0.5,
  extent: 2.95,
  extentMax: 4.25,
  params: {
    turnSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full turns of the punched tin shade, light shafts and ceiling star dots per 2 s loop; rounded to a whole number.',
    },
    pinholeCount: {
      default: 6,
      min: 3,
      max: 8,
      about: 'Number of punched pinhole pairs around the tin shade and projected star dots per ceiling ring; rounded to a whole number.',
    },
    dotSize: {
      default: 1.0,
      min: 0.5,
      max: 1.5,
      about: 'Size of the pale star dots sliding across the ceiling dome.',
    },
    canopyRadius: {
      default: 2.0,
      min: 1.35,
      max: 2.9,
      about: 'Radius of the projected ceiling dome and sliding star-dot rings in units.',
    },
    lampSize: {
      default: 0.76,
      min: 0.48,
      max: 1.02,
      about: 'Size of the rotating punched tin shade and pedestal base in units.',
    },
    beamStrength: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Width and brightness of the pinhole light shafts fanning upward from the tin shade.',
    },
    bulbGlow: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Warmth of the bulb light leaking from the shade crown and washing across the ceiling dome.',
    },
    dustMotes: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Lazy dust motes and twinkles drifting through the light shafts per second; 0 for none.',
    },
  },
  variants: {
    bedtimeAmber: {
      about: 'A cozy amber-and-honey nursery tin projector turning slowly with large soft ceiling dots and warm bulb glow.',
      colors: ['#ffbe55', '#c96f2d', '#fff4c4'],
      params: { turnSpeed: 1, dotSize: 1.35, bulbGlow: 1.35 },
    },
    planetarium: {
      about: 'A cool midnight-indigo star dome with eight pinhole pairs spinning briskly in sharp cyan pinpoints.',
      colors: ['#5ec8ff', '#3a4bd8', '#e8f9ff'],
      params: { pinholeCount: 8, turnSpeed: 3, dotSize: 0.72, canopyRadius: 2.55 },
    },
    nurseryRose: {
      about: 'A soft rose-and-violet lullaby projector casting broad beams with a chunky lamp and rich floating dust.',
      colors: ['#ff7eb6', '#8d5cff', '#ffe8f5'],
      params: { beamStrength: 1.45, dustMotes: 22, lampSize: 0.9 },
    },
    quietPinpoints: {
      about: 'A calm minimalist night light with tiny sharp ceiling pinpoints, faint beams and no floating dust.',
      params: { dotSize: 0.6, beamStrength: 0.45, dustMotes: 0 },
      parts: { motes: { off: true } },
      volume: 0.5,
    },
    wideCeiling: {
      about: 'A wide-throw projector spreading large glowing star dots and bold light shafts across a broad ceiling.',
      params: { canopyRadius: 2.75, dotSize: 1.4, beamStrength: 1.45, pinholeCount: 7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
