import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chargeHalo, powerColumn } from '../../shapes/powerup.ts';

type Params = 'ringSize' | 'starCount' | 'starSize' | 'columnHeight' | 'columnWidth' | 'sparks' | 'spiral' | 'burst';

const DURATION = 0.8;
// Time when the contracting ring lands on the body and triggers the column flare, star pop and spiral sparks.
const LAND = 0.2;
// Margin inside quads so glows never clip at quad borders.
const RING_ROOM = 1.24;
const COL_ROOM = 1.24;

/** Shared builder for normal and reduced-motion (`calm`) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const ringR = fx.p.ringSize * k;
  const ringQuad = ringR * RING_ROOM;
  const startR = 1 / RING_ROOM;
  const landR = 0.14 / RING_ROOM;
  const spinPhase = fx.rand.range(0, TAU);

  // Smooth inward pull: already visibly contracting early, then snapping decisively onto the body at 0.20 s.
  const pullIn = (u: number): number => 0.35 * u + 0.65 * u * u;

  // ---- 1. Signature contracting ring (0..0.20 s): appears wide and bright around the player and accelerates
  // inward onto the body, trailed cleanly by a slender outer echo ring for unmistakable inward motion.
  if (flat) {
    fx.shape(chargeHalo, {
      name: 'ring', dur: LAND + 0.015, size: ringQuad, facing: 'upright',
      pos: u => [0, 0, 0.42 * ringR * (1 - pullIn(u))],
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(startR, landR, pullIn),
        width: keys([0, 0.055 * Math.sqrt(chunk)], [0.65, 0.1 * Math.sqrt(chunk)], [0.95, 0.05 * Math.sqrt(chunk)], [1, 0]),
      },
    });
    fx.shape(chargeHalo, {
      name: 'ring', at: 0.04, dur: LAND - 0.02, size: ringQuad, facing: 'upright',
      pos: u => [0, 0, -0.4 * ringR * (1 - ease.in(u))],
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(startR, landR * 1.25, ease.in),
        width: keys([0, 0.028 * Math.sqrt(chunk)], [0.7, 0.05 * Math.sqrt(chunk)], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', dur: LAND + 0.02, size: ringQuad, facing: 'upright',
      pos: u => [0, 0, 0.42 * ringR * (1 - pullIn(u))],
      color: 'primary', color2: 'core', glow: 0.95,
      alpha: keys([0, 0.88], [0.16, 1], [0.9, 1], [1, 0]),
      p: {
        radius: ramp(startR, landR, pullIn),
        width: keys([0, 0.048 / RING_ROOM], [0.75, 0.1 / RING_ROOM], [1, 0.035 / RING_ROOM]),
        bloom: 0.9,
      },
    });
    fx.shape(ring, {
      name: 'ring', at: 0.04, dur: LAND - 0.015, size: ringQuad, facing: 'upright',
      pos: u => [0, 0, -0.4 * ringR * (1 - ease.in(u))],
      color: 'accent', color2: 'core', glow: 0.8,
      alpha: keys([0, 0.48], [0.28, 0.7], [0.85, 0.55], [1, 0]),
      p: {
        radius: ramp(startR, landR * 1.35, ease.in),
        width: keys([0, 0.022 / RING_ROOM], [0.8, 0.045 / RING_ROOM], [1, 0.018 / RING_ROOM]),
        bloom: 0.6,
      },
    });
  }

  // ---- 2. Body-height light column (0.18..0.52 s): sleek vertical spire of rising light flaring up the body as
  // the ring lands, then lifting and pinching cleanly shut in width so flat themes leave zero ghosting.
  const colH = fx.p.columnHeight * k;
  const colW = fx.p.columnWidth * k;
  const colQuad = Math.max(colH * 0.56, colW * 1.4) * COL_ROOM;
  const colCenterY = colH * 0.14;
  const normW = (colW / colQuad) * (flat ? Math.sqrt(chunk) * 1.05 : 1);
  const normH = (colH * 0.5) / colQuad;
  const colAlpha = flat ? 1 : keys([0, 0.09], [0.16, 0.36], [0.68, 0.31], [0.96, 0], [1, 0]);
  const colFacings: readonly [number, number, number][] = [[0.866, 0, 0.5], [-0.866, 0, 0.5], [0, 0, 1]];
  for (const facing of colFacings) {
    fx.shape(powerColumn, {
      name: 'column', at: LAND - 0.02, dur: 0.34, facing,
      pos: [0, colCenterY, 0], size: colQuad,
      color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.25 : 0.92,
      alpha: colAlpha,
      p: {
        width: keys([0, normW * 0.42], [0.16, normW], [0.48, normW * 0.85], [0.92, 0], [1, 0]),
        height: normH,
        rise: ramp(0.12, 1, ease.outExpo),
        lift: keys([0, 0], [0.46, 0], [1, 0.62]),
        solid: flat ? 1 : 0,
        bloom: flat ? 0 : keys([0, 0.55], [0.22, 1.05], [0.7, 0.78], [1, 0]),
      },
    });
  }

  // ---- 3. Ring of stars / diamonds popping boldly outward around the light column on landing (0.19..0.59 s).
  const ss = fx.p.starSize;
  const b = fx.p.burst * (calm ? 0.6 : 1);
  fx.sprites({
    name: 'stars', at: LAND - 0.01, sprite: 'flare', count: Math.round(fx.p.starCount * fx.intensity),
    emit: 0.015, life: [0.28, 0.38],
    from: { shape: 'ring', r: 0.45 * k }, spread: 0.1,
    speed: [4.8 * b, 6.2 * b], drag: 3.8, gravity: -1.1,
    depthOffset: p => (p.r[3] - 0.5) * 1.6 * k * (0.25 + 0.75 * p.u),
    size: [0.15 * ss, 0.23 * ss],
    sizeOver: keys([0, 0.28], [0.18, 1.15], [0.66, 0.85], [1, 0]),
    alphaOver: fade(0.06, 0.38),
    spin: calm ? 0 : [-4.5, 4.5],
    color: ['core', 'primary', 'accent'], glow: 1,
  });

  // ---- 4. Sparks spiralling once around the player and fading cleanly by 0.78 s (< 0.8 s duration).
  const omega = calm ? 0 : (TAU * fx.p.spiral) / 0.52;
  fx.sprites({
    name: 'sparks', at: LAND, emit: 0.05, sprite: 'spark', count: Math.round(fx.p.sparks * fx.intensity),
    life: [0.43, 0.53],
    from: { shape: 'ring', r: 0.72 * k }, speed: [0.45, 1.05], drag: 1.5, gravity: -1.5,
    orbit: calm ? 0 : [omega * 0.9, omega * 1.1],
    depthOffset: p => Math.sin(p.u * TAU * fx.p.spiral + spinPhase + p.r[3] * TAU) * (0.72 + 0.35 * p.u) * k,
    rot: 'velocity',
    size: [0.06, 0.095], aspect: [2.8, 4.6],
    sizeOver: keys([0, 0.3], [0.15, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.08, 0.4),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- Light, rising chime & camera feel.
  fx.light({
    name: 'light', at: LAND - 0.02, dur: 0.38, pos: [0, colCenterY], color: 'primary',
    intensity: keys([0, 0.4], [0.18, 1.85], [1, 0]), radius: 3.6 * k,
  });

  fx.sound('charge', { at: 0, volume: 0.42, pitch: 1.05 });
  fx.sound('rise', { at: LAND - 0.03, volume: 0.7, pitch: 1.14 });
  fx.sound('sparkle', { at: LAND + 0.02, volume: 0.64, pitch: 1.35 });
  fx.sound('coin', { at: LAND + 0.09, volume: 0.4, pitch: 1.65 });

  if (!calm) {
    fx.feel({ at: LAND - 0.01, shake: 0.08, zoom: 0.024 });
  }
}

export default defineEffect({
  id: 'pickup.powerup',
  title: 'Power-up pickup',
  category: 'pickup',
  objects: [],
  use: 'A player collects a power-up and gets charged by it: a bright ring contracts onto the body in 0.2 s, flaring up in a short light column while stars pop outward and sparks spiral around the player.',
  find: {
    en: ['powerup', 'power-up', 'pickup powerup', 'collect powerup', 'power cell pickup', 'energy cell pickup', 'upgrade pickup', 'upgrade pickup glow burst', 'power charge', 'boost pickup', 'ability pickup', 'energize'],
    zh: ['能量道具', '拾取强化', '道具拾取', '充能', '能力强化', '吃到道具'],
  },
  events: ['pickup.powerup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At ringSize 2.6 the ring quad reaches 3.22 units; at burst 1.8 stars reach ~3.9 units.
  extentMax: 4.1,
  elemental: true,
  kind: 'rings',
  params: {
    ringSize: { default: 1.5, min: 0.8, max: 2.6, about: 'Starting radius of the contracting ring around the player, in units.' },
    starCount: { default: 10, min: 4, max: 20, about: 'Number of stars or diamonds that pop outward when the ring lands.' },
    starSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the stars popping outward from the body.' },
    columnHeight: { default: 2.1, min: 0.9, max: 3.2, about: 'Height of the vertical light column that flares up the body on landing, in units.' },
    columnWidth: { default: 0.32, min: 0.16, max: 0.68, about: 'Half-width of the charging light column around the body, in units.' },
    sparks: { default: 10, min: 3, max: 24, about: 'How many sparks spiral around the player after the ring lands.' },
    spiral: { default: 1, min: 0.3, max: 2, about: 'Revolutions the lingering sparks orbit around the player before fading.' },
    burst: { default: 1, min: 0.5, max: 1.8, about: 'Outward pop speed and reach of the star ring when the charge lands.' },
  },
  variants: {
    overdrive: {
      about: 'A blazing fiery surge: a wide contracting ring, tall flare column, fast-spiralling sparks and strong zoom punch.',
      colors: ['#ff7a1f', '#ff2d46', '#fff27a'],
      params: { ringSize: 2.1, columnHeight: 2.5, starCount: 12, sparks: 18, spiral: 1.6, burst: 1.35 },
      shake: 1.8, zoom: 1.8, pitch: 1.1,
    },
    invincible: {
      about: 'A radiant golden star charge: bold golden stars popping wide from a broad light column.',
      colors: ['#ffd942', '#ff9d1c', '#fffbe0'],
      shapes: { flare: 'star', spark: 'diamond' },
      params: { starCount: 14, starSize: 1.45, columnWidth: 0.56, burst: 1.35 },
      pitch: 1.25,
    },
    frost: {
      about: 'A crisp crystalline boost: diamond shards popping cleanly from a slender ice-blue column at a calm pace.',
      colors: ['#63e6ff', '#2176ff', '#e8fdff'],
      shapes: { flare: 'diamond' },
      speed: 0.82,
      params: { columnWidth: 0.26, columnHeight: 2.3, starCount: 10, spiral: 0.6 },
      pitch: 1.3,
    },
    toxic: {
      about: 'A volatile venom boost: an emerald-acid contracting ring and fast-swirling sparks with no vertical column.',
      colors: ['#7dff3a', '#1d8c2e', '#eaff7d'],
      parts: { column: { off: true } },
      params: { ringSize: 1.25, sparks: 20, spiral: 1.8, starCount: 6 },
      pitch: 0.9,
    },
    quick: {
      about: 'A snappy mini-boost for frequent pickups: a compact ring, few stars and subtle sparks with lighter sound.',
      scale: 0.75, speed: 1.25,
      params: { ringSize: 1, starCount: 5, sparks: 5, columnHeight: 1.2 },
      volume: 0.65, shake: 0.3, zoom: 0.3,
    },
    powerCell: {
      about: 'A glowing sci-fi power cell pickup: crisp cyan-amber plasma ring, bright vertical charge column and brisk electric spiral sparks.',
      colors: ['#00f0ff', '#0077cc', '#ffb833'],
      speed: 1.15,
      params: { ringSize: 1.35, columnHeight: 1.75, columnWidth: 0.42, starCount: 8, sparks: 16, spiral: 1.5, burst: 1.2 },
      pitch: 1.2,
    },
    tubeLaunch: {
      about: 'A firework launch tube firing straight up: a tall narrow violet flare column with dense sparks corkscrewing tightly around it.',
      colors: ['#ff5ce1', '#8a3dff', '#fff0ff'],
      shapes: { spark: 'streak' },
      parts: { stars: { off: true } },
      params: { ringSize: 0.8, columnHeight: 3.2, columnWidth: 0.16, sparks: 24, spiral: 2 },
      pitch: 1.2, shake: 1.2, zoom: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
