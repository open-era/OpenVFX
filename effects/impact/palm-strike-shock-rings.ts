import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { makiwaraRopeImpact, palmShockRings } from '../../shapes/impact-palm-strike-shock-rings.ts';

type Params =
  | 'ringCount'
  | 'ropeSlack'
  | 'strikeReach'
  | 'ringSpread'
  | 'ringWidth'
  | 'dustCount'
  | 'fleckCount';

const DURATION = 0.88;

function make(fx: Fx<Params>, calm: boolean): void {
  const rings = Math.round(fx.p.ringCount);
  const slack = fx.p.ropeSlack;
  const reach = fx.p.strikeReach;
  const spread = fx.p.ringSpread;
  const width = fx.p.ringWidth;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // ---- 1. Bowed Rope-Weave Impact Imprint (0.00 -> 0.48 s)
  // Upright elliptical impact impression at (0, 0) whose horizontal rope-fibre tension arcs dip backward and spring back.
  const padSize = 0.65 + 0.28 * spread;
  const tiltX = 0.38;
  const tiltZ = Math.sqrt(1 - tiltX * tiltX);
  const slopeZ = -tiltX / tiltZ;
  fx.shape(makiwaraRopeImpact, {
    name: 'ropePad',
    facing: [tiltX, 0, tiltZ],
    at: 0,
    dur: 0.48,
    pos: (u) => {
      const recoil = -0.16 * Math.sin(Math.min(1, u / 0.45) * Math.PI) * (0.7 + 0.3 * slack);
      const spring = calm ? 0 : 0.055 * Math.sin(u * Math.PI * 4.5) * Math.exp(-u * 4.2);
      const rx = recoil + spring;
      return [rx, 0, rx * slopeZ];
    },
    size: padSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    alpha: flat ? 1 : keys([0, 0.92], [0.12, 1], [0.64, 0.85], [1, 0]),
    p: {
      dip: (u) => (u < 0.22 ? 0.55 + 0.45 * ease.out(u / 0.22) : 1 - ease.in((u - 0.22) / 0.78)),
      slack,
      strength: (u) => (u < 0.08 ? 0.75 + 0.25 * ease.out(u / 0.08) : 1 - ease.in(Math.min(1, (u - 0.08) / 0.84))),
      cords: 5,
    },
  });

  // ---- 2. Palm-Heel Contact Flash & Burst (0.00 -> 0.22 s)
  const flashCol = fx.recoloured('palmFlash', true) ? 'primary' : 'accent';
  if (soft) {
    fx.shape(glow, {
      name: 'palmFlash',
      at: 0,
      dur: 0.25,
      pos: [0.06, 0],
      size: 0.58 + 0.34 * spread,
      color: flashCol,
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.95], [0.22, 0.78], [1, 0]),
      p: { power: 1.7 },
    });
  }
  fx.shape(burst, {
    name: 'palmFlash',
    at: 0,
    dur: 0.21,
    pos: [0.04, 0],
    size: (u) => (0.5 + 0.24 * spread) * (u < 0.26 ? 0.48 + 0.52 * ease.outBack(u / 0.26) : 1 - ease.in((u - 0.26) / 0.74)),
    rot: calm ? 0.15 : ramp(0.1, 0.5, ease.out),
    color: flashCol,
    color2: 'core',
    glow: 0.95,
    alpha: flat ? 1 : fall(0.3, ease.out),
    p: {
      radius: 0.86,
      spikes: 8,
      sharp: 1.85,
      inner: 0.3,
      jitter: 0.28,
    },
  });

  // ---- 3. Forward-Punching Elliptical Shock Rings (0.00 -> 0.70 s)
  // Starts immediately at t=0 with an active initial progress so frame 1 already shows the leading shock ring emerging.
  const ringQuadW = reach * 0.72 + 0.2;
  const ringQuadH = spread * 1.24 + 0.16;
  const ringCenterX = reach * 0.48;
  const ringBandW = Math.min(0.3, (pix ? Math.max(width, 0.13) : width) + 0.032 * (chunk - 1));
  fx.shape(palmShockRings, {
    name: 'shockRings',
    facing: [tiltX, 0, tiltZ],
    at: 0,
    dur: 0.7,
    pos: [ringCenterX, 0, ringCenterX * slopeZ],
    size: [ringQuadW, ringQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.82,
    alpha: flat ? 1 : keys([0, 0.85], [0.1, 1], [0.7, 0.9], [1, 0]),
    p: {
      progress: (u) => 0.07 + 0.93 * ease.out(Math.min(1, u / 0.95)),
      rings,
      width: ringBandW,
      slack: calm ? slack * 0.35 : slack,
      stretch: pix ? 2.05 : 2.25,
    },
  });

  // ---- 4. Twin Curved Pressure Slipstream Ribbons (0.02 -> 0.44 s)
  // Graceful upper and lower parabolic pressure wakes hugging the expanding shock rings.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'airStreams',
      at: 0.02,
      dur: 0.42,
      segments: 22,
      path: (s, u) => {
        const swell = calm ? 0.9 : 1 + 0.12 * Math.sin(u * Math.PI);
        const x = 0.02 + ease.outCubic(s) * reach * 0.9;
        // Smooth convex arc hugging the expanding ring envelope rather than a sharp V-angle.
        const y = side * (0.14 + Math.sin(s * Math.PI * 0.82) ** 0.85 * spread * 0.72) * swell;
        const z = x * slopeZ - side * Math.sin(s * Math.PI * 0.82) * spread * 0.34 * swell;
        return [x, y, z];
      },
      head: (u) => ease.outCubic(Math.min(1, u / 0.4)),
      tail: (u) => (u < 0.22 ? 0 : ease.inOut((u - 0.22) / 0.78)),
      width: (u) => (0.13 + 0.42 * width) * (u < 0.18 ? 0.5 + 0.5 * ease.out(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.78,
      color: ['accent', 'primary', 'core'],
      alpha: flat ? 1 : fall(0.46, ease.out),
      glow: 0.85,
    });
  }

  // ---- 5. Pale Rope-Fibre Dust Bands (sprites: 'puff', 0.02 -> 0.84 s)
  const dustCount = fx.p.dustCount * k;
  const softPuffBoost = 1 + 0.44 * fx.look.edge;
  const puffSizeCurve = pix
    ? keys([0, 0.5], [0.16, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.35], [0.18, 1], [0.72, 1.12], [1, 0.18]);
  const puffAlphaCurve = pix ? undefined : fade(0.08, 0.36);

  if (dustCount > 0) {
    fx.sprites({
      name: 'ropeDust',
      sprite: 'puff',
      at: 0.02,
      count: dustCount,
      emit: 0.12,
      life: [0.42, 0.7],
      from: { shape: 'line', from: [0.06, -spread * 0.42], to: [0.06, spread * 0.42] },
      depthOffset: (p) => (p.r[0] - 0.5) * spread * 1.15,
      dir: 0,
      spread: 0.95 + 0.22 * slack,
      speed: [reach * 1.25, reach * 2.35],
      // Real gravity settles the lifted rope-fibre dust downward as it fans forward.
      gravity: 2.8,
      drag: 2.3,
      size: [0.13 * softPuffBoost, 0.24 * softPuffBoost],
      sizeOver: puffSizeCurve,
      alpha: soft ? 0.88 : 1,
      alphaOver: puffAlphaCurve,
      rot: [-Math.PI, Math.PI],
      spin: calm ? [-0.35, 0.35] : [-1.8, 1.8],
      wobble: calm ? undefined : { amp: 0.05, freq: 1.5 },
      color: ['core', 'secondary', 'secondary'],
      glow: 0.44,
    });
  }

  // ---- 6. Flying Hemp-Rope Fibre Flecks & Sparks (sprites: 'shard', 0.00 -> 0.80 s)
  const fleckCount = fx.p.fleckCount * k;
  if (fleckCount > 0) {
    fx.sprites({
      name: 'fibreFlecks',
      sprite: 'shard',
      at: 0,
      count: fleckCount,
      emit: 0.1,
      life: [0.34, 0.56],
      from: { shape: 'line', from: [0, -spread * 0.35], to: [0, spread * 0.35] },
      depthOffset: (p) => (p.r[0] - 0.5) * spread * 0.95,
      dir: 0.18,
      spread: 1.15,
      speed: [reach * 1.0, reach * 1.85],
      gravity: 9.8,
      drag: 1.35,
      size: [0.062, 0.118],
      aspect: [1.3, 2.3],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.14, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.5], [0.14, 1], [0.78, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.05, 0.28),
      color: ['accent', 'primary'],
      glow: 0.55,
    });
  }

  // ---- 7. Directional Impact Light, Camera Feel, Signal & Timed Sounds
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.68,
    pos: [reach * 0.25, 0],
    color: 'primary',
    intensity: keys([0, 1.6], [0.16, 1.15], [1, 0]),
    radius: Math.max(reach * 1.6, spread * 2.2),
  });

  fx.signal('impact', 0.02);
  fx.feel({ at: 0, shake: 0.34, hitstop: 35, zoom: 0.032 });

  fx.sound('hit', { at: 0, pitch: Math.max(0.65, 0.96 - 0.1 * slack), volume: 0.9 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.82 + 0.06 * rings, volume: 0.65 });
}

