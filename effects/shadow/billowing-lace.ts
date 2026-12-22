import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { billowingLace } from '../../shapes/billowing-lace.ts';

type Param = 'pleats' | 'billow' | 'breathRate' | 'slant' | 'length' | 'openness' | 'softness' | 'dust';

/** Four-second loop: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 4;
const RELEASE = 0.6;

/** Curtain quad in the scene (standing on the floor, upright, slightly behind the shadow's origin). */
const W_CURTAIN = 1.52;
const H_CURTAIN = 1.24;
const CURTAIN_Y = 1.24;
const CURTAIN_Z = -0.45;
/** Cast shadow and light pool on the floor. */
const W_GROUND = 1.85;
const D_GROUND = 1.1;

function make(fx: Fx<Param>, calm: boolean): void {
  const { pleats, slant, length, openness, softness, dust } = fx.p as Record<Param, number>;
  const billow = calm ? fx.p.billow * 0.35 : fx.p.billow;
  const cycles = calm ? 1 : Math.max(1, Math.round(fx.p.breathRate));
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const groundY = 0.15 - D_GROUND * length;
  const groundX = slant * 0.34;
  const roundedPleats = Math.max(4, Math.round(pleats));

  const flatEnd = (e: number): number => {
    const r = Math.max(0, 1 - ease.in(Math.min(1, e / 0.42)));
    return r < 0.4 ? 0 : r;
  };
  const shapeClose = flat
    ? { size: flatEnd }
    : { size: keys([0, 1], [0.6, 0.94]), alpha: keys([0, 1], [0.26, 0.42], [0.54, 0], [1, 0]) };
  const ribbonClose = flat
    ? { size: flatEnd, alpha: (e: number): number => (flatEnd(e) > 0 ? 1 : 0) }
    : { size: keys([0, 1], [0.42, 0.42]), alpha: keys([0, 1], [0.26, 0.26], [0.5, 0], [1, 0]) };

  const shared = { pleats: roundedPleats, billow, rate: cycles, phase, skew: slant, openness, softness };
  const groundSize: readonly [number, number] = [W_GROUND * k, D_GROUND * length * k];

  // ---- 1. Light pool the shadow falls across, on the floor. Pass 2.
  fx.shape(billowingLace, {
    name: 'spill', space: 'ground', dur: PERIOD, pos: [groundX, groundY, 0.008], size: groundSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.5 : 0,
    p: { ...shared, pass: 2 }, close: shapeClose,
  });

  // ---- 2. Cast lace shadow breathing across the floor. Pass 0.
  fx.shape(billowingLace, {
    name: 'shadow', space: 'ground', dur: PERIOD, pos: [groundX, groundY, 0.014], size: groundSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...shared, pass: 0 }, close: shapeClose,
  });

  // ---- 3. The hanging pleated lace curtain itself, standing upright in the scene. Pass 1.
  fx.shape(billowingLace, {
    name: 'curtain', dur: PERIOD, pos: [0, CURTAIN_Y, CURTAIN_Z], facing: 'upright',
    size: [W_CURTAIN * k, H_CURTAIN * k],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.2 : 0,
    p: { ...shared, pass: 1 }, close: shapeClose,
  });

  // ---- 4. Billowing fold crests: ribbons riding the curtain's pleats in space, bulging toward the viewer.
  const maxM = Math.floor(0.68 * roundedPleats / 2);
  const stepM = Math.max(1, Math.round(roundedPleats / 6));
  const crests: number[] = [];
  for (let m = -maxM; m <= maxM; m += stepM) crests.push((2 * m) / roundedPleats);
  if (!crests.length) crests.push(0);
  const ribbonColor: readonly Role[] = flat ? ['primary', 'accent', 'accent'] : ['primary', 'accent', 'core'];
  for (const uc of crests) {
    fx.ribbon({
      name: 'curtain', dur: PERIOD, segments: 24,
      width: (flat ? 0.1 : 0.06) * k,
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.7),
      color: ribbonColor, alpha: 1, glow: soft ? 0.6 : 0,
      path: (s, u) => {
        const v = 0.055 + 0.9 * s;
        const th = TAU * (cycles * u + phase);
        const breath = 0.5 - 0.5 * Math.cos(th);
        const grow = 1 + 0.14 * billow * (breath - 0.45);
        const foldSway = 0.09 * billow * Math.sin(th - 2.4 * v) * (0.2 + 0.6 * v);
        const x = (uc * grow - foldSway) * W_CURTAIN * k;
        const y = CURTAIN_Y + (2 * v - 1) * H_CURTAIN * k;
        const z = CURTAIN_Z + (0.03 + 0.17 * billow * Math.sin(Math.PI * v) * (0.3 + 0.7 * (0.5 - 0.5 * Math.cos(th - 2.0 * v)))) * k;
        return [x, y, z];
      },
      close: ribbonClose,
    });
  }

  // ---- 5. Dust motes drifting through the lamplight in front of the curtain, in three dimensions.
  fx.field({
    name: 'motes', sprite: 'mote', rate: dust * n, life: [1, 2],
    from3d: { shape: 'box', w: 2.3 * k, h: 2.0 * k, d: 1.2 * k, at: [0, 1.45, 0.25] },
    speed: calm ? [0.03, 0.1] : [0.06, 0.2], spread: 2.2, drag: 1.4, gravity: 0.12,
    flow: calm ? { strength: 0.05, scale: 0.9, scroll: 0.25, z: 0.06 } : { strength: 0.14, scale: 0.9, scroll: 0.5, z: 0.12 },
    size: [0.028, 0.055],
    sizeOver: keys([0, 0.3], [0.14, 1], [0.84, 0.85], [1, 0.4]),
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.12, 0.45), glow: soft ? 0.85 : 0,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.billowing-lace',
  title: 'Billowing lace curtain shadows',
  category: 'shadow',
  use: 'Place on the floor before a window or doorway as a breeze swells a hanging lace curtain and its pleated shadow breathes across the floor; stop it when the draft dies.',
  find: {
    en: [
      'billowing lace curtain shadows', 'billowing lace shadow', 'breathing lace curtain shadow',
      'pleated lace curtain billowing', 'swaying lace curtain shadow on floor', 'window lace shadow in the breeze',
      'sheer curtain shadow pool',
    ],
    zh: ['飘动的蕾丝窗帘影子', '摇曳的蕾丝窗帘投影', '风吹蕾丝窗帘的影子', '窗帘上呼吸的花边暗影', '地面蕾丝光影'],
  },
  events: ['ambient.dust'],
  kind: 'shadow',
  objects: ['curtain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  center: [0, 0.215],
  // With length at 1.3, slant at +-0.55 and billow at 1.8 together, the floor shadow reaches 2.71 units and the curtain top 2.48.
  extentMax: 2.95,
  params: {
    pleats: { default: 6, min: 4, max: 10, about: 'Pleats gathered across the curtain, and the same fold bands in its shadow.' },
    billow: { default: 1.1, min: 0.4, max: 1.8, about: 'How far the curtain swells forward and its shadow fans and breathes.' },
    breathRate: { default: 1, min: 1, max: 3, about: 'Breaths per 4 s loop, rounded to a whole number for a seamless loop.' },
    slant: { default: 0.2, min: -0.55, max: 0.55, about: 'Sideways slant of the cast shadow and light pool across the floor.' },
    length: { default: 1, min: 0.7, max: 1.3, about: 'How far the lace shadow stretches from the curtain hem across the floor.' },
    openness: { default: 1, min: 0.6, max: 1.4, about: 'Size of the openwork rosettes, diamonds and eyelets in the lace.' },
    softness: { default: 1, min: 0.5, max: 1.4, about: 'Width of the shadow penumbra in soft light.' },
    dust: { default: 10, min: 0, max: 24, about: 'Dust motes drifting through the lamplight each second; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'Cold silver-blue moonlight casts a calm, long pleated lace shadow with no dust in the air.',
      colors: ['#7da4e8', '#22335c', '#dcebff'], speed: 0.65,
      params: { pleats: 5, billow: 0.9, breathRate: 1, length: 1.12, softness: 1.3 },
      parts: { motes: { off: true } },
    },
    gale: {
      about: 'A brisk gale whips the curtain wide and fast with dense lace pleats and a room full of dust.',
      speed: 1.25, params: { billow: 1.7, breathRate: 3, pleats: 8, openness: 1.2, dust: 22 },
    },
    sunbeam: {
      about: 'Warm afternoon sunlight slants a long golden lace shadow far across the floor.',
      colors: ['#ffc65c', '#9a4b12', '#fff2c2'], speed: 0.82,
      params: { slant: 0.5, length: 1.28, pleats: 6, softness: 1.35, openness: 1.25, billow: 0.75, dust: 16 },
    },
    onlyShadow: {
      about: 'Only the breathing lace shadow and its light pool remain, with the hanging curtain hidden.',
      objects: false, params: { billow: 1.4, breathRate: 1, softness: 1.25, length: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
