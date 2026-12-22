import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pourStream, teaCup, urnTap } from '../../shapes/liquid-airport-lounge-tea-urn.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'steamThickness' | 'curlTightness' | 'tapFlow' | 'steamHeight' | 'pourScale' | 'ripples' | 'puffs' | 'droplets';

const DURATION = 1.6;

/** Smooth open-hold-shrink envelope so shapes appear and leave cleanly without flat-theme ghosts. */
function showEnvelope(inEnd: number, outStart: number, outEnd: number, flat: boolean): (u: number) => number {
  return (u) => {
    if (u <= 0 || u >= outEnd) return 0;
    if (u < inEnd) return 0.28 + 0.72 * ease.outBack(u / inEnd);
    if (u <= outStart) return 1;
    const v = 1 - ease.in(clamp01((u - outStart) / Math.max(1e-4, outEnd - outStart)));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` reduces swirl animation speed and removes camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.pourScale;
  const flow = fx.p.tapFlow;
  const steamW = fx.p.steamThickness;
  const curl = fx.p.curlTightness;
  const steamH = fx.p.steamHeight;
  const ripScale = fx.p.ripples;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Aligned world coordinates: spout lip sits directly over the teacup liquid surface.
  const cupY = -0.35 * S;
  const cupW = 0.85 * S;
  const cupH = 0.72 * S;
  const surfaceY = cupY + 0.25 * cupH; // -0.17 * S
  const spoutY = 0.78 * S;
  const tapW = 0.62 * S;
  const tapH = 0.44 * S;
  const tapPos: Vec2 = [-0.24 * tapW, spoutY + 0.46 * tapH];

  // ---- 1. Porcelain lounge teacup & saucer with rising hot tea surface and warm lounge light.
  const cupEnv = showEnvelope(0.11, 0.78, 0.93, flat);
  const cupAlpha = flat ? 1 : keys([0, 0], [0.08, 1], [0.8, 1], [0.94, 0]);
  fx.shape(teaCup, {
    name: 'cup',
    at: 0,
    dur: DURATION * 0.94,
    pos: [0, cupY],
    size: [(u) => cupW * cupEnv(u), (u) => cupH * cupEnv(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.38 : 0.05,
    alpha: cupAlpha,
    p: {
      fillLevel: keys([0, 0.12], [0.16, 0.16], [0.68, 0.88], [1, 0.88]),
      ripple: keys([0, 0.1], [0.18, 1.0], [0.68, 0.75], [0.92, 0.2]),
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'cup',
    at: 0.08,
    dur: DURATION * 0.84,
    pos: [0, surfaceY + 0.25 * S],
    color: 'primary',
    intensity: keys([0, 0], [0.22, 0.95 * k], [0.7, 0.75 * k], [0.96, 0]),
    radius: S * 2.8,
  });

  // ---- 2. Brass lounge urn tap mounted above the cup: lever tilts open for the pour, then clicks shut.
  const tapEnv = showEnvelope(0.11, 0.78, 0.93, flat);
  fx.shape(urnTap, {
    name: 'tap',
    at: 0,
    dur: DURATION * 0.94,
    pos: tapPos,
    size: [(u) => tapW * tapEnv(u), (u) => tapH * tapEnv(u)],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.42 : 0.05,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.8, 1], [0.94, 0]),
    p: {
      open: keys([0, 0], [0.1, 1], [0.62, 1], [0.74, 0]),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Glossy hot water stream pouring cleanly from the brass spout mouth down into the teacup.
  const streamMidY = (spoutY + surfaceY) * 0.5;
  const streamHalfH = ((spoutY - surfaceY) * 0.5) / 0.76;
  const streamQuadW = 0.3 * S;
  const streamBaseW = clamp01(0.085 + 0.085 * flow) * (flat ? Math.sqrt(chunk) : 1);
  fx.shape(pourStream, {
    name: 'stream',
    at: 0.06,
    dur: 0.94,
    pos: [0, streamMidY],
    size: [streamQuadW, streamHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.72 : 0.08,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.95], [0.82, 0.95], [0.98, 0]),
    p: {
      width: (u) => {
        const surge = u < 0.14 ? ease.out(u / 0.14) : u > 0.78 ? 1 - ease.in(clamp01((u - 0.78) / 0.2)) : 1;
        return streamBaseW * surge;
      },
      head: (u) => ease.outCubic(clamp01(u / 0.18)),
      tail: (u) => ease.in(clamp01((u - 0.7) / 0.26)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Concentric hot-water ripples spreading across the teacup surface as the stream hits.
  for (let i = 0; i < 2; i += 1) {
    const startAt = 0.22 + 0.26 * i;
    const rx = 0.44 * S * (0.65 + 0.4 * ripScale);
    const ry = 0.14 * S * (0.65 + 0.4 * ripScale);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples',
        at: startAt,
        dur: 0.44,
        pos: [0, surfaceY],
        size: [rx, ry],
        color: i === 0 ? 'primary' : 'accent',
        color2: 'core',
        color3: 'secondary',
        glow: 0,
        p: {
          radius: ramp(0.18, 0.92, ease.outCubic),
          width: ramp(0.14 * Math.sqrt(chunk), 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples',
        at: startAt,
        dur: 0.46,
        pos: [0, surfaceY],
        size: [rx * 1.15, ry * 1.15],
        color: i === 0 ? 'primary' : 'accent',
        color2: 'core',
        color3: 'secondary',
        glow: 0.85,
        alpha: keys([0, 0], [0.18, 0.82], [1, 0]),
        p: {
          radius: ramp(0.16, 0.82, ease.outCubic),
          width: ramp(0.13, 0.025, ease.out),
          bloom: 0.75,
        },
      });
    }
  }

  // ---- 5. Pale twisting steam column rising loosely above the cup rim (2 braided ribbons + buoyant vapour puffs).
  const climbH = (0.38 + steamH * 0.96) * S;
  const ribBaseW = (0.095 + 0.06 * steamW) * Math.sqrt(S) * (flat ? Math.sqrt(chunk) * 0.9 : 1);
  const curlFreq = 2.6 + 3.2 * curl;
  const curlAmp = (0.1 + 0.12 * curl) * S;

  for (let i = 0; i < 2; i += 1) {
    const sign = i === 0 ? 1 : -1;
    const offset = phase * 6.283 + i * 2.35;
    const swayPhase = calm ? 0 : 4.2 + 1.4 * curl;
    // Gently drifts right past the brass tap spout so both stream and curling steam read cleanly side by side.
    const path = (s: number, u: number): Vec2 => {
      const y = surfaceY + 0.06 * S + s * climbH;
      const spread = (0.28 + 0.72 * s) * curlAmp;
      const driftX = (0.28 * s + 0.1 * s * s) * S;
      const x = driftX + sign * Math.sin(s * curlFreq - u * swayPhase + offset) * spread + (i === 0 ? -0.04 : 0.06) * S * s;
      return [x, y];
    };
    fx.ribbon({
      name: 'steam',
      at: 0.2 + 0.05 * i,
      dur: 1.14 - 0.05 * i,
      path,
      head: (u) => ease.outCubic(clamp01(u / 0.38)),
      tail: (u) => ease.in(clamp01((u - 0.54) / 0.4)),
      width: (u) => {
        const wEnv = u < 0.14 ? ease.out(u / 0.14) : u > 0.74 ? 1 - ease.in(clamp01((u - 0.74) / 0.2)) : 1;
        return ribBaseW * (i === 0 ? 1 : 0.78) * (flat && wEnv < 0.22 ? 0 : wEnv);
      },
      taper: (s) => Math.sin(Math.min(1, s) * Math.PI) ** 0.65 * (0.45 + 0.55 * s),
      color: i === 0 ? ['secondary', 'primary', 'core'] : ['accent', 'primary', 'core'],
      // Stay opaque while width shrinks to 0 (no flat-theme grey streak), then drop vertex alpha cleanly to 0.
      alpha: flat ? keys([0, 1], [0.92, 1], [0.96, 0]) : keys([0, 0], [0.16, 0.74], [0.7, 0.65], [0.96, 0]),
      glow: soft ? 0.62 : 0.06,
      segments: 24,
    });
  }

  // Buoyant vapour wisps rising off the twisting steam column under real negative gravity.
  const puffCount = fx.p.puffs * k;
  const pScale = Math.sqrt(S / 1.15) * (pix ? 0.65 : 0.88);
  const puffSizeOver = pix ? keys([0, 0.4], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.3], [0.22, 1], [0.78, 0.85], [1, 0]);
  const puffAlphaOver = pix ? undefined : fade(0.14, 0.36);

  fx.sprites({
    name: 'steam',
    at: 0.24,
    emit: 0.52,
    sprite: 'puff',
    count: puffCount,
    life: [0.4, 0.64],
    from: { shape: 'box', w: 0.38 * S, h: 0.22 * S, at: [0.14 * S, surfaceY + 0.3 * S] },
    dir: Math.PI * 0.44,
    spread: 0.42,
    speed: [0.5 * steamH, 1.05 * steamH],
    gravity: -1.85 * steamH,
    drag: 1.05,
    wobble: calm ? undefined : { amp: 0.1 * curl, freq: 1.4 + 0.6 * curl },
    size: [(0.075 + 0.035 * steamW) * pScale, (0.135 + 0.05 * steamW) * pScale],
    sizeOver: puffSizeOver,
    alphaOver: puffAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0.05,
  });

  // ---- 6. Tiny hot splash droplets popping up where the tap stream strikes the tea surface, falling under gravity.
  const dropCount = fx.p.droplets * k;
  fx.sprites({
    name: 'droplets',
    at: 0.18,
    emit: 0.54,
    sprite: 'drop',
    count: dropCount,
    life: [0.22, 0.42],
    from: { shape: 'box', w: 0.22 * S, h: 0.06 * S, at: [0, surfaceY + 0.04 * S] },
    dir: Math.PI * 0.5,
    spread: 1.35,
    speed: [0.9 * flow, 1.85 * flow],
    gravity: 3.9,
    drag: 0.8,
    rot: 'velocity',
    size: [0.05 * pScale, 0.088 * pScale],
    aspect: [1.4, 2.3],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.76, 0.75], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.3),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  // ---- Audio & subtle tactile tap click
  fx.sound('pop', { at: 0.02, pitch: 1.15, volume: 0.45 });
  fx.sound('rain', { at: 0.1, pitch: 1.32, volume: 0.42 });
  fx.sound('sparkle', { at: 0.34, pitch: 1.24, volume: 0.36 });
  fx.sound('pop', { at: 0.86, pitch: 0.94, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.04, zoom: 0.015, shake: 0.015 });
  }
}

export default defineEffect({
  id: 'liquid.airport-lounge-tea-urn',
  title: 'Airport Lounge Tea Urn',
  category: 'liquid',
  kind: 'liquid',
  objects: ['cup', 'tap'],
  source: 'airport-lounge-tea-urn/lounge-urn-tap-curl',
  use: 'A brass lounge urn tap opens to pour a glossy stream of hot water into a porcelain teacup while a pale column of steam twists loosely above the rim; place at the cup resting spot.',
  find: {
    en: ['tea urn', 'hot water pour', 'teacup steam', 'brass tap', 'lounge tea', 'curling steam', 'liquid pour', 'hot drink'],
    zh: ['茶桶', '倒茶', '热气袅袅', '黄铜龙头', '茶杯蒸汽', '液体倾倒'],
  },
  events: ['water.splash', 'pickup.health'],
  timing: 'once',
  duration: DURATION,
  attack: 0.12,
  extent: 1.95,
  // Cup sits slightly below origin while tap and rising steam column climb upward above the rim.
  center: [0, 0.58],
  // At pourScale 1.8, steamHeight 1.9, steamThickness 2, tapFlow 2: rising steam puffs & ribbons climb to ~3.6 above center.
  extentMax: 4.1,
  elemental: true,
  params: {
    steamThickness: { default: 1, min: 0.45, max: 2, about: 'Width and fullness of the pale twisting steam column rising above the cup rim.' },
    curlTightness: { default: 1, min: 0.25, max: 2.2, about: 'How tightly the rising steam column twists and coils as it climbs.' },
    tapFlow: { default: 1, min: 0.45, max: 2, about: 'Thickness and vigour of the hot water stream pouring from the brass urn tap.' },
    steamHeight: { default: 1.15, min: 0.6, max: 1.9, about: 'How high the twisting steam plume climbs above the teacup, in units.' },
    pourScale: { default: 1.15, min: 0.7, max: 1.8, about: 'Overall scale of the brass urn tap, teacup, and saucer, in units.' },
    ripples: { default: 1, min: 0.4, max: 1.8, about: 'Spread of the hot-water ripples across the teacup surface.' },
    puffs: { default: 14, min: 0, max: 36, about: 'Buoyant steam wisps lifting off the rising vapour column; 0 for none.' },
    droplets: { default: 12, min: 0, max: 32, about: 'Tiny hot splash droplets popping up where the tap stream strikes the cup; 0 for none.' },
  },
  variants: {
    brassLounge: {
      about: 'A warm amber-brass lounge pour with thick curling steam, generous flow and gilded cup highlights.',
      colors: ['#e09f3e', '#7c4d2b', '#ffd166', '#fff8e7'],
      params: { steamThickness: 1.45, tapFlow: 1.35, curlTightness: 1.3, puffs: 24 },
    },
    matchaSteep: {
      about: 'A serene jade-green tea pour with tall, loosely waving steam ribbons, calm ripples and no splash drops.',
      colors: ['#4ade80', '#166534', '#bbf7d0', '#f0fdf4'],
      speed: 0.82,
      params: { steamHeight: 1.65, curlTightness: 0.6, tapFlow: 0.7, droplets: 0 },
    },
    boilingKettle: {
      about: 'A brisk, roaring hot pour with a heavy stream, tight rapid steam coils and lively splash droplets.',
      colors: ['#fb7185', '#881337', '#fda4af', '#fff1f2'],
      speed: 1.28,
      params: { tapFlow: 1.85, steamThickness: 1.7, curlTightness: 2, droplets: 28, puffs: 32 },
    },
    nightEspresso: {
      about: 'A compact late-night pour with a fine stream, small cup scale, gentle steam curl and quiet sound.',
      colors: ['#c084fc', '#3b0764', '#f0abfc', '#faf5ff'],
      volume: 0.55,
      params: { pourScale: 0.8, tapFlow: 0.6, steamHeight: 0.8, steamThickness: 0.65, puffs: 8 },
    },
    icedRinse: {
      about: 'A brisk cool-blue tap pour with a strong stream, broad ripples and minimal thin vapour.',
      colors: ['#38bdf8', '#0c4a6e', '#bae6fd', '#f0f9ff'],
      params: { tapFlow: 1.6, ripples: 1.65, steamThickness: 0.5, puffs: 4, droplets: 22 },
    },
    fizzySoda: {
      about: 'A brisk tangerine soda-pump pour with a full strong stream, no steam, wide fizz ripples and a heavy spatter of bright droplets bursting off the surface.',
      colors: ['#ff6a00', '#8a2c00', '#ffb703', '#fffdf5'],
      speed: 1.15,
      intensity: 1.2,
      glow: 1.2,
      params: { tapFlow: 2, droplets: 32, ripples: 1.8, puffs: 0, steamThickness: 0.45, curlTightness: 0.4, steamHeight: 0.6 },
      parts: {
        steam: { off: true },
        droplets: { size: 1.6, glow: 1.5 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
