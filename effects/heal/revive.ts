import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { reviveShaft, traceRing } from '../../shapes/revive-shaft.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'shaftWidth' | 'shaftHeight' | 'motes' | 'petals' | 'ringRadius' | 'waveReach' | 'bloomSize' | 'liftSpeed';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Margin multiplier on ring quads so soft bloom fades to zero before the quad edge.
const ROOM = 1.18;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Normal and reduced-motion versions share one builder so both tell the same story. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const shaftW = fx.p.shaftWidth;
  const shaftH = fx.p.shaftHeight;
  const R = fx.p.ringRadius;
  const waveR = fx.p.waveReach;
  const bloomS = fx.p.bloomSize * (0.85 + 0.15 * k);
  const lift = fx.p.liftSpeed * (calm ? 0.65 : 1);
  const startTurn = fx.rand.next();

  // Keep the shaft centre luminous on light themes where default core darkens; never override game recolours.
  const shaftCore: Role = fx.recoloured() || lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  const shaftAlpha = flat
    ? keys([0, 1], [0.87, 1], [0.89, 0])
    : keys([0, 0], [0.05, 0.78], [0.22, 0.72], [0.64, 0.94], [0.76, 0.78], [0.96, 0], [1, 0]);
  const shaftWidthCurve = flat
    ? keys([0, 0.16], [0.14, 0.22], [0.24, 0.24], [0.64, 0.5], [0.72, 0.44], [0.88, 0], [1, 0])
    : keys([0, 0.14], [0.14, 0.22], [0.24, 0.24], [0.64, 0.52], [0.72, 0.46], [0.95, 0], [1, 0]);

  // ---- 1. Descending shaft of soft light (0..0.30 s), widening & brightening during the slow lift (0.45..1.48 s),
  //         then narrowing and fading away cleanly by 2.15 s (earlier on flat themes so no 1px stick lingers).
  fx.shape(reviveShaft, {
    name: 'shaft', at: 0, dur: 2.16,
    pos: [0, shaftH * 0.46],
    size: [1.34 * shaftW, 0.58 * shaftH],
    color: 'gold', color2: shaftCore, color3: 'secondary',
    glow: soft ? 0.85 : 0.15,
    alpha: shaftAlpha,
    p: {
      drop: calm
        ? keys([0, 0.55], [0.16, 1], [1, 1])
        : (u) => ease.outCubic(Math.min(1, u / 0.14)),
      width: shaftWidthCurve,
      bright: keys([0, 0.35], [0.16, 0.48], [0.35, 0.54], [0.66, 1], [0.84, 0.38], [1, 0]),
      rise: calm ? 0 : (u) => Math.max(0, u - 0.18) * 1.35 * lift,
      flare: keys([0, 0], [0.14, 0.55], [0.65, 1], [0.86, 0.18], [0.96, 0], [1, 0]),
      bloom: 0.9,
    },
  });

  // ---- 2. Feathers / petals of light drifting gently down through and beside the shaft under real gravity.
  const hScale = shaftH / 3.4;
  fx.sprites({
    name: 'petals', sprite: 'petal', at: 0.06, emit: 0.68, count: fx.p.petals * fx.intensity,
    life: [0.68, 0.98],
    from: { shape: 'box', w: 0.95 * shaftW, h: 0.55 * hScale, at: [0, 0.82 * shaftH] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * shaftW,
    dir: DOWN, spread: 0.48,
    speed: [0.35 * hScale, 0.78 * hScale],
    gravity: 1.55 * hScale,
    drag: 1.4,
    wobble: { amp: calm ? 0.04 : 0.34 * shaftW, freq: 1.6 },
    size: [0.105, 0.165],
    aspect: [1.5, 2.3],
    rot: [-0.7, 0.7],
    spin: calm ? [-0.4, 0.4] : [-2.2, 2.2],
    sizeOver: keys([0, 0.2], [0.14, 1], [0.76, 0.85], [1, 0]),
    alphaOver: fade(0.1, 0.28),
    color: ['core', 'gold', 'secondary'],
    glow: 0.9,
  });

  // ---- 3. A ring traces itself around the fallen body on the floor (0.20..0.72 s), holds through the lift,
  //         then hands off cleanly as the outward revival wave pushes across the floor.
  const ringBand = pix ? 0.21 : flat ? 0.12 * Math.sqrt(chunk) : 0.095;
  fx.shape(traceRing, {
    name: 'floorRing', space: 'ground', at: 0.2, dur: 1.44,
    size: R * 1.32,
    color: 'accent', color2: 'core',
    glow: soft ? 0.85 : 0.1,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.95, 0]) : keys([0, 0], [0.08, 0.95], [0.8, 0.82], [0.97, 0], [1, 0]),
    p: {
      radius: 0.76,
      width: keys([0, ringBand * 0.85], [0.34, ringBand], [0.82, ringBand * 0.9], [0.94, 0], [1, 0]),
      trace: (u) => ease.inOut(Math.min(1, u / 0.38)),
      start: startTurn,
      bloom: 0.9,
    },
  });

  // ---- 4. The slow lift: luminous motes rise from the body up the shaft over ~1 s on real upward buoyancy.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.44, emit: 0.66, count: fx.p.motes * fx.intensity,
    life: [0.68, 0.96],
    from: { shape: 'box', w: 1.08 * shaftW, h: 0.36, at: [0, 0.14] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * shaftW,
    dir: UP, spread: 0.24,
    speed: [1.45 * lift * hScale, 2.2 * lift * hScale],
    gravity: -2.15 * lift * hScale,
    drag: 0.36,
    wobble: { amp: calm ? 0.02 : 0.16 * shaftW, freq: 1.45 },
    size: [0.082, 0.135],
    sizeOver: keys([0, 0.2], [0.16, 1], [0.74, 0.82], [1, 0]),
    alphaOver: fade(0.1, 0.28),
    color: ['core', 'accent', 'gold'],
    glow: 0.95,
  });

  // ---- 5. The revival climax: a soft bloom at the body as the ally returns, with quiet radiant flares.
  if (soft) {
    fx.shape(glow, {
      name: 'bloom', at: 1.32, dur: 0.72,
      pos: [0, 0.54],
      size: [
        (u) => 1.38 * bloomS * keys([0, 0.2], [0.22, 1], [0.6, 1.18], [1, 0.5])(u),
        (u) => 1.56 * bloomS * keys([0, 0.2], [0.22, 1], [0.6, 1.24], [1, 0.5])(u),
      ],
      color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.2, 0.88], [0.55, 0.48], [0.96, 0], [1, 0]),
      p: { radius: 0.92, power: 1.85 },
    });
  } else {
    // Flat themes get a crisp stylized radiant starburst bloom that pops and shrinks cleanly to zero.
    fx.shape(burst, {
      name: 'bloom', at: 1.36, dur: 0.42,
      pos: [0, 0.52],
      size: (u) => 1.15 * bloomS * keys([0, 0.15], [0.28, 1], [0.62, 0.75], [0.92, 0], [1, 0])(u),
      rot: ramp(0, 0.35, ease.out),
      color: 'accent', color2: 'core', glow: 0.1,
      alpha: keys([0, 1], [0.91, 1], [0.93, 0]),
      p: { radius: 0.85, spikes: 8, sharp: 2.1, inner: 0.28, jitter: 0.2 },
    });
  }
  fx.sprites({
    name: 'bloom', sprite: 'flare', at: 1.36, emit: 0.08, count: Math.round(6 * k),
    life: [0.36, 0.52],
    from: { shape: 'disc', r: 0.28 * bloomS, at: [0, 0.52] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * bloomS * (0.3 + 0.7 * p.u),
    speed: [1.05 * bloomS, 2.05 * bloomS],
    drag: 3,
    gravity: -0.65,
    size: [0.16 * bloomS, 0.26 * bloomS],
    sizeOver: keys([0, 0.2], [0.22, 1], [0.74, 0.55], [1, 0]),
    rot: [0, 1.5], spin: [-1.5, 1.5],
    alphaOver: fade(0.08, 0.34),
    color: ['core', 'accent', 'gold'],
    glow: 0.95,
  });

  // ---- 6. Outward ring pushing across the floor at the revival bloom.
  const waveQuad = waveR * ROOM;
  if (flat) {
    const wb = pix ? 0.18 : 0.12 * Math.sqrt(chunk);
    fx.shape(solidRing, {
      name: 'waveRing', space: 'ground', at: 1.38, dur: 0.66,
      size: waveQuad, color: 'secondary', color2: 'accent', glow: 0,
      p: {
        radius: ramp(0.24 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: keys([0, wb * 0.9 / ROOM], [0.2, wb / ROOM], [0.64, wb * 0.7 / ROOM], [0.8, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'waveRing', space: 'ground', at: 1.38, dur: 0.72,
      size: waveQuad, color: 'secondary', color2: 'accent', glow: 0.85,
      alpha: keys([0, 0], [0.12, 0.92], [0.65, 0.45], [0.96, 0], [1, 0]),
      p: {
        radius: ramp(0.24 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.85,
      },
    });
  }

  // ---- 7. Warm scene light growing through the lift and peaking on the revival bloom.
  fx.light({
    name: 'light', pos: [0, 0.8], color: 'gold', dur: 2.12,
    intensity: keys([0, 0], [0.15, 0.7], [0.62, 1.2], [0.69, 2.2], [0.85, 0.8], [0.96, 0], [1, 0]),
    radius: 2.5 + 0.8 * waveR,
  });

  // Gentle breath-in camera zoom at the revival bloom (no jarring shake).
  fx.feel({ at: 1.42, zoom: 0.035 });

  // Timed audio arc: descending light breath -> floor ring glint -> slow lift -> revival chord.
  fx.sound('whoosh', { at: 0, volume: 0.3, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.24, volume: 0.32, pitch: 1.05 });
  fx.sound('rise', { at: 0.5, volume: 0.45, pitch: 0.92 });
  fx.sound('heal', { at: 1.4, volume: 0.75, pitch: 1.04 });
}

export default defineEffect({
  id: 'heal.revive',
  title: 'Revive',
  category: 'heal',
  kind: 'glow',
  objects: [],
  use: 'A fallen ally is brought back to life: play on the floor at the body as a shaft of light descends, traces a ring, lifts motes and blooms.',
  find: {
    en: ['revive', 'resurrection', 'resurrect fallen ally', 'resurrect ally', 'fallen ally', 'bring back to life', 'revival beam', 'holy revive', 'phoenix revive'],
    zh: ['复活', '重生', '复活光柱', '起死回生', '复苏'],
  },
  events: ['respawn'],
  timing: 'once',
  duration: 2.2,
  extent: 3.1,
  center: [0, 0.7],
  extentMax: 5.2,
  params: {
    shaftWidth: { default: 1, min: 0.45, max: 1.8, about: 'Width of the descending light shaft in units; 1 wraps a single character.' },
    shaftHeight: { default: 3.4, min: 2, max: 5, about: 'Height of the light column reaching down onto the body, in units.' },
    motes: { default: 18, min: 4, max: 44, about: 'Number of glowing motes rising slowly up the shaft during the lift.' },
    petals: { default: 10, min: 0, max: 28, about: 'Number of light feathers or petals drifting down through the shaft (0 for none).' },
    ringRadius: { default: 1, min: 0.55, max: 1.8, about: 'Radius of the floor ring that traces itself around the body, in units.' },
    waveReach: { default: 2, min: 1, max: 3.4, about: 'How far the final floor ring pushes out at the revival bloom, in units.' },
    bloomSize: { default: 1, min: 0.45, max: 1.8, about: 'Size of the soft revival bloom and radiant flares at the peak of the lift.' },
    liftSpeed: { default: 1, min: 0.55, max: 1.6, about: 'How briskly the rising motes climb up the shaft during the lift.' },
  },
  variants: {
    angelic: {
      about: 'A grand celestial resurrection: a wide towering white-gold beam with abundant drifting feathers and a radiant bloom.',
      colors: ['#fff0a8', '#8ad6ff', '#ffffff'],
      params: { shaftWidth: 1.5, shaftHeight: 4.5, petals: 24, motes: 26, bloomSize: 1.45, waveReach: 2.8 },
    },
    phoenix: {
      about: 'A fiery rebirth in amber and flame: fast-climbing ember motes, bright star glints and a wide outward wave.',
      colors: ['#ff8c2b', '#ff3b1f', '#fff08a'],
      shapes: { mote: 'diamond', flare: 'star' },
      params: { motes: 34, liftSpeed: 1.45, petals: 14, bloomSize: 1.35, waveReach: 3 },
    },
    verdant: {
      about: 'A gentle forest revival: soft emerald and pale gold light with slow-drifting petals and lush rising life motes.',
      colors: ['#56f092', '#1b9e66', '#eaff9c'],
      speed: 0.85,
      params: { petals: 22, motes: 26, shaftWidth: 1.2, ringRadius: 1.25 },
    },
    necrotic: {
      about: 'An eerie unholy resurrection: a narrow violet-teal shaft with dense rising soul motes and no falling feathers.',
      colors: ['#a24dff', '#2ce8b5', '#e4c2ff'],
      speed: 0.82,
      params: { shaftWidth: 0.72, petals: 0, motes: 32, bloomSize: 0.85, ringRadius: 1.2 },
      parts: { petals: { off: true } },
    },
    quick: {
      about: 'A snappy mid-combat revive: faster timing, a compact narrow shaft and fewer falling petals.',
      speed: 1.5,
      params: { shaftWidth: 0.68, shaftHeight: 2.4, petals: 4, motes: 12, waveReach: 1.45, bloomSize: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