export default defineEffect({
  id: 'impact.palm-strike-shock-rings',
  title: 'Palm Strike Shock Rings',
  category: 'impact',
  source: 'palm-strike-shock-rings/makiwara-rope-wrap-ring',
  use: 'An open-hand palm strike lands on a rope-wrapped practice post, dipping the cords and punching a staggered sequence of pressure shock rings and pale rope dust forward along +x.',
  find: {
    en: [
      'palm strike',
      'shock rings',
      'makiwara',
      'rope wrap',
      'force palm',
      'pressure rings',
      'open hand strike',
      'martial arts shockwave',
      'directional shock rings',
    ],
    zh: ['掌击震环', '卷藁', '掌风冲击波', '气压环', '开掌冲击', '武术震环'],
  },
  events: ['hit.heavy', 'attack.melee', 'attack.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [1.0, 0],
  extentMax: 3.45,
  elemental: true,
  params: {
    ringCount: {
      default: 3,
      min: 2,
      max: 6,
      about: 'Number of pressure shock rings punched forward by the palm strike; rounded to a whole number.',
    },
    ropeSlack: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'How loosely the wrapped rope cords bow and ripple on impact, adding flutter to the shock rings.',
    },
    strikeReach: {
      default: 2.3,
      min: 1.2,
      max: 3.4,
      about: 'How far forward along the strike axis the shock rings travel, in units.',
    },
    ringSpread: {
      default: 1.15,
      min: 0.65,
      max: 1.8,
      about: 'Radius the shock rings expand to as they move outward, in units.',
    },
    ringWidth: {
      default: 0.13,
      min: 0.06,
      max: 0.22,
      about: 'Thickness of each forward pressure ring band.',
    },
    dustCount: {
      default: 22,
      min: 0,
      max: 44,
      about: 'Pale dust puffs lifted off the rope fibres and swept outward; 0 for none.',
    },
    fleckCount: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Rope fibre flecks and sparks flicked outward before falling; 0 for none.',
    },
  },
  variants: {
    hempMakiwara: {
      about: 'A warm raw-hemp practice-post strike with four slack bands, rich billowing chalk dust and falling fibres.',
      colors: ['#e8b96a', '#9c6838', '#fff0c8'],
      speed: 0.85,
      params: { ringCount: 4, ropeSlack: 1.55, dustCount: 38, fleckCount: 28 },
    },
    ironPalm: {
      about: 'A blazing crimson-and-gold heavy palm blast punching five thick rings far forward with dense sparks.',
      colors: ['#ff4b2b', '#9e192d', '#ffd659'],
      params: { ringCount: 5, strikeReach: 3.1, ringSpread: 1.6, ringWidth: 0.2, fleckCount: 36 },
    },
    quickSnap: {
      about: 'A crisp, compact two-ring sparring palm snap with taut cords, short reach and no flying flecks.',
      speed: 1.35,
      params: { ringCount: 2, ropeSlack: 0.35, strikeReach: 1.4, ringSpread: 0.78, dustCount: 10, fleckCount: 0 },
    },
    galePalm: {
      about: 'A cool cyan wind-pressure strike sending six narrow rings far ahead with no rope pad behind them.',
      colors: ['#38d9ff', '#1b4f9c', '#b8fffa'],
      params: { ringCount: 6, strikeReach: 3.2, ringWidth: 0.08, dustCount: 28 },
      parts: { ropePad: { off: true }, airStreams: { hue: 30 } },
    },
    jadePush: {
      about: 'A clean emerald force-palm wave of four broad hoops without side slipstream ribbons.',
      colors: ['#2ee59d', '#146b5c', '#d8ff70'],
      params: { ringCount: 4, ringSpread: 1.55, ringWidth: 0.17, ropeSlack: 1.3 },
      parts: { airStreams: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
